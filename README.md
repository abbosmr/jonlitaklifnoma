# Onlayn Taklifnoma

Sayt fayllari:

| Fayl | Vazifasi |
|---|---|
| `index.html` | Asosiy sayt: bo‘limlar, taklifnomalar, “Yaratish” oynasi |
| `admin.html` | Buyurtmalarni ko‘rish sahifasi (faqat siz uchun, parol bilan) |
| `config.js` | Buyurtmalar yuboriladigan manzil (bir marta sozlanadi) |
| `google-apps-script.gs` | Google Jadvalga qo‘yiladigan kod (buyurtmalarni saqlaydi) |
| `t/index.html` | Mehmonlarga yuboriladigan taklifnoma sahifasi (shablon) |
| `t/data/*.json` | Har bir mijozning taklifnoma ma’lumotlari |
| `privacy.html` | Maxfiylik siyosati sahifasi |
| `supabase/buyurtmalar.sql` | Supabase'da buyurtmalar jadvalini yaratuvchi SQL |
| `_redirects` | Netlify uchun: `/t/jasur-madina` ko‘rinishidagi chiroyli havolalar |

## Buyurtmalar Telegram'ga keladi

“Yaratish” oynasida “Yuborish” bosilganda buyurtma `netlify/functions/buyurtma.mjs` funksiyasi
orqali Telegram'ingizga yuboriladi (joylashuv qo‘shilgan bo‘lsa — xaritadagi nuqta ham).
Bot tokeni va chat ID **kodda yo‘q**, ular faqat Netlify sozlamalarida saqlanadi.

### Sozlash (bir marta)

1. Telegram'da **@BotFather** ga yozing → `/newbot` → bot nomini kiriting.
   BotFather bergan **tokenni** nusxalang (ko‘rinishi: `123456789:AA...`). Uni hech kimga bermang.
2. O‘zingiz yaratgan botni oching va **Start** ni bosing (aks holda bot sizga yozolmaydi).
3. **Chat ID** ni bilish uchun Telegram'da **@userinfobot** ga yozing — u sizning ID raqamingizni beradi.
   Buyurtmalar guruhga kelsin desangiz: botni guruhga qo‘shing, guruh ID si `-100...` bilan boshlanadi.
4. **app.netlify.com** → saytingiz → **Site configuration → Environment variables → Add a variable**:
   - `TELEGRAM_BOT_TOKEN` = 1-qadamdagi token
   - `TELEGRAM_CHAT_ID` = 3-qadamdagi ID
5. **Deploys → Trigger deploy → Deploy site** — o‘zgaruvchilar shundan keyin kuchga kiradi.
6. Saytdan sinov buyurtma yuboring — Telegram'ga xabar kelishi kerak.

## Buyurtmalar Supabase bazasiga ham yoziladi

Buyurtma Telegram'ga yuborilishidan oldin Supabase'dagi `buyurtmalar` jadvaliga yoziladi:
ism, oila, telefon, bo‘lim, taklifnoma, tafsilot (sana, soat, manzil, xarita) va rozilik.
Bazaga yozib bo‘lmasa ham Telegram xabari baribir keladi — xato faqat Netlify logiga yoziladi
(**Logs → Functions → buyurtma**, `Supabase:` bilan boshlanadigan qatorlar).

### Sozlash (bir marta)

1. **supabase.com** → loyihangiz → **SQL Editor** → `supabase/buyurtmalar.sql` faylidagi kodni qo‘yib **Run** bosing.
2. **Project Settings → API Keys** dan oling:
   - loyiha manzili (`https://....supabase.co`);
   - **secret** kalit (`sb_secret_...`). Uni hech kimga bermang va kodga yozmang.
3. **app.netlify.com** → **Site configuration → Environment variables** ga qo‘shing:
   - `SUPABASE_URL` = loyiha manzili
   - `SUPABASE_SECRET_KEY` = secret kalit
4. **Deploys → Trigger deploy → Deploy site**.
5. Tekshirish: brauzerda `/.netlify/functions/buyurtma` ni oching — `SUPABASE_URL` va `SUPABASE_SECRET_KEY` yonida “bor” yozilishi kerak.
   Keyin sinov buyurtma yuboring va Supabase'da **Table Editor → buyurtmalar** ni oching.

Logda ko‘rinishi mumkin bo‘lgan xatolar:
- `Supabase: 400 ... PGRST204` — jadvalda kerakli ustun yo‘q (jadval boshqa SQL bilan yaratilgan). `supabase/buyurtmalar.sql` bilan qayta yarating.
- `Supabase: 401 ... 42501` — jadvalga ruxsat yo‘q. SQL fayldagi `grant ...` qatorini ishga tushiring;
  yordam bermasa, `SUPABASE_SECRET_KEY` `sb_secret_` bilan boshlanishini tekshiring.

## Rozilik va maxfiylik siyosati

Buyurtma oynasida “Ma’lumotlarim buyurtmani bajarish uchun ishlatilishiga roziman” belgisi majburiy:
qo‘yilmasa “Yuborish” tugmasi chiqmaydi, server ham bunday buyurtmani qabul qilmaydi.
Yonidagi havola `privacy.html` sahifasini ochadi (u saytning pastki qismida ham bor).
Saqlash muddati yoki aloqa ma’lumotlari o‘zgarsa, `privacy.html` ni yangilang.

### Spamdan himoya

- Bo‘sh yoki juda uzun maydonlar qabul qilinmaydi (saytda ham, serverda ham tekshiriladi).
- Botlar uchun yashirin maydon va “4 soniyadan tez to‘ldirilgan forma” tekshiruvi.
- Boshqa saytlardan yuborilgan so‘rovlar rad etiladi.
- Bitta qurilmadan 10 daqiqada 5 tadan ortiq buyurtma qabul qilinmaydi.

Xato bo‘lsa (masalan, internet yo‘q), mijozga telefon raqamingiz ko‘rsatiladi.
Buyurtmaning nusxasi Google Jadvalga ham yoziladi (quyida), shuning uchun `admin.html` ham ishlashda davom etadi.

## Telegram va WhatsApp'da chiroyli ko‘rinish

Taklifnoma havolasi (`/t/<havola>`) Telegram, WhatsApp yoki Instagram'ga tashlanganda
ismlar, sana va to‘yxona yozilgan rasm hamda sarlavha chiqadi. Hech narsa sozlash shart emas —
namunalar uchun ham, admin sahifasida tasdiqlangan taklifnomalar uchun ham avtomatik ishlaydi.

- `netlify/functions/sahifa.mjs` — tarmoqlar havolani ochganda sahifaga sarlavha, izoh va rasmni qo‘yadi.
- `netlify/functions/og.mjs` — 1200×630 rasmni chizadi (`/og/<havola>.png`), dizaynga mos rangda.
- `netlify/lib/taklifnoma.mjs` — ikkalasi uchun umumiy kod.
- `og-assets/` — rasm uchun shriftlar (Great Vibes, Cormorant Garamond, Montserrat — SIL Open Font
  License) va rasm chizuvchi `resvg.wasm`.
- `og.png` — bosh sahifa havolasi uchun rasm.

Telegram ko‘rinishni bir marta saqlab qo‘yadi. Taklifnoma tahrirlansa, rasm havolasi o‘zgaradi;
eski xabardagi ko‘rinishni yangilash uchun Telegram'da **@WebpageBot** ga havolani yuboring.

## Surat taklifnoma (video emas, rasm)

Har bir taklifnoma uchun telefonga mos tik rasm (1080×1350 PNG) avtomatik chiziladi:
ismlar, taklif matni, sana va soat, to‘yxona nomi va manzili, taklif qiluvchi oila.
Rang dizaynga mos (qora-oltin, oq yoki oltin). Uni Telegram, WhatsApp yoki Instagram'da
rasm sifatida yuborish mumkin.

- Manzil: `/surat/<havola>.png` (ko‘rish), `/surat/<havola>.png?yukla=1` (yuklab olish).
- `admin.html` da tasdiqlangan taklifnoma ostida **“Surat taklifnoma (PNG)”** tugmasi.
- Mehmon sahifasining pastida **“Taklifnomani rasm sifatida saqlash”** tugmasi.
- Kod: `netlify/functions/surat.mjs` va `netlify/lib/taklifnoma.mjs` dagi `suratTree`.

## Buyurtmalar qayerga tushadi?

Mijoz “Yuborish” tugmasini bosganda ma’lumotlar **sizning shaxsiy Google Jadvalingizga**
yoziladi. Jadvalni faqat siz ko‘rasiz. Saytdagi `admin.html` sahifasida ham ularni ko‘rish mumkin,
lekin faqat parol bilan, va parol saytning kodida emas, Google tomonda saqlanadi.

Sozlanmaguncha sayt **sinov rejimida** ishlaydi: buyurtmalar faqat yuborilgan brauzerning o‘zida
saqlanadi, sizga yetib kelmaydi.

## Sozlash (bir marta, ~10 daqiqa)

1. [sheets.new](https://sheets.new) orqali yangi Google Jadval oching, nomini masalan
   “Taklifnoma buyurtmalari” qo‘ying.
2. Menyudan **Kengaytmalar → Apps Script** (Extensions → Apps Script) ni oching.
3. U yerdagi kodni o‘chirib, `google-apps-script.gs` faylining butun matnini joylang va saqlang.
4. Chapdagi ⚙️ **Project Settings → Script properties** bo‘limida xususiyat qo‘shing:
   - `ADMIN_KEY` — admin sahifasi paroli (uzun va murakkab bo‘lsin).
   - (ixtiyoriy) `NOTIFY_EMAIL` — har bir yangi buyurtma haqida xat boradigan email.
5. **Deploy → New deployment** → turi **Web app**:
   - *Execute as*: **Me**
   - *Who has access*: **Anyone**
   
   “Deploy” ni bosing, Google ruxsat so‘raydi — ruxsat bering.
6. Berilgan **Web app URL** manzilini (`https://script.google.com/macros/s/.../exec`)
   nusxalab, `config.js` fayliga yozing:

   ```js
   window.TAKLIFNOMA_API = "https://script.google.com/macros/s/.../exec";
   ```
7. O‘zgarishni GitHub’ga yuklang. Endi saytdan sinov buyurtma yuboring va
   `sizning-saytingiz/admin.html` sahifasiga parol bilan kiring.

> Apps Script kodini keyin o‘zgartirsangiz: **Deploy → Manage deployments → ✏️ → Version: New version**.
> Shunda manzil o‘zgarmaydi.

## Admin sahifasi

`admin.html` saytning hech qayerida havola sifatida ko‘rsatilmagan va qidiruv tizimlaridan
yashirilgan. Unda:

- barcha buyurtmalar (eng yangisi tepada), bo‘lim bo‘yicha saralash va qidiruv;
- 30 daqiqadan oshib ketgan, hali bog‘lanilmagan buyurtmalar qizil rangda ko‘rinadi;
- “Qo‘ng‘iroq qilish” va “Bog‘lanildi deb belgilash” tugmalari;
- har bir buyurtma uchun **“Taklifnomani tayyorlash”** (pastga qarang).

## Taklifnomani avtomatik yaratish (admin sahifasidan)

Mijoz saytda buyurtma bersa, uning ma’lumotlari va tanlagan dizayni Google Jadvalga saqlanadi.
Taklifnoma yaratish uchun GitHub’ga kirish shart emas:

1. `admin.html` → buyurtma ostidagi **“Taklifnomani tayyorlash”**.
2. Ma’lumotlar o‘zi to‘ladi: ismlar, sana, soat, kirish vaqti, manzil, mijoz bergan lokatsiya,
   taklif matni. Kerak bo‘lsa tuzating, **dizayn** va **musiqani** tanlang.
3. **“Oldindan ko‘rish”** — taklifnoma qanday ko‘rinishini yangi oynada ochadi.
4. **“Tasdiqlash va havola yaratish”** — havola darhol ishlaydi, masalan `saytingiz/t/sardor-laylo`.
5. **“WhatsApp’da yuborish”** (mijoz raqamiga) yoki **“Telegram’da yuborish”** — bir bosishda jo‘natasiz.

Keyin ham **“Tahrirlash”** (havola o‘zgarmaydi) yoki **“Havolani o‘chirish”** mumkin.
Tasdiqlanmagan taklifnoma mehmonlarga ochilmaydi — to‘lovdan keyin tasdiqlash qulay.
Taklifnomalar jadvalning “Buyurtmalar” varag‘ida (M–O ustunlar) saqlanadi.

## Yangi taklifnoma qo‘shish

`index.html` ichidagi `<article class="card" data-cat="...">` bloklaridan birini nusxalab,
matnini o‘zgartiring. `data-cat` qiymati: `sunnat`, `nikoh` yoki `tadbir`.
Dizayn turi: `v-noir`, `v-ivory`, `v-gold`, `v-lattice`, `v-arch`.

## Taklifnomani fayl orqali yaratish (qo‘lda)

Odatda admin sahifasi yetarli. Bu usul saytdagi namunalar uchun ishlatiladi.

Har bir dizaynning tayyor namunasi bor. Mijoz tanlagan dizayn namunasini asos qilib oling:

| Dizayn (saytdagi nomi) | `dizayn` qiymati | Namuna fayli |
|---|---|---|
| Oltin toj (sunnat) | `oltin-toj` | `t/data/namuna-oltin-toj.json` |
| Shahzodalar (sunnat) | `shahzodalar` | `t/data/namuna-shahzodalar.json` |
| Milliy naqsh (sunnat) | `milliy-naqsh` | `t/data/namuna-milliy-naqsh.json` |
| Oltin uzuklar (nikoh) | `oltin-uzuklar` | `t/data/jasur-madina.json` |
| Oq atirgul (nikoh) | `oq-atirgul` | `t/data/namuna-oq-atirgul.json` |
| Oltin ark (nikoh) | `oltin-ark` | `t/data/namuna-oltin-ark.json` |
| Oltin yubiley (tadbir) | `oltin-yubiley` | `t/data/namuna-oltin-yubiley.json` |
| Tug‘ilgan kun (tadbir) | `tugilgan-kun` | `t/data/namuna-tugilgan-kun.json` |
| Korporativ (tadbir) | `korporativ` | `t/data/namuna-korporativ.json` |

1. Kerakli namuna faylini nusxalab, yangi nom bering, masalan
   `t/data/sardor-laylo.json`. Nomda faqat kichik lotin harflari, raqam va `-` bo‘lsin.
   `namuna-` bilan boshlanadigan nomlarni ishlatmang — ular saytdagi namunalar.
2. Fayl ichidagi ma’lumotlarni mijoz yuborgan ma’lumotlar bilan almashtiring:

   | Maydon | Nima yoziladi |
   |---|---|
   | `tur` | `nikoh`, `sunnat` yoki `tadbir` |
   | `dizayn` | Yuqoridagi jadvaldan |
   | `kuyov`, `kelin` | Nikoh to‘yi: ismlar |
   | `bolalar` | Sunnat to‘yi: `["Abdulloh", "Umar"]` (bitta yoki bir nechta) |
   | `nomi` | Tadbir: katta yoziladigan nom, masalan `"60 yosh"` yoki `"Soliha"` |
   | `sarlavha` | (ixtiyoriy) Tepadagi yozuv, masalan `"Yubileyga taklif"` |
   | `izoh` | (ixtiyoriy) Nom ostidagi kichik yozuv, masalan `"5 yoshga to‘lyapti!"` |
   | `sana` | To‘y kuni va soati, Toshkent vaqtida: `"2026-12-20T18:00"` |
   | `oila` | Taklif qiluvchi oila: `"Aliyevlar oilasi"` |
   | `matn` | Taklif matni |
   | `manzil.nomi`, `manzil.manzil` | To‘yxona nomi va to‘liq manzil |
   | `manzil.xarita` | (ixtiyoriy) Yandex xaritadagi aniq joy havolasi |
   | `dastur` | (ixtiyoriy) Kecha dasturi; kerak bo‘lmasa `[]` qoldiring |
   | `javob_muddati` | (ixtiyoriy) Mehmonlar qaysi kungacha javob bersin: `"2026-12-15"` |
   | `rasm` | (ixtiyoriy) Rasm manzili; bo‘sh bo‘lsa rasm ko‘rinmaydi |
   | `musiqa` | (ixtiyoriy) Bo‘sh bo‘lsa — turga mos kuy. `"nikoh"`, `"sunnat"` yoki `"tadbir"` — istalgan kuyni tanlash. Yoki o‘z .mp3 faylingiz manzili |

3. Faylni GitHub’ga yuklang. Bir-ikki daqiqada mijozning havolasi tayyor:
   `https://saytingiz/t/sardor-laylo`. Shu havolani mijozga yuborasiz.

Mehmonlarning “Kelaman / Kela olmayman” javoblari Google Jadvaldagi **Javoblar** varag‘iga
tushadi va `admin.html` dagi **Mehmonlar javoblari** bo‘limida ko‘rinadi.

### Apps Script kodini yangilash

Mehmonlar javoblari ishlashi uchun Google’dagi kod ham yangilangan bo‘lishi kerak:

1. Jadvalda **Kengaytmalar → Apps Script** ni oching, eski kodni o‘chirib,
   `google-apps-script.gs` ning yangi matnini joylang va saqlang.
2. **Начать развертывание → Управление развертываниями** → ✏️ (tahrirlash) →
   **Версия: Новая версия** → **Начать развертывание**.
   Shunda manzil o‘zgarmaydi va `config.js` ga tegish shart emas.

## Musiqa

`t/media/` papkasidagi kuylar. “Oq tong”, “Shodiyona” va “Tantana” shu loyiha uchun noldan
yaratilgan original kuylar. “To‘ylar muborak” (Yig‘itali Abduqulov) ijrochi ruxsati bilan ishlatiladi:

| Fayl | Nomi | Uslubi | Qaysi taklifnomada |
|---|---|---|---|
| `toylar-muborak.mp3` | To‘ylar muborak (Yig‘itali Abduqulov), 12-soniyadan | Xonanda ijrosi, ijrochi ruxsati bilan | Nikoh to‘yi (standart) |
| `nikoh.mp3` | Oq tong | Sekin, romantik pianino | Nikoh to‘yi uchun muqobil: `"musiqa": "nikoh"` |
| `sunnat.mp3` | Shodiyona | Quvnoq qo‘ng‘iroqchalar va doira | Sunnat to‘yi |
| `tadbir.mp3` | Tantana | Tantanali, ulug‘vor | Tadbirlar |

Kuylar `scripts/kuylar.py` dasturi bilan yaratilgan (Python + numpy, keyin ffmpeg bilan mp3 ga).
Yangi kuy qo‘shish uchun .mp3 faylni `t/media/` ga qo‘ying va taklifnomada
`"musiqa": "fayl-nomi"` deb yozing (`.mp3` siz).
