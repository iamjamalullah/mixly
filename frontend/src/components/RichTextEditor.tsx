import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  RemoveFormatting,
  Underline,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'H2',
  'H3',
  'H4',
  'UL',
  'OL',
  'LI',
  'DIV',
  'SPAN',
]);

export function sanitizeDescriptionHtml(raw: string): string {
  if (!raw) return '';
  // If plain text (no HTML tags), convert newlines to <p>/<br>
  if (!/<[a-z][\s\S]*>/i.test(raw)) {
    return raw
      .split(/\n{2,}/)
      .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`)
      .join('');
  }

  if (typeof DOMParser === 'undefined') return raw;
  const doc = new DOMParser().parseFromString(raw, 'text/html');

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }

    const out = document.createElement(tag === 'DIV' ? 'p' : tag.toLowerCase());
    el.childNodes.forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) out.appendChild(cleaned);
    });
    return out;
  };

  const container = document.createElement('div');
  doc.body.childNodes.forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) container.appendChild(cleaned);
  });
  return container.innerHTML;
}

function EditorSurface({
  value,
  onChange,
  placeholder,
  minHeightClass,
  isExpanded,
  onToggleExpand,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmittedRef = useRef<string>(value);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current) {
      el.innerHTML = value ? sanitizeDescriptionHtml(value) : '';
      lastEmittedRef.current = value;
    }
  }, [value]);

  useEffect(() => {
    const el = editorRef.current;
    if (el && el.innerHTML === '' && value) {
      el.innerHTML = sanitizeDescriptionHtml(value);
      lastEmittedRef.current = value;
    }
  }, []);

  const emitChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const raw = el.innerHTML === '<br>' ? '' : el.innerHTML;
    const clean = raw ? sanitizeDescriptionHtml(raw) : '';
    lastEmittedRef.current = clean;
    onChange(clean);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const html = e.clipboardData?.getData('text/html');
    if (html) {
      e.preventDefault();
      const clean = sanitizeDescriptionHtml(html);
      document.execCommand('insertHTML', false, clean);
      emitChange();
    }
  };

  const exec = (command: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    emitChange();
  };

  return (
    <div className="overflow-hidden rounded-lg border border-neutral-700 bg-neutral-900 text-white">
      {/* Shopify-style Formatting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-neutral-700 bg-neutral-950 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            title="Bold"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('bold');
            }}
            className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Italic"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('italic');
            }}
            className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Underline"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('underline');
            }}
            className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-neutral-800" />

          <button
            type="button"
            title="Heading 2"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('formatBlock', '<h2>');
            }}
            className="flex h-7 items-center gap-1 rounded border border-transparent px-1.5 text-[11px] font-semibold text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <Heading2 className="h-3.5 w-3.5" />
            <span>H2</span>
          </button>
          <button
            type="button"
            title="Heading 3"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('formatBlock', '<h3>');
            }}
            className="flex h-7 items-center gap-1 rounded border border-transparent px-1.5 text-[11px] font-semibold text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <Heading3 className="h-3.5 w-3.5" />
            <span>H3</span>
          </button>
          <button
            type="button"
            title="Normal Paragraph"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('formatBlock', '<p>');
            }}
            className="flex h-7 items-center rounded border border-transparent px-2 text-[11px] text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            Text
          </button>

          <span className="mx-1 h-4 w-px bg-neutral-800" />

          <button
            type="button"
            title="Bullet List"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('insertUnorderedList');
            }}
            className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Numbered List"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('insertOrderedList');
            }}
            className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <ListOrdered className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-neutral-800" />

          <button
            type="button"
            title="Clear Formatting"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('removeFormat');
            }}
            className="flex h-7 w-7 items-center justify-center rounded border border-transparent text-neutral-300 hover:border-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer"
          >
            <RemoveFormatting className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleExpand}
          className="inline-flex items-center gap-1.5 rounded border border-neutral-700 px-2.5 py-1 text-[11px] font-medium text-neutral-200 hover:border-[#D3AB34] hover:text-[#D3AB34] cursor-pointer"
        >
          {isExpanded ? (
            <>
              <Minimize2 className="h-3 w-3" />
              <span>Minimize</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3 w-3" />
              <span>Expand Editor</span>
            </>
          )}
        </button>
      </div>

      {/* Editable Rich Text Canvas */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onInput={emitChange}
        onPaste={handlePaste}
        onBlur={emitChange}
        data-placeholder={placeholder || 'Write detailed product description with headings, bold text & bullets...'}
        className={`${minHeightClass} overflow-y-auto px-4 py-3 text-sm leading-relaxed text-neutral-100 focus:outline-none empty:before:content-[attr(data-placeholder)] empty:before:text-neutral-500 [&_h2]:mt-3 [&_h2]:mb-1.5 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-white [&_h3]:mt-2.5 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-white [&_p]:mb-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_strong]:font-semibold [&_b]:font-semibold`}
      />
    </div>
  );
}

export function RichTextEditor({ value, onChange, placeholder }: RichTextEditorProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <EditorSurface
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        minHeightClass="min-h-[160px] max-h-[320px]"
        isExpanded={false}
        onToggleExpand={() => setExpanded(true)}
      />

      {/* Large Shopify-style Modal Dialog for Comfortable Editing */}
      {expanded && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-neutral-700 bg-neutral-950 shadow-2xl">
            <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-3.5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D3AB34]">
                  Product Description Editor
                </p>
                <h3 className="text-sm font-semibold text-white">
                  Rich Text Formatting (Headings, Bold, Lists &amp; Line Breaks)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#181615] border border-[#D3AB34]/50 px-3.5 py-1.5 text-xs font-semibold text-[#F9E7B2] hover:bg-[#B3881E] hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Done
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <EditorSurface
                value={value}
                onChange={onChange}
                placeholder={placeholder}
                minHeightClass="min-h-[420px] max-h-[65vh]"
                isExpanded={true}
                onToggleExpand={() => setExpanded(false)}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
