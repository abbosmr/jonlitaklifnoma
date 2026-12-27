// Vaqt jadvali: video (brauzer) ham, ovoz (python) ham shundan foydalanadi.
// voice — ovoz.mp3 dagi gap bo'laklari [{start,end}] (bo'lmasa null).

export const BUILD_OFFSETS = {
  bgClick: 0.02,
  circlePick: 0.05,
  circleDrop: 0.3,
  imagePick: 0.13,
  imageDrop: 0.42,
  textClick: 0.3,
  textStart: 0.33,
  textEnd: 0.6,
  clipDrop: 0.62,
};

export function parseWords(text) {
  const words = [];
  let bold = false;
  for (const raw of text.split(/\s+/).filter(Boolean)) {
    let w = raw;
    let b = bold;
    if (w.startsWith("*")) { b = true; w = w.slice(1); }
    let endBold = false;
    // "*Claude*ni" kabi holatlar uchun ichki yulduzchani ham olib tashlaymiz
    if (w.includes("*")) { endBold = true; w = w.replace(/\*/g, ""); }
    words.push({ w, bold: b });
    bold = b && !endBold;
  }
  return words;
}

// Ovoz bo'laklarini aynan plakatlar soniga keltirish
function fitSegments(segs, n) {
  segs = segs.map((s) => ({ ...s }));
  while (segs.length > n) {
    // eng qisqa pauzani birlashtiramiz
    let bi = 0, bg = Infinity;
    for (let i = 0; i < segs.length - 1; i++) {
      const g = segs[i + 1].start - segs[i].end;
      if (g < bg) { bg = g; bi = i; }
    }
    segs[bi] = { start: segs[bi].start, end: segs[bi + 1].end };
    segs.splice(bi + 1, 1);
  }
  while (segs.length < n) {
    // eng uzun bo'lakni teng ikkiga bo'lamiz
    let bi = 0;
    for (let i = 1; i < segs.length; i++)
      if (segs[i].end - segs[i].start > segs[bi].end - segs[bi].start) bi = i;
    const s = segs[bi], m = (s.start + s.end) / 2;
    segs.splice(bi, 1, { start: s.start, end: m }, { start: m, end: s.end });
  }
  return segs;
}

export function buildTimeline(cfg, voice = null) {
  const D = cfg.duration;
  const n = cfg.posters.length;
  let B = cfg.buildSeconds;
  const beat = 60 / cfg.bpm;
  let segs = null;

  if (voice && voice.length) {
    segs = fitSegments(voice.filter((s) => s.start < D - 0.5), n);
    // ovoz 4 soniyadan oldin boshlansa, yig'ish qismi qisqaradi
    B = Math.max(1.6, Math.min(B, segs[0].start - 0.45));
  }

  const posters = cfg.posters.map((p, k) => {
    const words = parseWords(p.text);
    let start, wordTimes;
    if (segs) {
      const s = segs[k];
      start = k === 0 ? B : Math.max(s.start - 0.45, B + k * 1.4);
      const speakStart = Math.max(s.start, start + 0.5);
      const speakEnd = Math.max(s.end, speakStart + 0.3 * words.length);
      const lens = words.map((w) => w.w.length + 2);
      const total = lens.reduce((a, b) => a + b, 0);
      let acc = 0;
      wordTimes = lens.map((l) => {
        const t = speakStart + (acc / total) * (speakEnd - speakStart);
        acc += l;
        return t - 0.12; // so'z eshitilishidan sal oldin tiniqlasha boshlaydi
      });
    } else {
      const per = (D - B) / n;
      // takt chegarasiga tekislash (120 BPM da 2 soniyalik takt)
      const bar = beat * 4;
      start = B + Math.floor((k * per) / bar + 1e-6) * bar;
      if (per < bar) start = B + k * per;
      const gap = Math.min(0.24, 2.4 / words.length);
      wordTimes = words.map((_, i) => start + 0.62 + i * gap);
    }
    return { ...p, index: k, start, words: words.map((w, i) => ({ ...w, t: wordTimes[i] })) };
  });
  posters.forEach((p, k) => (p.end = k < n - 1 ? posters[k + 1].start : D));

  const slot = (B - 0.2) / n;
  const build = posters.map((p, k) => ({ k, t0: 0.1 + k * slot }));
  const sc = Math.min(1, slot / 0.76); // qisqa yig'ishda harakatlar ham tezlashadi
  const O = Object.fromEntries(Object.entries(BUILD_OFFSETS).map(([k, v]) => [k, v * sc]));

  const clicks = [];
  for (const b of build) {
    for (const key of ["bgClick", "circlePick", "circleDrop", "imagePick", "imageDrop", "textClick", "clipDrop"])
      clicks.push(+(b.t0 + O[key]).toFixed(4));
  }
  clicks.sort((a, b) => a - b);

  const events = {
    clicks,
    whooshes: posters.map((p) => p.start),
    words: posters.flatMap((p) => p.words.map((w) => ({ t: w.t, bold: w.bold }))),
    impact: B,
    riser: [Math.max(0, B - 1.6), B],
    typing: [0, D],
  };

  return {
    label: cfg.label, width: cfg.width, height: cfg.height, fps: cfg.fps,
    duration: D, build: B, bpm: cfg.bpm, buildOffsets: O, buildSlots: build, slot,
    posters, events, voice: !!segs,
  };
}
