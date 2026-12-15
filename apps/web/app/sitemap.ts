import type { MetadataRoute } from "next";
import { PAGE_LAST_MODIFIED, PUBLIC_PATHS, absoluteUrl } from "@/lib/site";

const PRIORITY: Record<(typeof PUBLIC_PATHS)[number], number> = {
  "/": 1,
  "/perguntas-frequentes": 0.8,
  "/app-do-cliente": 0.7,
  "/sobre": 0.6,
  "/login": 0.8,
  "/cadastro": 0.8,
  "/termos": 0.3,
  "/termos/privacidade": 0.3,
};

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({
    // O mesmo endereço que a página declara como canónico (a inicial sem "/" no fim).
    url: absoluteUrl(path),
    lastModified: PAGE_LAST_MODIFIED[path],
    changeFrequency: path.startsWith("/termos") ? "yearly" : "monthly",
    priority: PRIORITY[path],
  }));
}
