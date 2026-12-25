import { isHtmlContent, sanitizeHtml } from "@/lib/htmlSanitizer";

interface RichTextContentProps {
  content?: string | null;
  fallback?: string;
  className?: string;
}

const PROSE_CLASSES =
  "[&_p]:mb-3 [&_p:last-child]:mb-0 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-[#00462C] [&_h1]:mt-5 [&_h1]:mb-3 [&_h1_p]:font-normal [&_h1_span]:font-normal [&_h1_ul]:font-normal [&_h1_li]:font-normal [&_h1_div]:font-normal [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#00462C] [&_h2]:mt-5 [&_h2]:mb-2.5 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-[#00462C] [&_h3]:mt-4 [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-3 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-3 [&_ol]:space-y-1 [&_li]:leading-relaxed [&_a]:text-[#00462C] [&_a]:underline [&_a:hover]:text-[#0b5a3b] [&_blockquote]:border-l-4 [&_blockquote]:border-[#D4A853] [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600 [&_blockquote]:my-3 [&_strong]:font-semibold [&_b]:font-semibold [&_em]:italic [&_code]:bg-gray-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_hr]:my-4 [&_hr]:border-gray-200 [&_img]:max-w-full [&_img]:rounded-lg [&_img]:my-3 [&_table]:w-full [&_table]:border-collapse [&_table]:my-4 [&_table]:text-sm [&_th]:border [&_th]:border-gray-300 [&_th]:bg-[#F3F7F5] [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_td]:border [&_td]:border-gray-300 [&_td]:px-3 [&_td]:py-2 [&_td]:text-left";

export default function RichTextContent({
  content,
  fallback = "",
  className = "text-sm text-gray-700 leading-relaxed",
}: RichTextContentProps) {
  const raw = String(content ?? "").trim();
  if (!raw) {
    return fallback ? <p className={className}>{fallback}</p> : null;
  }

  if (!isHtmlContent(raw)) {
    return <div className={`${className} whitespace-pre-line`}>{raw}</div>;
  }

  const safeHtml = sanitizeHtml(raw);
  return (
    <div
      className={`${className} ${PROSE_CLASSES}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
