"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  RemoveFormatting,
  Underline,
} from "lucide-react";
import { isHtmlContent, isSafeUrl, sanitizeHtml } from "@/lib/htmlSanitizer";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  label?: string;
  helpText?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function toEditableHtml(value: string): string {
  if (!value.trim()) return "";
  if (isHtmlContent(value)) return sanitizeHtml(value);
  return value
    .split(/\n{2,}/)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br />")}</p>`)
    .join("");
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Write content...",
  rows = 5,
  className = "",
  label,
  helpText,
}: RichTextEditorProps) {
  const [mode, setMode] = useState<"text" | "visual">(() =>
    isHtmlContent(value) ? "visual" : "text",
  );
  const visualRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (mode === "visual" && visualRef.current && !isFocusedRef.current) {
      const nextHtml = toEditableHtml(value);
      if (visualRef.current.innerHTML !== nextHtml) {
        visualRef.current.innerHTML = nextHtml;
      }
    }
  }, [mode, value]);

  const switchMode = (nextMode: "text" | "visual") => {
    if (nextMode === mode) return;
    if (nextMode === "visual" && visualRef.current) {
      visualRef.current.innerHTML = toEditableHtml(value);
    }
    setMode(nextMode);
  };

  const wrapSelectionInTextarea = (before: string, after: string, defaultText: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || defaultText;
    const nextValue = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(nextValue);
    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const applyFormat = (command: string, tagBefore: string, tagAfter: string, sample: string, commandArg?: string) => {
    if (mode === "text") {
      wrapSelectionInTextarea(tagBefore, tagAfter, sample);
      return;
    }
    if (!visualRef.current) return;
    visualRef.current.focus();
    document.execCommand(command, false, commandArg);
    onChange(sanitizeHtml(visualRef.current.innerHTML));
  };

  const handleLink = () => {
    const rawUrl = window.prompt("Enter link URL (https://... or /products/...)");
    if (!rawUrl) return;
    const url = rawUrl.trim();
    if (!isSafeUrl(url, true)) {
      window.alert("Please enter a valid http(s) URL or site path starting with /.");
      return;
    }
    if (mode === "text") {
      wrapSelectionInTextarea(`<a href="${url}">`, "</a>", "Link text");
    } else if (visualRef.current) {
      visualRef.current.focus();
      document.execCommand("createLink", false, url);
      onChange(sanitizeHtml(visualRef.current.innerHTML));
    }
  };

  const btnClass =
    "p-1.5 rounded-md text-gray-600 hover:bg-gray-200 hover:text-gray-900 transition-colors";

  return (
    <div className={`space-y-1.5 ${className}`}>
      {label ? (
        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide">
          {label}
        </label>
      ) : null}

      <div className="rounded-xl border border-gray-300 bg-white overflow-hidden focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-100">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-2.5 py-1.5">
          <div className="flex flex-wrap items-center gap-0.5">
            <button
              type="button"
              title="Bold"
              onClick={() => applyFormat("bold", "<strong>", "</strong>", "bold text")}
              className={btnClass}
            >
              <Bold className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Italic"
              onClick={() => applyFormat("italic", "<em>", "</em>", "italic text")}
              className={btnClass}
            >
              <Italic className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Underline"
              onClick={() => applyFormat("underline", "<u>", "</u>", "underlined text")}
              className={btnClass}
            >
              <Underline className="w-4 h-4" />
            </button>
            <span className="mx-1 h-4 w-px bg-gray-300" />
            <button
              type="button"
              title="Heading 2"
              onClick={() => applyFormat("formatBlock", "<h2>", "</h2>", "Heading", "H2")}
              className={btnClass}
            >
              <Heading2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Heading 3"
              onClick={() => applyFormat("formatBlock", "<h3>", "</h3>", "Subheading", "H3")}
              className={btnClass}
            >
              <Heading3 className="w-4 h-4" />
            </button>
            <span className="mx-1 h-4 w-px bg-gray-300" />
            <button
              type="button"
              title="Bullet list"
              onClick={() =>
                applyFormat("insertUnorderedList", "<ul>\n  <li>", "</li>\n</ul>", "List item")
              }
              className={btnClass}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Numbered list"
              onClick={() =>
                applyFormat("insertOrderedList", "<ol>\n  <li>", "</li>\n</ol>", "List item")
              }
              className={btnClass}
            >
              <ListOrdered className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Quote"
              onClick={() =>
                applyFormat("formatBlock", "<blockquote>", "</blockquote>", "Quote", "BLOCKQUOTE")
              }
              className={btnClass}
            >
              <Quote className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Insert link"
              onClick={handleLink}
              className={btnClass}
            >
              <Link2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              title="Clear formatting"
              onClick={() => {
                if (mode === "visual" && visualRef.current) {
                  visualRef.current.focus();
                  document.execCommand("removeFormat");
                  onChange(sanitizeHtml(visualRef.current.innerHTML));
                } else {
                  onChange(value.replace(/<[^>]+>/g, ""));
                }
              }}
              className={btnClass}
            >
              <RemoveFormatting className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center rounded-lg border border-gray-200 bg-white p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => switchMode("visual")}
              className={`rounded-md px-2 py-1 transition ${
                mode === "visual"
                  ? "bg-emerald-700 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Visual
            </button>
            <button
              type="button"
              onClick={() => switchMode("text")}
              className={`rounded-md px-2 py-1 transition ${
                mode === "text"
                  ? "bg-emerald-700 text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              Text / HTML
            </button>
          </div>
        </div>

        {mode === "visual" ? (
          <div
            ref={visualRef}
            contentEditable
            suppressContentEditableWarning
            onFocus={() => {
              isFocusedRef.current = true;
            }}
            onBlur={() => {
              isFocusedRef.current = false;
              if (visualRef.current) {
                onChange(sanitizeHtml(visualRef.current.innerHTML));
              }
            }}
            onInput={() => {
              if (visualRef.current) {
                onChange(sanitizeHtml(visualRef.current.innerHTML));
              }
            }}
            style={{ minHeight: `${Math.max(rows * 24, 120)}px` }}
            className="w-full px-3.5 py-2.5 text-sm text-gray-900 outline-none [&_p]:mb-2 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-emerald-700 [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-gray-300 [&_blockquote]:pl-3 [&_blockquote]:italic [&_table]:w-full [&_table]:border-collapse [&_table]:my-3 [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-50 [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-left [&_td]:border [&_td]:border-gray-300 [&_td]:px-2 [&_td]:py-1.5 [&_td]:text-left"
          />
        ) : (
          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={rows}
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 text-sm text-gray-900 outline-none resize-y bg-white placeholder-gray-400"
          />
        )}
      </div>

      {helpText ? <p className="text-xs text-gray-400">{helpText}</p> : null}
    </div>
  );
}
