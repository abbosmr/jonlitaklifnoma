// Taklifnoma sahifasi: /t/<havola>
// Telegram, WhatsApp, Instagram kabi tarmoqlar havolani ochganda sahifaga shu taklifnomaning
// sarlavhasi, izohi va rasmi (Open Graph) qo'yiladi. Oddiy mehmonlar sahifani avvalgidek oladi.
// Tekshiruv: /t/<havola>?tekshir=1 — funksiya nima ko'rayotganini JSON ko'rinishida qaytaradi.
import { loadInvitation, describe, injectMeta, isPreviewBot, versionOf, readSite, SLUG_RE } from "../lib/taklifnoma.mjs";

const HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  // Tarmoq botlari va oddiy mehmonlar turli sahifa oladi: Netlify keshi birining javobini
  // ikkinchisiga bermasligi uchun saqlamaymiz.
  "Cache-Control": "no-cache",
  "Netlify-CDN-Cache-Control": "no-store",
  "Vary": "User-Agent",
};

export default async (req, context) => {
  const url = new URL(req.url);
  const slug = String(context?.params?.slug || url.pathname.split("/").filter(Boolean).pop() || "").toLowerCase();
  const ua = req.headers.get("user-agent") || "";
  const debug = url.searchParams.has("tekshir");
  // Zaxira yo'l: funksiyada muammo bo'lsa ham taklifnoma ochilsin (t/index.html ?id= ni tushunadi)
  const fallback = () => Response.redirect(`${url.origin}/t/index.html?id=${encodeURIComponent(slug)}`, 302);

  try {
    const tpl = await readSite(url.origin, "t/index.html");
    if (!tpl) return debug ? json({ xato: "t/index.html o‘qilmadi" }) : fallback();
    let html = tpl.toString("utf8");

    const bot = isPreviewBot(ua) || url.searchParams.get("tekshir") === "bot";
    let D = null;
    if (SLUG_RE.test(slug) && (bot || debug)) {
      D = await loadInvitation(url.origin, slug);
      if (D && bot) {
        html = injectMeta(html, describe(D), {
          url: `${url.origin}/t/${slug}`,
          image: `${url.origin}/og/${slug}.png?v=${versionOf(D)}`,
        });
      }
    }
    if (debug) {
      return json({
        funksiya: "sahifa ishlayapti",
        havola: slug,
        user_agent: ua,
        bot_deb_topildi: bot,
        taklifnoma_topildi: !!D,
        sarlavha: D ? describe(D).title : null,
        rasm: D ? `${url.origin}/og/${slug}.png?v=${versionOf(D)}` : null,
      });
    }
    return new Response(html, { headers: HEADERS });
  } catch (e) {
    console.error(e);
    return debug ? json({ xato: String(e && e.message || e) }) : fallback();
  }
};

const json = (o) => new Response(JSON.stringify(o, null, 2), {
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

// preferStatic: /t/index.html kabi mavjud fayllar to'g'ridan-to'g'ri beriladi.
// /t/<havola> uchun fayl yo'q — so'rov shu funksiyaga keladi (_redirects'da qayta yo'naltirish yo'q).
export const config = { path: "/t/:slug", preferStatic: true };
