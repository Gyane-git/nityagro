"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import toast from "react-hot-toast";
import RichTextEditor from "@/components/admin/RichTextEditor";
import SeoEditorPanel from "@/components/admin/SeoEditorPanel";

function resolveImageUrl(imageUrl) {
  if (!imageUrl) return "";
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl;
  return imageUrl.startsWith("/") ? imageUrl : `/${imageUrl}`;
}

export default function EditCategoryPage() {
  const params = useParams();
  const router = useRouter();
  const categoryId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [categoryStatus, setCategoryStatus] = useState(true);

  const [imageFile, setImageFile] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [bannerFile, setBannerFile] = useState(null);

  const [previewImage, setPreviewImage] = useState("");
  const [previewLogo, setPreviewLogo] = useState("");
  const [previewBanner, setPreviewBanner] = useState("");

  const [imageAltText, setImageAltText] = useState("");
  const [logoAltText, setLogoAltText] = useState("");
  const [bannerAltText, setBannerAltText] = useState("");

  const [seoValues, setSeoValues] = useState({
    seoTitle: "",
    seoDescription: "",
    focusKeyword: "",
    canonicalUrl: "",
    slug: "",
    openGraphTitle: "",
    openGraphDescription: "",
    openGraphImage: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!categoryId) return;

    const fetchCategory = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/categories/${categoryId}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok || !data.success || !data.data) {
          throw new Error(data.message || "Failed to load category");
        }

        const cat = data.data;
        setName(cat.categoryName || cat.category || "");
        setDescription(cat.categoryDescription || cat.description || "");
        setCategoryStatus(Boolean(cat.categoryStatus ?? cat.status ?? true));

        setPreviewImage(cat.categoryImage ? resolveImageUrl(cat.categoryImage) : "");
        setPreviewLogo(cat.categoryLogo ? resolveImageUrl(cat.categoryLogo) : "");
        setPreviewBanner(cat.categoryBanner ? resolveImageUrl(cat.categoryBanner) : "");

        setImageAltText(cat.imageAltText || "");
        setLogoAltText(cat.logoAltText || "");
        setBannerAltText(cat.bannerAltText || "");

        setSeoValues({
          seoTitle: cat.seoTitle || "",
          seoDescription: cat.seoDescription || "",
          focusKeyword: cat.focusKeyword || "",
          canonicalUrl: cat.canonicalUrl || "",
          slug: cat.slug || "",
          openGraphTitle: cat.openGraphTitle || "",
          openGraphDescription: cat.openGraphDescription || "",
          openGraphImage: cat.openGraphImage || "",
        });
      } catch (err) {
        console.error(err);
        toast.error(err instanceof Error ? err.message : "Failed to load category");
      } finally {
        setLoading(false);
      }
    };

    void fetchCategory();
  }, [categoryId]);

  const handleFileChange = (setter, previewSetter) => (e) => {
    const file = e.target.files?.[0] || null;
    setter(file);
    if (file) {
      previewSetter(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!categoryId) return;

    const saveToastId = toast.loading("Updating category...");
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("slug", seoValues.slug || "");
      formData.append("categoryDescription", description || "");
      formData.append("categoryStatus", categoryStatus ? "1" : "0");
      formData.append("seoTitle", seoValues.seoTitle || "");
      formData.append("seoDescription", seoValues.seoDescription || "");
      formData.append("focusKeyword", seoValues.focusKeyword || "");
      formData.append("canonicalUrl", seoValues.canonicalUrl || "");
      formData.append("openGraphTitle", seoValues.openGraphTitle || "");
      formData.append("openGraphDescription", seoValues.openGraphDescription || "");
      formData.append("openGraphImage", seoValues.openGraphImage || "");
      formData.append("imageAltText", imageAltText || "");
      formData.append("logoAltText", logoAltText || "");
      formData.append("bannerAltText", bannerAltText || "");

      if (imageFile) formData.append("categoryImage", imageFile);
      if (logoFile) formData.append("categoryLogo", logoFile);
      if (bannerFile) formData.append("categoryBanner", bannerFile);

      const res = await fetch(`/api/categories/${categoryId}`, {
        method: "PUT",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Failed to update category");
      }

      toast.success("Category updated successfully!", { id: saveToastId });
      router.push("/admin/categories-list");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Something went wrong!", {
        id: saveToastId,
      });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full border border-gray-300 text-gray-900 rounded-lg px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white";
  const labelClass = "block text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1.5";

  if (loading) {
    return (
      <div className="p-6">
        <div className="max-w-5xl mx-auto bg-white shadow-sm border border-gray-200 rounded-xl p-8 text-gray-500">
          Loading category...
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin/categories-list")}
            className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Edit Category</h1>
            <p className="text-xs text-gray-500">
              Update description, media, alt text, and SEO metadata for {name || "category"}.
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#00462C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b5a3b] disabled:opacity-60 transition-colors"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label className={labelClass}>Category Name (Synced from OMS)</label>
            <input
              type="text"
              readOnly
              value={name}
              className={`${inputClass} bg-gray-100 text-gray-600 cursor-not-allowed`}
            />
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-gray-700 pb-2">
            <input
              type="checkbox"
              checked={categoryStatus}
              onChange={(e) => setCategoryStatus(e.target.checked)}
              className="h-4 w-4 accent-emerald-700"
            />
            Active Category
          </label>
        </div>

        <RichTextEditor
          label="Category Description"
          value={description}
          onChange={setDescription}
          rows={5}
          placeholder="Write category overview and highlights..."
          helpText="Supports plain text or formatted rich text."
        />
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 space-y-5">
        <h2 className="text-base font-semibold text-gray-900">Media &amp; Alt Text</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-2.5">
            <label className={labelClass}>Category Image</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange(setImageFile, setPreviewImage)}
              className={inputClass}
            />
            {previewImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewImage}
                alt={imageAltText || name || "Category image"}
                className="h-32 w-full object-cover rounded-lg border"
              />
            ) : null}
            <input
              type="text"
              value={imageAltText}
              onChange={(e) => setImageAltText(e.target.value)}
              placeholder="Category image alt text"
              className={inputClass}
            />
          </div>

          <div className="space-y-2.5">
            <label className={labelClass}>Category Logo</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange(setLogoFile, setPreviewLogo)}
              className={inputClass}
            />
            {previewLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewLogo}
                alt={logoAltText || name || "Category logo"}
                className="h-32 w-full object-contain bg-gray-50 rounded-lg border p-2"
              />
            ) : null}
            <input
              type="text"
              value={logoAltText}
              onChange={(e) => setLogoAltText(e.target.value)}
              placeholder="Category logo alt text"
              className={inputClass}
            />
          </div>

          <div className="space-y-2.5">
            <label className={labelClass}>Category Banner</label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange(setBannerFile, setPreviewBanner)}
              className={inputClass}
            />
            {previewBanner ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewBanner}
                alt={bannerAltText || name || "Category banner"}
                className="h-32 w-full object-cover rounded-lg border"
              />
            ) : null}
            <input
              type="text"
              value={bannerAltText}
              onChange={(e) => setBannerAltText(e.target.value)}
              placeholder="Category banner alt text"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-6 space-y-4">
        <h2 className="text-base font-semibold text-gray-900">SEO &amp; Open Graph</h2>
        <SeoEditorPanel
          values={seoValues}
          onChange={(key, val) => setSeoValues((prev) => ({ ...prev, [key]: val }))}
          defaultTitle={name ? `${name} | Nityagro` : "Category | Nityagro"}
          defaultDescription={description}
          previewPath={`/products?category=${encodeURIComponent(name || "")}`}
          bodyContent={description}
          showSlug
          slugHelp="URL-friendly category slug."
          showCanonical
          showOpenGraph
          altTextChecks={[
            { label: "Category image alt text", filled: Boolean(imageAltText.trim()) },
            { label: "Category banner alt text", filled: Boolean(bannerAltText.trim()) },
          ]}
        />
      </div>
    </form>
  );
}
