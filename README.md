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
| `_redirects` | Netlify uchun: `/t/jasur-madina` ko‘rinishidagi chiroyli havolalar |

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
   - (ixtiyoriy) `TG_TOKEN` va `TG_CHAT_ID` — yangi buyurtma Telegramga ham kelishi uchun
     (@BotFather orqali bot yarating, botga bir xabar yozing, chat ID ni oling).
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
- “Qo‘ng‘iroq qilish” va “Bog‘lanildi deb belgilash” tugmalari.

## Yangi taklifnoma qo‘shish

`index.html` ichidagi `<article class="card" data-cat="...">` bloklaridan birini nusxalab,
matnini o‘zgartiring. `data-cat` qiymati: `sunnat`, `nikoh` yoki `tadbir`.
Dizayn turi: `v-noir`, `v-ivory`, `v-gold`, `v-lattice`, `v-arch`.

## Mijoz uchun taklifnoma yaratish

Namuna: **`/t/jasur-madina`** (ma’lumotlari `t/data/jasur-madina.json` faylida).

1. `t/data/jasur-madina.json` faylini nusxalab, yangi nom bering, masalan
   `t/data/sardor-laylo.json`. Nomda faqat kichik lotin harflari, raqam va `-` bo‘lsin.
2. Fayl ichidagi ma’lumotlarni mijoz yuborgan ma’lumotlar bilan almashtiring:

   | Maydon | Nima yoziladi |
   |---|---|
   | `kuyov`, `kelin` | Ismlar |
   | `sana` | To‘y kuni va soati, Toshkent vaqtida: `"2026-12-20T18:00"` |
   | `oila` | Taklif qiluvchi oila: `"Aliyevlar oilasi"` |
   | `matn` | Taklif matni |
   | `manzil.nomi`, `manzil.manzil` | To‘yxona nomi va to‘liq manzil |
   | `manzil.xarita` | (ixtiyoriy) Yandex xaritadagi aniq joy havolasi |
   | `dastur` | (ixtiyoriy) Kecha dasturi; kerak bo‘lmasa `[]` qoldiring |
   | `javob_muddati` | (ixtiyoriy) Mehmonlar qaysi kungacha javob bersin: `"2026-12-15"` |
   | `rasm` | (ixtiyoriy) Rasm manzili; bo‘sh bo‘lsa rasm ko‘rinmaydi |
   | `musiqa` | (ixtiyoriy) .mp3 manzili; bo‘sh bo‘lsa muloyim kuy avtomatik chalinadi |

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
