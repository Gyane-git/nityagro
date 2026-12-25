const HTML_TAG_REGEX = /<\/?[a-z][a-z0-9]*(?:\s[^>]*)?\/?>/i;

const DROP_CONTENT_TAGS = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "noscript",
  "template",
]);

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "blockquote",
  "pre",
  "code",
  "a",
  "hr",
  "img",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "span",
  "div",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

export function isHtmlContent(value: unknown): boolean {
  if (typeof value !== "string") return false;
  return HTML_TAG_REGEX.test(value);
}

export function isSafeUrl(rawUrl: string, allowRelative = true): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (allowRelative && (trimmed.startsWith("/") && !trimmed.startsWith("//") || trimmed.startsWith("#"))) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
  } catch {
    return false;
  }
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function sanitizeAttributes(tag: string, rawAttrs: string): string {
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  const attrs: Record<string, string> = {};
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    if (name.startsWith("on") || name === "style" || name === "srcdoc" || name === "formaction") {
      continue;
    }

    if (tag === "a") {
      if (name === "href" && isSafeUrl(val, true)) {
        attrs.href = val.trim();
      } else if (name === "title") {
        attrs.title = val.trim();
      } else if (name === "target" && (val === "_blank" || val === "_self")) {
        attrs.target = val;
      }
    } else if (tag === "img") {
      if (name === "src" && isSafeUrl(val, true)) {
        attrs.src = val.trim();
      } else if (name === "alt" || name === "title") {
        attrs[name] = val.trim();
      } else if ((name === "width" || name === "height") && /^\d{1,4}$/.test(val.trim())) {
        attrs[name] = val.trim();
      }
    } else if ((tag === "td" || tag === "th") && (name === "colspan" || name === "rowspan")) {
      if (/^\d{1,2}$/.test(val.trim())) {
        attrs[name] = val.trim();
      }
    }
  }

  if (tag === "a" && attrs.target === "_blank") {
    attrs.rel = "noopener noreferrer";
  }

  const parts = Object.entries(attrs).map(([key, value]) => `${key}="${escapeAttr(value)}"`);
  return parts.length ? ` ${parts.join(" ")}` : "";
}

export function sanitizeHtml(input: string): string {
  if (!input) return "";

  let cleaned = input.replace(/<!--[\s\S]*?-->/g, "");

  for (const tag of DROP_CONTENT_TAGS) {
    const blockRegex = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi");
    const selfRegex = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    cleaned = cleaned.replace(blockRegex, "").replace(selfRegex, "");
  }

  // Browsers can produce invalid structures such as
  // <h1><span><p>Body text</p></span></h1> from contenteditable paste/formatting.
  // Preserve the paragraphs, but do not let a heading wrapper bold an entire body section.
  cleaned = cleaned.replace(
    /<h1\b[^>]*>([\s\S]*?)<\/h1>/gi,
    (match, inner: string) =>
      /<(p|ul|ol|div|table|blockquote|pre|img)\b/i.test(inner) ? inner : match,
  );

  cleaned = cleaned.replace(
    /<(h1|h2|h3)\b[^>]*>\s*<span\b[^>]*>([\s\S]*?<p\b[^>]*>[\s\S]*?<\/p>[\s\S]*?)<\/span>\s*<\/\1>/gi,
    (_match, _tagName, inner) =>
      inner.replace(/<\/?span\b[^>]*>/gi, ""),
  );

  const tokens = cleaned.split(/(<\/?[a-zA-Z][a-zA-Z0-9]*(?:\s[^>]*)?\/?>)/g);
  const output: string[] = [];

  for (const token of tokens) {
    if (!token) continue;
    const tagMatch = token.match(/^<(\/?)([a-zA-Z][a-zA-Z0-9]*)([\s\S]*?)(\/?)>$/);
    if (!tagMatch) {
      output.push(token.replace(/</g, "&lt;").replace(/>/g, "&gt;"));
      continue;
    }

    const isClosing = tagMatch[1] === "/";
    const tagName = tagMatch[2].toLowerCase();
    const rawAttrs = tagMatch[3] || "";

    if (!ALLOWED_TAGS.has(tagName)) {
      continue;
    }

    if (isClosing) {
      if (!VOID_TAGS.has(tagName)) {
        output.push(`</${tagName}>`);
      }
      continue;
    }

    if (VOID_TAGS.has(tagName)) {
      const attrs = sanitizeAttributes(tagName, rawAttrs);
      if (tagName === "img" && !attrs.includes("src=")) {
        continue;
      }
      output.push(`<${tagName}${attrs} />`);
      continue;
    }

    const attrs = sanitizeAttributes(tagName, rawAttrs);
    output.push(`<${tagName}${attrs}>`);
  }

  return output.join("");
}

export function stripHtmlToText(value: unknown): string {
  const raw = String(value ?? "");
  if (!raw) return "";
  return raw
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function sanitizeRichOrPlainInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isHtmlContent(trimmed) ? sanitizeHtml(trimmed).trim() || null : trimmed;
}
