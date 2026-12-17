"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, FileText, Globe2, Loader2, Save } from "lucide-react";
import toast from "react-hot-toast";
import RichTextEditor from "@/components/admin/RichTextEditor";
import SeoEditorPanel from "@/components/admin/SeoEditorPanel";
import RichTextContent from "@/components/RichTextContent";
import { COMPANY_PAGE_DEFS } from "@/lib/companyInfo";
import { getAdminAuthHeaders } from "@/lib/adminHeaders";

const EMPTY_CONTENT = {
  companyInfo: "",
  companyDescription: "",
  companyMission: "",
  aboutContent: "",
  privacyPolicy: "",
  termConditions: "",
  returnPolicy: "",
  shippingPolicy: "",
};

function makeEmptySeo() {
  return COMPANY_PAGE_DEFS.map((def) => ({
    path: def.path,
    status: "published",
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
  }));
}

export default function CompanyInfoPage() {
  const [content, setContent] = useState(EMPTY_CONTENT);
  const [pagesSeo, setPagesSeo] = useState(makeEmptySeo);
  const [activeKey, setActiveKey] = useState("aboutContent");
  const [previewMode, setPreviewMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/company-info", {
        cache: "no-store",
        credentials: "include",
        headers: getAdminAuthHeaders(),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to load page content");
      }
      const data = payload.data || {};
      setContent({
        companyInfo: data.companyInfo || "",
        companyDescription: data.companyDescription || "",
        companyMission: data.companyMission || "",
        aboutContent: data.aboutContent || "",
        privacyPolicy: data.privacyPolicy || "",
        termConditions: data.termConditions || "",
        returnPolicy: data.returnPolicy || "",
        shippingPolicy: data.shippingPolicy || "",
      });
      if (Array.isArray(data.pagesSeo) && data.pagesSeo.length > 0) {
        setPagesSeo(data.pagesSeo);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load page content");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const activeDef = COMPANY_PAGE_DEFS.find((def) => def.key === activeKey) || null;
  const activeSeo = activeDef
    ? pagesSeo.find((item) => item.path === activeDef.path) || {
        path: activeDef.path,
        status: "published",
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
      }
    : null;

  const updatePageSeo = (path, key, value) => {
    setPagesSeo((prev) =>
      prev.map((item) => (item.path === path ? { ...item, [key]: value } : item)),
    );
  };

  const handleSave = async () => {
    setSaving(true);
    const toastId = toast.loading("Saving page content & SEO...");
    try {
      const res = await fetch("/api/admin/company-info", {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({
          ...content,
          pagesSeo,
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to save changes");
      }
      toast.success(payload.message || "Saved successfully", { id: toastId });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save changes", {
        id: toastId,
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-gray-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        Loading page content...
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Page Content &amp; Policy Manager</h1>
          <p className="text-sm text-gray-500 mt-1">
            Edit public policy pages, About Nityagro content, and their SEO metadata.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPreviewMode((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold transition ${
              previewMode
                ? "border-emerald-700 bg-emerald-50 text-emerald-800"
                : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Eye className="w-4 h-4" />
            {previewMode ? "Back to Editor" : "Preview"}
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00462C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b5a3b] disabled:opacity-60 transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? "Saving..." : "Save All Changes"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <aside className="bg-white rounded-xl border border-gray-200 p-3 shadow-sm space-y-1">
          {COMPANY_PAGE_DEFS.map((def) => (
            <button
              key={def.key}
              type="button"
              onClick={() => setActiveKey(def.key)}
              className={`w-full text-left px-3.5 py-2.5 rounded-lg transition-colors flex items-center justify-between gap-2 ${
                activeKey === def.key
                  ? "bg-emerald-50 text-[#00462C] font-semibold"
                  : "text-gray-700 hover:bg-gray-50"
              }`}
            >
              <span className="text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 shrink-0" />
                {def.label}
              </span>
              <span className="text-[11px] text-gray-400 font-mono">{def.path}</span>
            </button>
          ))}
          <div className="my-2 border-t border-gray-100" />
          <button
            type="button"
            onClick={() => setActiveKey("companyProfile")}
            className={`w-full text-left px-3.5 py-2.5 rounded-lg transition-colors flex items-center gap-2 ${
              activeKey === "companyProfile"
                ? "bg-emerald-50 text-[#00462C] font-semibold"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Globe2 className="w-4 h-4 shrink-0" />
            <span className="text-sm">Company Profile &amp; Mission</span>
          </button>
        </aside>

        <div className="lg:col-span-3 space-y-6">
          {activeKey === "companyProfile" ? (
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Company Profile &amp; Mission</h2>
                <p className="text-xs text-gray-500 mt-1">
                  General company overview, description, and mission statement.
                </p>
              </div>

              {previewMode ? (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">Company Info</h3>
                    <RichTextContent content={content.companyInfo} fallback="Not set yet." />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">Company Description</h3>
                    <RichTextContent content={content.companyDescription} fallback="Not set yet." />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">Company Mission</h3>
                    <RichTextContent content={content.companyMission} fallback="Not set yet." />
                  </div>
                </div>
              ) : (
                <>
                  <RichTextEditor
                    label="Company Info"
                    value={content.companyInfo}
                    onChange={(val) => setContent((prev) => ({ ...prev, companyInfo: val }))}
                    rows={5}
                    placeholder="Enter company overview..."
                  />
                  <RichTextEditor
                    label="Company Description"
                    value={content.companyDescription}
                    onChange={(val) => setContent((prev) => ({ ...prev, companyDescription: val }))}
                    rows={5}
                    placeholder="Enter company description..."
                  />
                  <RichTextEditor
                    label="Company Mission"
                    value={content.companyMission}
                    onChange={(val) => setContent((prev) => ({ ...prev, companyMission: val }))}
                    rows={5}
                    placeholder="Enter company mission..."
                  />
                </>
              )}
            </div>
          ) : activeDef ? (
            <>
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">{activeDef.label}</h2>
                    <p className="text-xs text-gray-500 mt-0.5">{activeDef.description}</p>
                  </div>
                  <span className="text-xs font-mono text-gray-500 bg-gray-100 px-2.5 py-1 rounded">
                    {activeDef.path}
                  </span>
                </div>

                {previewMode ? (
                  <div className="rounded-xl border border-gray-200 bg-gray-50/50 p-5">
                    <RichTextContent
                      content={content[activeDef.key]}
                      fallback="No custom content set — the public page will display its default structured sections."
                    />
                  </div>
                ) : (
                  <RichTextEditor
                    label={`${activeDef.label} Content`}
                    value={content[activeDef.key]}
                    onChange={(val) =>
                      setContent((prev) => ({ ...prev, [activeDef.key]: val }))
                    }
                    rows={12}
                    placeholder={`Write ${activeDef.label} content here...`}
                    helpText="Leave blank to keep the default built-in page sections."
                  />
                )}
              </div>

              {activeSeo ? (
                <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-base font-semibold text-gray-900">
                      SEO Settings for {activeDef.path}
                    </h3>
                    <select
                      value={activeSeo.status}
                      onChange={(e) =>
                        updatePageSeo(activeDef.path, "status", e.target.value)
                      }
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-800 bg-white outline-none"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft (noindex)</option>
                      <option value="archived">Archived (noindex)</option>
                    </select>
                  </div>

                  <SeoEditorPanel
                    values={activeSeo}
                    onChange={(key, val) => updatePageSeo(activeDef.path, key, val)}
                    defaultTitle={activeDef.label}
                    defaultDescription={content[activeDef.key]}
                    previewPath={activeDef.path}
                    bodyContent={content[activeDef.key]}
                    showCanonical
                    showOpenGraph
                    showRobots
                    showSchema
                  />
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
