"use client";
import { apiGetRequest, apiPutRequest } from "@/apihelper/apiHelper";
import { ChevronDown, ChevronUp, FileText, Globe2, HelpCircle, ImageIcon, Package, Plus, Save, Tag, Trash2, Upload } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import RichTextEditor from "@/components/admin/RichTextEditor";
import SeoEditorPanel, { type SeoFormValues } from "@/components/admin/SeoEditorPanel";
import { parseProductFaqs } from "@/lib/seoHelpers";

interface Products {
  productId: string;
  productCode: string;
  categoryId: string;
  userId: string;
  productName: string;
  subGroupName: string;
  slug: null;
  productVariation: null;
  productDescription: null;
  nutritionInfo: null;
  cookingInstruction: null;
  storageInstruction: null;
  pImage: null;
  productStatus: true;
  actualPrice: number;
  sellingPrice: 0;
  deliveryTargetDays: null;
  stockQuantity: null;
  availableQuantity: null;
  flashSale: boolean;
  specialOffer: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  openGraphTitle?: string | null;
  openGraphDescription?: string | null;
  openGraphImage?: string | null;
  imageAltText?: string | null;
  productFaqs?: string | null;
  createdAt: string;
  updatedAt: string;
  images?: Array<{ productImageId?: string; imageUrl?: string | null; url?: string | null; altText?: string | null }>;
  productImages?: Array<string | { productImageId?: string; imageUrl?: string | null; url?: string | null; altText?: string | null }> | string;
  galleryImages?: string[];
}

interface GalleryEditorItem {
  id: string;
  imageUrl: string;
  previewUrl: string;
  altText: string;
  file?: File;
}

interface ProductFaqRow {
  question: string;
  answer: string;
  isActive: boolean;
}

interface ProductVariant {
  variantId: string;
  pCode: string;
  subGroupName: string;
  variationName: string;
  imageUrl?: string | null;
  stockQuantity?: number | string | null;
}
type ExpandedSections = {
  basic: boolean;
  flags: boolean;
  variants: boolean;
  description: boolean;
  faqs: boolean;
  seo: boolean;
  media: boolean;
  pricing: boolean;
  delivery: boolean;
};

type SectionKey = keyof ExpandedSections;

function getVariantButtonLabel(label: string | null | undefined) {
  const text = String(label || "").trim();
  return text.split(/\s+/).at(-1) || text;
}

type SectionHeaderProps = {
  title: string;
  icon: React.ElementType;
  sectionKey: SectionKey;
  color?: string;
  expanded: boolean;
  onToggle: (key: SectionKey) => void;
};

function SectionHeader({ title, icon: Icon, sectionKey, color = "blue", expanded, onToggle }: SectionHeaderProps) {
  return (
    <button type="button" onClick={() => onToggle(sectionKey)} className="w-full flex items-center justify-between p-5 text-left hover:bg-gray-50 transition-colors rounded-t-xl">
      <div className="flex items-center gap-3">
        <div className={`p-2 bg-${color}-50 rounded-lg`}>
          <Icon className={`w-4 h-4 text-${color}-600`} />
        </div>

        <h2 className="text-base font-semibold text-gray-900">{title}</h2>
      </div>

      {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
    </button>
  );
}

export default function EditProductPage() {
  const params = useParams();
  const router = useRouter();

  const productId = Array.isArray(params?.id) ? params.id[0] : params?.id;

  const [products, setProducts] = useState<Products>();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [productImageFile, setProductImageFile] = useState<File | null>(null);

  const [galleryFiles, setGalleryFiles] = useState<File[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryEditorItem[]>([]);
  const [imageAltText, setImageAltText] = useState("");
  const [productFaqs, setProductFaqs] = useState<ProductFaqRow[]>([]);
  const [seoValues, setSeoValues] = useState<SeoFormValues>({
    seoTitle: "",
    seoDescription: "",
    focusKeyword: "",
    canonicalUrl: "",
    slug: "",
    openGraphTitle: "",
    openGraphDescription: "",
    openGraphImage: "",
  });
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [variantUploading, setVariantUploading] = useState<string | null>(null);

  const [expandedSections, setExpandedSections] = useState<ExpandedSections>({
    basic: true,
    flags: true,
    variants: true,
    description: true,
    faqs: true,
    seo: true,
    media: true,
    pricing: true,
    delivery: true,
  });
  const [activeDescTab, setActiveDescTab] = useState("productDetails");

  const toggleSection = (section: keyof ExpandedSections) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  type ProductForm = {
    productCode: string;
    productName: string;

    categoryId: string;
    categoryName: string;

    brandId: string;
    brandName: string;

    delivaryTargetDays: string;
    returnDays: string;

    productStatus: boolean;
    flashSale: boolean;
    specialOffer: boolean;

    weeklyProduct: boolean;
    todayDeals: boolean;
    requiresSerial: boolean;
    warrantyAvailable: boolean;

    actualPrice: string;
    SellingPrice: string;

    availableQuantity: string;
    stockQuantity: string;

    productDescription: string;
    productVariation: string;

    nutritionalInformation: string;

    cookingDescription: string;
    cookingRecommendedUses: string;

    storageInstruction: string;

    packaging: string;
    warranty: string;
    warrantyDays: string;

    productImage: File | null;
    productImages: File[];
    productCatalog: File | null;
  };

  const defaultForm: ProductForm = {
    productCode: "",
    productName: "",

    categoryId: "",
    categoryName: "",

    brandId: "",
    brandName: "",

    delivaryTargetDays: "",
    returnDays: "7",

    productStatus: true,
    flashSale: false,
    specialOffer: false,

    weeklyProduct: false,
    todayDeals: false,
    requiresSerial: true,
    warrantyAvailable: false,

    actualPrice: "",
    SellingPrice: "",

    availableQuantity: "",
    stockQuantity: "",

    productDescription: "",
    productVariation: "",

    nutritionalInformation: "",

    cookingDescription: "",
    cookingRecommendedUses: "",

    storageInstruction: "",

    packaging: "",
    warranty: "",
    warrantyDays: "",

    productImage: null,
    productImages: [],
    productCatalog: null,
  };

  const resolveImageUrl = (url?: string | null) => {
    if (!url) return "";
    if (url.startsWith("http")) return url;
    return url.startsWith("/") ? url : `/${url}`;
  };
  const [formData, setFormData] = useState<ProductForm>(defaultForm);
  // Fetch Products
  const [existingGalleryImages, setExistingGalleryImages] = useState<string[]>([]);
  useEffect(() => {
    const fetchProductById = async () => {
      setLoading(true);
      try {
        const response = await apiGetRequest<Products>(`/products/${productId}`);
        if (response.success) {
          setProducts(response.data);
          setPreviewImage(resolveImageUrl(response.data?.pImage));

          const rawImages =
            response.data?.productImages ||
            response.data?.images ||
            response.data?.galleryImages;

          let loadedGallery: GalleryEditorItem[] = [];

          if (Array.isArray(rawImages)) {
            loadedGallery = rawImages
              .map((img: string | { productImageId?: string; imageUrl?: string | null; url?: string | null; altText?: string | null }, idx: number) => {
                const url = typeof img === "string" ? img : img?.imageUrl || img?.url || "";
                if (!url) return null;
                return {
                  id: typeof img === "string" ? `existing-${idx}-${url}` : String(img?.productImageId || `existing-${idx}-${url}`),
                  imageUrl: url,
                  previewUrl: resolveImageUrl(url),
                  altText: typeof img === "string" ? "" : String(img?.altText || ""),
                };
              })
              .filter((item): item is GalleryEditorItem => item !== null);
          } else if (typeof rawImages === "string") {
            loadedGallery = rawImages
              .split(",")
              .filter(Boolean)
              .map((url, idx) => ({
                id: `existing-${idx}-${url}`,
                imageUrl: url,
                previewUrl: resolveImageUrl(url),
                altText: "",
              }));
          }

          setExistingGalleryImages(loadedGallery.map((item) => item.imageUrl));
          setGalleryItems(loadedGallery);
          setImageAltText(response.data?.imageAltText || "");
          setProductFaqs(
            parseProductFaqs(response.data?.productFaqs).map((item) => ({
              question: item.question,
              answer: item.answer,
              isActive: item.isActive !== false,
            })),
          );
          setSeoValues({
            seoTitle: response.data?.seoTitle || "",
            seoDescription: response.data?.seoDescription || "",
            focusKeyword: response.data?.focusKeyword || "",
            canonicalUrl: response.data?.canonicalUrl || "",
            slug: response.data?.slug || "",
            openGraphTitle: response.data?.openGraphTitle || "",
            openGraphDescription: response.data?.openGraphDescription || "",
            openGraphImage: response.data?.openGraphImage || "",
          });

          setFormData((prev) => ({
            ...prev,
            productCode: response.data?.productCode || "",
            productName: response.data?.subGroupName || "",
            categoryId: response.data?.categoryId || "",
            productDescription: response.data?.productDescription || "",
            nutritionalInformation: response.data?.nutritionInfo || "",
            cookingDescription: response.data?.cookingInstruction || "",
            storageInstruction: response.data?.storageInstruction || "",
            productVariation: response.data?.productVariation || "",
            delivaryTargetDays:
              response.data?.deliveryTargetDays === null ||
              response.data?.deliveryTargetDays === undefined
                ? ""
                : String(response.data.deliveryTargetDays),
            actualPrice: String(response.data?.actualPrice) || "0.0",
            SellingPrice: String(response.data?.sellingPrice) || "0.0",
            availableQuantity: String(response.data?.availableQuantity) ?? "0.0",
            stockQuantity: String(response.data?.stockQuantity ?? ""),
            productStatus: response.data?.productStatus || false,
            specialOffer: Boolean(response.data?.specialOffer),
            productImage: null,
          }));

          const subgroup = String(response.data?.subGroupName || "").trim();
          if (subgroup) {
            const variantResponse = await apiGetRequest<ProductVariant[]>(
              `/subcategories/${encodeURIComponent(subgroup)}`,
            );
            if (variantResponse.success) {
              setVariants(variantResponse.data || []);
            }
          }
        } else {
          toast.error(response.message || "Failed to load product");
        }
      } catch (error) {
        console.error("Error fetching product:", error);
        toast.error("Failed to load product");
      } finally {
        setLoading(false);
      }
    };
    fetchProductById();
  }, []);

  const uploadVariantImage = async (variant: ProductVariant, file: File) => {
    const data = new FormData();
    data.append("pCode", variant.pCode);
    data.append("image", file);
    setVariantUploading(variant.pCode);
    try {
      const response = await fetch("/api/subcategories/image", {
        method: "POST",
        body: data,
      });
      const responseText = await response.text();
      let result: { success?: boolean; imageUrl?: string; message?: string } = {};
      try {
        result = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(
          response.status === 413
            ? "Image is too large. Please choose an image smaller than 5MB."
            : "Image upload service returned an invalid response. Please refresh and try again.",
        );
      }
      if (!response.ok || !result?.success) {
        throw new Error(result?.message || "Variant image upload failed");
      }
      setVariants((current) =>
        current.map((item) =>
          item.pCode === variant.pCode
            ? { ...item, imageUrl: result.imageUrl }
            : item,
        ),
      );
      toast.success("Variant image updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Variant image upload failed");
    } finally {
      setVariantUploading(null);
    }
  };

  const handleMainImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProductImageFile(file);
    setPreviewImage(URL.createObjectURL(file));

    toast.success("Main product image selected");
  };

  const handleMultipleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);

    if (!files.length) return;

    setFormData((prev) => ({
      ...prev,
      productImages: [...prev.productImages, ...files],
    }));

    setGalleryFiles((prev) => [...prev, ...files]);

    const newItems: GalleryEditorItem[] = files.map((file, idx) => ({
      id: `new-${Date.now()}-${idx}-${file.name}`,
      imageUrl: "",
      previewUrl: URL.createObjectURL(file),
      altText: "",
      file,
    }));

    setGalleryItems((prev) => [...prev, ...newItems]);

    toast.success(`${files.length} image(s) added`);
  };

  const removeGalleryItem = (id: string) => {
    setGalleryItems((prev) => {
      const target = prev.find((item) => item.id === id);
      const next = prev.filter((item) => item.id !== id);
      if (target?.file) {
        setGalleryFiles((files) => files.filter((f) => f !== target.file));
        setFormData((p) => ({
          ...p,
          productImages: p.productImages.filter((f) => f !== target.file),
        }));
      } else if (target?.imageUrl) {
        setExistingGalleryImages((imgs) => imgs.filter((url) => url !== target.imageUrl));
      }
      return next;
    });
  };

  const updateGalleryAlt = (id: string, altText: string) => {
    setGalleryItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, altText } : item)),
    );
  };

  const addProductFaq = () => {
    setProductFaqs((prev) => [...prev, { question: "", answer: "", isActive: true }]);
  };

  const updateProductFaq = (index: number, field: keyof ProductFaqRow, value: string | boolean) => {
    setProductFaqs((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  };

  const removeProductFaq = (index: number) => {
    setProductFaqs((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleReset = () => {
    setActiveDescTab("productDetails");
    toast("Description tab reset");
  };
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async () => {
    if (!formData.productCode) {
      toast.error("Product code is missing. Please reload the page.");
      return;
    }

    const saveToastId = toast.loading("Updating product...");
    setSaving(true);

    const data = new FormData();

    data.append("productCode", formData.productCode);
    data.append("productDescription", formData.productDescription);
    data.append("nutritionalInformation", formData.nutritionalInformation);
    data.append("cookingDescription", formData.cookingDescription);
    data.append("storageInstruction", formData.storageInstruction);
    data.append("productStatus", String(formData.productStatus));
    data.append("specialOffer", String(formData.specialOffer));
    data.append("subGroupName", formData.productName);
    data.append("delivaryTargetDays", formData.delivaryTargetDays);

    data.append("slug", seoValues.slug || "");
    data.append("seoTitle", seoValues.seoTitle || "");
    data.append("seoDescription", seoValues.seoDescription || "");
    data.append("focusKeyword", seoValues.focusKeyword || "");
    data.append("canonicalUrl", seoValues.canonicalUrl || "");
    data.append("openGraphTitle", seoValues.openGraphTitle || "");
    data.append("openGraphDescription", seoValues.openGraphDescription || "");
    data.append("openGraphImage", seoValues.openGraphImage || "");
    data.append("imageAltText", imageAltText || "");

    const cleanFaqs = productFaqs
      .map((item) => ({
        question: item.question.trim(),
        answer: item.answer.trim(),
        isActive: item.isActive,
      }))
      .filter((item) => item.question && item.answer);
    data.append("productFaqs", JSON.stringify(cleanFaqs));

    if (productImageFile) {
      data.append("productImage", productImageFile);
    }

    const existingMeta = galleryItems
      .filter((item) => !item.file && item.imageUrl)
      .map((item) => ({ imageUrl: item.imageUrl, altText: item.altText }));
    const newItems = galleryItems.filter((item) => item.file);

    data.append("existingImagesMeta", JSON.stringify(existingMeta));
    data.append("galleryAltTexts", JSON.stringify(newItems.map((item) => item.altText)));

    existingMeta.forEach((img) => {
      data.append("existingImages", img.imageUrl);
    });

    newItems.forEach((item) => {
      if (item.file) data.append("productImages", item.file);
    });

    try {
      const response = await apiPutRequest("/products", data);
      if (response.success) {
        toast.success(response.message || "Product updated successfully", {
          id: saveToastId,
        });
        router.push("/admin/product-list");
      } else {
        toast.error(response.message || "Product update failed", {
          id: saveToastId,
        });
      }
    } catch (e) {
      toast.error("Product update failed", { id: saveToastId });
    } finally {
      setSaving(false);
    }
  };
  // Shared style tokens ──
  const inputClass = "w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all bg-white placeholder-gray-400";
  const labelClass = "block text-xs font-semibold text-gray-600 mb-1 uppercase tracking-wide";
  const selectClass = "w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all bg-white";
  const textareaClass = "w-full px-3 py-2 border border-gray-300 rounded-lg text-gray-900 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all resize-none bg-white placeholder-gray-400";
  const cardClass = "bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden";

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Bar */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-900">Update New Product</h1>
          <div className="flex items-center gap-4">
            <button onClick={handleSubmit} disabled={saving || loading} className={`px-5 py-2 text-white rounded-lg text-sm font-medium flex items-center gap-2 transition-colors shadow-sm ${saving || loading ? "bg-blue-300 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700"}`}>
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Product"}
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* ─────────── LEFT COLUMN ─────────── */}
            <div className="lg:col-span-2 space-y-5">
              {/* Basic Information */}
              <div className={cardClass}>
                <SectionHeader title="Basic Information" icon={Package} sectionKey="basic" expanded={expandedSections.basic} onToggle={toggleSection} />
                {expandedSections.basic && (
                  <div className="px-5 pb-5 border-t border-gray-100">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                      {/* model: productCode */}

                      {/* model: productName */}
                      <div>
                        <label className={labelClass}>
                          Product Code <span className="text-red-500">*</span>
                        </label>
                        <input readOnly type="text" name="productCode" value={formData.productCode} onChange={(e) => ({})} placeholder="e.g. productCode" className={inputClass} />
                      </div>

                      {/* to be added to model */}
                      <div>
                        <label className={labelClass}>
                          Product Name <span className="text-red-500">*</span>
                        </label>
                        <input readOnly type="text" name="productName" value={formData.productName} onChange={(e) => ({})} placeholder="e.g. Red Chilli Powder" className={inputClass} />
                      </div>

                      {/* model: productStatus (Boolean) */}
                      <div>
                        <label className={labelClass}>Status</label>
                        <select
                          name="productStatus"
                          value={formData.productStatus ? "true" : "false"}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              productStatus: e.target.value === "true",
                            }))
                          }
                          className={selectClass}
                        >
                          <option value="true">Active</option>
                          <option value="false">Inactive</option>
                        </select>
                      </div>

                      {/* model: delivaryTargetDays — typo preserved to match Prisma */}
                      <div>
                        <label className={labelClass}>Delivery Target Days</label>
                        <input
                          type="number"
                          name="delivaryTargetDays"
                          value={formData.delivaryTargetDays}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              delivaryTargetDays: e.target.value,
                            }))
                          }
                          //  onChange={handleInputChange}
                          placeholder="e.g. 3"
                          min="0"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Best Seller</label>
                        <input
                          type="checkbox"
                          name="bestSeller"
                          checked={formData.specialOffer}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              specialOffer: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>URL Slug (Optional)</label>
                        <input
                          type="text"
                          name="slug"
                          value={seoValues.slug || ""}
                          onChange={(e) =>
                            setSeoValues((prev) => ({ ...prev, slug: e.target.value }))
                          }
                          placeholder="e.g. yellow-mustard-oil"
                          className={inputClass}
                        />
                        <p className="text-[11px] text-gray-400 mt-1">
                          Existing /products/{products?.productId || "id"} URLs remain supported.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Descriptions & Specs */}
              <div className={cardClass}>
                <SectionHeader title="Descriptions & Specifications" icon={FileText} sectionKey="description" color="orange" expanded={expandedSections.description} onToggle={toggleSection} />
                {expandedSections.description && (
                  <div className="border-t border-gray-100">
                    <div className="flex border-b border-gray-200 px-5 gap-1 overflow-x-auto">
                      {[
                        { key: "productDetails", label: "Product Details" },
                        {
                          key: "nutritional",
                          label: "Nutritional Information",
                        },
                        {
                          key: "cooking",
                          label: "Cooking Instructions / Usage",
                        },
                        { key: "storage", label: "Storage Instructions" },
                      ].map((t) => (
                        <button key={t.key} type="button" onClick={() => setActiveDescTab(t.key)} className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${activeDescTab === t.key ? "border-green-700 text-green-700" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div className="p-5 space-y-4">
                      {activeDescTab === "productDetails" && (
                        <RichTextEditor
                          label="Product Description"
                          value={formData.productDescription}
                          onChange={(val) =>
                            setFormData((prev) => ({ ...prev, productDescription: val }))
                          }
                          rows={6}
                          placeholder="Our products are crafted with a deep respect for tradition and purity..."
                          helpText="Supports plain text or formatted rich text (sanitized on save and render)."
                        />
                      )}

                      {activeDescTab === "nutritional" && (
                        <RichTextEditor
                          label="Nutritional Information"
                          value={formData.nutritionalInformation}
                          onChange={(val) =>
                            setFormData((prev) => ({ ...prev, nutritionalInformation: val }))
                          }
                          rows={6}
                          placeholder="Per 100ml nutritional breakdown..."
                          helpText="Supports plain text or formatted rich text."
                        />
                      )}

                      {activeDescTab === "cooking" && (
                        <RichTextEditor
                          label="Cooking Instructions / Usage"
                          value={formData.cookingDescription}
                          onChange={(val) =>
                            setFormData((prev) => ({ ...prev, cookingDescription: val }))
                          }
                          rows={5}
                          placeholder="Ideal uses, smoke point, and cooking tips..."
                          helpText="Supports plain text or formatted rich text."
                        />
                      )}

                      {activeDescTab === "storage" && (
                        <RichTextEditor
                          label="Storage Instructions"
                          value={formData.storageInstruction}
                          onChange={(val) =>
                            setFormData((prev) => ({ ...prev, storageInstruction: val }))
                          }
                          rows={6}
                          placeholder={"Store in a cool, dry place away from direct sunlight\nKeep the bottle tightly sealed after each use"}
                          helpText="Supports plain text or formatted rich text."
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Product FAQs */}
              <div className={cardClass}>
                <SectionHeader title={`Product FAQs (${productFaqs.length})`} icon={HelpCircle} sectionKey="faqs" color="green" expanded={expandedSections.faqs} onToggle={toggleSection} />
                {expandedSections.faqs && (
                  <div className="px-5 pb-5 border-t border-gray-100 space-y-4 mt-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-gray-500">
                        Add product-specific questions &amp; answers. Active FAQs render on the product page and emit FAQPage JSON-LD.
                      </p>
                      <button
                        type="button"
                        onClick={addProductFaq}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add FAQ
                      </button>
                    </div>

                    {productFaqs.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-gray-200 p-4 text-center text-xs text-gray-400">
                        No product-specific FAQs yet.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {productFaqs.map((faq, idx) => (
                          <div key={idx} className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-xs font-bold uppercase tracking-wide text-gray-500">
                                FAQ #{idx + 1}
                              </span>
                              <div className="flex items-center gap-3">
                                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-700">
                                  <input
                                    type="checkbox"
                                    checked={faq.isActive}
                                    onChange={(e) => updateProductFaq(idx, "isActive", e.target.checked)}
                                    className="h-3.5 w-3.5 accent-emerald-700"
                                  />
                                  Active
                                </label>
                                <button
                                  type="button"
                                  onClick={() => removeProductFaq(idx)}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Remove
                                </button>
                              </div>
                            </div>
                            <input
                              type="text"
                              value={faq.question}
                              onChange={(e) => updateProductFaq(idx, "question", e.target.value)}
                              placeholder="Enter customer question..."
                              className={inputClass}
                            />
                            <textarea
                              rows={3}
                              value={faq.answer}
                              onChange={(e) => updateProductFaq(idx, "answer", e.target.value)}
                              placeholder="Enter clear, helpful answer..."
                              className={textareaClass}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SEO & Open Graph */}
              <div className={cardClass}>
                <SectionHeader title="SEO & Open Graph" icon={Globe2} sectionKey="seo" color="blue" expanded={expandedSections.seo} onToggle={toggleSection} />
                {expandedSections.seo && (
                  <div className="px-5 pb-5 border-t border-gray-100 mt-4">
                    <SeoEditorPanel
                      values={seoValues}
                      onChange={(key, val) =>
                        setSeoValues((prev) => ({ ...prev, [key]: val }))
                      }
                      defaultTitle={`${formData.productName || "Product"} | Nityagro`}
                      defaultDescription={formData.productDescription}
                      previewPath={`/products/${products?.productId || formData.productCode || ""}`}
                      bodyContent={formData.productDescription}
                      showSlug={false}
                      showCanonical={true}
                      showOpenGraph={true}
                      altTextChecks={[
                        { label: "Main image alt text", filled: Boolean(imageAltText.trim()) },
                        ...(galleryItems.length > 0
                          ? [
                              {
                                label: `Gallery image alt text (${galleryItems.filter((g) => g.altText.trim()).length}/${galleryItems.length})`,
                                filled: galleryItems.every((g) => Boolean(g.altText.trim())),
                              },
                            ]
                          : []),
                      ]}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* ─────────── RIGHT COLUMN ─────────── */}
            <div className="space-y-5">
              {/* Pricing & Inventory */}
              <div className={cardClass}>
                <SectionHeader title="Pricing & Inventory" icon={Tag} sectionKey="pricing" color="green" expanded={expandedSections.pricing} onToggle={toggleSection} />
                {expandedSections.pricing && (
                  <div className="px-5 pb-5 border-t border-gray-100 space-y-3 mt-4">
                    {/* model: actualPrice */}
                    <div className="mt-2">
                      <label className={labelClass}>Actual Price (NRP)</label>
                      <input readOnly type="number" name="actualPrice" value={formData.actualPrice} onChange={handleInputChange} placeholder="0.00" min="0" className={inputClass} />
                    </div>

                    {/* model: SellingPrice — capital S matches Prisma schema */}
                    <div>
                      <label className={labelClass}>Selling Price (NRP)</label>
                      <input readOnly type="number" name="SellingPrice" value={formData.SellingPrice} onChange={handleInputChange} placeholder="0.00" min="0" className={inputClass} />
                    </div>

                    {formData.actualPrice && formData.SellingPrice && Number(formData.SellingPrice) < Number(formData.actualPrice) && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-xs text-green-700">
                        Discount:{" "}
                        {/* {Math.round(
                            ((formData.actualPrice - formData.SellingPrice) /
                              formData.actualPrice) *
                              100,
                          )} */}
                        % off
                      </div>
                    )}

                    {/* model: availableQuantity */}
                    <div>
                      <label className={labelClass}>Available Quantity</label>
                      <input readOnly type="number" name="availableQuantity" value={formData.availableQuantity} onChange={handleInputChange} placeholder="0" min="0" className={inputClass} />
                    </div>
                  </div>
                )}
              </div>

              {/* Images & Media */}
              <div className={cardClass}>
                <SectionHeader title="Images & Media" icon={ImageIcon} sectionKey="media" color="pink" expanded={expandedSections.media} onToggle={toggleSection} />
                {expandedSections.media && (
                  <div className="px-5 pb-5 border-t border-gray-100 space-y-4 mt-4">
                    {/* model: productImage */}
                    <div>
                      {previewImage && (
                        <img
                          src={previewImage}
                          alt="preview"
                          className="w-32 h-32 object-cover rounded-lg border"
                          onError={(event) => {
                            event.currentTarget.src = "/no-image.png";
                          }}
                        />
                      )}
                      <label htmlFor="productImage" className={labelClass}>
                        {" "}
                        Main Image
                      </label>
                      <input type="file" id="productImage" accept="image/*" onChange={handleMainImageChange} className="hidden" />
                      <label htmlFor="productImage" className={`cursor-pointer flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-5 transition-colors ${formData.productImage ? "border-green-400 bg-green-50" : "border-gray-300 hover:border-blue-400 hover:bg-blue-50"}`}>
                        {formData.productImage ? (
                          <>
                            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mb-2">
                              <ImageIcon className="w-5 h-5 text-green-600" />
                            </div>
                            <p className="text-sm text-green-700 font-medium text-center truncate max-w-full px-2">{/* {formData.productImage.name} */}</p>
                            <p className="text-xs text-green-500 mt-1">Click to change</p>
                          </>
                        ) : (
                          <>
                            <Upload className="w-8 h-8 text-gray-400 mb-2" />
                            <p className="text-sm text-gray-600 font-medium">Upload Main Image</p>
                            <p className="text-xs text-gray-400 mt-1">PNG, JPG up to 10MB</p>
                          </>
                        )}
                      </label>
                      <div className="mt-3">
                        <label className={labelClass}>Main Image Alt Text</label>
                        <input
                          type="text"
                          value={imageAltText}
                          onChange={(e) => setImageAltText(e.target.value)}
                          placeholder={`e.g. ${formData.productName || "Product"} bottle`}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {variants.length > 0 && (
                      <div className="border-t border-gray-100 pt-4">
                        <label className={labelClass}>Variant Images</label>
                        <p className="text-xs text-gray-400 mb-3">
                          Upload an image for each weight or size variant. It will appear when that variant is selected on the product page.
                        </p>
                        <div className="space-y-3">
                          {variants.map((variant) => (
                            <div key={variant.variantId} className="flex items-center gap-3 rounded-lg border border-gray-200 p-3">
                              <img
                                src={resolveImageUrl(variant.imageUrl) || "/no-image.png"}
                                alt={variant.variationName}
                                className="h-16 w-16 rounded-lg border object-cover bg-gray-50"
                                onError={(event) => {
                                  event.currentTarget.src = "/no-image.png";
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-semibold text-gray-800">{getVariantButtonLabel(variant.variationName) || variant.pCode}</p>
                                <p className="text-xs text-gray-500">SKU: {variant.pCode}</p>
                              </div>
                              <label className="cursor-pointer rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50">
                                {variantUploading === variant.pCode ? "Uploading..." : variant.imageUrl ? "Change image" : "Upload image"}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/gif"
                                  className="hidden"
                                  disabled={variantUploading === variant.pCode}
                                  onChange={(event) => {
                                    const file = event.target.files?.[0];
                                    if (file) void uploadVariantImage(variant, file);
                                    event.currentTarget.value = "";
                                  }}
                                />
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* to be added to model: gallery images */}
                    <div>
                      <label className={labelClass}>Product Gallery</label>
                      <input type="file" id="productImages" multiple accept="image/*" onChange={handleMultipleImageChange} className="hidden" />

                      <label htmlFor="productImages" className={`cursor-pointer flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-5 transition-colors ${galleryItems.length > 0 ? "border-green-400 bg-green-50" : "border-gray-300 hover:border-blue-400 hover:bg-blue-50"}`}>
                        {galleryItems.length > 0 ? (
                          <>
                            <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center mb-2">
                              <ImageIcon className="w-5 h-5 text-green-600" />
                            </div>

                            <p className="text-sm text-green-700 font-medium">
                              {galleryItems.length} image
                              {galleryItems.length > 1 ? "s" : ""} selected
                            </p>

                            <p className="text-xs text-green-500 mt-1">Click to add more gallery images</p>
                          </>
                        ) : (
                          <>
                            <Upload className="w-8 h-8 text-gray-400 mb-2" />
                            <p className="text-sm text-gray-600 font-medium">Upload Gallery Images</p>
                            <p className="text-xs text-gray-400 mt-1">Select multiple images</p>
                          </>
                        )}
                      </label>

                      {galleryItems.length > 0 && (
                        <div className="mt-3 space-y-2.5">
                          {galleryItems.map((item, index) => (
                            <div key={item.id} className="flex items-center gap-2.5 rounded-lg border border-gray-200 p-2">
                              <img
                                src={item.previewUrl}
                                alt={item.altText || `gallery-${index + 1}`}
                                className="h-14 w-14 rounded object-cover border shrink-0"
                                onError={(event) => {
                                  event.currentTarget.src = "/no-image.png";
                                }}
                              />
                              <div className="min-w-0 flex-1">
                                <input
                                  type="text"
                                  value={item.altText}
                                  onChange={(e) => updateGalleryAlt(item.id, e.target.value)}
                                  placeholder={`Gallery image #${index + 1} alt text`}
                                  className={inputClass}
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() => removeGalleryItem(item.id)}
                                title="Remove image"
                                className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 shrink-0"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
