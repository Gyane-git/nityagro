"use client";

import { useState } from "react";
import ProductImageGallery from "./Productimagegallery";
import ProductInfo from "./ProductInfo";

export default function ProductDetailMedia({ product }) {
  const [variantImage, setVariantImage] = useState("");

  const baseImages = product.images || [];
  const baseAlts = product.imageAlts || [];
  const images = variantImage
    ? [variantImage, ...baseImages.filter((image) => image !== variantImage)]
    : baseImages;
  const imageAlts = variantImage
    ? [product.name || "Product variant", ...baseImages.map((image, i) => (image === variantImage ? null : baseAlts[i] || "")).filter((v) => v !== null)]
    : baseAlts;

  return (
    <>
      <ProductImageGallery
        key={variantImage || "base"}
        images={images}
        imageAlts={imageAlts}
        defaultAlt={product.imageAltText || product.name || "Product image"}
      />
      <ProductInfo product={product} onVariantImageChange={setVariantImage} />
    </>
  );
}
