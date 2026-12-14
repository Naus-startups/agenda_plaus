import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

/*
 * O cartão de partilha (WhatsApp, Facebook, LinkedIn, X) de todas as páginas, gerado no build a
 * partir do slogan oficial (SITE_TAGLINE): ao mudar o slogan, a imagem muda com ele. O logótipo
 * é o do BrandLogo: o ícone da app e o nome escrito, com o "+" no azul da marca. Tudo ao centro,
 * porque o WhatsApp corta a imagem num quadrado nas pré-visualizações pequenas.
 * As fontes são a Figtree do site, em TTF (o ImageResponse não lê woff2): assets/fonts, licença OFL.
 */
export const alt = `${SITE_NAME} — ${SITE_TAGLINE}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BRAND_BLUE = "#1451D6";
const TEXT = "#1d1d1f";
const MUTED = "#6e6e73";

const fontDir = join(process.cwd(), "assets/fonts");
const [figtreeMedium, figtreeSemiBold, figtreeBold, icon] = await Promise.all([
  readFile(join(fontDir, "Figtree-Medium.ttf")),
  readFile(join(fontDir, "Figtree-SemiBold.ttf")),
  readFile(join(fontDir, "Figtree-Bold.ttf")),
  readFile(join(process.cwd(), "public/agenda-icon.png"), "base64"),
]);
const iconSrc = `data:image/png;base64,${icon}`;

const ICON_SIZE = 104;

export default function OpengraphImage() {
  const sentences = SITE_TAGLINE.split(". ").map((sentence, index, all) =>
    index < all.length - 1 ? `${sentence}.` : sentence,
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #FFFFFF 0%, #F3F6FD 100%)",
          fontFamily: "Figtree",
          color: TEXT,
        }}
      >
        {/* O logótipo: ícone e nome, como no BrandLogo. */}
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <img
            src={iconSrc}
            width={ICON_SIZE}
            height={ICON_SIZE}
            alt=""
            style={{ borderRadius: ICON_SIZE * 0.225 }}
          />
          <div style={{ display: "flex", fontSize: 84, fontWeight: 700, letterSpacing: -2.5, lineHeight: 1 }}>
            <span>Agenda</span>
            <span style={{ marginLeft: 12, color: BRAND_BLUE }}>+</span>
          </div>
        </div>

        {/* O slogan oficial, uma frase por linha. */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginTop: 64,
            fontSize: 72,
            fontWeight: 600,
            letterSpacing: -2.4,
            lineHeight: 1.08,
          }}
        >
          {sentences.map((sentence) => (
            <span key={sentence}>{sentence}</span>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 56, fontSize: 26, fontWeight: 500 }}>
          <span style={{ color: MUTED }}>Gestão inteligente de agendamentos</span>
          <span style={{ width: 6, height: 6, borderRadius: 3, background: BRAND_BLUE }} />
          <span style={{ color: BRAND_BLUE, fontWeight: 600 }}>agendaplus.online</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Figtree", data: figtreeMedium, style: "normal", weight: 500 },
        { name: "Figtree", data: figtreeSemiBold, style: "normal", weight: 600 },
        { name: "Figtree", data: figtreeBold, style: "normal", weight: 700 },
      ],
    },
  );
}
