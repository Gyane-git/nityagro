"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Star } from "lucide-react";
import toast from "react-hot-toast";

type ProductReview = {
  id: string;
  productId: string;
  productCode: string;
  productName: string;
  productImage: string;
  customerName: string;
  customerEmail: string;
  rating: number;
  review: string;
  isPublished: boolean;
  createdAt: string;
};

function getAdminToken() {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("admin_auth") || localStorage.getItem("admin_token") || sessionStorage.getItem("admin_token");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed?.token || parsed?.accessToken || parsed?.jwt || null;
  } catch {
    return raw;
  }
}

function getAuthHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();
}

export default function ProductReviewsAdminPage() {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [filter, setFilter] = useState<"all" | "hidden" | "published">("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/product-reviews", {
        cache: "no-store",
        headers: getAuthHeaders(),
      })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload?.message || "Could not load product reviews");
        if (!cancelled) setReviews(payload?.data || []);
      })
      .catch((error) => {
        if (!cancelled) toast.error(error instanceof Error ? error.message : "Could not load product reviews");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleReviews = useMemo(
    () => reviews.filter((review) => filter === "all" || (filter === "published" ? review.isPublished : !review.isPublished)),
    [reviews, filter],
  );

  const updatePublishStatus = async (review: ProductReview) => {
    setBusyId(review.id);
    try {
      const response = await fetch("/api/admin/product-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ id: review.id, isPublished: !review.isPublished }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.message || "Could not update review");
      setReviews((current) => current.map((item) => item.id === review.id ? { ...item, isPublished: !review.isPublished } : item));
      toast.success(review.isPublished ? "Review hidden from customers" : "Review published");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update review");
    } finally {
      setBusyId(null);
    }
  };

  const counts = {
    all: reviews.length,
    hidden: reviews.filter((review) => !review.isPublished).length,
    published: reviews.filter((review) => review.isPublished).length,
  };

  return (
    <main className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Product Reviews</h1>
          <p className="mt-1 text-sm text-slate-600">Customer reviews stay hidden until an admin publishes them.</p>
        </header>

        <div className="mb-5 flex flex-wrap gap-2">
          {(["all", "hidden", "published"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`rounded-full px-4 py-2 text-sm font-semibold capitalize ${filter === status ? "bg-emerald-800 text-white" : "bg-white text-slate-700 hover:bg-slate-100"}`}
            >
              {status === "hidden" ? "Hidden / Pending" : status} ({counts[status]})
            </button>
          ))}
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white p-8 text-center text-slate-500">Loading reviews…</div>
        ) : visibleReviews.length === 0 ? (
          <div className="rounded-2xl bg-white p-8 text-center text-slate-500">No reviews in this list.</div>
        ) : (
          <div className="space-y-4">
            {visibleReviews.map((review) => (
              <article key={review.id} className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-start sm:p-5">
                {review.productImage ? (
                  <Image src={review.productImage} alt="" width={64} height={64} unoptimized className="h-16 w-16 rounded-xl object-cover" />
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold text-slate-900">{review.productName}</h2>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${review.isPublished ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                      {review.isPublished ? "Published" : "Hidden / Pending"}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{review.customerName}{review.customerEmail ? ` · ${review.customerEmail}` : ""} · {formatDate(review.createdAt)}</p>
                  <div className="mt-2 flex items-center gap-1 text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, index) => <Star key={index} size={16} fill={index < review.rating ? "currentColor" : "none"} />)}
                    <span className="ml-1 text-sm font-semibold">{review.rating}/5</span>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{review.review || "No written comment."}</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === review.id}
                  onClick={() => updatePublishStatus(review)}
                  className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${review.isPublished ? "bg-amber-50 text-amber-800 hover:bg-amber-100" : "bg-emerald-700 text-white hover:bg-emerald-800"}`}
                >
                  {busyId === review.id ? "Saving…" : review.isPublished ? "Hide review" : "Publish review"}
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
