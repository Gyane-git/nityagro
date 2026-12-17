"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import RichTextEditor from "@/components/admin/RichTextEditor";
import SeoEditorPanel from "@/components/admin/SeoEditorPanel";

export default function AddBannerPage() {
  const [form, setForm] = useState({
    bannerName: "",
    slug: "",
    bannerDescription: "",
    bannerStatus: true,
    seoTitle: "",
    seoDescription: "",
    focusKeyword: "",
    webImageAltText: "",
    mobileImageAltText: "",
    cardImageAltText: "",
  });
  const [bannerImageforWeb, setBannerImageforWeb] = useState(null);
  const [bannerImageforMobile, setBannerImageforMobile] = useState(null);
  const [cardImage, setCardImage] = useState(null);
  const [loading, setLoading] = useState(false);

  const readApiResponse = async (res) => {
    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return res.json();
    }
    const text = await res.text();
    return {
      success: false,
      message:
        res.status === 413
          ? "Image is too large. Please upload a smaller image or increase server upload limit."
          : text || `Request failed with status ${res.status}`,
    };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.bannerName.trim()) {
      toast.error("Banner name is required");
      return;
    }

    setLoading(true);
    const loadingToastId = toast.loading("Creating banner...");

    try {
      const formData = new FormData();
      formData.append("bannerName", form.bannerName.trim());
      formData.append("slug", form.slug.trim());
      formData.append("bannerDescription", form.bannerDescription.trim());
      formData.append("bannerStatus", form.bannerStatus ? "1" : "0");
      formData.append("seoTitle", form.seoTitle.trim());
      formData.append("seoDescription", form.seoDescription.trim());
      formData.append("focusKeyword", form.focusKeyword.trim());
      formData.append("webImageAltText", form.webImageAltText.trim());
      formData.append("mobileImageAltText", form.mobileImageAltText.trim());
      formData.append("cardImageAltText", form.cardImageAltText.trim());

      if (bannerImageforWeb) formData.append("bannerImageforWeb", bannerImageforWeb);
      if (bannerImageforMobile) formData.append("bannerImageforMobile", bannerImageforMobile);
      if (cardImage) formData.append("cardImage", cardImage);

      const res = await fetch("/api/banners", {
        method: "POST",
        body: formData,
      });
      const data = await readApiResponse(res);
      if (!data.success) {
        throw new Error(data.message || "Failed to create banner");
      }

      toast.success("Banner created successfully", { id: loadingToastId });
      setForm({
        bannerName: "",
        slug: "",
        bannerDescription: "",
        bannerStatus: true,
        seoTitle: "",
        seoDescription: "",
        focusKeyword: "",
        webImageAltText: "",
        mobileImageAltText: "",
        cardImageAltText: "",
      });
      setBannerImageforWeb(null);
      setBannerImageforMobile(null);
      setCardImage(null);
    } catch (error) {
      toast.error(error?.message || "Failed to create banner", {
        id: loadingToastId,
      });
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full text-black border border-gray-300 px-3 py-2 rounded-lg text-sm outline-none focus:ring-2 focus:ring-emerald-500";

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow p-6 space-y-6">
          <h1 className="text-2xl text-black font-bold">Add Banner</h1>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block mb-1 font-medium text-black text-sm">Banner Name</label>
                <input
                  type="text"
                  value={form.bannerName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, bannerName: e.target.value }))
                  }
                  className={inputClass}
                  placeholder="Enter banner name"
                />
              </div>

              <div>
                <label className="block mb-1 font-medium text-black text-sm">Slug</label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, slug: e.target.value }))
                  }
                  className={inputClass}
                  placeholder="e.g. wood-pressed-banner"
                />
              </div>
            </div>

            <RichTextEditor
              label="Banner Description"
              value={form.bannerDescription}
              onChange={(val) =>
                setForm((prev) => ({ ...prev, bannerDescription: val }))
              }
              rows={4}
              placeholder="Banner description"
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <label className="block text-black font-medium text-sm">
                  Banner Image (Web)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setBannerImageforWeb(e.target.files?.[0] || null)
                  }
                  className={inputClass}
                />
                <span className="text-red-500 text-[12px] block">
                  Image Size: width: 1440px, height: 731px
                </span>
                <input
                  type="text"
                  value={form.webImageAltText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, webImageAltText: e.target.value }))
                  }
                  placeholder="Web banner alt text"
                  className={inputClass}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-black font-medium text-sm">
                  Banner Image (Mobile)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setBannerImageforMobile(e.target.files?.[0] || null)
                  }
                  className={inputClass}
                />
                <span className="text-red-500 text-[12px] block">
                  Image Size: width: 1440px, height: 731px
                </span>
                <input
                  type="text"
                  value={form.mobileImageAltText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, mobileImageAltText: e.target.value }))
                  }
                  placeholder="Mobile banner alt text"
                  className={inputClass}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-black font-medium text-sm">
                  Card Image (Slider)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCardImage(e.target.files?.[0] || null)}
                  className={inputClass}
                />
                <span className="text-red-500 text-[12px] block">
                  Image Size: width: 442px, height: 213px
                </span>
                <input
                  type="text"
                  value={form.cardImageAltText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, cardImageAltText: e.target.value }))
                  }
                  placeholder="Card image alt text"
                  className={inputClass}
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.bannerStatus}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    bannerStatus: e.target.checked,
                  }))
                }
              />
              Active Banner
            </label>

            <div className="border-t border-gray-200 pt-4">
              <h2 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">
                Banner SEO Metadata
              </h2>
              <SeoEditorPanel
                values={{
                  seoTitle: form.seoTitle,
                  seoDescription: form.seoDescription,
                  focusKeyword: form.focusKeyword,
                  slug: form.slug,
                }}
                onChange={(key, val) => setForm((prev) => ({ ...prev, [key]: val }))}
                defaultTitle={form.bannerName || "Nityagro Banner"}
                defaultDescription={form.bannerDescription}
                previewPath={`/${form.slug || "banner"}`}
                bodyContent={form.bannerDescription}
                showSlug={false}
                showCanonical={false}
                showOpenGraph={false}
                altTextChecks={[
                  { label: "Web banner alt text", filled: Boolean(form.webImageAltText.trim()) },
                  { label: "Mobile banner alt text", filled: Boolean(form.mobileImageAltText.trim()) },
                  { label: "Card image alt text", filled: Boolean(form.cardImageAltText.trim()) },
                ]}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-semibold hover:bg-blue-700 transition"
            >
              {loading ? "Saving..." : "Add Banner"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
