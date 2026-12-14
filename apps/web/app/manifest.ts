import type { MetadataRoute } from "next";
import { PRODUCT_DESCRIPTION, SITE_NAME } from "@/lib/site";

// O painel instalado no ecrã inicial (Android/desktop) usa o ícone e as cores da marca.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: PRODUCT_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#1451D6",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
