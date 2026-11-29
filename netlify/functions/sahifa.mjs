// Taklifnoma sahifasi: /t/<havola>
// Telegram, WhatsApp, Instagram kabi tarmoqlar havolani ochganda sahifaga shu taklifnomaning
// sarlavhasi, izohi va rasmi (Open Graph) qo'yiladi. Oddiy mehmonlar sahifani avvalgidek oladi.
import { loadInvitation, describe, injectMeta, isPreviewBot, versionOf, SLUG_RE } from "../lib/taklifnoma.mjs";

export default async (req, context) => {
  const url = new URL(req.url);
  const slug = String(context?.params?.slug || "").toLowerCase();

  const tpl = await fetch(`${url.origin}/t/index.html`);
  if (!tpl.ok) return new Response("Xato", { status: 502 });
  let html = await tpl.text();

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
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" },
  });
};

// preferStatic: /t/index.html va boshqa mavjud fayllar avvalgidek to'g'ridan-to'g'ri beriladi
export const config = { path: "/t/:slug", preferStatic: true };
