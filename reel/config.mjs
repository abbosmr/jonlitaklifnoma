// Reels sozlamalari. Matnni shu yerda o'zgartiring.
// *yulduzcha* ichidagi so'z — asosiy so'z (qalin chiqadi).
export default {
  label: "Claude bilan montaj", // tepadagi oq yorliq
  width: 1080,
  height: 1920,
  fps: 30,
  duration: 25,
  buildSeconds: 4, // agent kursorlari plakatlarni yig'adigan qism
  bpm: 120,
  posters: [
    { text: "Men olma yedim, *Claude* montaj qildi", bg: "#F6EACB", circle: "#FF4712", image: "appleBitten" },
    { text: "Siz esa *hali ham* montaj qilyapsiz", bg: "#14120E", circle: "#FF4712", image: "clock" },
    { text: "*Claudeni* yaxshilab o‘rganing", bg: "#FF4712", circle: "#F6EACB", image: "gradCap" },
    { text: "Maza qilib *olma* yeng", bg: "#F6EACB", circle: "#14120E", image: "apple" },
    { text: "O‘rganish uchun *Telegramdan* yozing", bg: "#14120E", circle: "#FF4712", image: "plane" },
  ],
};
