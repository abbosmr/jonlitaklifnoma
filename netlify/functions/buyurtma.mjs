// Buyurtma oynasidagi ma'lumotlarni Telegram'ga yuboruvchi Netlify funksiyasi.
// Manzil: /.netlify/functions/buyurtma
//
// Bot tokeni va chat ID faqat Netlify muhit o'zgaruvchilaridan olinadi:
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
// (Netlify: Site configuration → Environment variables). Kodda saqlanmaydi.
//
// Buyurtma Telegram'ga yuborilishidan oldin Supabase'dagi «buyurtmalar» jadvaliga ham yoziladi.
// Manzil va kalit ham faqat muhit o'zgaruvchilaridan: SUPABASE_URL, SUPABASE_SECRET_KEY.
// Bazaga yozib bo'lmasa ham Telegram xabari baribir ketadi — xato faqat logga yoziladi.
// Jadvalni yaratish uchun SQL: supabase/buyurtmalar.sql

const MAX_BODY = 6000;            // so'rov hajmi chegarasi (bayt)
const MIN_FILL_MS = 4000;         // formani 4 soniyadan tez to'ldirish — bot belgisi
const RATE_LIMIT = 5;             // bitta IP dan...
const RATE_WINDOW_MS = 10 * 60e3; // ...10 daqiqada 5 tadan ortiq buyurtma qabul qilinmaydi
const DB_TIMEOUT_MS = 6000;       // baza javob bermasa, Telegram'ni kutib qoldirmaymiz

// Maydonlar: [majburiymi, eng ko'p uzunlik]
const FIELDS = {
  bolim:      [true, 40],
  taklifnoma: [true, 60],
  kuyov:      [false, 60],
  kelin:      [false, 60],
  ismlar:     [false, 120],
  kun:        [true, 10],
  hafta:      [true, 12],
  soat:       [true, 5],
  kirish:     [false, 5],
  oila:       [true, 120],
  manzil:     [true, 200],
  xarita:     [false, 300],
  lat:        [false, 12],
  lon:        [false, 12],
  telefon:    [true, 20],
};
const NOMLAR = {
  bolim: "Bo‘lim", taklifnoma: "Taklifnoma", kuyov: "Kuyov ismi", kelin: "Kelin ismi", ismlar: "Ismlar",
  kun: "Sana", hafta: "Hafta kuni", soat: "Soat", kirish: "Kirish vaqti", oila: "Oila ismi",
  manzil: "Manzil", xarita: "Xarita havolasi", lat: "Joylashuv", lon: "Joylashuv", telefon: "Telefon raqam",
};
const BOLIMLAR = ["Nikoh to‘yi", "Sunnat to‘yi", "Tadbir"];
const HAFTA = ["dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba", "yakshanba"];

const hits = new Map(); // funksiya nusxasi ichidagi oddiy cheklov (to'liq himoya emas, lekin spamni sekinlashtiradi)

const json = (status, obj) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8" } });

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function clean(v, max) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max + 1);
}

function validate(raw) {
  const d = {};
  for (const [key, [required, max]] of Object.entries(FIELDS)) {
    const v = clean(raw[key], max);
    if (v.length > max) return `“${NOMLAR[key]}” juda uzun`;
    if (required && !v) return "Barcha qatorlarni to‘ldiring";
    d[key] = v;
  }
  if (!BOLIMLAR.includes(d.bolim)) return "Noto‘g‘ri bo‘lim";
  if (d.bolim === "Nikoh to‘yi" ? !(d.kuyov && d.kelin && d.kirish) : !d.ismlar) return "Barcha qatorlarni to‘ldiring";
  if (!/^\d{2}\.\d{2}\.\d{4}$/.test(d.kun)) return "Sana noto‘g‘ri";
  if (!HAFTA.includes(d.hafta)) return "Hafta kuni noto‘g‘ri";
  if (!/^\d{2}:\d{2}$/.test(d.soat) || (d.kirish && !/^\d{2}:\d{2}$/.test(d.kirish))) return "Vaqt noto‘g‘ri";
  if (!/^998\d{9}$/.test(d.telefon.replace(/\D/g, ""))) return "Telefon raqam noto‘g‘ri";
  if (d.xarita && !/^https:\/\/\S+$/i.test(d.xarita)) return "Xarita havolasi noto‘g‘ri";
  const lat = Number(d.lat), lon = Number(d.lon);
  if (raw.rozilik !== true) return "Ma’lumotlardan foydalanishga rozilik belgisini qo‘ying";
  d.rozilik = true;
  d.coords = d.lat && d.lon && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
  return d;
}

function message(d) {
  const L = [];
  L.push(`<b>🆕 Yangi buyurtma — ${esc(d.bolim)}</b>`);
  L.push(`Taklifnoma: <b>${esc(d.taklifnoma)}</b>`, "");
  if (d.bolim === "Nikoh to‘yi") {
    L.push(`🤵 Kuyov: <b>${esc(d.kuyov)}</b>`, `👰 Kelin: <b>${esc(d.kelin)}</b>`);
  } else {
    L.push(`${d.bolim === "Tadbir" ? "🎉 Tadbir" : "👦 Bolalar"}: <b>${esc(d.ismlar)}</b>`);
  }
  L.push(`📅 Sana: <b>${esc(d.kun)}, ${esc(d.hafta)}</b>`);
  L.push(`🕕 Soat: <b>${esc(d.soat)}</b>`);
  if (d.kirish) L.push(`💍 Kelin-kuyov kirish vaqti: <b>${esc(d.kirish)}</b>`);
  L.push(`👪 ${d.bolim === "Tadbir" ? "Tashkilotchi" : "Oila"}: ${esc(d.oila)}`);
  L.push(`📍 Manzil: ${esc(d.manzil)}`);
  if (d.xarita) L.push(`🗺 Xarita: ${esc(d.xarita)}`);
  if (d.coords) L.push(`🧭 Joylashuv: https://maps.google.com/?q=${d.coords.lat},${d.coords.lon}`);
  L.push(`📞 Telefon: <b>${esc(d.telefon)}</b>`);
  L.push("✅ Ma’lumotlardan foydalanishga rozilik berilgan", "", "⏱ 30 daqiqa ichida bog‘laning.");
  return L.join("\n");
}

// Supabase'ga yozish (PostgREST orqali, qo'shimcha kutubxonasiz).
// Xato bo'lsa — faqat logga yoziladi, buyurtma to'xtamaydi.
async function saveToDb(d) {
  const base = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SECRET_KEY || "").trim();
  if (!base || !key) { console.error("Supabase: SUPABASE_URL yoki SUPABASE_SECRET_KEY sozlanmagan — bazaga yozilmadi"); return; }
  const row = {
    ism: d.bolim === "Nikoh to‘yi" ? `${d.kuyov} va ${d.kelin}` : d.ismlar,
    oila: d.oila,
    telefon: d.telefon,
    bolim: d.bolim,
    taklifnoma: d.taklifnoma,
    tafsilot: {
      kuyov: d.kuyov || null, kelin: d.kelin || null, ismlar: d.ismlar || null,
      sana: d.kun, hafta: d.hafta, soat: d.soat, kirish: d.kirish || null,
      manzil: d.manzil, xarita: d.xarita || null,
      lat: d.coords ? d.coords.lat : null, lon: d.coords ? d.coords.lon : null,
    },
    rozilik: d.rozilik,
  };
  try {
    const r = await fetch(`${base}/rest/v1/buyurtmalar`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(row),
      signal: AbortSignal.timeout(DB_TIMEOUT_MS),
    });
    if (!r.ok) console.error(`Supabase: ${r.status} ${(await r.text().catch(() => "")).slice(0, 300)}`);
    else console.log(`Supabase: yozildi (${r.status})`);
  } catch (e) {
    console.error(`Supabase: ${e.name === "TimeoutError" ? "javob kelmadi" : e.message}`);
  }
}

// Brauzerda funksiya manzili ochilganda: Supabase sozlamasini tekshirish (kalitning o'zi ko'rsatilmaydi)
async function dbStatus() {
  const base = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SECRET_KEY || "").trim();
  const out = {
    SUPABASE_URL: base ? "bor" : "YO‘Q",
    SUPABASE_SECRET_KEY: !key ? "YO‘Q"
      : key.startsWith("sb_secret_") ? "bor (secret — to‘g‘ri)"
      : key.startsWith("sb_publishable_") ? "NOTO‘G‘RI: bu publishable (ochiq) kalit, secret kalit kerak"
      : key.startsWith("eyJ") ? "bor (eski JWT kalit — service_role bo‘lishi kerak)"
      : "bor, lekin ko‘rinishi notanish",
  };
  if (!base || !key) return out;
  try { out.SUPABASE_LOYIHA = new URL(base).host; } catch { out.SUPABASE_LOYIHA = "manzil noto‘g‘ri"; return out; }
  try {
    const r = await fetch(`${base}/rest/v1/buyurtmalar?select=id&limit=1`, {
      headers: { apikey: key }, signal: AbortSignal.timeout(DB_TIMEOUT_MS),
    });
    const t = await r.text().catch(() => "");
    out.SUPABASE_JADVAL = r.ok ? "ulanish ishlayapti" : `xato ${r.status}: ${t.slice(0, 200)}`;
  } catch (e) {
    out.SUPABASE_JADVAL = `ulanib bo‘lmadi: ${e.name === "TimeoutError" ? "javob kelmadi" : e.message}`;
  }
  return out;
}

async function tg(token, method, payload) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(`Telegram ${method}: ${j.description || r.status}`);
  return j;
}

export default async (req, context) => {
  if (req.method !== "POST") {
    // Tekshiruv uchun: brauzerda ochilganda sozlamalar bor-yo'qligini ko'rsatadi (qiymatlarning o'zini emas)
    const tok = process.env.TELEGRAM_BOT_TOKEN || "", chat = process.env.TELEGRAM_CHAT_ID || "";
    return json(405, {
      ok: false, xato: "Faqat POST",
      funksiya: "ishlayapti",
      TELEGRAM_BOT_TOKEN: tok ? (/^\d+:[\w-]{30,}$/.test(tok.trim()) ? "bor" : "bor, lekin ko‘rinishi noto‘g‘ri") : "YO‘Q",
      TELEGRAM_CHAT_ID: chat ? (/^-?\d+$/.test(chat.trim()) ? "bor" : "bor, lekin faqat raqam bo‘lishi kerak") : "YO‘Q",
      ...(await dbStatus()),
    });
  }

  // Boshqa saytlardan yuborilgan so'rovlarni rad etamiz
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(req.url).host) return json(403, { ok: false, xato: "Ruxsat yo‘q" });
    } catch { return json(403, { ok: false, xato: "Ruxsat yo‘q" }); }
  }

  const text = await req.text();
  if (!text || text.length > MAX_BODY) return json(413, { ok: false, xato: "Forma bo‘sh yoki juda katta" });
  let raw;
  try { raw = JSON.parse(text); } catch { return json(400, { ok: false, xato: "Noto‘g‘ri so‘rov" }); }
  if (!raw || typeof raw !== "object") return json(400, { ok: false, xato: "Noto‘g‘ri so‘rov" });

  // Spam: yashirin maydon to'ldirilgan yoki forma juda tez yuborilgan — jimgina "qabul qilindi" deymiz
  if (raw.website || !(Number(raw.t) >= MIN_FILL_MS)) return json(200, { ok: true });

  // IP bo'yicha oddiy cheklov
  const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") || "nomalum";
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (list.length >= RATE_LIMIT) return json(429, { ok: false, xato: "Juda ko‘p urinish. Birozdan so‘ng qayta urining." });

  const d = validate(raw);
  if (typeof d === "string") return json(400, { ok: false, xato: d });

  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim(), chat = (process.env.TELEGRAM_CHAT_ID || "").trim();
  if (!token || !chat) {
    console.error("TELEGRAM_BOT_TOKEN yoki TELEGRAM_CHAT_ID sozlanmagan");
    return json(500, { ok: false, xato: "Server sozlanmagan" });
  }

  // Avval bazaga yozamiz (xato bo'lsa ham davom etamiz)
  await saveToDb(d);

  try {
    const sent = await tg(token, "sendMessage", {
      chat_id: chat, text: message(d), parse_mode: "HTML", disable_web_page_preview: true,
    });
    if (d.coords) {
      await tg(token, "sendLocation", {
        chat_id: chat, latitude: d.coords.lat, longitude: d.coords.lon,
        reply_to_message_id: sent.result?.message_id,
      }).catch((e) => console.error(e.message)); // joylashuv yuborilmasa ham buyurtma qabul qilingan
    }
  } catch (e) {
    console.error(e.message);
    return json(502, { ok: false, xato: "Telegram'ga yuborib bo‘lmadi", sabab: e.message.replace(/bot\d+:[\w-]+/g, "bot***").slice(0, 120) });
  }

  list.push(now); hits.set(ip, list);
  return json(200, { ok: true });
};
