"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Image as ImageIcon, Loader2, Save, Table2, Upload, X } from "lucide-react";
import toast from "react-hot-toast";
import RichTextEditor from "@/components/admin/RichTextEditor";
import SeoEditorPanel, { type SeoFormValues } from "@/components/admin/SeoEditorPanel";
import { getAdminAuthHeaders } from "@/lib/adminHeaders";
import { slugify } from "@/lib/seoHelpers";

export type BlogPostFormState = {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  coverImageAlt: string;
  category: string;
  tags: string;
  authorName: string;
  status: "draft" | "published" | "archived";
  publishedAt: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  canonicalUrl: string;
  openGraphTitle: string;
  openGraphDescription: string;
  openGraphImage: string;
  noIndex: boolean;
  noFollow: boolean;
  schemaJson: string;
};

function escapeTableCell(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' ) {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell.trim());
      if (row.some((value) => value !== "")) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some((value) => value !== "")) rows.push(row);
  return rows;
}

function normalizeTableRows(rows: string[][]): string[][] {
  const normalized = rows
    .slice(0, 200)
    .map((row) => row.slice(0, 30).map((cell) => String(cell ?? "").trim()));
  let maxColumns = 0;
  normalized.forEach((row) => {
    maxColumns = Math.max(maxColumns, row.length);
  });
  while (normalized.length > 0 && normalized[normalized.length - 1].every((cell) => cell === "")) {
    normalized.pop();
  }
  return normalized.map((row) => {
    const result = [...row];
    while (result.length < maxColumns) result.push("");
    return result;
  });
}

function tableToHtml(rows: string[][], firstRowIsHeader: boolean): string {
  if (!rows.length) return "";
  const headerRows = firstRowIsHeader ? rows.slice(0, 1) : [];
  const bodyRows = firstRowIsHeader ? rows.slice(1) : rows;
  const buildRow = (row: string[], header: boolean) =>
    `  <tr>${row.map((cell) => `<${header ? "th" : "td"}>${escapeTableCell(cell)}</${header ? "th" : "td"}>`).join("")}</tr>`;

  return [
    "<table>",
    headerRows.length ? "  <thead>" : "",
    ...headerRows.map((row) => buildRow(row, true)),
    headerRows.length ? "  </thead>" : "",
    bodyRows.length ? "  <tbody>" : "",
    ...bodyRows.map((row) => buildRow(row, false)),
    bodyRows.length ? "  </tbody>" : "",
    "</table>",
  ].filter(Boolean).join("\n");
}

const EMPTY_STATE: BlogPostFormState = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  coverImage: "",
  coverImageAlt: "",
  category: "",
  tags: "",
  authorName: "Nityagro Editorial Team",
  status: "draft",
  publishedAt: "",
  seoTitle: "",
  seoDescription: "",
  focusKeyword: "",
  canonicalUrl: "",
  openGraphTitle: "",
  openGraphDescription: "",
  openGraphImage: "",
  noIndex: false,
  noFollow: false,
  schemaJson: "",
};

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function BlogPostForm({ postId }: { postId?: string }) {
  const router = useRouter();
  const isEdit = Boolean(postId);

  const [form, setForm] = useState<BlogPostFormState>(EMPTY_STATE);
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverFileName, setCoverFileName] = useState("");
  const [uploadingTable, setUploadingTable] = useState(false);
  const [tableFileName, setTableFileName] = useState("");
  const [tableRows, setTableRows] = useState<string[][]>([]);
  const [tableFirstRowHeader, setTableFirstRowHeader] = useState(true);

  useEffect(() => {
    if (!postId) return;
    let active = true;

    const loadPost = async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/blog/${postId}`, {
          cache: "no-store",
          credentials: "include",
          headers: getAdminAuthHeaders(),
        });
        const payload = await res.json();
        if (!res.ok || !payload?.success || !payload?.data) {
          throw new Error(payload?.message || "Failed to load blog post");
        }
        if (!active) return;
        const post = payload.data;
        setForm({
          title: post.title || "",
          slug: post.slug || "",
          excerpt: post.excerpt || "",
          content: post.content || "",
          coverImage: post.coverImage || "",
          coverImageAlt: post.coverImageAlt || "",
          category: post.category || "",
          tags: post.tags || "",
          authorName: post.authorName || "",
          status: post.status === "published" || post.status === "archived" ? post.status : "draft",
          publishedAt: toDateTimeLocal(post.publishedAt),
          seoTitle: post.seoTitle || "",
          seoDescription: post.seoDescription || "",
          focusKeyword: post.focusKeyword || "",
          canonicalUrl: post.canonicalUrl || "",
          openGraphTitle: post.openGraphTitle || "",
          openGraphDescription: post.openGraphDescription || "",
          openGraphImage: post.openGraphImage || "",
          noIndex: Boolean(post.noIndex),
          noFollow: Boolean(post.noFollow),
          schemaJson: post.schemaJson || "",
        });
        setCoverFileName(post.coverImage ? post.coverImage.split("/").pop() || "Current cover image" : "");
        setSlugTouched(true);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to load blog post");
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadPost();
    return () => {
      active = false;
    };
  }, [postId]);

  const updateField = <K extends keyof BlogPostFormState>(key: K, value: BlogPostFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleTitleChange = (value: string) => {
    setForm((prev) => ({
      ...prev,
      title: value,
      ...(slugTouched ? {} : { slug: slugify(value) }),
    }));
  };

  const handleSeoChange = <K extends keyof SeoFormValues>(key: K, value: SeoFormValues[K]) => {
    if (key === "slug") {
      setSlugTouched(true);
    }
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleCoverUpload = async (file: File | null) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast.error("Please choose a JPG, PNG, WEBP, or GIF image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Cover image must be 5MB or smaller.");
      return;
    }

    setCoverFileName(file.name);
    setUploadingCover(true);
    const toastId = toast.loading("Uploading cover image...");
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/admin/blog/upload", {
        method: "POST",
        credentials: "include",
        headers: getAdminAuthHeaders(),
        body: fd,
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success || !payload?.url) {
        throw new Error(payload?.message || "Cover image upload failed");
      }
      updateField("coverImage", payload.url);
      toast.success("Cover image uploaded", { id: toastId });
    } catch (err) {
      setCoverFileName("");
      toast.error(err instanceof Error ? err.message : "Upload failed", { id: toastId });
    } finally {
      setUploadingCover(false);
    }
  };

  const removeCoverImage = () => {
    updateField("coverImage", "");
    setCoverFileName("");
  };

  const handleTableUpload = async (file: File | null) => {
    if (!file) return;
    const name = file.name.toLowerCase();
    if (!name.endsWith(".csv") && !name.endsWith(".xlsx")) {
      toast.error("Please choose a CSV or XLSX file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Table file must be 10MB or smaller.");
      return;
    }

    setUploadingTable(true);
    setTableFileName(file.name);
    setTableRows([]);
    try {
      let rows: string[][] = [];
      if (name.endsWith(".csv")) {
        rows = parseCsv(await file.text());
      } else {
        const ExcelJS = await import("exceljs");
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(await file.arrayBuffer());
        const worksheet = workbook.worksheets[0];
        if (!worksheet) throw new Error("The workbook does not contain a worksheet.");
        rows = Array.from({ length: Math.min(worksheet.rowCount, 200) }, (_, rowIndex) => {
          const row = worksheet.getRow(rowIndex + 1);
          return Array.from({ length: Math.min(worksheet.columnCount, 30) }, (_, columnIndex) =>
            String(row.getCell(columnIndex + 1).text ?? ""),
          );
        });
      }
      rows = normalizeTableRows(rows);
      if (!rows.length) throw new Error("No table data was found in this file.");
      setTableRows(rows);
      toast.success("Table uploaded and ready to insert");
    } catch (err) {
      setTableFileName("");
      toast.error(err instanceof Error ? err.message : "Table upload failed");
    } finally {
      setUploadingTable(false);
    }
  };

  const insertUploadedTable = () => {
    if (!tableRows.length) return;
    const html = tableToHtml(tableRows, tableFirstRowHeader);
    const separator = form.content.trim() ? "\n" : "";
    updateField("content", `${form.content}${separator}${html}\n`);
    toast.success("Table inserted into article");
  };

  const clearUploadedTable = () => {
    setTableFileName("");
    setTableRows([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.title.trim().length < 3) {
      toast.error("Title must be at least 3 characters.");
      return;
    }
    if (form.content.trim().length < 5) {
      toast.error("Blog content is required.");
      return;
    }

    setSaving(true);
    const toastId = toast.loading(isEdit ? "Updating blog post..." : "Creating blog post...");
    try {
      const res = await fetch(isEdit ? `/api/admin/blog/${postId}` : "/api/admin/blog", {
        method: isEdit ? "PUT" : "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          ...form,
          publishedAt: form.publishedAt ? new Date(form.publishedAt).toISOString() : "",
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to save blog post");
      }
      toast.success(payload.message || "Blog post saved", { id: toastId });
      router.push("/admin/blog");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save blog post", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-gray-900 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none bg-white placeholder-gray-400";
  const labelClass = "block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide";

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-gray-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        Loading blog post...
      </div>
    );
  }

  const effectiveSlug = form.slug.trim() || slugify(form.title) || "new-post";

  return (
    <form onSubmit={handleSubmit} className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/blog"
            className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
            title="Back to all posts"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              {isEdit ? "Edit Blog Post" : "Create New Blog Post"}
            </h1>
            <p className="text-xs text-gray-500">
              URL: <span className="font-mono">/blog/{effectiveSlug}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isEdit && form.status === "published" && form.slug ? (
            <Link
              href={`/blog/${form.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              View Live
            </Link>
          ) : null}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#00462C] text-white text-sm font-semibold hover:bg-[#0b5a3b] disabled:opacity-60 transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : isEdit ? "Update Post" : "Save Post"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
            <div>
              <label className={labelClass}>Post Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. Health Benefits of Wood-Pressed Mustard Oil"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Excerpt / Summary</label>
              <textarea
                rows={3}
                value={form.excerpt}
                onChange={(e) => updateField("excerpt", e.target.value)}
                placeholder="Brief summary shown on the blog listing page and social previews..."
                className={inputClass}
              />
            </div>

            <RichTextEditor
              label="Article Content *"
              value={form.content}
              onChange={(val) => updateField("content", val)}
              rows={14}
              placeholder="Write your blog article here..."
              helpText="Use headings (H2/H3), lists, quotes, and internal links to Nityagro products."
            />

            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                    <Table2 className="w-4 h-4 text-emerald-700" />
                    Upload a Table
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Upload CSV or XLSX data and insert it as an article table.
                  </p>
                </div>
                {tableFileName ? (
                  <button
                    type="button"
                    onClick={clearUploadedTable}
                    className="text-xs font-semibold text-gray-500 hover:text-red-600"
                  >
                    Clear
                  </button>
                ) : null}
              </div>

              <label className="cursor-pointer flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-gray-300 bg-white px-4 py-3 text-xs font-semibold text-gray-600 hover:border-emerald-600 hover:text-emerald-700">
                <Upload className="w-4 h-4" />
                {uploadingTable ? "Reading table..." : tableFileName || "Choose CSV or XLSX"}
                <input
                  type="file"
                  accept=".csv,.xlsx,text/csv"
                  disabled={uploadingTable}
                  className="hidden"
                  onChange={(e) => {
                    void handleTableUpload(e.target.files?.[0] || null);
                    e.target.value = "";
                  }}
                />
              </label>

              {tableRows.length ? (
                <div className="space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700">
                    <input
                      type="checkbox"
                      checked={tableFirstRowHeader}
                      onChange={(e) => setTableFirstRowHeader(e.target.checked)}
                      className="rounded border-gray-300 text-emerald-700 focus:ring-emerald-500"
                    />
                    Use first row as table header
                  </label>

                  <div className="max-h-48 overflow-auto rounded-lg border border-gray-200 bg-white">
                    <table className="w-full border-collapse text-xs">
                      <tbody>
                        {tableRows.slice(0, 6).map((row, rowIndex) => (
                          <tr key={rowIndex} className={rowIndex === 0 && tableFirstRowHeader ? "bg-emerald-50 font-semibold" : ""}>
                            {row.map((cell, cellIndex) => (
                              <td key={cellIndex} className="border border-gray-200 px-2 py-1.5 text-left whitespace-nowrap">
                                {cell || "—"}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] text-gray-500">
                      {tableRows.length} rows · up to 30 columns
                    </p>
                    <button
                      type="button"
                      onClick={insertUploadedTable}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      Insert Table
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-gray-900">SEO, Open Graph & Structured Data</h2>
            <SeoEditorPanel
              values={{
                seoTitle: form.seoTitle,
                seoDescription: form.seoDescription,
                focusKeyword: form.focusKeyword,
                canonicalUrl: form.canonicalUrl,
                slug: form.slug,
                openGraphTitle: form.openGraphTitle,
                openGraphDescription: form.openGraphDescription,
                openGraphImage: form.openGraphImage,
                noIndex: form.noIndex,
                noFollow: form.noFollow,
                schemaJson: form.schemaJson,
              }}
              onChange={handleSeoChange}
              defaultTitle={form.title || "Nityagro Blog"}
              defaultDescription={form.excerpt || form.content}
              previewPath={`/blog/${effectiveSlug}`}
              bodyContent={form.content}
              showSlug
              slugHelp="Unique URL slug under /blog/<slug>."
              showCanonical
              showOpenGraph
              showRobots
              showSchema
              altTextChecks={[
                { label: "Cover image alt text", filled: Boolean(form.coverImageAlt.trim()) },
              ]}
            />
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Publishing</h2>
            <div>
              <label className={labelClass}>Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  updateField("status", e.target.value as BlogPostFormState["status"])
                }
                className={inputClass}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Published Date & Time</label>
              <input
                type="datetime-local"
                value={form.publishedAt}
                onChange={(e) => updateField("publishedAt", e.target.value)}
                className={inputClass}
              />
              <p className="text-[11px] text-gray-400 mt-1">
                Auto-set when publishing if left blank.
              </p>
            </div>

            <div>
              <label className={labelClass}>Author Name</label>
              <input
                type="text"
                value={form.authorName}
                onChange={(e) => updateField("authorName", e.target.value)}
                placeholder="Nityagro Editorial Team"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
                placeholder="e.g. Wellness, Recipes, Sourcing"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Tags (comma-separated)</label>
              <input
                type="text"
                value={form.tags}
                onChange={(e) => updateField("tags", e.target.value)}
                placeholder="mustard oil, cold pressed, nepali food"
                className={inputClass}
              />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-gray-900">Cover Image</h2>

            {form.coverImage ? (
              <div className="relative overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.coverImage}
                  alt={form.coverImageAlt || form.title || "Cover preview"}
                  className="w-full h-44 object-cover"
                />
                <button
                  type="button"
                  onClick={removeCoverImage}
                  className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-gray-700 shadow hover:bg-white"
                  title="Remove cover image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="h-36 rounded-lg border-2 border-dashed border-gray-200 flex flex-col items-center justify-center text-gray-400 text-xs gap-1.5">
                <ImageIcon className="w-6 h-6" />
                <span>No cover image selected</span>
              </div>
            )}

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!uploadingCover) void handleCoverUpload(e.dataTransfer.files?.[0] || null);
              }}
              className="cursor-pointer inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <Upload className="w-4 h-4" />
              {uploadingCover
                ? "Uploading..."
                : coverFileName
                  ? "Choose a Different Image"
                  : "Choose / Upload Cover Image"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                disabled={uploadingCover}
                className="hidden"
                onChange={(e) => {
                  void handleCoverUpload(e.target.files?.[0] || null);
                  e.target.value = "";
                }}
              />
            </label>
            {coverFileName ? (
              <p className="truncate text-[11px] text-gray-500" title={coverFileName}>
                Selected: {coverFileName}
              </p>
            ) : null}

            <div>
              <label className={labelClass}>Cover Image URL</label>
              <input
                type="text"
                value={form.coverImage}
                onChange={(e) => updateField("coverImage", e.target.value)}
                placeholder="/uploads/blog/..."
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Cover Image Alt Text</label>
              <input
                type="text"
                value={form.coverImageAlt}
                onChange={(e) => updateField("coverImageAlt", e.target.value)}
                placeholder="Describe the cover image for SEO & accessibility"
                className={inputClass}
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
