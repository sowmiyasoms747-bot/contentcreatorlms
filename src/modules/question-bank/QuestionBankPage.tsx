import type { ColumnDef } from '@tanstack/react-table';
import { Download, FilePen, FileUp, ListPlus, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { PermissionBanner, permissionReason } from '@/components/common/PermissionGate';
import { EmptyState, ErrorState } from '@/components/common/States';
import { FormField } from '@/components/forms/FormField';
import { SearchInput } from '@/components/forms/SearchInput';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { Select } from '@/components/ui/input';
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu';
import { StatusChip } from '@/components/ui/status-chip';
import { useCreator } from '@/hooks/useCreator';
import { useQuery } from '@/hooks/useQuery';
import { useUrlParam } from '@/hooks/useUrlState';
import { allocationService } from '@/modules/allocation/service';
import { quizService } from '@/modules/quizzes/service';
import { ApiError } from '@/services/http';
import { useCrumbs } from '@/store/chrome';
import type { SyllabusChapter } from '@/types';
import { QUESTION_TYPE_SHORT } from '@/types';
import type { QuestionWithUsage } from '@/types/api';
import { questionProblem } from '@/utils/course';
import { downloadText } from '@/utils/csv';
import { plural } from '@/utils/format';
import { parseQuestionCsv, templateCsv, type ImportRow } from './csvImport';
import { QuestionForm, blankQuestion } from './QuestionForm';
import { questionService, type QuestionInput } from './service';

/** FileReader instead of File.text() so older browsers (and jsdom) work too. */
const readText = (f: File) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(f);
  });

export default function QuestionBankPage() {
  useCrumbs([{ label: 'Home', to: '/dashboard' }, { label: 'Question Bank' }]);
  const me = useCreator();
  const can = me.permissions.quizzes;
  const reason = can ? null : permissionReason('quizzes');
  const bank = useQuery(() => questionService.list(), []);
  const cur = useQuery(() => allocationService.curriculum(), []);
  const chapters = useMemo(() => (cur.data?.chapters ?? []).filter((c) => me.classes.includes(c.classNo)), [cur.data, me.classes]);

  const [q, setQ] = useUrlParam('q', '', { replace: true });
  const [cls, setCls] = useUrlParam('class', 'all');
  const [chapter, setChapter] = useUrlParam('chapter', 'all');
  const [type, setType] = useUrlParam('type', 'all');
  const [diff, setDiff] = useUrlParam('difficulty', 'all');
  const [selection, setSelection] = useState<string[]>([]);
  const [editing, setEditing] = useState<{ id: string | null; value: QuestionInput } | null>(null);
  const [del, setDel] = useState<QuestionWithUsage | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const all = bank.data ?? [];
  const term = q.trim().toLowerCase();
  const list = all.filter(
    (x) =>
      (cls === 'all' || x.classNo === Number(cls)) &&
      (chapter === 'all' || x.syllabusChapterId === chapter) &&
      (type === 'all' || x.type === type) &&
      (diff === 'all' || x.difficulty === diff) &&
      (!term || x.text.toLowerCase().includes(term) || x.id.toLowerCase() === term),
  );
  const chapterLabel = (id: string) => {
    const c = chapters.find((x) => x.id === id);
    return c ? `Ch ${c.number}. ${c.title}` : '—';
  };
  const filtered = cls !== 'all' || chapter !== 'all' || type !== 'all' || diff !== 'all' || !!term;

  const columns = useMemo<ColumnDef<QuestionWithUsage, unknown>[]>(
    () => [
      {
        id: 'text',
        accessorKey: 'text',
        header: 'Question',
        cell: ({ row: { original: x } }) => (
          <span className="block max-w-[420px]">
            <span className="line-clamp-2 font-medium">{x.text}</span>
            <span className="text-xs text-muted">
              {x.id} · {chapterLabel(x.syllabusChapterId)}
              {questionProblem(x) && <span className="ml-1 font-semibold text-error">· {questionProblem(x)}</span>}
            </span>
          </span>
        ),
      },
      { id: 'class', accessorKey: 'classNo', header: 'Class' },
      { id: 'type', accessorFn: (x) => QUESTION_TYPE_SHORT[x.type], header: 'Type' },
      { id: 'difficulty', accessorKey: 'difficulty', header: 'Difficulty', cell: ({ getValue }) => <StatusChip status={getValue() as string} size="sm" /> },
      { id: 'marks', accessorKey: 'marks', header: 'Marks' },
      { id: 'usedIn', accessorKey: 'usedIn', header: 'Used in', cell: ({ getValue }) => (getValue() ? plural(getValue() as number, 'quiz', 'quizzes') : <span className="text-muted">Not used</span>) },
      { id: 'status', accessorKey: 'status', header: 'Status', cell: ({ getValue }) => <StatusChip status={getValue() as string} size="sm" /> },
      {
        id: 'actions',
        enableSorting: false,
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row: { original: x } }) => (
          <span onClick={(e) => e.stopPropagation()}>
            <Menu>
              <MenuTrigger asChild>
                <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${x.id}`}>
                  <MoreHorizontal />
                </Button>
              </MenuTrigger>
              <MenuContent>
                <MenuItem icon={<FilePen />} onSelect={() => openEdit(x)}>
                  Edit
                </MenuItem>
                <MenuItem icon={<Trash2 />} destructive disabledReason={reason ?? (x.usedIn ? `Used in ${plural(x.usedIn, 'quiz', 'quizzes')}. Remove it from them first.` : null)} onSelect={() => setDel(x)}>
                  Delete
                </MenuItem>
              </MenuContent>
            </Menu>
          </span>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chapters, reason],
  );

  function openEdit(x: QuestionWithUsage) {
    const { id: _id, creatorId: _c, createdAt: _a, updatedAt: _u, correctRate: _r, usedIn: _n, ...rest } = x;
    setEditing({ id: x.id, value: rest });
  }

  return (
    <>
      <PageHeader
        title="Question Bank"
        subtitle="Every question you write, reusable across quizzes and games."
        actions={
          <>
            <Button variant="secondary" disabledReason={reason} onClick={() => setImportOpen(true)}>
              <FileUp /> Import CSV
            </Button>
            <Button
              disabledReason={reason}
              onClick={() => setEditing({ id: null, value: blankQuestion(cls !== 'all' ? Number(cls) : me.classes[0], chapter !== 'all' ? chapter : '') })}
            >
              <Plus /> New question
            </Button>
          </>
        }
      />
      <PermissionBanner permission="quizzes" />
      <Card className="mb-4 p-3">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <SearchInput label="Search questions" placeholder="Search text or ID" value={q} onChange={setQ} />
          <Select aria-label="Class" value={cls} onChange={(e) => { setCls(e.target.value); setChapter('all'); }} options={[{ value: 'all', label: 'All classes' }, ...me.classes.map((n) => ({ value: String(n), label: `Class ${n}` }))]} />
          <Select
            aria-label="Chapter"
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            options={[{ value: 'all', label: 'All chapters' }, ...chapters.filter((c) => cls === 'all' || c.classNo === Number(cls)).map((c) => ({ value: c.id, label: `${cls === 'all' ? `C${c.classNo} · ` : ''}${c.number}. ${c.title}` }))]}
          />
          <Select aria-label="Question type" value={type} onChange={(e) => setType(e.target.value)} options={[{ value: 'all', label: 'All types' }, ...Object.entries(QUESTION_TYPE_SHORT).map(([v, l]) => ({ value: v, label: l }))]} />
          <Select aria-label="Difficulty" value={diff} onChange={(e) => setDiff(e.target.value)} options={[{ value: 'all', label: 'All difficulties' }, ...['Easy', 'Medium', 'Hard'].map((v) => ({ value: v, label: v }))]} />
        </div>
      </Card>
      {selection.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-card bg-primary-soft px-4 py-2.5 text-sm" role="status">
          <span className="font-semibold text-primary">{plural(selection.length, 'question')} selected</span>
          <Button size="sm" disabledReason={reason} onClick={() => setAddOpen(true)}>
            <ListPlus /> Add to quiz
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelection([])}>
            Clear selection
          </Button>
        </div>
      )}
      <Card className="overflow-hidden">
        {bank.error && !bank.data ? (
          <ErrorState message={bank.error.message} onRetry={bank.refetch} />
        ) : (
          <DataTable
            caption="Question bank"
            data={list}
            loading={bank.loading && !bank.data}
            columns={columns}
            getRowId={(x) => x.id}
            selectable
            selection={selection}
            onSelectionChange={setSelection}
            onRowClick={openEdit}
            empty={
              filtered ? (
                <EmptyState title="No questions match" description="Clear a filter or try another search." />
              ) : (
                <EmptyState title="Your question bank is empty" description="Write a question or import a CSV to get started." />
              )
            }
            mobileCard={(x) => (
              <div>
                <p className="line-clamp-2 font-medium">{x.text}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {x.id} · Class {x.classNo} · {QUESTION_TYPE_SHORT[x.type]} · {x.usedIn ? plural(x.usedIn, 'quiz', 'quizzes') : 'Not used'}
                </p>
                <div className="mt-1.5 flex gap-1.5">
                  <StatusChip status={x.difficulty} size="sm" />
                  <StatusChip status={x.status} size="sm" />
                </div>
              </div>
            )}
          />
        )}
      </Card>

      <QuestionModal editing={editing} onClose={() => setEditing(null)} classes={me.classes} chapters={chapters} readOnly={!can} />
      <AddToQuizModal open={addOpen} onOpenChange={setAddOpen} picked={all.filter((x) => selection.includes(x.id))} onDone={() => setSelection([])} />
      <ImportModal open={importOpen} onOpenChange={setImportOpen} classes={me.classes} chapters={chapters} />
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        destructive
        title="Delete question?"
        confirmLabel="Delete question"
        description={
          <>
            <strong>{del?.id}</strong>: “{del?.text}” will be removed from your question bank. This cannot be undone.
          </>
        }
        onConfirm={async () => {
          try {
            await questionService.remove(del!.id);
            setSelection((s) => s.filter((x) => x !== del!.id));
            toast.success(`Deleted ${del!.id}`);
          } catch (e) {
            toast.error(e instanceof ApiError ? e.message : 'Could not delete.');
          }
        }}
      />
    </>
  );
}

function QuestionModal({ editing, onClose, classes, chapters, readOnly }: { editing: { id: string | null; value: QuestionInput } | null; onClose: () => void; classes: number[]; chapters: SyllabusChapter[]; readOnly: boolean }) {
  const [value, setValue] = useState<QuestionInput | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState<string | null>(null);
  const k = editing ? editing.id ?? 'new' : null;
  if (k !== key) {
    setKey(k);
    setValue(editing?.value ?? null);
    setShowErrors(false);
  }
  const save = async () => {
    if (!value || !editing) return;
    setShowErrors(true);
    if (!value.syllabusChapterId || questionProblem(value)) return;
    setBusy(true);
    try {
      if (editing.id) await questionService.update(editing.id, value);
      else {
        const created = await questionService.create(value);
        toast.success(`Saved ${created.id} to your question bank`);
      }
      if (editing.id) toast.success(`Saved ${editing.id}`);
      onClose();
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={!!editing}
      onOpenChange={(o) => !o && onClose()}
      title={editing?.id ? `Edit ${editing.id}` : 'New question'}
      description={editing?.id ? 'Changes apply everywhere this question is used.' : 'Saved to your question bank as a draft.'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy} disabledReason={readOnly ? permissionReason('quizzes') : null}>
            Save question
          </Button>
        </>
      }
    >
      {value && <QuestionForm value={value} onChange={setValue} showErrors={showErrors} classes={classes} chapters={chapters} idPrefix="bank" readOnly={readOnly} />}
    </Modal>
  );
}

function AddToQuizModal({ open, onOpenChange, picked, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; picked: QuestionWithUsage[]; onDone: () => void }) {
  const quizzes = useQuery(() => quizService.list(), [open], open);
  const [quizId, setQuizId] = useState('');
  const [busy, setBusy] = useState(false);
  const classes = [...new Set(picked.map((p) => p.classNo))];
  const options = (quizzes.data ?? []).filter((z) => classes.length === 1 && z.classNo === classes[0]);
  const target = options.find((z) => z.id === quizId);
  const fresh = target ? picked.filter((p) => !target.questionIds.includes(p.id)) : picked;
  const add = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await quizService.update(target.id, { questionIds: [...target.questionIds, ...fresh.map((p) => p.id)] });
      toast.success(`Added ${plural(fresh.length, 'question')} to ${target.title}`);
      onDone();
      onOpenChange(false);
      setQuizId('');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not add to quiz.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Add to quiz"
      description={`${plural(picked.length, 'question')} selected`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={add} loading={busy} disabledReason={!target ? 'Choose a quiz first.' : fresh.length === 0 ? 'All selected questions are already in this quiz.' : null}>
            Add to quiz
          </Button>
        </>
      }
    >
      {classes.length > 1 ? (
        <p className="text-sm text-warning">The selected questions are from different classes. Select questions from one class to add them to a quiz.</p>
      ) : (
        <FormField label="Quiz" htmlFor="add-quiz" hint={target && fresh.length < picked.length ? `${picked.length - fresh.length} already in this quiz will be skipped.` : `Showing Class ${classes[0]} quizzes.`}>
          <Select id="add-quiz" value={quizId} onChange={(e) => setQuizId(e.target.value)} options={[{ value: '', label: quizzes.loading ? 'Loading…' : options.length ? 'Choose a quiz' : 'No quizzes for this class' }, ...options.map((z) => ({ value: z.id, label: `${z.title} (${z.questionIds.length} questions)` }))]} />
        </FormField>
      )}
    </Modal>
  );
}

function ImportModal({ open, onOpenChange, classes, chapters }: { open: boolean; onOpenChange: (o: boolean) => void; classes: number[]; chapters: SyllabusChapter[] }) {
  const [file, setFile] = useState<string | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [headerError, setHeaderError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const valid = rows.filter((r) => r.question);
  const reset = () => {
    setFile(null);
    setRows([]);
    setHeaderError(undefined);
  };
  const read = async (f: File | undefined) => {
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) {
      reset();
      setHeaderError(`${f.name} is not a .csv file.`);
      return;
    }
    if (f.size > 2 * 1024 * 1024) {
      reset();
      setHeaderError('CSV files must be under 2 MB.');
      return;
    }
    const text = await readText(f);
    const res = parseQuestionCsv(text, { classes, chapters });
    setFile(f.name);
    setRows(res.rows);
    setHeaderError(res.headerError ?? (res.rows.length ? undefined : 'No question rows found.'));
  };
  const add = async () => {
    setBusy(true);
    try {
      const res = await questionService.importRows(valid.map((r) => r.question!));
      toast.success(`Imported ${plural(res.created.length, 'question')} as drafts`);
      reset();
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Import failed.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
      title="Import questions from CSV"
      description="The file is read in your browser. Valid rows are added to the demo question bank as drafts."
      size="xl"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={add} loading={busy} disabledReason={valid.length ? null : 'No valid rows to import.'}>
            Add {valid.length ? plural(valid.length, 'valid row') : 'valid rows'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-card border border-dashed border-line bg-bg p-4 sm:flex-row sm:items-center">
          <div className="flex-1 text-sm">
            <p className="font-semibold">Columns</p>
            <p className="text-muted">class, chapter (number), type (mcq, mcq-multi, true-false, fill-blank, short-answer), question, option_a–option_d, correct (letter(s) like B or A;C, True/False, or the answer text), marks, difficulty, bloom, explanation.</p>
          </div>
          <Button variant="secondary" onClick={() => downloadText('question-import-template.csv', templateCsv())}>
            <Download /> Download template
          </Button>
        </div>
        <div>
          <label htmlFor="csv-file" className="mb-1.5 block text-sm font-semibold">
            CSV file
          </label>
          <input
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              void read(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="block w-full text-sm file:mr-3 file:min-h-[40px] file:rounded-ctl file:border file:border-line file:bg-surface file:px-4 file:font-semibold file:text-ink hover:file:bg-bg"
          />
        </div>
        {headerError && (
          <p role="alert" className="rounded-ctl bg-error-soft px-3 py-2.5 text-sm text-error">
            {headerError}
          </p>
        )}
        {file && rows.length > 0 && (
          <>
            <p className="text-sm" role="status">
              <strong>{file}</strong>: {plural(valid.length, 'valid row')}, <span className={rows.length - valid.length ? 'font-semibold text-error' : ''}>{plural(rows.length - valid.length, 'row')} with errors</span>
            </p>
            <div className="max-h-[320px] overflow-auto rounded-card border border-line">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Import preview</caption>
                <thead className="sticky top-0 bg-bg text-xs uppercase text-muted">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Question</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((r) => (
                    <tr key={r.line} className={r.errors.length ? 'bg-error-soft/40' : ''}>
                      <td className="px-3 py-2 align-top text-muted">{r.line}</td>
                      <td className="px-3 py-2 align-top">{r.question?.text ?? r.raw[3] ?? ''}</td>
                      <td className="px-3 py-2 align-top">{r.question ? QUESTION_TYPE_SHORT[r.question.type] : r.raw[2]}</td>
                      <td className="px-3 py-2 align-top">
                        {r.errors.length ? (
                          <ul className="space-y-0.5 text-error">
                            {r.errors.map((e) => (
                              <li key={e}>{e}</li>
                            ))}
                          </ul>
                        ) : (
                          <StatusChip status="Ready" size="sm">
                            Valid
                          </StatusChip>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
