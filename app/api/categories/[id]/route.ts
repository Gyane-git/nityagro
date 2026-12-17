import { prisma } from "@/lib/prisma";
import { sanitizeRichOrPlainInput } from "@/lib/htmlSanitizer";
import { cleanSeoText, cleanSeoUrl, slugify } from "@/lib/seoHelpers";
import { getPublicUploadDir } from "@/lib/uploadPaths";
import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

function serializeCategory(cat: {
  categoryId: bigint;
  categoryName: string;
  userId: bigint;
  slug: string | null;
  categoryDescription: string | null;
  categoryImage: string | null;
  categoryLogo: string | null;
  categoryBanner: string | null;
  categoryStatus: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  canonicalUrl: string | null;
  openGraphTitle: string | null;
  openGraphDescription: string | null;
  openGraphImage: string | null;
  imageAltText: string | null;
  logoAltText: string | null;
  bannerAltText: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    categoryId: cat.categoryId.toString(),
    categoryName: cat.categoryName,
    userId: cat.userId.toString(),
    slug: cat.slug,
    categoryDescription: cat.categoryDescription,
    categoryImage: cat.categoryImage,
    categoryLogo: cat.categoryLogo,
    categoryBanner: cat.categoryBanner,
    categoryStatus: cat.categoryStatus,
    seoTitle: cat.seoTitle,
    seoDescription: cat.seoDescription,
    focusKeyword: cat.focusKeyword,
    canonicalUrl: cat.canonicalUrl,
    openGraphTitle: cat.openGraphTitle,
    openGraphDescription: cat.openGraphDescription,
    openGraphImage: cat.openGraphImage,
    imageAltText: cat.imageAltText,
    logoAltText: cat.logoAltText,
    bannerAltText: cat.bannerAltText,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
    // Aliases for edit-categories/[id]
    category: cat.categoryName,
    description: cat.categoryDescription,
    image: cat.categoryImage,
    status: cat.categoryStatus,
  };
}

async function saveCategoryImage(file: File, prefix: string) {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Invalid image type");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = path.extname(file.name || "").toLowerCase() || ".png";
  const fileName = `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
  const dir = getPublicUploadDir("categories");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, fileName), buffer);
  return `/categories/${fileName}`;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid category id" }, { status: 400 });
    }
    const category = await prisma.categories.findUnique({
      where: { categoryId: BigInt(id) },
    });
    if (!category) {
      return NextResponse.json({ success: false, message: "Category not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: serializeCategory(category) });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to load category" },
      { status: 500 },
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid category id" }, { status: 400 });
    }
    const categoryId = BigInt(id);
    const existing = await prisma.categories.findUnique({ where: { categoryId } });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Category not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";
    const isMultipart = contentType.includes("multipart/form-data");
    const formData = isMultipart ? await req.formData() : null;
    const body = isMultipart ? null : ((await req.json()) as Record<string, unknown>);
    const getVal = (key: string) => (isMultipart ? formData?.get(key) : body?.[key]);

    const data: Record<string, unknown> = {};

    const slugVal = getVal("slug");
    if (slugVal !== undefined && slugVal !== null) {
      const trimmed = String(slugVal).trim();
      data.slug = trimmed ? slugify(trimmed) || null : null;
    }

    const descVal = getVal("categoryDescription") ?? getVal("description");
    if (descVal !== undefined && descVal !== null) {
      data.categoryDescription = sanitizeRichOrPlainInput(String(descVal));
    }

    const statusVal = getVal("categoryStatus") ?? getVal("status");
    if (statusVal !== undefined && statusVal !== null) {
      data.categoryStatus =
        typeof statusVal === "boolean"
          ? statusVal
          : ["1", "true", "yes", "active"].includes(String(statusVal).trim().toLowerCase());
    }

    if (getVal("seoTitle") !== undefined) data.seoTitle = cleanSeoText(getVal("seoTitle"), 255);
    if (getVal("seoDescription") !== undefined) data.seoDescription = cleanSeoText(getVal("seoDescription"), 2000);
    if (getVal("focusKeyword") !== undefined) data.focusKeyword = cleanSeoText(getVal("focusKeyword"), 255);
    if (getVal("canonicalUrl") !== undefined) data.canonicalUrl = cleanSeoUrl(getVal("canonicalUrl"), true);
    if (getVal("openGraphTitle") !== undefined) data.openGraphTitle = cleanSeoText(getVal("openGraphTitle"), 255);
    if (getVal("openGraphDescription") !== undefined) data.openGraphDescription = cleanSeoText(getVal("openGraphDescription"), 2000);
    if (getVal("openGraphImage") !== undefined) data.openGraphImage = cleanSeoUrl(getVal("openGraphImage"), true);
    if (getVal("imageAltText") !== undefined) data.imageAltText = cleanSeoText(getVal("imageAltText"), 500);
    if (getVal("logoAltText") !== undefined) data.logoAltText = cleanSeoText(getVal("logoAltText"), 500);
    if (getVal("bannerAltText") !== undefined) data.bannerAltText = cleanSeoText(getVal("bannerAltText"), 500);

    if (isMultipart && formData) {
      const imageFile = formData.get("categoryImage") || formData.get("image");
      const logoFile = formData.get("categoryLogo");
      const bannerFile = formData.get("categoryBanner");
      if (imageFile instanceof File && imageFile.size > 0) {
        data.categoryImage = await saveCategoryImage(imageFile, "image");
      }
      if (logoFile instanceof File && logoFile.size > 0) {
        data.categoryLogo = await saveCategoryImage(logoFile, "logo");
      }
      if (bannerFile instanceof File && bannerFile.size > 0) {
        data.categoryBanner = await saveCategoryImage(bannerFile, "banner");
      }
    }

    const updated = await prisma.categories.update({
      where: { categoryId },
      data,
    });

    return NextResponse.json({
      success: true,
      message: "Category updated successfully",
      data: serializeCategory(updated),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update category";
    const isClientError = /invalid|characters or fewer|url|image type/i.test(message);
    return NextResponse.json(
      { success: false, message },
      { status: isClientError ? 400 : 500 },
    );
  }
}
