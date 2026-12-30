// Surat taklifnoma (1080×1350 PNG): /surat/<havola>.png
// Video emas — mehmonlarga Telegram/WhatsApp/Instagram'da rasm sifatida yuboriladigan taklifnoma.
// ?yukla=1 — brauzer rasmni fayl sifatida yuklab oladi.
import satori from "satori";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { loadInvitation, describe, suratTree, readSite, FONT_FILES, SLUG_RE } from "../lib/taklifnoma.mjs";

let wasmReady = null, fontsCache = null;

const need = async (origin, rel) => {
  const b = await readSite(origin, rel);
  if (!b) throw new Error(`${rel} topilmadi`);
  return b;
};

async function setup(origin) {
  if (!wasmReady) {
    wasmReady = need(origin, "og-assets/resvg.wasm")
      .then((buf) => initWasm(buf))
      .catch((e) => { wasmReady = null; throw e; });
  }
  if (!fontsCache) {
    fontsCache = Promise.all(FONT_FILES.map(([name, file, weight, style]) =>
      need(origin, `og-assets/${file}`).then((data) => ({ name, data, weight, style }))
    )).catch((e) => { fontsCache = null; throw e; });
  }
  const [, fonts] = await Promise.all([wasmReady, fontsCache]);
  return fonts;
}

export async function renderSurat(D, fonts) {
  const svg = await satori(suratTree(D, describe(D)), { width: 1080, height: 1350, fonts });
  return new Resvg(svg, { fitTo: { mode: "width", value: 1080 } }).render().asPng();
}

export default async (req, context) => {
  const url = new URL(req.url);
  const file = String(context?.params?.file || url.pathname.split("/").pop() || "");
  const slug = file.replace(/\.png$/i, "").toLowerCase();
  if (!SLUG_RE.test(slug)) return new Response("Topilmadi", { status: 404 });

  const D = await loadInvitation(url.origin, slug);
  if (!D) return new Response("Topilmadi", { status: 404 });

  try {
    const png = await renderSurat(D, await setup(url.origin));
    const headers = {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600",
      "Netlify-CDN-Cache-Control": "public, s-maxage=2592000, stale-while-revalidate=86400",
    };
    if (url.searchParams.has("yukla")) headers["Content-Disposition"] = `attachment; filename="taklifnoma-${slug}.png"`;
    return new Response(png, { headers });
  } catch (e) {
    console.error(e);
    return new Response("Rasmni chizib bo‘lmadi", { status: 500 });
  }
};

export const config = { path: "/surat/:file" };
