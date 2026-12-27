// Taklifnoma ma'lumotini o'qish, Telegram/WhatsApp uchun matn va rasm tayyorlash.
// netlify/functions/sahifa.mjs va netlify/functions/og.mjs shu moduldan foydalanadi.

const OYLAR = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const KUNLAR = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const KICK = { nikoh: "Nikoh to‘yiga taklif", sunnat: "Sunnat to‘yiga taklif", tadbir: "Bayramga taklif" };
// Dizayn → rasm uslubi (taklifnoma sahifasidagi bilan bir xil)
const USLUB = {
  "oltin-toj": "dark", "shahzodalar": "ivory", "milliy-naqsh": "dark",
  "oltin-uzuklar": "dark", "oq-atirgul": "ivory", "oltin-ark": "gold",
  "oltin-yubiley": "dark", "tugilgan-kun": "ivory", "korporativ": "dark",
};
const STANDART_DIZAYN = { nikoh: "oltin-uzuklar", sunnat: "oltin-toj", tadbir: "oltin-yubiley" };

import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const SLUG_RE = /^[a-z0-9-]{1,60}$/;

// Sayt fayllari funksiya bilan birga yuklanadi (netlify.toml → included_files).
// Ularni diskdan o'qiymiz; topilmasa — saytning o'zidan so'raymiz.
const ROOTS = (() => {
  const r = [process.env.LAMBDA_TASK_ROOT, process.cwd()];
  try {
    let d = dirname(fileURLToPath(import.meta.url));
    for (let i = 0; i < 5; i++) { r.push(d); d = dirname(d); }
  } catch {}
  return [...new Set(r.filter(Boolean))];
})();

/** Sayt faylini o'qiydi (masalan "t/data/jasur-madina.json"). Topilmasa null. */
export async function readSite(origin, rel) {
  for (const root of ROOTS) {
    try { return await readFile(join(root, rel)); } catch {}
  }
  try {
    const r = await fetch(`${origin}/${rel}`);
    if (r.ok) return Buffer.from(await r.arrayBuffer());
  } catch {}
  return null;
}

// Ijtimoiy tarmoq botlari (havola ko'rinishini tayyorlovchilar)
export const isPreviewBot = (ua = "") =>
  /TelegramBot|WhatsApp|facebookexternalhit|Facebot|Instagram|Twitterbot|Slackbot|Discordbot|LinkedInBot|vkShare|SkypeUriPreview|Viber|Googlebot|bingbot|redditbot|Pinterest|Applebot|Yandex/i.test(ua);

/** Taklifnoma ma'lumotini topadi: avval saytdagi fayl, keyin admin tasdiqlagani (Google Jadval). */
export async function loadInvitation(origin, slug) {
  if (!SLUG_RE.test(slug)) return null;
  const file = await readSite(origin, `t/data/${slug}.json`);
  if (file) { try { return JSON.parse(file.toString("utf8")); } catch {} }
  try {
    const cfg = String((await readSite(origin, "config.js")) || "");
    const api = (cfg.match(/TAKLIFNOMA_API\s*=\s*["']([^"']+)["']/) || [])[1];
    if (!api) return null;
    const j = await (await fetch(`${api}?t=${encodeURIComponent(slug)}`, { redirect: "follow" })).json();
    return j && j.ok && j.taklifnoma ? j.taklifnoma : null;
  } catch {
    return null;
  }
}

/** Ismlar, sana va manzildan sarlavha/izoh tuzadi. */
export function describe(D) {
  const tur = KICK[D.tur] ? D.tur : "nikoh";
  let names = tur === "nikoh" ? [D.kuyov, D.kelin] : tur === "sunnat" ? [].concat(D.bolalar || []) : [D.nomi];
  names = names.map((x) => String(x || "").trim()).filter(Boolean);
  const joined = names.length > 1 ? names.slice(0, -1).join(", ") + " va " + names[names.length - 1] : names[0] || "";
  const kick = String(D.sarlavha || KICK[tur]);

  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(D.sana || "");
  let dateShort = "", dateLong = "", time = "";
  if (m) {
    const y = +m[1], mo = +m[2] - 1, d = +m[3];
    const wd = KUNLAR[new Date(Date.UTC(y, mo, d)).getUTCDay()];
    dateShort = `${m[3]} · ${m[2]} · ${m[1]}`;
    dateLong = `${wd.charAt(0).toUpperCase() + wd.slice(1)}, ${d}-${OYLAR[mo]}, ${y}`;
    time = m[4] ? `${m[4]}:${m[5]}` : "";
  }
  const venue = String((D.manzil && D.manzil.nomi) || "").trim();
  const title = `${joined} — ${kick}`;
  const description = [dateLong, time && `soat ${time}`, venue].filter(Boolean).join(" · ") +
    (D.izoh ? `. ${D.izoh}` : "");
  const uslub = USLUB[D.dizayn] || USLUB[STANDART_DIZAYN[tur]];
  return { tur, names, joined, kick, dateShort, dateLong, time, venue, izoh: D.izoh || "", title, description, uslub };
}

/** Ma'lumot o'zgarsa rasm havolasi ham o'zgarsin (Telegram eski rasmni keshlamasin). */
export function versionOf(D) {
  const s = JSON.stringify(D);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Taklifnoma sahifasi HTML'iga Open Graph teglarini qo'yadi. */
export function injectMeta(html, info, { url, image }) {
  const tags = [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Onlayn Taklifnoma">`,
    `<meta property="og:title" content="${esc(info.title)}">`,
    `<meta property="og:description" content="${esc(info.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${esc(info.title)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="description" content="${esc(info.description)}">`,
  ].join("\n");
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(info.title)}</title>`)
    .replace(/<meta name="description"[^>]*>\s*/g, "")
    .replace(/<meta property="og:[^>]*>\s*/g, "")
    .replace("</head>", tags + "\n</head>");
}

// ---------------- Rasm (1200×630) ----------------

const RANG = {
  dark: {
    bg: "radial-gradient(circle at 50% 38%, #3a311c 0%, #17150f 45%, #0d0c0a 80%)",
    frame: "rgba(198,160,82,0.75)", frame2: "rgba(198,160,82,0.3)",
    kick: "#c6a052", name: "#ecd59a", va: "#ffffff", date: "#ffffff", muted: "rgba(255,255,255,0.68)", rule: "#c6a052",
  },
  ivory: {
    bg: "radial-gradient(circle at 50% 40%, #ffffff 0%, #fbf8f1 70%, #f3ead6 100%)",
    frame: "#c6a052", frame2: "rgba(198,160,82,0.45)",
    kick: "#8f6c22", name: "#0d0c0a", va: "#5f5849", date: "#1b1913", muted: "#5f5849", rule: "#c6a052",
  },
  gold: {
    bg: "linear-gradient(135deg, #8f6c22 0%, #c6a052 30%, #f1dc9c 50%, #c6a052 70%, #8f6c22 100%)",
    frame: "rgba(255,255,255,0.85)", frame2: "rgba(255,255,255,0.45)",
    kick: "#2a2110", name: "#0d0c0a", va: "#2a2110", date: "#0d0c0a", muted: "#2a2110", rule: "#0d0c0a",
  },
};

// Matnni so'z chegarasida qisqartiradi
const cut = (t, n) => (t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, "").replace(/[,·\s]+$/, "") + "…");

const h = (type, style, children) => ({ type, props: { style: { display: "flex", ...style }, children } });

function nameSize(text) {
  const n = text.length;
  return n <= 10 ? 150 : n <= 16 ? 128 : n <= 22 ? 108 : n <= 30 ? 88 : 72;
}

/** satori uchun element daraxti. info — describe() natijasi; brand — bosh sahifa rasmi. */
export function ogTree(info, brand = false) {
  const c = RANG[info.uslub] || RANG.dark;
  const nameParts = [];
  if (brand) {
    nameParts.push(h("span", { fontFamily: "Great Vibes", fontSize: 140, color: c.name }, "Onlayn Taklifnoma"));
  } else {
    const all = info.names.join(" va ");
    const fs = nameSize(all);
    info.names.forEach((n, i) => {
      if (i > 0) nameParts.push(h("span", { fontFamily: "Cormorant", fontStyle: "italic", fontSize: Math.round(fs * 0.36), color: c.va, margin: `0 ${Math.round(fs * 0.22)}px`, paddingTop: Math.round(fs * 0.2) }, "va"));
      nameParts.push(h("span", { fontFamily: "Great Vibes", fontSize: fs, color: c.name, lineHeight: 1.25 }, n));
    });
  }
  const rule = h("div", { width: 120, height: 2, background: c.rule, margin: "26px 0 22px" }, []);
  const lines = brand
    ? [
        h("div", { fontFamily: "Cormorant", fontSize: 44, fontWeight: 600, color: c.date }, "Nikoh · Sunnat · Tadbirlar"),
        h("div", { fontFamily: "Montserrat", fontSize: 22, fontWeight: 600, letterSpacing: 4, color: c.muted, marginTop: 14 }, "MUSIQA, XARITA VA MEHMONLAR JAVOBI BILAN"),
      ]
    : [
        h("div", { fontFamily: "Montserrat", fontSize: 40, fontWeight: 600, letterSpacing: 6, color: c.date }, info.dateShort),
        h("div", { fontFamily: "Montserrat", fontSize: 22, fontWeight: 600, letterSpacing: 4, color: c.muted, marginTop: 12, maxWidth: 1000, textAlign: "center" },
          [info.dateLong.split(",")[0], info.time && `soat ${info.time}`, cut(info.venue, 44)].filter(Boolean).join(" · ").toUpperCase()),
      ];
  if (!brand && info.izoh) lines.unshift(h("div", { fontFamily: "Cormorant", fontStyle: "italic", fontSize: 34, color: c.va, marginBottom: 12 }, String(info.izoh).slice(0, 60)));

  return h("div", { width: 1200, height: 630, background: c.bg, alignItems: "center", justifyContent: "center", position: "relative" }, [
    h("div", { position: "absolute", top: 26, left: 26, right: 26, bottom: 26, border: `2px solid ${c.frame}` }, []),
    h("div", { position: "absolute", top: 38, left: 38, right: 38, bottom: 38, border: `1px solid ${c.frame2}` }, []),
    h("div", { flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "0 90px" }, [
      h("div", { fontFamily: "Montserrat", fontSize: 24, fontWeight: 700, letterSpacing: 9, color: c.kick, marginBottom: 6 }, (brand ? "Bayramingizga munosib taklifnoma" : info.kick).toUpperCase()),
      h("div", { alignItems: "center", justifyContent: "center", flexWrap: "wrap" }, nameParts),
      rule,
      ...lines,
    ]),
  ]);
}

export const FONT_FILES = [
  ["Great Vibes", "great-vibes-400.woff", 400, "normal"],
  ["Cormorant", "cormorant-600.woff", 600, "normal"],
  ["Cormorant", "cormorant-600-italic.woff", 600, "italic"],
  ["Montserrat", "montserrat-600.woff", 600, "normal"],
  ["Montserrat", "montserrat-700.woff", 700, "normal"],
];
