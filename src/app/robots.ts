import type { MetadataRoute } from "next";
import { getPublicSiteMeta } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const { appUrl } = getPublicSiteMeta();
  const baseUrl = appUrl.replace(/\/$/, "");

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/p/", "/notes", "/presentation", "/spreadsheet", "/templates"],
        disallow: [
          "/admin",
          "/api/",
          "/cart",
          "/purchases",
          "/orders/",
          "/checkout",
          "/login",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
