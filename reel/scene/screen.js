// Noutbuk ekranidagi montaj dasturi (2880x1800 tekstura).
import { clamp, lerp, easeOutCubic, easeInOutCubic, easeOutBack, rgba, roundRect, makeCanvas, rand } from "./util.js";
import {
  PL_W, PL_H, CIRCLE, TEXT_BOX, layoutText, palette, playState, drawPosterFull,
  drawCircleEl, drawImageEl, drawWords, drawChrome,
} from "./poster.js";

export const SW = 2880, SH = 1800;
const TOP = 76;
// o'ngdagi katta vertikal plakat
export const PH = SH - TOP - 34 - 40;
export const PW = Math.round((PH * 9) / 16);
export const PX = SW - 44 - PW;
export const PY = TOP + 34;
const PS = PW / PL_W; // plakat mantiqiy -> ekran
// chap ustun
const LX = 40, LW = PX - 40 - 44;
const CODE = { x: LX, y: TOP + 34, w: LW, h: 1010 };
const TL = { x: LX, y: CODE.y + CODE.h + 26, w: LW, h: SH - (CODE.y + CODE.h + 26) - 40 };

const BG = "#16171B", PANEL = "#1E2026", LINE = "#2B2E36", TXT = "#C9CDD6", DIM = "#6B7280";
const AGENTS = [
  { name: "Agent 1", color: "#3B82F6" },
  { name: "Agent 2", color: "#22C55E" },
  { name: "Agent 3", color: "#A855F7" },
  { name: "Agent 4", color: "#F5B400" },
];

const CODE_TEXT = `// reel.js — 1080x1920, 25 soniya
import { Sahna, Plakat, Timeline } from "./montaj";

const ranglar = ["#F6EACB", "#14120E", "#FF4712"];
const gaplar = [
  "Men olma yedim, Claude montaj qildi",
  "Siz esa hali ham montaj qilyapsiz",
  "Claudeni yaxshilab o‘rganing",
  "Maza qilib olma yeng",
  "O‘rganish uchun Telegramdan yozing",
];

const reel = new Timeline({ fps: 30, davomiylik: 25 });

gaplar.forEach((gap, i) => {
  const plakat = new Plakat({
    fon: ranglar[i % 3],
    rasm: rasmTop(gap),       // gapga mos rasm
    doira: true,
  });
  // so'zlar bittalab: xiradan tiniqqa
  plakat.sozlar(gap, { xira: 24, qadam: 0.24 });
  plakat.asosiy(asosiySoz(gap), { qalin: 900 });
  reel.qosh(plakat, { otish: "surish", vaqt: 0.5,
                      iz: true });
});

reel.musiqa(sintez({ bpm: 120, akkord: "Am F C G" }));
reel.effekt("klik", "shuv", "pop");
await reel.eksport("reel.mp4");
// tayyor ✓
`;

// ---- kod rang berish ----
const KW = new Set(["import", "from", "const", "new", "await", "true", "false", "return"]);
function tokenize(line) {
  const out = [];
  const re = /(\/\/.*$)|("[^"]*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_‘][\w‘]*)|(\s+)|(.)/g;
  let m;
  while ((m = re.exec(line))) {
    if (m[1]) out.push([m[1], "#6A9955"]);
    else if (m[2]) out.push([m[2], "#E6B673"]);
    else if (m[3]) out.push([m[3], "#F78C6C"]);
    else if (m[4]) out.push([m[4], KW.has(m[4]) ? "#C792EA" : /^[A-Z]/.test(m[4]) ? "#82AAFF" : m[4].length && line[m.index + m[4].length] === "(" ? "#7FDBCA" : TXT]);
    else out.push([m[0], TXT]);
  }
  return out;
}

const posterCanvas = makeCanvas(PW, PH);
const pctx = posterCanvas.getContext("2d");
const tmpCanvas = makeCanvas(PW, PH);
const tctx = tmpCanvas.getContext("2d");
const accCanvas = makeCanvas(PW, PH);
const actx = accCanvas.getContext("2d");
const otherCanvas = makeCanvas(PW, PH);
const octx = otherCanvas.getContext("2d");

export function createScreen(T) {
  const canvas = makeCanvas(SW, SH);
  const ctx = canvas.getContext("2d");
  const N = T.posters.length;
  T.posters.forEach((p) => layoutText(p));

  // ---------- agent kursorlari uchun kalit kadrlar ----------
  const toScreen = (x, y) => [PX + x * PS, PY + y * PS];
  const clipX = (t) => TL.x + 170 + (t / T.duration) * (TL.w - 190);
  const trackY = (i) => TL.y + 128 + i * 96;
  const O = T.buildOffsets;
  const keys = AGENTS.map(() => []);
  const carry = []; // {agent, poster, el, pick, drop, from:[x,y](poster coords)}
  T.buildSlots.forEach(({ k, t0 }) => {
    const p = T.posters[k];
    const r = (s) => rand(k * 13 + s);
    // 1: fonni bosadi, keyin klipni timeline'ga qo'yadi
    const bgPt = toScreen(200 + r(1) * 680, 300 + r(2) * 400);
    const clipPt = [clipX((p.start + p.end) / 2), trackY(1) + 30];
    keys[0].push({ t: t0 + O.bgClick - 0.08, pos: bgPt }, { t: t0 + O.bgClick, pos: bgPt, click: true }, { t: t0 + O.clipDrop, pos: clipPt, click: true });
    // 2: doirani olib keladi
    const cFrom = [CODE.x + 300 + r(3) * 900, CODE.y + 200 + r(4) * 600];
    const cTo = toScreen(CIRCLE.x, CIRCLE.y);
    keys[1].push({ t: t0 + O.circlePick, pos: cFrom, click: true }, { t: t0 + O.circleDrop, pos: cTo, click: true });
    carry.push({ agent: 1, k, el: "circle", pick: t0 + O.circlePick, drop: t0 + O.circleDrop });
    // 3: rasmni olib keladi
    const iFrom = [TL.x + 300 + r(5) * 1100, TL.y + 140 + r(6) * 300];
    const iTo = toScreen(CIRCLE.x, CIRCLE.y);
    keys[2].push({ t: t0 + O.imagePick, pos: iFrom, click: true }, { t: t0 + O.imageDrop, pos: iTo, click: true });
    carry.push({ agent: 2, k, el: "image", pick: t0 + O.imagePick, drop: t0 + O.imageDrop });
    // 4: matnni yozadi
    const txPt = toScreen(TEXT_BOX.x + 40, TEXT_BOX.y + 60);
    const txEnd = toScreen(TEXT_BOX.x + 500 + r(7) * 300, TEXT_BOX.y + 220 + r(8) * 200);
    keys[3].push({ t: t0 + O.textClick, pos: txPt, click: true }, { t: t0 + O.textEnd, pos: txEnd });
  });
  // yig'ish tugagach kursorlar chetga ketadi
  const exits = [[-200, 300], [SW + 200, 1700], [-200, 1600], [SW + 200, 200]];
  keys.forEach((K, a) => {
    K.unshift({ t: -0.3, pos: [[600, 500], [1400, 700], [900, 1400], [1700, 400]][a] });
    K.push({ t: T.build + 0.15, pos: K[K.length - 1].pos }, { t: T.build + 0.9, pos: exits[a] });
  });

  function cursorAt(a, t) {
    const K = keys[a];
    if (t <= K[0].t) return { pos: K[0].pos, down: 0 };
    for (let i = 0; i < K.length - 1; i++) {
      if (t >= K[i].t && t <= K[i + 1].t) {
        const e = easeInOutCubic((t - K[i].t) / (K[i + 1].t - K[i].t));
        return {
          pos: [lerp(K[i].pos[0], K[i + 1].pos[0], e), lerp(K[i].pos[1], K[i + 1].pos[1], e)],
          down: Math.max(K[i].click ? clamp(1 - (t - K[i].t) / 0.12) : 0, K[i + 1].click ? clamp(1 - (K[i + 1].t - t) / 0.08) : 0),
        };
      }
    }
    return { pos: K[K.length - 1].pos, down: 0 };
  }

  // ---------- yig'ish holatidagi plakat ----------
  function buildPosterState(k, t) {
    const p = T.posters[k];
    const t0 = T.buildSlots[k].t0;
    const L = layoutText(p);
    const st = { inflight: [] };
    // fon dumaloq bo'lib ochiladi
    const bgP = clamp((t - (t0 + O.bgClick)) / 0.28);
    const c0 = cursorAt(0, t0 + O.bgClick).pos;
    st.bg = { p: easeOutCubic(bgP), x: (c0[0] - PX) / PS, y: (c0[1] - PY) / PS };
    for (const c of carry.filter((c) => c.k === k)) {
      const cur = cursorAt(c.agent, t);
      const lx = (cur.pos[0] - PX) / PS, ly = (cur.pos[1] - PY) / PS;
      if (t < c.pick) st[c.el] = null;
      else if (t < c.drop) {
        const g = (t - c.pick) / (c.drop - c.pick);
        st.inflight.push({ el: c.el, x: lx - 30, y: ly - 30, s: lerp(0.25, 0.9, easeOutCubic(g)), rot: Math.sin(g * 6) * 0.15 });
        st[c.el] = null;
      } else {
        const d = t - c.drop;
        st[c.el] = { s: 1 + Math.sin(d * 22) * Math.exp(-d * 9) * 0.12 };
      }
    }
    const ws = T.posters[k].words.length;
    st.words = L.words.map((_, i) => {
      const wt = t0 + O.textStart + (i / Math.max(1, ws - 1)) * (O.textEnd - O.textStart - 0.1);
      return { p: clamp((t - wt) / 0.18) };
    });
    st.progress = clamp((t - t0) / T.slot);
    st.u = t - t0;
    return st;
  }

  function drawBuildPosterStatic(c, k, t, withInflight) {
    const p = T.posters[k];
    const st = buildPosterState(k, t);
    const drawContent = () => {
      c.fillStyle = p.bg;
      c.fillRect(0, 0, PL_W, PL_H);
      drawChrome(c, p, N, st.progress);
      if (st.circle) drawCircleEl(c, p, CIRCLE.x, CIRCLE.y, st.circle.s, st.u);
      if (st.image) drawImageEl(c, p, CIRCLE.x, CIRCLE.y, st.image.s, 0, st.u);
      drawWords(c, p, st.words);
    };
    if (st.bg.p < 1) {
      c.save();
      c.beginPath();
      c.arc(st.bg.x, st.bg.y, st.bg.p * 2300, 0, Math.PI * 2);
      c.clip();
      drawContent();
      c.restore();
    } else drawContent();
    return st;
  }

  // ---------- plakat ko'rinishi ----------
  function renderPosterAt(c, t) {
    // c: PW x PH kanvas konteksti; mantiqiy koordinata
    c.setTransform(PS, 0, 0, PS, 0, 0);
    if (t < T.build) {
      // bo'sh tuval
      c.fillStyle = "#24262D";
      c.fillRect(0, 0, PL_W, PL_H);
      c.strokeStyle = "#3A3D46";
      c.lineWidth = 6;
      c.setLineDash([26, 20]);
      roundRect(c, 60, 60, PL_W - 120, PL_H - 120, 30);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = "#4B4F5A";
      c.font = "800 52px Montserrat";
      c.textAlign = "center";
      c.fillText("Plakatni shu yerga torting", PL_W / 2, PL_H / 2);
      c.textAlign = "left";
      let inflight = [];
      for (const { k, t0 } of T.buildSlots) {
        if (t < t0 + O.bgClick - 0.001 && t < t0 + O.circlePick) continue;
        const st = drawBuildPosterStatic(c, k, t);
        inflight = st.inflight.map((f) => ({ ...f, k }));
      }
      return inflight;
    }
    // o'ynash qismi
    const idx = T.posters.findIndex((p) => t >= p.start && t < p.end);
    const k = idx < 0 ? N - 1 : idx;
    const p = T.posters[k];
    drawPosterFull(c, p, playState(p, t), N);
    return [];
  }

  function drawPrev(c, k, t) {
    c.setTransform(PS, 0, 0, PS, 0, 0);
    if (k < 0) {
      // yig'ishdagi oxirgi plakat (to'liq holat)
      drawBuildPosterStatic(c, N - 1, T.build);
    } else drawPosterFull(c, T.posters[k], playState(T.posters[k], t), N);
  }

  // surilib almashish + harakat izi (motion blur)
  function composeTransition(t, k) {
    const s = T.posters[k].start;
    const D = 0.5, SAMPLES = 9, SHUTTER = 0.05;
    actx.setTransform(1, 0, 0, 1, 0, 0);
    actx.clearRect(0, 0, PW, PH);
    let alphaSum = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const ts = t + (i / (SAMPLES - 1) - 0.5) * SHUTTER;
      const e = easeInOutCubic((ts - s) / D);
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.drawImage(otherCanvas, -e * PW * 0.55, 0);
      tctx.fillStyle = `rgba(0,0,0,${0.45 * e})`;
      tctx.fillRect(-e * PW * 0.55, 0, PW, PH);
      tctx.drawImage(posterCanvas, (1 - e) * PW, 0);
      actx.globalAlpha = 1 / (i + 1);
      actx.drawImage(tmpCanvas, 0, 0);
      alphaSum++;
    }
    actx.globalAlpha = 1;
    // tezlik chiziqlari (iz)
    const e = easeInOutCubic((t - s) / D);
    const v = Math.sin(Math.PI * clamp((t - s) / D));
    const edge = (1 - e) * PW;
    const col = T.posters[k].bg;
    for (let i = 0; i < 9; i++) {
      const y = PH * (0.08 + 0.84 * rand(i * 7 + k));
      const len = PW * (0.18 + 0.35 * rand(i * 3 + 1)) * v;
      const th = 6 + 14 * rand(i + 5);
      actx.fillStyle = rgba(col === "#14120E" ? "#FF4712" : col, 0.75 * v);
      roundRect(actx, edge + 6, y, len, th, th / 2);
      actx.fill();
    }
  }

  function drawPosterPanel(t) {
    // joriy plakatni posterCanvas'ga
    pctx.setTransform(1, 0, 0, 1, 0, 0);
    const inflight = renderPosterAt(pctx, t);
    let src = posterCanvas;
    const k = T.posters.findIndex((p) => t >= p.start && t < p.start + 0.5);
    if (k >= 0) {
      octx.setTransform(1, 0, 0, 1, 0, 0);
      drawPrev(octx, k - 1, t);
      composeTransition(t, k);
      src = accCanvas;
    }
    // panel soyasi va ramka
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,.55)";
    ctx.shadowBlur = 40;
    ctx.fillStyle = "#000";
    ctx.fillRect(PX, PY, PW, PH);
    ctx.restore();
    ctx.drawImage(src, PX, PY);
    ctx.strokeStyle = "#3B82F6";
    ctx.globalAlpha = t < T.build ? 0.9 : 0;
    ctx.lineWidth = 4;
    ctx.strokeRect(PX - 2, PY - 2, PW + 4, PH + 4);
    ctx.globalAlpha = 1;
    // havoda olib kelinayotgan elementlar (plakat chegarasidan tashqarida ham ko'rinadi)
    for (const f of inflight) {
      const p = T.posters[f.k];
      ctx.save();
      ctx.setTransform(PS, 0, 0, PS, PX, PY);
      ctx.globalAlpha = 0.92;
      if (f.el === "circle") drawCircleEl(ctx, p, f.x, f.y, f.s);
      else drawImageEl(ctx, p, f.x, f.y, f.s, f.rot, f.s);
      ctx.restore();
    }
  }

  // ---------- kod oynasi ----------
  function drawCode(t) {
    const { x, y, w, h } = CODE;
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    // tablar
    ctx.font = "400 28px JBMono";
    const tabs = ["reel.js", "plakat.js", "musiqa.js"];
    let tx = x + 24;
    tabs.forEach((name, i) => {
      const tw = ctx.measureText(name).width + 56;
      ctx.fillStyle = i === 0 ? "#2A2D35" : "transparent";
      roundRect(ctx, tx, y + 16, tw, 54, 10);
      ctx.fill();
      ctx.fillStyle = i === 0 ? "#E5E7EB" : DIM;
      ctx.fillText(name, tx + 28, y + 53);
      tx += tw + 10;
    });
    const typed = Math.floor(clamp(t / 21.5) * CODE_TEXT.length);
    const text = CODE_TEXT.slice(0, typed);
    const lines = text.split("\n");
    const lh = 41, top = y + 120, maxLines = Math.floor((h - 140) / lh);
    const first = Math.max(0, lines.length - maxLines);
    ctx.save();
    roundRect(ctx, x, y + 84, w, h - 84, 18);
    ctx.clip();
    for (let i = first; i < lines.length; i++) {
      const ly = top + (i - first) * lh;
      ctx.fillStyle = "#4B5060";
      ctx.textAlign = "right";
      ctx.fillText(String(i + 1), x + 80, ly);
      ctx.textAlign = "left";
      let cx = x + 110;
      for (const [tok, col] of tokenize(lines[i])) {
        ctx.fillStyle = col;
        ctx.fillText(tok, cx, ly);
        cx += ctx.measureText(tok).width;
      }
      if (i === lines.length - 1 && Math.floor(t * 2.5) % 2 === 0) {
        ctx.fillStyle = "#E5E7EB";
        ctx.fillRect(cx + 2, ly - 28, 4, 36);
      }
    }
    ctx.restore();
    // Claude agentlar paneli (yuqori o'ng)
    const bx = x + w - 470, by = y + 104;
    ctx.fillStyle = "rgba(255,255,255,.04)";
    roundRect(ctx, bx, by, 440, 64 + AGENTS.length * 52, 16);
    ctx.fill();
    ctx.font = "700 26px JBMono";
    ctx.fillStyle = "#E5E7EB";
    ctx.fillText(t < T.build ? "4 agent ishlayapti…" : "Tayyor ✓", bx + 24, by + 44);
    AGENTS.forEach((a, i) => {
      const yy = by + 92 + i * 52;
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(bx + 36, yy - 9, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "400 25px JBMono";
      ctx.fillStyle = TXT;
      const jobs = ["fon + timeline", "doira", "rasm", "matn"];
      ctx.fillText(`${a.name}: ${jobs[i]}`, bx + 60, yy);
    });
  }

  // ---------- timeline ----------
  function drawTimeline(t) {
    const { x, y, w, h } = TL;
    ctx.fillStyle = PANEL;
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.font = "700 28px JBMono";
    ctx.fillStyle = "#E5E7EB";
    ctx.fillText("Timeline", x + 24, y + 48);
    const tc = (s) => {
      const f = Math.floor((s % 1) * 30);
      return `00:00:${String(Math.floor(s)).padStart(2, "0")}:${String(f).padStart(2, "0")}`;
    };
    ctx.font = "400 28px JBMono";
    ctx.fillStyle = "#FF4712";
    ctx.fillText(tc(t), x + 210, y + 48);
    // o'lchagich
    const x0 = clipX(0), x1 = clipX(T.duration);
    ctx.fillStyle = DIM;
    ctx.font = "400 20px JBMono";
    for (let s = 0; s <= T.duration; s++) {
      const xx = clipX(s);
      ctx.fillRect(xx, y + 78, 2, s % 5 === 0 ? 22 : 10);
      if (s % 5 === 0) ctx.fillText(`${s}s`, xx + 6, y + 96);
    }
    const names = ["Matn", "Plakat", "Musiqa", "Effekt"];
    names.forEach((n, i) => {
      const ty = trackY(i);
      ctx.fillStyle = "#23262D";
      ctx.fillRect(x + 16, ty, w - 32, 82);
      ctx.fillStyle = DIM;
      ctx.font = "700 22px JBMono";
      ctx.fillText(n, x + 32, ty + 50);
    });
    // klipga qo'yilgan plakatlar
    T.buildSlots.forEach(({ k, t0 }) => {
      const p = T.posters[k];
      const a = easeOutBack(clamp((t - (t0 + O.clipDrop)) / 0.25));
      if (a <= 0) return;
      const cx0 = clipX(p.start) + 3, cw = (clipX(p.end) - clipX(p.start) - 6) * a;
      ctx.fillStyle = p.bg;
      roundRect(ctx, cx0, trackY(1) + 6, cw, 70, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.25)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx0, trackY(1), cw, 82);
      ctx.clip();
      ctx.fillStyle = palette(p.bg).fg;
      ctx.font = "800 20px Montserrat";
      ctx.fillText(`${k + 1}. ${p.words.map((w) => w.w).join(" ")}`, cx0 + 14, trackY(1) + 48);
      ctx.restore();
      // matn bo'laklari
      p.words.forEach((wd, i) => {
        const appear = t0 + O.textStart + (i / Math.max(1, p.words.length - 1)) * (O.textEnd - O.textStart - 0.1);
        if (t < appear) return;
        const wx = clipX(wd.t);
        ctx.fillStyle = wd.bold ? "#FF4712" : "#8B93A7";
        roundRect(ctx, wx, trackY(0) + 18, Math.max(14, clipX(wd.t + 0.2) - wx - 3), 46, 6);
        ctx.fill();
      });
    });
    // yig'ish klipi
    if (t > 0.05) {
      ctx.fillStyle = "#3B3F4A";
      roundRect(ctx, x0 + 3, trackY(1) + 6, (clipX(T.build) - x0 - 6) * clamp(t / T.build), 70, 10);
      ctx.fill();
    }
    // musiqa to'lqini (asta to'ladi)
    const fillTo = T.duration * clamp(t / 12);
    ctx.fillStyle = "#22C55E";
    for (let xx = x0; xx < clipX(fillTo); xx += 6) {
      const s = ((xx - x0) / (x1 - x0)) * T.duration;
      const beat = Math.exp(-((s * 2) % 1) * 5);
      const amp = (0.25 + 0.6 * beat * (s > T.build ? 1 : 0.4)) * (0.7 + 0.3 * rand(Math.floor(xx)));
      ctx.fillRect(xx, trackY(2) + 41 - amp * 32, 3, amp * 64);
    }
    // effektlar
    const ev = T.events;
    ctx.fillStyle = "#F5B400";
    for (const c of [...ev.whooshes, ev.impact]) {
      if (c > t + 3) continue;
      roundRect(ctx, clipX(c), trackY(3) + 16, clipX(c + 0.5) - clipX(c), 50, 8);
      ctx.fill();
    }
    ctx.fillStyle = "#A855F7";
    for (const c of ev.clicks) if (c < t) ctx.fillRect(clipX(c), trackY(3) + 30, 4, 22);
    // o'ynatish chizig'i
    const px = clipX(t);
    ctx.fillStyle = "#FF4712";
    ctx.fillRect(px - 2, y + 64, 4, h - 80);
    ctx.beginPath();
    ctx.moveTo(px - 14, y + 62);
    ctx.lineTo(px + 14, y + 62);
    ctx.lineTo(px, y + 80);
    ctx.closePath();
    ctx.fill();
  }

  function drawTopBar(t) {
    ctx.fillStyle = "#0F1013";
    ctx.fillRect(0, 0, SW, TOP);
    ["#FF5F57", "#FEBC2E", "#28C840"].forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(40 + i * 38, TOP / 2, 12, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.font = "700 28px JBMono";
    ctx.fillStyle = "#D1D5DB";
    ctx.textAlign = "center";
    ctx.fillText("Montaj — reel.mp4", SW / 2, TOP / 2 + 10);
    ctx.textAlign = "right";
    ctx.fillStyle = Math.floor(t * 2) % 2 ? "#FF4712" : "#7A2A12";
    ctx.fillText("● 1080×1920 · 30 fps", SW - 40, TOP / 2 + 10);
    ctx.textAlign = "left";
  }

  function drawCursors(t) {
    if (t > T.build + 1) return;
    AGENTS.forEach((a, i) => {
      const c = cursorAt(i, t);
      const [x, y] = c.pos;
      const s = 1.7 * (1 - c.down * 0.15);
      ctx.save();
      ctx.translate(x, y);
      // klik to'lqini
      if (c.down > 0) {
        ctx.strokeStyle = rgba(a.color, c.down);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 50 * (1.4 - c.down), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.scale(s, s);
      ctx.shadowColor = "rgba(0,0,0,.5)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(0, 34); ctx.lineTo(9, 26); ctx.lineTo(16, 41); ctx.lineTo(22, 38); ctx.lineTo(15, 24); ctx.lineTo(27, 24); ctx.closePath();
      ctx.fillStyle = a.color;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.font = "700 15px Montserrat";
      const tw = ctx.measureText(a.name).width;
      ctx.fillStyle = a.color;
      roundRect(ctx, 20, 38, tw + 22, 28, 14);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(a.name, 31, 58);
      ctx.restore();
    });
  }

  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, SW, SH);
    drawTopBar(t);
    drawCode(t);
    drawTimeline(t);
    drawPosterPanel(t);
    drawCursors(t);
  }

  // joriy fon rangi — ekran nuri rangi uchun
  function screenTint(t) {
    if (t < T.build) {
      let col = "#2A2C33";
      for (const { k, t0 } of T.buildSlots) if (t > t0 + O.bgClick + 0.1) col = T.posters[k].bg;
      return col;
    }
    const p = T.posters.find((p) => t >= p.start && t < p.end) || T.posters[N - 1];
    return p.bg;
  }

  return { canvas, draw, screenTint, layout: { PX, PY, PW, PH, SW, SH } };
}
