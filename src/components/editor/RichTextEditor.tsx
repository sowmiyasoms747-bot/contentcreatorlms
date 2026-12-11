import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Heading1,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  MessageSquareQuote,
  Sigma,
  Table as TableIcon,
  Underline as UnderlineIcon,
  AlertTriangle,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FormField } from '@/components/forms/FormField';
import { imagesMissingAlt } from '@/utils/course';
import { cn } from '@/utils/cn';

const SYMBOLS = ['½', '¼', '¾', '⅓', '⅔', '⅕', '×', '÷', '±', '=', '≠', '<', '>', '≤', '≥', '√', 'π', '°', '²', '³', '∠', '△', '₹'];

export function RichTextEditor({
  value,
  onChange,
  readOnly,
  label,
  spellcheckLang = 'en-IN',
}: {
  value: string;
  onChange: (html: string) => void;
  readOnly?: boolean;
  label: string;
  spellcheckLang?: string;
}) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [1, 2] }, link: false }), Image.configure({ inline: false }), TableKit.configure({ table: { resizable: false } })],
    content: value,
    editable: !readOnly,
    immediatelyRender: true,
    shouldRerenderOnTransaction: true,
    editorProps: {
      attributes: {
        class: 'prose-als min-h-[220px] px-4 py-3 focus:outline-none',
        'aria-label': label,
        'aria-multiline': 'true',
        role: 'textbox',
        spellcheck: 'true',
        lang: spellcheckLang,
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getHTML()),
  });

  // Keep external value in sync when switching lessons.
  useEffect(() => {
    if (editor && value !== editor.getHTML()) editor.commands.setContent(value, { emitUpdate: false });
  }, [value, editor]);
  useEffect(() => {
    editor?.setEditable(!readOnly);
  }, [readOnly, editor]);

  const missingAlt = imagesMissingAlt(value);

  return (
    <div className="rounded-ctl border border-line bg-surface focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30">
      {!readOnly && editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
      {missingAlt > 0 && (
        <p className="flex items-center gap-2 border-t border-line bg-warning-soft px-4 py-2 text-xs font-medium text-warning" role="status">
          <AlertTriangle className="size-3.5" /> {missingAlt} image(s) need alt text. Submitting is blocked until every image has it.
        </p>
      )}
    </div>
  );
}

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        'flex size-8 items-center justify-center rounded-[7px] text-ink transition-colors hover:bg-neutral-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&_svg]:size-4',
        active && 'bg-primary-soft text-primary',
      )}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const [imgOpen, setImgOpen] = useState(false);
  const c = () => editor.chain().focus();
  return (
    <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-line px-2 py-1.5">
      <Tool label="Bold" active={editor.isActive('bold')} onClick={() => c().toggleBold().run()}>
        <Bold />
      </Tool>
      <Tool label="Italic" active={editor.isActive('italic')} onClick={() => c().toggleItalic().run()}>
        <Italic />
      </Tool>
      <Tool label="Underline" active={editor.isActive('underline')} onClick={() => c().toggleUnderline().run()}>
        <UnderlineIcon />
      </Tool>
      <span className="mx-1 h-5 w-px bg-line" aria-hidden />
      <Tool label="Heading 1" active={editor.isActive('heading', { level: 1 })} onClick={() => c().toggleHeading({ level: 1 }).run()}>
        <Heading1 />
      </Tool>
      <Tool label="Heading 2" active={editor.isActive('heading', { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()}>
        <Heading2 />
      </Tool>
      <Tool label="Bulleted list" active={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()}>
        <List />
      </Tool>
      <Tool label="Numbered list" active={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()}>
        <ListOrdered />
      </Tool>
      <span className="mx-1 h-5 w-px bg-line" aria-hidden />
      <Tool label="Insert image (alt text required)" onClick={() => setImgOpen(true)}>
        <ImagePlus />
      </Tool>
      <Tool label="Insert table" active={editor.isActive('table')} onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
        <TableIcon />
      </Tool>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Insert maths symbol"
            title="Insert maths symbol"
            className="flex size-8 items-center justify-center rounded-[7px] text-ink hover:bg-neutral-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Sigma className="size-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2" align="start">
          <p className="px-1 pb-1 text-xs font-semibold text-muted">Maths symbols</p>
          <div className="grid grid-cols-6 gap-1">
            {SYMBOLS.map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`Insert ${s}`}
                onClick={() => c().insertContent(s).run()}
                className="h-9 rounded-[7px] border border-line text-base hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {s}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <Tool label="Callout" active={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()}>
        <MessageSquareQuote />
      </Tool>
      <ImageDialog open={imgOpen} onOpenChange={setImgOpen} onInsert={(src, alt) => c().setImage({ src, alt }).run()} />
    </div>
  );
}

function ImageDialog({ open, onOpenChange, onInsert }: { open: boolean; onOpenChange: (o: boolean) => void; onInsert: (src: string, alt: string) => void }) {
  const [src, setSrc] = useState('');
  const [alt, setAlt] = useState('');
  const [err, setErr] = useState<{ src?: string; alt?: string }>({});
  useEffect(() => {
    if (open) {
      setSrc('');
      setAlt('');
      setErr({});
    }
  }, [open]);
  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) return setErr({ src: 'Choose an image file (PNG, JPG, SVG, GIF, WebP).' });
    if (f.size > 1.5 * 1024 * 1024) return setErr({ src: 'Demo images must be under 1.5 MB (stored in your browser only).' });
    const r = new FileReader();
    r.onload = () => setSrc(String(r.result));
    r.readAsDataURL(f);
  };
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Insert image"
      description="Every image needs alt text so learners using screen readers know what it shows."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              const e: typeof err = {};
              if (!src.trim()) e.src = 'Choose an image or enter a URL.';
              if (!alt.trim()) e.alt = 'Alt text is required.';
              setErr(e);
              if (e.src || e.alt) return;
              onInsert(src.trim(), alt.trim());
              onOpenChange(false);
            }}
          >
            Insert image
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="Image" error={err.src} hint="Pick a file (kept in this browser only), use the sample, or paste a URL.">
          <Input value={src.startsWith('data:') ? 'Local image selected' : src} onChange={(e) => setSrc(e.target.value)} placeholder="https://…" readOnly={src.startsWith('data:')} />
        </FormField>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex h-9 cursor-pointer items-center rounded-ctl border border-line px-3 text-sm font-semibold text-primary hover:bg-primary-soft focus-within:ring-2 focus-within:ring-primary">
            Choose file
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
          </label>
          <Button size="sm" variant="ghost" onClick={() => setSrc('/brand/mascot.png')}>
            Use sample image
          </Button>
          {src && (
            <Button size="sm" variant="ghost" onClick={() => setSrc('')}>
              Clear
            </Button>
          )}
        </div>
        {src && <img src={src} alt="" className="max-h-32 rounded-ctl border border-line object-contain" />}
        <FormField label="Alt text" required error={err.alt} hint='Describe what matters, e.g. "Pizza cut into 4 equal slices, 1 shaded".'>
          <Input value={alt} onChange={(e) => setAlt(e.target.value)} />
        </FormField>
      </div>
    </Modal>
  );
}
