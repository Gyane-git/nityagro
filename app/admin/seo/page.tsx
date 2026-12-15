"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Code2, Eye, Globe2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";

type SeoStatus = "published" | "draft" | "archived";
type SeoTab = "general" | "robots" | "analysis" | "schema" | "social";

type SeoPage = {
  id: string | null;
  path: string;
  title: string;
  defaultTitle: string;
  pageType: string;
  status: SeoStatus;
  updatedAt: string | null;
  isOverride: boolean;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  keywords: string;
  canonicalUrl: string;
  noIndex: boolean;
  noFollow: boolean;
  openGraphTitle: string;
  openGraphDescription: string;
  openGraphImage: string;
  twitterCard: string;
  schemaJson: string;
};

const emptyPage = (): SeoPage => ({
  id: null,
  path: "",
  title: "New SEO page",
  defaultTitle: "New SEO page",
  pageType: "website",
  status: "draft",
  updatedAt: null,
  isOverride: false,
  seoTitle: "",
  seoDescription: "",
  focusKeyword: "",
  keywords: "",
  canonicalUrl: "",
  noIndex: false,
  noFollow: false,
  openGraphTitle: "",
  openGraphDescription: "",
  openGraphImage: "",
  twitterCard: "summary_large_image",
  schemaJson: "",
});

function adminHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const raw = localStorage.getItem("admin_auth") || localStorage.getItem("admin_token") || sessionStorage.getItem("admin_token");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    const token = parsed?.token || parsed?.accessToken || parsed?.jwt;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return { Authorization: `Bearer ${raw}` };
  }
}

function countChars(value: string) {
  return value.trim().length;
}

function statusStyle(status: SeoStatus) {
  if (status === "published") return "bg-emerald-100 text-emerald-800";
  if (status === "archived") return "bg-slate-200 text-slate-700";
  return "bg-amber-100 text-amber-800";
}

function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="block text-sm font-semibold text-slate-700">{label}</span>
      {children}
      {help ? <span className="block text-xs text-slate-500">{help}</span> : null}
    </label>
  );
}

const inputClass = "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";

export default function SeoManagerPage() {
  const [pages, setPages] = useState<SeoPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | SeoStatus>("all");
  const [editor, setEditor] = useState<SeoPage | null>(null);
  const [activeTab, setActiveTab] = useState<SeoTab>("general");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");

  const fetchPages = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/seo", { cache: "no-store", headers: adminHeaders() });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.message || "Could not load SEO pages");
      setPages(payload?.data || []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load SEO pages");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Fetching is an external synchronization; fetchPages updates state when the request settles.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchPages();
  }, [fetchPages]);

  const counts = useMemo(() => ({
    all: pages.length,
    published: pages.filter((page) => page.status === "published").length,
    draft: pages.filter((page) => page.status === "draft").length,
    archived: pages.filter((page) => page.status === "archived").length,
    overrides: pages.filter((page) => page.isOverride).length,
    needsTitle: pages.filter((page) => !page.seoTitle.trim()).length,
  }), [pages]);

  const filteredPages = useMemo(() => pages.filter((page) => {
    const matchesStatus = filter === "all" || page.status === filter;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || `${page.path} ${page.title} ${page.pageType}`.toLowerCase().includes(term);
    return matchesStatus && matchesSearch;
  }), [pages, filter, search]);

  const updateEditor = <K extends keyof SeoPage>(key: K, value: SeoPage[K]) => {
    setEditor((current) => current ? { ...current, [key]: value } : current);
  };

  const openEditor = (page?: SeoPage) => {
    setEditor(page ? { ...page } : emptyPage());
    setActiveTab("general");
    setPreviewDevice("desktop");
  };

  const savePage = async () => {
    if (!editor) return;
    setSaving(true);
    try {
      const response = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...adminHeaders() },
        body: JSON.stringify(editor),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.message || "Could not save SEO settings");
      toast.success(editor.status === "published" ? "SEO page published" : "SEO settings saved");
      setEditor(null);
      await fetchPages();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save SEO settings");
    } finally {
      setSaving(false);
    }
  };

  const removeOverride = async (page: SeoPage) => {
    if (!page.isOverride || !window.confirm(`Remove the SEO override for ${page.path}? The default page SEO will be used.`)) return;
    try {
      const response = await fetch(`/api/admin/seo?path=${encodeURIComponent(page.path)}`, {
        method: "DELETE",
        headers: adminHeaders(),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.message || "Could not remove SEO override");
      toast.success("SEO override removed");
      await fetchPages();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove SEO override");
    }
  };

  const titleCount = countChars(editor?.seoTitle || "");
  const descriptionCount = countChars(editor?.seoDescription || "");
  const focus = editor?.focusKeyword.trim().toLowerCase() || "";
  const schemaValid = !editor?.schemaJson.trim() || (() => {
    try {
      const value = JSON.parse(editor.schemaJson);
      return Boolean(value && typeof value === "object" && !Array.isArray(value));
    } catch {
      return false;
    }
  })();
  const analysis = [
    { label: "SEO title length", value: `${titleCount}/60`, ok: titleCount >= 30 && titleCount <= 60 },
    { label: "Meta description length", value: `${descriptionCount}/160`, ok: descriptionCount >= 120 && descriptionCount <= 160 },
    { label: "Focus keyword", value: focus ? "Added" : "Missing", ok: Boolean(focus) },
    { label: "Keyword in title", value: focus && editor?.seoTitle.toLowerCase().includes(focus) ? "Found" : "Not found", ok: Boolean(focus && editor?.seoTitle.toLowerCase().includes(focus)) },
    { label: "Keyword in description", value: focus && editor?.seoDescription.toLowerCase().includes(focus) ? "Found" : "Not found", ok: Boolean(focus && editor?.seoDescription.toLowerCase().includes(focus)) },
    { label: "Structured data", value: !editor?.schemaJson.trim() ? "Not added" : schemaValid ? "Valid JSON" : "Invalid JSON", ok: schemaValid },
  ];

  const tabs: { id: SeoTab; label: string; icon: typeof Globe2 }[] = [
    { id: "general", label: "General", icon: Globe2 },
    { id: "robots", label: "Robots", icon: Search },
    { id: "analysis", label: "Analysis", icon: Eye },
    { id: "schema", label: "Schema", icon: Code2 },
    { id: "social", label: "Social", icon: Globe2 },
  ];

  return (
    <main className="min-h-screen bg-[#f0f9fa] p-4 text-slate-800 sm:p-7">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 rounded-2xl bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-700">Nityagro Admin</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">SEO Manager</h1>
            <p className="mt-1 text-sm text-slate-500">Manage search previews, indexing, structured data, and social sharing for site pages.</p>
          </div>
          <button type="button" onClick={() => openEditor()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#05688f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#045675]">
            <Plus size={17} /> Add URL override
          </button>
        </header>

        <section className="rounded-2xl border border-sky-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="font-semibold text-slate-900">Custom MCP connection</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">ChatGPT can connect in no-auth read-only mode and see published SEO metadata. Other MCP clients can use the protected Bearer-key mode; write tools require that mode plus explicit server configuration.</p>
            </div>
            <span className="shrink-0 text-xs font-medium text-slate-500">Streamable HTTP · Bearer key</span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">MCP endpoint</p>
              <code className="mt-1 block break-all text-sm text-slate-800">https://nityagro.com/api/mcp/seo</code>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Authentication modes</p>
              <code className="mt-1 block text-sm text-slate-800">ChatGPT: no auth (read-only) · Other clients: Bearer key</code>
            </div>
          </div>
          <details className="mt-4 text-sm text-slate-600">
            <summary className="cursor-pointer font-semibold text-sky-800">Admin setup instructions</summary>
            <ol className="mt-2 list-inside list-decimal space-y-1 leading-6">
              <li>For ChatGPT, set <code>SEO_MCP_AUTH_MODE=none</code> and keep <code>SEO_MCP_WRITE_ENABLED=false</code>. This exposes published page SEO details as read-only data.</li>
              <li>For a trusted MCP client that supports Bearer credentials, set <code>SEO_MCP_API_KEY</code>. Enable <code>SEO_MCP_WRITE_ENABLED=true</code> only when it should update settings.</li>
              <li>Restart the server, then configure the MCP client with the endpoint above and the matching authentication mode.</li>
            </ol>
            <p className="mt-2">ChatGPT custom MCP connections do not accept a fixed API key or Bearer token. Keep keys on the server and trusted clients only; never paste them into page metadata or browser code.</p>
          </details>
        </section>

        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Content pages", counts.all, "text-slate-800"],
            ["SEO overrides", counts.overrides, "text-emerald-600"],
            ["Draft pages", counts.draft, "text-amber-600"],
            ["Pages needing SEO title", counts.needsTitle, "text-rose-500"],
          ].map(([label, value, color]) => (
            <div key={String(label)} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
              <p className="text-sm text-slate-500">{label}</p>
              <p className={`mt-1 text-3xl font-semibold ${color}`}>{value}</p>
            </div>
          ))}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5 sm:p-6">
            <div className="flex flex-wrap gap-2">
              {(["all", "published", "draft", "archived"] as const).map((status) => (
                <button key={status} type="button" onClick={() => setFilter(status)} className={`rounded-full border px-4 py-2 text-sm font-semibold capitalize ${filter === status ? "border-[#05688f] bg-[#05688f] text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
                  {status === "all" ? "All" : status} {counts[status]}
                </button>
              ))}
            </div>
            <div className="relative mt-5">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by title, URL, or page type" className={`${inputClass} pl-11`} />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-[#edf8fb] text-xs uppercase tracking-wide text-slate-600">
                <tr><th className="px-5 py-4">Title</th><th className="px-5 py-4">Path</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Updated</th><th className="px-5 py-4 text-right">Actions</th></tr>
              </thead>
              <tbody>
                {loading ? <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-500">Loading SEO pages…</td></tr>
                  : filteredPages.length === 0 ? <tr><td colSpan={5} className="px-5 py-10 text-center text-slate-500">No pages match your search.</td></tr>
                    : filteredPages.map((page, index) => (
                      <tr key={page.path} className={`border-t border-slate-200 ${index % 2 ? "bg-[#f2fafc]" : "bg-white"}`}>
                        <td className="px-5 py-4 font-semibold text-slate-800">{page.title}</td>
                        <td className="px-5 py-4 font-mono text-slate-600">{page.path}</td>
                        <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(page.status)}`}>{page.status}</span>{page.isOverride && <span className="ml-2 text-xs text-emerald-700">override</span>}</td>
                        <td className="px-5 py-4 text-slate-500">{page.updatedAt ? new Date(page.updatedAt).toLocaleDateString() : "Default"}</td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button type="button" title="Edit SEO" onClick={() => openEditor(page)} className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50"><Pencil size={18} /></button>
                            <button type="button" title="Preview page" onClick={() => window.open(page.path, "_blank", "noopener,noreferrer")} className="rounded-lg p-2 text-sky-700 hover:bg-sky-50"><Eye size={18} /></button>
                            {page.isOverride && <button type="button" title="Remove override" onClick={() => void removeOverride(page)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><Trash2 size={18} /></button>}
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-1 border-t border-slate-200 px-5 py-4 text-xs text-slate-500 sm:flex-row sm:justify-between">
            <span>{counts.overrides} saved SEO overrides</span>
            <span>Draft and archived routes receive noindex and nofollow automatically.</span>
          </div>
        </section>
      </div>

      {editor && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-2 sm:p-5" onClick={() => !saving && setEditor(null)}>
          <section className="flex max-h-[96vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-7">
              <div><h2 className="text-lg font-bold text-[#05688f]">Edit SEO Settings</h2><p className="text-xs text-slate-500">Page-level search and sharing settings</p></div>
              <button type="button" onClick={() => !saving && setEditor(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Close"><X /></button>
            </header>

            <div className="overflow-y-auto p-5 sm:p-7">
              <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
                <Field label="Page URL (required)" help="Enter an existing public route, for example /products/224.">
                  <input className={inputClass} value={editor.path} onChange={(event) => updateEditor("path", event.target.value)} placeholder="/products/224" />
                </Field>
                <Field label="Page type">
                  <select className={inputClass} value={editor.pageType} onChange={(event) => updateEditor("pageType", event.target.value)}>
                    {["website", "product", "category", "article", "faq", "policy"].map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                </Field>
              </div>

              <div className={`my-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 ${previewDevice === "mobile" ? "max-w-sm" : "w-full"}`}>
                <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-semibold text-[#05688f]">Search preview</h3><div className="flex gap-1">{(["desktop", "mobile"] as const).map((device) => <button key={device} type="button" onClick={() => setPreviewDevice(device)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${previewDevice === device ? "bg-sky-100 text-sky-800" : "text-slate-500"}`}>{device}</button>)}</div></div>
                <p className="truncate text-xs text-slate-500">nityagro.com › {editor.path === "/" ? "" : editor.path.replace(/^\//, "").replaceAll("/", " › ")}</p>
                <h3 className="mt-1 line-clamp-2 text-lg leading-6 text-[#08699a]">{editor.seoTitle || editor.defaultTitle || "Page title"}</h3>
                <p className="mt-1 line-clamp-2 text-sm leading-5 text-slate-600">{editor.seoDescription || "Your page description will appear in search previews."}</p>
              </div>

              <nav className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200">
                {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => setActiveTab(id)} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold ${activeTab === id ? "border-[#05688f] text-[#05688f]" : "border-transparent text-slate-500 hover:text-slate-800"}`}><Icon size={16} />{label}</button>)}
              </nav>

              {activeTab === "general" && (
                <div className="space-y-5">
                  <Field label="Focus keyword" help="Used for the basic on-page checks in the Analysis tab."><input className={inputClass} value={editor.focusKeyword} onChange={(event) => updateEditor("focusKeyword", event.target.value)} placeholder="e.g. natural mustard oil Nepal" /></Field>
                  <Field label="Keywords (legacy)" help="Optional comma-separated keywords; modern search engines may ignore this field."><input className={inputClass} value={editor.keywords} onChange={(event) => updateEditor("keywords", event.target.value)} placeholder="natural mustard oil, cold pressed oil" /></Field>
                  <Field label="SEO title" help={`${titleCount}/60 characters`}><input maxLength={255} className={inputClass} value={editor.seoTitle} onChange={(event) => updateEditor("seoTitle", event.target.value)} placeholder={editor.defaultTitle || "Page title"} /></Field>
                  <Field label="SEO description" help={`${descriptionCount}/160 characters`}><textarea maxLength={2000} rows={4} className={inputClass} value={editor.seoDescription} onChange={(event) => updateEditor("seoDescription", event.target.value)} placeholder="Write a useful, accurate summary of this page." /></Field>
                  <Field label="Canonical URL" help="Leave blank to use the current page URL. Use a full URL or a site path."><input className={inputClass} value={editor.canonicalUrl} onChange={(event) => updateEditor("canonicalUrl", event.target.value)} placeholder="https://nityagro.com/products/224" /></Field>
                  <Field label="Page status">
                    <select className={inputClass} value={editor.status} onChange={(event) => updateEditor("status", event.target.value as SeoStatus)}>
                      <option value="draft">Draft (noindex)</option><option value="published">Published</option><option value="archived">Archived (noindex)</option>
                    </select>
                  </Field>
                </div>
              )}

              {activeTab === "robots" && (
                <div className="grid gap-5 md:grid-cols-2">
                  <Field label="Index directive" help="Draft and archived pages are always noindex."><select className={inputClass} disabled={editor.status !== "published"} value={editor.noIndex ? "noindex" : "index"} onChange={(event) => updateEditor("noIndex", event.target.value === "noindex")}><option value="index">Index</option><option value="noindex">No index</option></select></Field>
                  <Field label="Follow directive"><select className={inputClass} disabled={editor.status !== "published"} value={editor.noFollow ? "nofollow" : "follow"} onChange={(event) => updateEditor("noFollow", event.target.value === "nofollow")}><option value="follow">Follow</option><option value="nofollow">No follow</option></select></Field>
                  <p className="md:col-span-2 rounded-xl bg-sky-50 p-4 text-sm leading-6 text-sky-900">Robots directives are emitted as page metadata. The site-wide robots.txt blocks private application areas such as admin, account, and checkout.</p>
                </div>
              )}

              {activeTab === "analysis" && (
                <div className="space-y-3">
                  <p className="mb-4 text-sm text-slate-600">Basic content checks help the team review titles, descriptions, and keyword placement. They are guidance, not a search ranking score.</p>
                  {analysis.map((item) => <div key={item.label} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3"><span className="text-sm font-medium text-slate-700">{item.label}</span><span className={`text-sm font-semibold ${item.ok ? "text-emerald-700" : "text-amber-700"}`}>{item.value}</span></div>)}
                </div>
              )}

              {activeTab === "schema" && (
                <div className="space-y-4">
                  <Field label="JSON-LD structured data" help="Enter one valid JSON-LD object. It is added only while this page is published.">
                    <textarea rows={14} spellCheck={false} className={`${inputClass} font-mono text-xs leading-6`} value={editor.schemaJson} onChange={(event) => updateEditor("schemaJson", event.target.value)} placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "WebPage",\n  "name": "Page title",\n  "url": "https://nityagro.com/page-path"\n}'} />
                  </Field>
                  {editor.schemaJson.trim() && <p className={`text-sm font-semibold ${schemaValid ? "text-emerald-700" : "text-rose-600"}`}>{schemaValid ? "Valid JSON object" : "Invalid JSON — fix this before saving"}</p>}
                </div>
              )}

              {activeTab === "social" && (
                <div className="space-y-5">
                  <Field label="Open Graph title"><input className={inputClass} value={editor.openGraphTitle} onChange={(event) => updateEditor("openGraphTitle", event.target.value)} placeholder={editor.seoTitle || "Use SEO title"} /></Field>
                  <Field label="Open Graph description"><textarea rows={3} className={inputClass} value={editor.openGraphDescription} onChange={(event) => updateEditor("openGraphDescription", event.target.value)} placeholder={editor.seoDescription || "Use SEO description"} /></Field>
                  <Field label="Social preview image" help="Use a public image URL or a site-relative path."><input className={inputClass} value={editor.openGraphImage} onChange={(event) => updateEditor("openGraphImage", event.target.value)} placeholder="/uploads/seo/social-preview.jpg" /></Field>
                  <Field label="Twitter card"><select className={inputClass} value={editor.twitterCard} onChange={(event) => updateEditor("twitterCard", event.target.value)}><option value="summary_large_image">Large image</option><option value="summary">Summary</option></select></Field>
                </div>
              )}
            </div>

            <footer className="flex flex-col-reverse gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
              <button type="button" onClick={() => setEditor(null)} disabled={saving} className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100">Cancel</button>
              <button type="button" onClick={() => void savePage()} disabled={saving || !editor.path.trim() || !schemaValid} className="rounded-xl bg-[#05688f] px-6 py-3 text-sm font-semibold text-white hover:bg-[#045675] disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Saving…" : "Save SEO settings"}</button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}
