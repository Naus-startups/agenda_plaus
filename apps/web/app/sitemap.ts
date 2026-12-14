import type { MetadataRoute } from "next";
import { PUBLIC_PATHS, SITE_URL } from "@/lib/site";

const PRIORITY: Record<(typeof PUBLIC_PATHS)[number], number> = {
  "/": 1,
  "/login": 0.8,
  "/cadastro": 0.8,
  "/termos": 0.3,
  "/termos/privacidade": 0.3,
};

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    // A página inicial é o próprio domínio, sem "/" no fim (é o canónico que ela declara).
    url: path === "/" ? SITE_URL : `${SITE_URL}${path}`,
    changeFrequency: path.startsWith("/termos") ? "yearly" : "monthly",
    priority: PRIORITY[path],
  }));
}
