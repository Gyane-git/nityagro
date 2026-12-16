import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/account/", "/cart", "/Checkout", "/profile", "/adress_book", "/wishlist", "/combo-orders", "/success", "/failure", "/mcp-authorize"],
    },
    sitemap: "https://nityagro.com/sitemap.xml",
    host: "https://nityagro.com",
  };
}
