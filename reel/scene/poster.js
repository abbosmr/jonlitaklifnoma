// Vertikal plakat (mantiqiy o'lcham 1080x1920) va rasmlar.
import { clamp, lerp, easeOutCubic, easeOutBack, rgba, roundRect, makeCanvas, rand } from "./util.js";

export const PL_W = 1080;
export const PL_H = 1920;
export const CIRCLE = { x: 540, y: 735, r: 372 };
export const TEXT_BOX = { x: 96, y: 1215, w: 888, h: 560 }; // matn shu to'rtburchakdan chiqmasligi kerak
const ICON = 640;

const CREAM = "#F6EACB", INK = "#14120E", ORANGE = "#FF4712";

export function palette(bg) {
  if (bg === INK) return { fg: CREAM, bold: ORANGE, boldBg: null, muted: rgba(CREAM, 0.35) };
  if (bg === ORANGE) return { fg: INK, bold: CREAM, boldBg: INK, muted: rgba(INK, 0.35) };
  return { fg: INK, bold: ORANGE, boldBg: null, muted: rgba(INK, 0.3) };
}

// ---------------- matn joylashuvi ----------------
const layoutCache = new Map();
const fontOf = (bold, size) => `${bold ? 900 : 600} ${size}px Montserrat`;

export function layoutText(poster) {
  if (layoutCache.has(poster.index)) return layoutCache.get(poster.index);
  const ctx = makeCanvas(8, 8).getContext("2d");
  const pal = palette(poster.bg);
  const B = TEXT_BOX;
  let result = null;
  for (let size = 136; size >= 40; size -= 2) {
    const lh = size * 1.12, space = size * 0.27, pad = pal.boldBg ? size * 0.2 : 0;
    const lines = [[]];
    let curW = 0, ok = true;
    for (const w of poster.words) {
      ctx.font = fontOf(w.bold, size);
      const ww = ctx.measureText(w.w).width + (w.bold ? pad * 2 : 0);
      if (ww > B.w) { ok = false; break; }
      const line = lines[lines.length - 1];
      if (line.length && curW + space + ww > B.w) { lines.push([]); curW = 0; }
      const L = lines[lines.length - 1];
      L.push({ ...w, x: (L.length ? curW + space : 0), width: ww, pad });
      curW = (L.length > 1 ? curW + space : 0) + ww;
    }
    if (!ok || lines.length * lh > B.h) continue;
    const placed = [];
    let maxRight = 0;
    lines.forEach((L, li) => {
      for (const w of L) {
        const x = B.x + w.x, y = B.y + size * 0.95 + li * lh;
        placed.push({ ...w, x, y, size });
        maxRight = Math.max(maxRight, x + w.width);
      }
    });
    result = { size, lh, words: placed, bounds: { left: B.x, right: maxRight, top: B.y, bottom: B.y + lines.length * lh }, lines: lines.length };
    break;
  }
  if (!result) throw new Error("Matn sig'madi: " + poster.text);
  layoutCache.set(poster.index, result);
  return result;
}

// ---------------- rasmlar ----------------
function applePath(ctx, r) {
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.62);
  ctx.bezierCurveTo(r * 0.35, -r * 0.98, r * 1.08, -r * 0.78, r * 1.0, -r * 0.05);
  ctx.bezierCurveTo(r * 0.97, r * 0.62, r * 0.62, r * 1.02, r * 0.3, r * 0.96);
  ctx.bezierCurveTo(r * 0.15, r * 0.92, -r * 0.15, r * 0.92, -r * 0.3, r * 0.96);
  ctx.bezierCurveTo(-r * 0.62, r * 1.02, -r * 0.97, r * 0.62, -r * 1.0, -r * 0.05);
  ctx.bezierCurveTo(-r * 1.08, -r * 0.78, -r * 0.35, -r * 0.98, 0, -r * 0.62);
  ctx.closePath();
}

function star(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, rr = i % 2 === 0 ? s : s * 0.28;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawApple(ctx, r, u, colors, bitten) {
  // tana
  ctx.save();
  applePath(ctx, r);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.3, r * 0.1, 0, 0, r * 1.15);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.55, colors[1]);
  g.addColorStop(1, colors[2]);
  ctx.fillStyle = g;
  ctx.fill();
  // chiziqlar
  ctx.clip();
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = colors[3];
  ctx.lineWidth = r * 0.05;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(i * r * 0.22, -r * 0.7);
    ctx.quadraticCurveTo(i * r * 0.32, 0, i * r * 0.2, r * 0.95);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (bitten) {
    // tishlangan joy: avval meva eti, keyin teshik
    ctx.fillStyle = "#FBF3D9";
    for (const [bx, by, br] of bitten) { ctx.beginPath(); ctx.arc(bx * r, by * r, br * r * 1.18, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#EFD9A2";
    for (const [bx, by, br] of bitten) { ctx.beginPath(); ctx.arc(bx * r - br * r * 0.25, by * r, br * r * 0.55, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalCompositeOperation = "destination-out";
    for (const [bx, by, br] of bitten) { ctx.beginPath(); ctx.arc(bx * r, by * r, br * r, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalCompositeOperation = "source-over";
    // urug'lar
    ctx.fillStyle = "#3B2412";
    ctx.beginPath(); ctx.ellipse(r * 0.48, r * 0.02, r * 0.035, r * 0.07, 0.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // yaltiroq
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(-r * 0.5, -r * 0.3, r * 0.12, r * 0.26, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(-r * 0.62, r * 0.12, r * 0.05, r * 0.08, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // band
  ctx.strokeStyle = "#4A2A12";
  ctx.lineCap = "round";
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.6);
  ctx.quadraticCurveTo(r * 0.02, -r * 0.9, r * 0.14, -r * 1.08);
  ctx.stroke();
  // barg
  ctx.save();
  ctx.translate(r * 0.1, -r * 0.88);
  ctx.rotate(-0.55 + Math.sin(u * 2.4) * 0.12);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(r * 0.15, -r * 0.28, r * 0.55, -r * 0.3, r * 0.68, -r * 0.04);
  ctx.bezierCurveTo(r * 0.5, r * 0.18, r * 0.15, r * 0.16, 0, 0);
  const lg = ctx.createLinearGradient(0, -r * 0.3, r * 0.6, r * 0.1);
  lg.addColorStop(0, "#7BC043");
  lg.addColorStop(1, "#2E7D32");
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.strokeStyle = "rgba(20,60,20,.5)";
  ctx.lineWidth = r * 0.02;
  ctx.beginPath();
  ctx.moveTo(r * 0.04, 0);
  ctx.quadraticCurveTo(r * 0.35, -r * 0.1, r * 0.64, -r * 0.04);
  ctx.stroke();
  ctx.restore();
}

function iconAppleBitten(ctx, u) {
  ctx.save();
  ctx.rotate(Math.sin(u * 1.6) * 0.05);
  drawApple(ctx, 205, u, ["#D8F08A", "#8CC63F", "#3E7F1E", "#FFF7B0"], [
    [1.02, -0.18, 0.26],
    [0.98, 0.22, 0.24],
    [0.86, 0.58, 0.2],
  ]);
  ctx.restore();
  // yulduzchalar
  for (let i = 0; i < 4; i++) {
    const tw = 0.5 + 0.5 * Math.sin(u * 4 + i * 1.7);
    const p = [[-230, -170], [235, -215], [-250, 160], [250, 240]][i];
    star(ctx, p[0], p[1], 20 + 16 * tw, rgba(CREAM, 0.6 + 0.4 * tw));
  }
}

function iconAppleWhole(ctx, u) {
  ctx.save();
  ctx.translate(0, 20);
  ctx.rotate(Math.sin(u * 1.8) * 0.06);
  drawApple(ctx, 215, u, ["#FF8A7A", "#E3262E", "#7E0A12", "#FFD37A"], null);
  ctx.restore();
  for (let i = 0; i < 5; i++) {
    const tw = 0.5 + 0.5 * Math.sin(u * 3.5 + i * 2.1);
    const p = [[-245, -150], [240, -200], [-270, 120], [262, 150], [0, -290]][i];
    star(ctx, p[0], p[1], 14 + 14 * tw, rgba(CREAM, 0.35 + 0.65 * tw));
  }
}

function iconClock(ctx, u) {
  const shake = Math.sin(u * 46) * 0.05 * (0.6 + 0.4 * Math.sin(u * 3));
  ctx.save();
  ctx.rotate(shake);
  const R = 190;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // qo'ng'iroqlar
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 120, -175);
    ctx.rotate(s * 0.55);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 72, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.arc(0, 4, 54, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 22;
  ctx.beginPath(); ctx.moveTo(0, -R - 10); ctx.lineTo(0, -R - 48); ctx.stroke();
  // oyoqlar
  ctx.beginPath(); ctx.moveTo(-110, R * 0.78); ctx.lineTo(-150, R + 52); ctx.moveTo(110, R * 0.78); ctx.lineTo(150, R + 52); ctx.stroke();
  // tana
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, 0, R + 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = CREAM;
  ctx.beginPath(); ctx.arc(0, 0, R - 8, 0, Math.PI * 2); ctx.fill();
  // belgilar
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? ORANGE : INK;
    ctx.lineWidth = i % 3 === 0 ? 14 : 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (R - 30), Math.sin(a) * (R - 30));
    ctx.lineTo(Math.cos(a) * (R - (i % 3 === 0 ? 62 : 50)), Math.sin(a) * (R - (i % 3 === 0 ? 62 : 50)));
    ctx.stroke();
  }
  // millar — tez aylanadi (vaqt o'tib ketyapti)
  const hA = u * 1.4 - Math.PI / 2, mA = u * 9 - Math.PI / 2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 18;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hA) * 92, Math.sin(hA) * 92); ctx.stroke();
  ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(mA) * 140, Math.sin(mA) * 140); ctx.stroke();
  ctx.fillStyle = ORANGE;
  ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // titrash chiziqlari
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  const k = 0.5 + 0.5 * Math.sin(u * 9);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const a = -0.5 + i * 0.5;
      const r1 = 252 + k * 10, r2 = 285 + k * 14;
      ctx.beginPath();
      ctx.moveTo(s * Math.cos(a) * r1, Math.sin(a) * r1 - 30);
      ctx.lineTo(s * Math.cos(a) * r2, Math.sin(a) * r2 - 30);
      ctx.stroke();
    }
  }
}

function iconGradCap(ctx, u) {
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  // ochiq kitob
  ctx.save();
  ctx.translate(0, 150);
  const flip = Math.sin(u * 2.2) * 6;
  for (const s of [-1, 1]) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(0, 18); ctx.quadraticCurveTo(s * 120, -10 - flip, s * 250, 10); ctx.lineTo(s * 250, 120); ctx.quadraticCurveTo(s * 120, 100, 0, 128); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(s * 115, -30 - flip, s * 228, -8); ctx.lineTo(s * 228, 96); ctx.quadraticCurveTo(s * 115, 78, 0, 104); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(INK, 0.35);
    ctx.lineWidth = 7;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(s * 40, 22 + i * 24);
      ctx.quadraticCurveTo(s * 115, 2 + i * 24 - flip * 0.5, s * 190, 14 + i * 24);
      ctx.stroke();
    }
  }
  ctx.restore();
  // shapka
  ctx.save();
  ctx.translate(0, -40 + Math.sin(u * 2) * 8);
  ctx.rotate(-0.08);
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(-140, 10); ctx.lineTo(-140, 95); ctx.quadraticCurveTo(0, 150, 140, 95); ctx.lineTo(140, 10); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2A2620";
  ctx.beginPath();
  ctx.moveTo(0, -120); ctx.lineTo(270, -30); ctx.lineTo(0, 60); ctx.lineTo(-270, -30); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(0, -132); ctx.lineTo(270, -42); ctx.lineTo(0, 48); ctx.lineTo(-270, -42); ctx.closePath();
  ctx.fill();
  // popuk
  const sw = Math.sin(u * 2.6) * 0.35;
  ctx.fillStyle = ORANGE;
  ctx.beginPath(); ctx.arc(0, -42, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = ORANGE;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, -42);
  ctx.lineTo(200, -10);
  const ex = 200 + Math.sin(sw) * 120, ey = -10 + Math.cos(sw) * 120;
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(-sw);
  ctx.fillStyle = ORANGE;
  ctx.beginPath();
  ctx.moveTo(-14, -6); ctx.lineTo(14, -6); ctx.lineTo(20, 52); ctx.lineTo(-20, 52); ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const tw = 0.5 + 0.5 * Math.sin(u * 4 + i * 2);
    const p = [[-250, -190], [-215, 40], [255, -230]][i];
    star(ctx, p[0], p[1], 16 + 14 * tw, rgba(ORANGE, 0.5 + 0.5 * tw));
  }
}

function iconPlane(ctx, u) {
  // uzuq-uzuq iz
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.setLineDash([2, 30]);
  ctx.lineDashOffset = -u * 120;
  ctx.beginPath();
  ctx.moveTo(-60, 40);
  ctx.bezierCurveTo(-200, 120, -300, 40, -230, -40);
  ctx.bezierCurveTo(-170, -110, -90, -40, -160, 30);
  ctx.bezierCurveTo(-210, 80, -270, 150, -290, 250);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(40 + Math.sin(u * 1.7) * 10, -20 + Math.sin(u * 2.3) * 16);
  ctx.rotate(-0.12 + Math.sin(u * 1.7) * 0.05);
  ctx.lineJoin = "round";
  const T = [250, -170], L = [-210, -10], M = [-40, 60], Bt = [-60, 210], F = [20, 95];
  const poly = (pts, fill) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14;
    ctx.stroke();
  };
  poly([T, L, M], CREAM);
  poly([T, M, Bt], "#E2CF9E");
  poly([M, F, Bt], "#C9B47F");
  ctx.restore();
}

const ICONS = { appleBitten: iconAppleBitten, apple: iconAppleWhole, clock: iconClock, gradCap: iconGradCap, plane: iconPlane };
const iconCanvas = makeCanvas(ICON, ICON);
const ictx = iconCanvas.getContext("2d");

export function renderIcon(name, u) {
  ictx.setTransform(1, 0, 0, 1, 0, 0);
  ictx.clearRect(0, 0, ICON, ICON);
  ictx.translate(ICON / 2, ICON / 2);
  ICONS[name](ictx, u);
  return iconCanvas;
}

// ---------------- plakat elementlari ----------------
export function drawCircleEl(ctx, poster, x, y, s, u = 0) {
  if (s <= 0.001) return;
  ctx.fillStyle = poster.circle;
  ctx.beginPath();
  ctx.arc(x, y, CIRCLE.r * s, 0, Math.PI * 2);
  ctx.fill();
  // nafas oladigan halqa
  const ring = (u * 0.45) % 1;
  ctx.strokeStyle = rgba(poster.circle, 0.35 * (1 - ring) * clamp(s));
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x, y, CIRCLE.r * s * (1.04 + ring * 0.12), 0, Math.PI * 2);
  ctx.stroke();
}

export function drawImageEl(ctx, poster, x, y, s, rot, u) {
  if (s <= 0.001) return;
  const img = renderIcon(poster.image, u);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(s, s);
  // soya
  ctx.globalAlpha = 0.18;
  ctx.filter = "blur(14px) brightness(0)";
  ctx.drawImage(img, -ICON / 2 + 10, -ICON / 2 + 22);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
  ctx.drawImage(img, -ICON / 2, -ICON / 2);
  ctx.restore();
}

export function drawWords(ctx, poster, wordState) {
  const L = layoutText(poster);
  const pal = palette(poster.bg);
  L.words.forEach((w, i) => {
    const st = wordState[i];
    if (!st || st.p <= 0) return;
    const p = st.p;
    const e = easeOutCubic(p);
    const blur = (1 - e) * 24;
    ctx.save();
    ctx.globalAlpha = clamp(p * 1.6);
    ctx.translate(w.x, w.y + (1 - e) * 46);
    if (w.bold) {
      const sc = lerp(1.25, 1, easeOutBack(p, 2.2));
      ctx.translate(w.width / 2, -w.size * 0.35);
      ctx.scale(sc, sc);
      ctx.translate(-w.width / 2, w.size * 0.35);
    }
    if (blur > 0.3) ctx.filter = `blur(${blur.toFixed(1)}px)`;
    if (w.bold && pal.boldBg) {
      ctx.fillStyle = pal.boldBg;
      roundRect(ctx, 0, -w.size * 0.86, w.width, w.size * 1.1, w.size * 0.16);
      ctx.fill();
    }
    ctx.font = fontOf(w.bold, w.size);
    ctx.fillStyle = w.bold ? pal.bold : pal.fg;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(w.w, w.bold ? w.pad : 0, 0);
    ctx.restore();
  });
}

export function drawChrome(ctx, poster, total, progress) {
  const pal = palette(poster.bg);
  const x0 = 96, x1 = 984, gap = 12, h = 9;
  const bw = (x1 - x0 - gap * (total - 1)) / total;
  for (let i = 0; i < total; i++) {
    const x = x0 + i * (bw + gap);
    ctx.fillStyle = pal.muted;
    roundRect(ctx, x, 74, bw, h, h / 2);
    ctx.fill();
    const f = i < poster.index ? 1 : i === poster.index ? clamp(progress) : 0;
    if (f > 0) {
      ctx.fillStyle = pal.fg;
      roundRect(ctx, x, 74, bw * f, h, h / 2);
      ctx.fill();
    }
  }
  ctx.font = "800 34px Montserrat";
  ctx.fillStyle = pal.fg;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(String(poster.index + 1).padStart(2, "0"), x0, 152);
  ctx.fillStyle = pal.muted;
  ctx.fillText("/ " + String(total).padStart(2, "0"), x0 + 52, 152);
}

// To'liq plakat (o'ynash qismi): u — plakat boshidan o'tgan vaqt, t — umumiy vaqt
export function playState(poster, t) {
  const u = t - poster.start;
  return {
    u,
    circle: easeOutBack(clamp((u - 0.22) / 0.5), 2.0),
    image: easeOutBack(clamp((u - 0.38) / 0.55), 2.4),
    imageRot: (1 - easeOutCubic(clamp((u - 0.38) / 0.7))) * -0.35,
    words: poster.words.map((w) => ({ p: clamp((t - w.t) / 0.42) })),
    progress: (t - poster.start) / (poster.end - poster.start),
  };
}

export function drawPosterFull(ctx, poster, st, total) {
  ctx.fillStyle = poster.bg;
  ctx.fillRect(0, 0, PL_W, PL_H);
  drawChrome(ctx, poster, total, st.progress);
  drawCircleEl(ctx, poster, CIRCLE.x, CIRCLE.y, st.circle, st.u);
  const fy = Math.sin(st.u * 2.1) * 12;
  drawImageEl(ctx, poster, CIRCLE.x, CIRCLE.y + fy, st.image, st.imageRot, st.u);
  drawWords(ctx, poster, st.words);
}

export { rand };
