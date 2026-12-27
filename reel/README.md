# Reels: "Claude bilan montaj" (1080×1920, 25 s, MP4)

Hammasi kodda: 3D sahna — three.js, plakatlar — canvas, musiqa va effektlar — Python (numpy) sintezi.

```bash
npm install
node render.mjs                      # out/reel.mp4
node render.mjs --preview 2,6.5,14   # out/preview/*.png + tekshiruv (plakat kadrda, matn chegarada)
```

- Matn, ranglar, yorliq: `config.mjs` (`*so'z*` — qalin asosiy so'z).
- `ovoz.mp3` ni shu papkaga qo'ysangiz, gap bo'laklari (pauzalar bo'yicha) topiladi,
  plakatlar va so'zlar ovozga moslanadi, musiqa ovoz ostida pasayadi.
- Kerak: Node 18+, Playwright Chromium, ffmpeg, Python 3 + numpy.
