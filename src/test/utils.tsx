import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { authService } from '@/modules/auth/service';
import { routerFuture, routes } from '@/routes';
import { useSession } from '@/store/session';

/** Signs in through the mock API, exactly like the login page does. */
export async function signInAs(userId = 'ALS-CC-001', password = 'Creator@123') {
  const res = await authService.login('content-creator', userId, password);
  useSession.getState().signIn(res.creator, true);
  return res.creator;
}

/** Renders the real route tree at a URL. */
export function renderApp(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url], future: routerFuture });
  const utils = render(
    <TooltipProvider delayDuration={0}>
      <RouterProvider router={router} future={{ v7_startTransition: true }} />
      <Toaster />
    </TooltipProvider>,
  );
  return { ...utils, router };
}
