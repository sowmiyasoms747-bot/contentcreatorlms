/** UI flows on the real route tree, with the mock API behind it. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useDb } from '@/mocks/db';
import { useSession } from '@/store/session';
import { renderApp, signInAs } from './utils';

const blobText = (b: Blob) =>
  new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsText(b);
  });

describe('login page', () => {
  it('signs in and lands on the dashboard', async () => {
    const user = userEvent.setup();
    const { router } = renderApp('/login');
    await user.type(await screen.findByLabelText('User ID or email'), 'ALS-CC-001');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'Creator@123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(useSession.getState().creator?.id).toBe('ALS-CC-001');
    expect(await screen.findByText('Demo data')).toBeInTheDocument();
  });

  it('shows validation and the suspended-account message', async () => {
    const user = userEvent.setup();
    renderApp('/login');
    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Enter your User ID/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText('User ID or email'), 'ALS-CC-004');
    await user.type(screen.getByLabelText('Password', { exact: true }), 'Creator@123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/suspended/i);
    expect(useSession.getState().creator).toBeNull();
  });

  it('redirects a signed-out visitor from a protected page to login', async () => {
    const { router } = renderApp('/courses');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});

describe('quizzes', () => {
  it('validates the New quiz form and opens the quiz builder', async () => {
    await signInAs();
    const user = userEvent.setup();
    const { router } = renderApp('/quizzes?new=1');
    const dialog = await screen.findByRole('dialog', { name: 'New quiz' });
    await user.click(within(dialog).getByRole('button', { name: 'Create quiz' }));
    expect(await within(dialog).findByText(/at least 3 characters/)).toBeInTheDocument();
    expect(within(dialog).getByText('Choose a chapter.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Quiz title/), 'Halves practice');
    await user.selectOptions(within(dialog).getByLabelText('Class'), '4');
    await user.selectOptions(within(dialog).getByLabelText(/Syllabus chapter/), 'SYL-MATH-4-06');
    await user.click(within(dialog).getByRole('button', { name: 'Create quiz' }));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/quizzes\/QZ-\d{4}$/));
    expect(await screen.findByRole('heading', { name: 'Halves practice' })).toBeInTheDocument();
    expect(useDb.getState().db.quizzes.some((z) => z.title === 'Halves practice')).toBe(true);
  });
});

describe('question bank CSV import', () => {
  it('downloads a real template file and imports only valid rows', async () => {
    await signInAs();
    const created: Blob[] = [];
    const createURL = vi.fn((b: Blob) => {
      created.push(b);
      return 'blob:test';
    });
    URL.createObjectURL = createURL as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn();
    const before = useDb.getState().db.questions.length;
    const user = userEvent.setup();
    renderApp('/question-bank');
    await user.click(await screen.findByRole('button', { name: /Import CSV/ }));
    const dialog = await screen.findByRole('dialog', { name: /Import questions/ });
    await user.click(within(dialog).getByRole('button', { name: /Download template/ }));
    expect(createURL).toHaveBeenCalledTimes(1);
    expect(await blobText(created[0]!)).toMatch(/^\uFEFF?class,chapter,type,question/);

    const csv = 'class,chapter,type,question,option_a,option_b,option_c,option_d,correct,marks,difficulty,bloom,explanation\n4,6,mcq,What is half of 8?,2,4,6,8,B,1,Easy,Apply,\n9,6,mcq,Not my class,1,2,,,A,1,Easy,,\n';
    await user.upload(within(dialog).getByLabelText('CSV file'), new File([csv], 'questions.csv', { type: 'text/csv' }));
    expect(await within(dialog).findByRole('status')).toHaveTextContent('questions.csv: 1 valid row, 1 row with errors');
    expect(within(dialog).getByText(/not allocated to you/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Add 1 valid row/ }));
    await waitFor(() => expect(useDb.getState().db.questions.length).toBe(before + 1));
    expect(useDb.getState().db.questions.some((q) => q.text === 'What is half of 8?' && q.status === 'Draft')).toBe(true);
  });
});

describe('analytics export', () => {
  it('generates a real CSV from mock data and keeps PDF disabled', async () => {
    await signInAs();
    const created: Blob[] = [];
    URL.createObjectURL = vi.fn((b: Blob) => {
      created.push(b);
      return 'blob:test';
    }) as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn();
    const user = userEvent.setup();
    renderApp('/analytics?range=90');
    await screen.findByRole('heading', { name: 'Learning journey completion' }, { timeout: 5000 });
    // The button re-renders without its tooltip wrapper once data loads, so query it fresh.
    const exportBtn = await screen.findByRole('button', { name: /Export CSV/ });
    expect(exportBtn).not.toHaveAttribute('aria-disabled', 'true');
    await user.click(exportBtn);
    const text = await blobText(created[0]!);
    expect(text).toMatch(/Course ID,Course,Class,Live version/);
    expect(text).toMatch(/CRS-0002,Shapes Around Us/);
    expect(screen.getByRole('button', { name: /PDF \(unavailable in demo\)/ })).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('permissions', () => {
  it('locks game templates for an account without the games permission', async () => {
    await signInAs('ALS-CC-003');
    renderApp('/games');
    expect((await screen.findAllByText(/Configure games is not granted/)).length).toBeGreaterThan(0);
    const use = await screen.findAllByRole('button', { name: /^Use template/ });
    expect(use.every((b) => b.getAttribute('aria-disabled') === 'true')).toBe(true);
  });
});
