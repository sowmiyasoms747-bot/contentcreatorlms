import { RichTextEditor } from '@/components/editor/RichTextEditor';
import type { Lesson } from '@/types';

export function TheoryEditor({ lesson, onChange, readOnly, spellcheckLang }: { lesson: Lesson; onChange: (p: Partial<Lesson>) => void; readOnly: boolean; spellcheckLang: string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-ink">Content</p>
      <RichTextEditor label={`Content of ${lesson.title || 'lesson'}`} value={lesson.theoryHtml ?? ''} onChange={(html) => onChange({ theoryHtml: html })} readOnly={readOnly} spellcheckLang={spellcheckLang} />
      <p className="mt-1.5 text-xs text-muted">Images need alt text. Use the Σ button for fractions and maths symbols.</p>
    </div>
  );
}
