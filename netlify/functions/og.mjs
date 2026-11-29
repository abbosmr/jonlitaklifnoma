// Taklifnoma uchun Telegram/WhatsApp rasmi (1200×630 PNG): /og/<havola>.png
// Ismlar, sana va manzil yozilgan rasm har bir taklifnoma uchun avtomatik chiziladi.
import satori from "satori";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import { loadInvitation, describe, ogTree, FONT_FILES, SLUG_RE } from "../lib/taklifnoma.mjs";

let wasmReady = null, fontsCache = null;

// Shriftlar va rasm chizuvchi (wasm) saytning o'zidan (/og-assets/) yuklanadi
async function setup(origin) {
  if (!wasmReady) {
    wasmReady = fetch(`${origin}/og-assets/resvg.wasm`)
      .then((r) => { if (!r.ok) throw new Error("resvg.wasm topilmadi"); return r.arrayBuffer(); })
      .then((buf) => initWasm(buf))
      .catch((e) => { wasmReady = null; throw e; });
  }
  if (!fontsCache) {
    fontsCache = Promise.all(FONT_FILES.map(([name, file, weight, style]) =>
      fetch(`${origin}/og-assets/${file}`).then((r) => {
        if (!r.ok) throw new Error(`${file} topilmadi`);
        return r.arrayBuffer();
      }).then((data) => ({ name, data, weight, style }))
    )).catch((e) => { fontsCache = null; throw e; });
  }
  const [, fonts] = await Promise.all([wasmReady, fontsCache]);
  return fonts;
}

export default async (req, context) => {
  const url = new URL(req.url);
  const file = String(context?.params?.file || url.pathname.split("/").pop() || "");
  const slug = file.replace(/\.png$/i, "").toLowerCase();
  if (!SLUG_RE.test(slug)) return new Response("Topilmadi", { status: 404 });

  const D = await loadInvitation(url.origin, slug);
  if (!D) return new Response("Topilmadi", { status: 404 });

  try {
    const fonts = await setup(url.origin);
    const svg = await satori(ogTree(describe(D)), { width: 1200, height: 630, fonts });
    const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();
    return new Response(png, {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=86400",
        // havolada ?v=... bor: ma'lumot o'zgarsa yangi rasm chiziladi
        "Netlify-CDN-Cache-Control": "public, s-maxage=2592000, stale-while-revalidate=86400",
      },
    });
  } catch (e) {
    console.error(e);
    // Rasm chizib bo'lmasa — saytning umumiy rasmi
    return Response.redirect(`${url.origin}/og.png`, 302);
  }
};

export const config = { path: "/og/:file" };
