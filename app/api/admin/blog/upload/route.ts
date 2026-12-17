import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/auth";
import { getPublicUploadDir } from "@/lib/uploadPaths";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function errorStatus(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") return 401;
  if (message === "FORBIDDEN") return 403;
  return 400;
}

function safeName(name: string) {
  return name
    .replace(/\.[^/.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function fileExt(file: File) {
  const extByMime: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
  };
  return extByMime[file.type] || path.extname(file.name || "").toLowerCase() || ".png";
}

export async function POST(req: Request) {
  try {
    await requireAdminPermission("blog");
    const formData = await req.formData();
    const file = formData.get("image") || formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ success: false, message: "Image file is required" }, { status: 400 });
    }
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, message: "Only jpg, png, webp, and gif images are allowed" },
        { status: 400 },
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ success: false, message: "Image must be 5MB or smaller" }, { status: 413 });
    }

    const fileName = `blog-${safeName(file.name) || "cover"}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}${fileExt(file)}`;
    const uploadDir = getPublicUploadDir("uploads", "blog");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, fileName), Buffer.from(await file.arrayBuffer()));

    return NextResponse.json({
      success: true,
      url: `/uploads/blog/${fileName}`,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Upload failed" },
      { status: errorStatus(error) },
    );
  }
}
