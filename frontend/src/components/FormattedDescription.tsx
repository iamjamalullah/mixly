import { sanitizeDescriptionHtml } from './RichTextEditor';

interface FormattedDescriptionProps {
  text: string;
  className?: string;
}

export function FormattedDescription({ text, className = '' }: FormattedDescriptionProps) {
  if (!text) return null;

  const hasHtml = /<[a-z][\s\S]*>/i.test(text);
  if (!hasHtml) {
    return (
      <div className={`whitespace-pre-line text-sm leading-relaxed text-neutral-600 ${className}`}>
        {text}
      </div>
    );
  }

  const safeHtml = sanitizeDescriptionHtml(text);

  return (
    <div
      className={`text-sm leading-relaxed text-neutral-600 [&_h2]:mt-3 [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-neutral-900 [&_h3]:mt-2.5 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-neutral-900 [&_h4]:mt-2 [&_h4]:mb-1 [&_h4]:text-xs [&_h4]:font-semibold [&_h4]:uppercase [&_h4]:tracking-wider [&_h4]:text-neutral-900 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:mb-1 [&_strong]:font-semibold [&_strong]:text-neutral-900 [&_b]:font-semibold [&_b]:text-neutral-900 ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
