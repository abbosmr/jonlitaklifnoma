// Taklifnoma sahifasi: /t/<havola>
// Telegram, WhatsApp, Instagram kabi tarmoqlar havolani ochganda sahifaga shu taklifnomaning
// sarlavhasi, izohi va rasmi (Open Graph) qo'yiladi. Oddiy mehmonlar sahifani avvalgidek oladi.
import { loadInvitation, describe, injectMeta, isPreviewBot, versionOf, readSite, SLUG_RE } from "../lib/taklifnoma.mjs";

export default async (req, context) => {
  const url = new URL(req.url);
  const slug = String(context?.params?.slug || "").toLowerCase();

  const tpl = await readSite(url.origin, "t/index.html");
  if (!tpl) return new Response("Sahifani yuklab bo‘lmadi. Birozdan so‘ng qayta oching.", { status: 503 });
  let html = tpl.toString("utf8");

  if (SLUG_RE.test(slug) && isPreviewBot(req.headers.get("user-agent") || "")) {
    try {
      const D = await loadInvitation(url.origin, slug);
      if (D) {
        html = injectMeta(html, describe(D), {
          url: `${url.origin}/t/${slug}`,
          image: `${url.origin}/og/${slug}.png?v=${versionOf(D)}`,
        });
      }
    } catch (e) {
      console.error(e);
    }
  }
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Tarmoq botlari (Telegram, WhatsApp) va oddiy mehmonlar turli sahifa oladi:
      // Netlify keshi birining javobini ikkinchisiga bermasligi uchun saqlamaymiz.
      "Cache-Control": "no-cache",
      "Netlify-CDN-Cache-Control": "no-store",
      "Vary": "User-Agent",
    },
  });
};

// preferStatic: /t/index.html va boshqa mavjud fayllar avvalgidek to'g'ridan-to'g'ri beriladi
export const config = { path: "/t/:slug", preferStatic: true };
