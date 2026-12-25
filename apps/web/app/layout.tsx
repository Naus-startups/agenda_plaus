import type { Metadata } from "next";
import { Figtree, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { NotificationsProvider } from "@/components/notifications/NotificationsProvider";
import { ThemedToaster } from "@/components/theme/ThemedToaster";
import { EmailVerificationBanner } from "@/components/auth/EmailVerificationBanner";
import { Translator } from "@/components/i18n/Translator";
import { SITE_DESCRIPTION, SITE_JSON_LD, SITE_NAME, SITE_URL, jsonLd } from "@/lib/site";

import "./globals.css";

// Fonte do sistema (globals.css: --font-sans). Humanista e legível em ecrãs de trabalho.
const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Base dos endereços absolutos do ícone e da imagem de partilha (opengraph-image.png).
  metadataBase: new URL(SITE_URL),
  // As páginas públicas dão o seu título (lib/site.ts: pageMetadata) e ficam "Entrar | Agenda+".
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "pt_PT",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

/*
 * Corre antes da primeira pintura e define a classe de tema em <html>. Sem
 * isto o React só aplicaria o tema depois de hidratar, e uma página escura
 * apareceria branca por um instante a cada carregamento.
 */
const themeScript = `
(function () {
  try {
    var stored = localStorage.getItem("naus-theme");
    var theme = stored === "dark" || stored === "light"
      ? stored
      : (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.classList.add(theme);
    document.documentElement.style.colorScheme = theme;
  } catch (error) {
    document.documentElement.classList.add("light");
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-AO"
      className={`${figtree.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: themeScript,
          }}
        />
        {/* Quem publica o site e o próprio site (Schema.org), em todas as páginas. */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(SITE_JSON_LD) }} />
      </head>

      <body
        className="min-h-full flex flex-col"
        suppressHydrationWarning={true}
      >
        <ThemeProvider>
          <NotificationsProvider>
            <EmailVerificationBanner />
            {children}

            <ThemedToaster />
            <Translator />
          </NotificationsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
