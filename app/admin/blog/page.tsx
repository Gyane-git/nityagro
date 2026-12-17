"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, FileText, Pencil, Plus, Search, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { getAdminAuthHeaders } from "@/lib/adminHeaders";

type BlogPostRow = {
  id: string;
  title: string;
  slug: string;
  category: string;
  authorName: string;
  status: "draft" | "published" | "archived";
  publishedAt: string | null;
  updatedAt: string;
  coverImage: string;
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
};

function statusBadge(status: string) {
  if (status === "published") return "bg-emerald-100 text-emerald-800";
  if (status === "archived") return "bg-slate-200 text-slate-700";
  return "bg-amber-100 text-amber-800";
}

export default function AdminBlogListPage() {
  const [posts, setPosts] = useState<BlogPostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/admin/blog?${params.toString()}`, {
        cache: "no-store",
        credentials: "include",
        headers: getAdminAuthHeaders(),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to load blog posts");
      }
      setPosts(Array.isArray(payload.data) ? payload.data : []);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load blog posts");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchPosts();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fetchPosts]);

  const handleStatusChange = async (post: BlogPostRow, nextStatus: "published" | "draft" | "archived") => {
    try {
      const res = await fetch(`/api/admin/blog/${post.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getAdminAuthHeaders(),
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to update status");
      }
      toast.success(payload.message || "Status updated");
      void fetchPosts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update status");
    }
  };

  const handleDelete = async (post: BlogPostRow) => {
    if (!window.confirm(`Delete blog post "${post.title}"?`)) return;
    try {
      const res = await fetch(`/api/admin/blog/${post.id}`, {
        method: "DELETE",
        credentials: "include",
        headers: getAdminAuthHeaders(),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to delete post");
      }
      toast.success("Blog post deleted");
      void fetchPosts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete post");
    }
  };

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Blog Management</h1>
          <p className="text-sm text-gray-500 mt-1">
            Create, edit, and optimize articles for Nityagro Blog (/blog).
          </p>
        </div>

        <Link
          href="/admin/blog/new"
          className="inline-flex items-center gap-2 rounded-lg bg-[#00462C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b5a3b] transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Post
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, slug, category, tag..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-900 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {["all", "published", "draft", "archived"].map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                statusFilter === status
                  ? "bg-[#00462C] text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3">Post</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">SEO</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-400">
                    Loading blog posts...
                  </td>
                </tr>
              ) : posts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="w-8 h-8 text-gray-300" />
                      <p>No blog posts found.</p>
                      <Link
                        href="/admin/blog/new"
                        className="text-xs font-semibold text-emerald-700 hover:underline"
                      >
                        Create your first post
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                posts.map((post) => {
                  const seoConfigured = Boolean(
                    post.seoTitle?.trim() && post.seoDescription?.trim() && post.focusKeyword?.trim(),
                  );
                  return (
                    <tr key={post.id} className="hover:bg-gray-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {post.coverImage ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={post.coverImage}
                              alt=""
                              className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400 shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <Link
                              href={`/admin/blog/${post.id}`}
                              className="font-semibold text-gray-900 hover:text-emerald-700 line-clamp-1"
                            >
                              {post.title}
                            </Link>
                            <p className="text-xs text-gray-500 font-mono truncate">
                              /blog/{post.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{post.category || "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            seoConfigured
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {seoConfigured ? "Complete" : "Partial"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={post.status}
                          onChange={(e) =>
                            handleStatusChange(
                              post,
                              e.target.value as "published" | "draft" | "archived",
                            )
                          }
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold outline-none cursor-pointer ${statusBadge(
                            post.status,
                          )}`}
                        >
                          <option value="draft">draft</option>
                          <option value="published">published</option>
                          <option value="archived">archived</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                        {new Date(post.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {post.status === "published" ? (
                            <Link
                              href={`/blog/${post.slug}`}
                              target="_blank"
                              title="View live post"
                              className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                          ) : null}
                          <Link
                            href={`/admin/blog/${post.id}`}
                            title="Edit post"
                            className="p-1.5 rounded-lg border border-blue-100 bg-blue-50 text-blue-700 hover:bg-blue-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(post)}
                            title="Delete post"
                            className="p-1.5 rounded-lg border border-red-100 bg-red-50 text-red-600 hover:bg-red-100"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
