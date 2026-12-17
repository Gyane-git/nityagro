"use client";

import { useState } from "react";
import { CheckCircle2, AlertCircle, Globe2, Share2, Code2, Eye } from "lucide-react";
import { stripHtmlToText } from "@/lib/htmlSanitizer";

export type SeoFormValues = {
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  canonicalUrl?: string;
  slug?: string;
  openGraphTitle?: string;
  openGraphDescription?: string;
  openGraphImage?: string;
  noIndex?: boolean;
  noFollow?: boolean;
  schemaJson?: string;
};

interface AltTextCheck {
  label: string;
  filled: boolean;
}

interface SeoEditorPanelProps {
  values: SeoFormValues;
  onChange: <K extends keyof SeoFormValues>(key: K, value: SeoFormValues[K]) => void;
  defaultTitle: string;
  defaultDescription?: string;
  previewPath: string;
  bodyContent?: string;
  showSlug?: boolean;
  slugHelp?: string;
  showCanonical?: boolean;
  showOpenGraph?: boolean;
  showRobots?: boolean;
  showSchema?: boolean;
  altTextChecks?: AltTextCheck[];
}

export default function SeoEditorPanel({
  values,
  onChange,
  defaultTitle,
  defaultDescription = "",
  previewPath,
  bodyContent = "",
  showSlug = false,
  slugHelp = "URL-friendly slug. Existing numeric/code URLs continue working.",
  showCanonical = true,
  showOpenGraph = true,
  showRobots = false,
  showSchema = false,
  altTextChecks = [],
}: SeoEditorPanelProps) {
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [activeTab, setActiveTab] = useState<"seo" | "social" | "checklist" | "schema">("seo");

  const seoTitle = values.seoTitle || "";
  const seoDescription = values.seoDescription || "";
  const focusKeyword = values.focusKeyword || "";
  const focus = focusKeyword.trim().toLowerCase();
  const titleCount = seoTitle.trim().length;
  const descriptionCount = seoDescription.trim().length;
  const plainBody = stripHtmlToText(bodyContent).toLowerCase();

  const schemaValid =
    !values.schemaJson?.trim() ||
    (() => {
      try {
        const parsed = JSON.parse(values.schemaJson);
        return Boolean(parsed && typeof parsed === "object" && !Array.isArray(parsed));
      } catch {
        return false;
      }
    })();

  const checks: Array<{ label: string; value: string; ok: boolean }> = [
    {
      label: "SEO title length (30–60 chars)",
      value: `${titleCount}/60`,
      ok: titleCount >= 30 && titleCount <= 60,
    },
    {
      label: "Meta description length (120–160 chars)",
      value: `${descriptionCount}/160`,
      ok: descriptionCount >= 120 && descriptionCount <= 160,
    },
    {
      label: "Focus keyword",
      value: focus ? "Added" : "Missing",
      ok: Boolean(focus),
    },
    {
      label: "Focus keyword in SEO title",
      value: focus && seoTitle.toLowerCase().includes(focus) ? "Found" : "Not found",
      ok: Boolean(focus && seoTitle.toLowerCase().includes(focus)),
    },
    {
      label: "Focus keyword in meta description",
      value: focus && seoDescription.toLowerCase().includes(focus) ? "Found" : "Not found",
      ok: Boolean(focus && seoDescription.toLowerCase().includes(focus)),
    },
    ...(bodyContent
      ? [
          {
            label: "Focus keyword in content",
            value: focus && plainBody.includes(focus) ? "Found" : "Not found",
            ok: Boolean(focus && plainBody.includes(focus)),
          },
        ]
      : []),
    ...altTextChecks.map((check) => ({
      label: check.label,
      value: check.filled ? "Added" : "Missing",
      ok: check.filled,
    })),
    ...(showSchema
      ? [
          {
            label: "Custom JSON-LD schema",
            value: !values.schemaJson?.trim()
              ? "Auto-generated"
              : schemaValid
                ? "Valid JSON"
                : "Invalid JSON",
            ok: schemaValid,
          },
        ]
      : []),
  ];

  const passedCount = checks.filter((c) => c.ok).length;

  const inputClass =
    "w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all bg-white placeholder-gray-400";
  const labelClass = "block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide";

  const tabs = [
    { id: "seo" as const, label: "Search & Meta", icon: Globe2 },
    ...(showOpenGraph ? [{ id: "social" as const, label: "Open Graph", icon: Share2 }] : []),
    { id: "checklist" as const, label: `SEO Checklist (${passedCount}/${checks.length})`, icon: Eye },
    ...(showSchema ? [{ id: "schema" as const, label: "Schema JSON-LD", icon: Code2 }] : []),
  ];

  const displayTitle = seoTitle.trim() || defaultTitle || "Page title";
  const displayDesc =
    seoDescription.trim() ||
    stripHtmlToText(defaultDescription).slice(0, 160) ||
    "Add a clear meta description so search engines and shoppers know what to expect.";
  const displayPath = (values.canonicalUrl?.trim() || previewPath || "/").replace(/^https?:\/\/[^/]+/i, "");

  return (
    <div className="space-y-4">
      {/* Search Preview */}
      <div
        className={`rounded-xl border border-slate-200 bg-slate-50 p-4 ${
          previewDevice === "mobile" ? "max-w-sm" : "w-full"
        }`}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Google Search Preview
          </span>
          <div className="flex gap-1">
            {(["desktop", "mobile"] as const).map((device) => (
              <button
                key={device}
                type="button"
                onClick={() => setPreviewDevice(device)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize ${
                  previewDevice === device
                    ? "bg-emerald-100 text-emerald-800"
                    : "text-slate-500 hover:bg-slate-200/60"
                }`}
              >
                {device}
              </button>
            ))}
          </div>
        </div>
        <p className="truncate text-xs text-slate-500">
          nityagro.com{displayPath === "/" ? "" : ` › ${displayPath.replace(/^\//, "").replaceAll("/", " › ")}`}
        </p>
        <p className="mt-1 line-clamp-2 text-base font-medium leading-snug text-[#1a0dab]">
          {displayTitle}
        </p>
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{displayDesc}</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-gray-200">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs font-semibold transition-colors ${
              activeTab === id
                ? "border-emerald-700 text-emerald-700"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === "seo" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Focus Keyword</label>
              <input
                type="text"
                value={focusKeyword}
                onChange={(e) => onChange("focusKeyword", e.target.value)}
                placeholder="e.g. cold pressed mustard oil"
                className={inputClass}
              />
            </div>

            {showSlug ? (
              <div>
                <label className={labelClass}>URL Slug</label>
                <input
                  type="text"
                  value={values.slug || ""}
                  onChange={(e) => onChange("slug", e.target.value)}
                  placeholder="e.g. yellow-mustard-oil"
                  className={inputClass}
                />
                <p className="text-[11px] text-gray-400 mt-1">{slugHelp}</p>
              </div>
            ) : null}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className={labelClass}>SEO Title</label>
              <span
                className={`text-[11px] font-medium ${
                  titleCount > 60 ? "text-amber-600" : "text-gray-400"
                }`}
              >
                {titleCount}/60 chars
              </span>
            </div>
            <input
              type="text"
              maxLength={255}
              value={seoTitle}
              onChange={(e) => onChange("seoTitle", e.target.value)}
              placeholder={defaultTitle || "Enter SEO title"}
              className={inputClass}
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className={labelClass}>SEO Meta Description</label>
              <span
                className={`text-[11px] font-medium ${
                  descriptionCount > 160 ? "text-amber-600" : "text-gray-400"
                }`}
              >
                {descriptionCount}/160 chars
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={2000}
              value={seoDescription}
              onChange={(e) => onChange("seoDescription", e.target.value)}
              placeholder="Write a concise, compelling summary for search engines..."
              className={inputClass}
            />
          </div>

          {showCanonical ? (
            <div>
              <label className={labelClass}>Canonical URL</label>
              <input
                type="text"
                value={values.canonicalUrl || ""}
                onChange={(e) => onChange("canonicalUrl", e.target.value)}
                placeholder={`https://nityagro.com${previewPath || "/"}`}
                className={inputClass}
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Leave blank to use the default page URL. Accepts https:// URL or relative /path.
              </p>
            </div>
          ) : null}

          {showRobots ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={Boolean(values.noIndex)}
                  onChange={(e) => onChange("noIndex", e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                Noindex (hide from search engines)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-gray-700">
                <input
                  type="checkbox"
                  checked={Boolean(values.noFollow)}
                  onChange={(e) => onChange("noFollow", e.target.checked)}
                  className="h-4 w-4 accent-emerald-700"
                />
                Nofollow
              </label>
            </div>
          ) : null}
        </div>
      )}

      {activeTab === "social" && showOpenGraph && (
        <div className="space-y-4">
          <div>
            <label className={labelClass}>Open Graph Title</label>
            <input
              type="text"
              maxLength={255}
              value={values.openGraphTitle || ""}
              onChange={(e) => onChange("openGraphTitle", e.target.value)}
              placeholder={seoTitle || defaultTitle || "Defaults to SEO title"}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Open Graph Description</label>
            <textarea
              rows={3}
              maxLength={2000}
              value={values.openGraphDescription || ""}
              onChange={(e) => onChange("openGraphDescription", e.target.value)}
              placeholder={seoDescription || "Defaults to SEO description"}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Open Graph Image URL</label>
            <input
              type="text"
              value={values.openGraphImage || ""}
              onChange={(e) => onChange("openGraphImage", e.target.value)}
              placeholder="/uploads/products/..."
              className={inputClass}
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Optional. Uses main product/cover image when left blank.
            </p>
          </div>
        </div>
      )}

      {activeTab === "checklist" && (
        <div className="space-y-2">
          {checks.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-xs"
            >
              <span className="flex items-center gap-2 font-medium text-gray-700">
                {item.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                {item.label}
              </span>
              <span
                className={`font-semibold ${
                  item.ok ? "text-emerald-700" : "text-amber-700"
                }`}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {activeTab === "schema" && showSchema && (
        <div className="space-y-2">
          <label className={labelClass}>Custom JSON-LD Override (Optional)</label>
          <textarea
            rows={8}
            spellCheck={false}
            value={values.schemaJson || ""}
            onChange={(e) => onChange("schemaJson", e.target.value)}
            placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "BlogPosting"\n}'}
            className={`${inputClass} font-mono text-xs`}
          />
          {values.schemaJson?.trim() ? (
            <p className={`text-xs font-semibold ${schemaValid ? "text-emerald-700" : "text-rose-600"}`}>
              {schemaValid ? "Valid JSON-LD object" : "Invalid JSON syntax"}
            </p>
          ) : (
            <p className="text-[11px] text-gray-400">
              Leave empty to use automatically generated structured data.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
