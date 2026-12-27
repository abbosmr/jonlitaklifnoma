// 3D sahna: qorong'i xona, stol, noutbuk, olma. Kadrlar renderFrame(t) bilan olinadi.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import { createScreen } from "./screen.js";
import { clamp, lerp, easeInOutCubic, makeCanvas, roundRect, rand, hexToRgb } from "./util.js";
import { layoutText, TEXT_BOX, PL_W, PL_H } from "./poster.js";

const T = window.__TIMELINE__;
const W = T.width, H = T.height;

await document.fonts.load("600 40px Montserrat");
await document.fonts.load("800 40px Montserrat");
await document.fonts.load("900 40px Montserrat");
await document.fonts.load("400 20px JBMono");
await document.fonts.load("700 20px JBMono");
await document.fonts.ready;

RectAreaLightUniformsLib.init();

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#050404");
scene.fog = new THREE.Fog("#050404", 1.2, 3.2);

// ---------- teksturalar ----------
function woodTexture() {
  const c = makeCanvas(2048, 2048), g = c.getContext("2d");
  g.fillStyle = "#3a2618";
  g.fillRect(0, 0, 2048, 2048);
  for (let i = 0; i < 900; i++) {
    const y = rand(i) * 2048, h = 1 + rand(i + 3) * 6;
    g.fillStyle = `rgba(${rand(i + 1) > 0.5 ? "20,10,5" : "95,60,35"},${0.08 + rand(i + 2) * 0.18})`;
    g.beginPath();
    g.moveTo(0, y);
    for (let x = 0; x <= 2048; x += 64) g.lineTo(x, y + Math.sin(x * 0.004 + i) * 10 + Math.sin(x * 0.013 + i * 3) * 4);
    g.lineTo(2048, y + h);
    g.lineTo(0, y + h);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.anisotropy = 8;
  return t;
}

function keyboardTexture() {
  const c = makeCanvas(2048, 840), g = c.getContext("2d");
  g.fillStyle = "#2d2f34";
  g.fillRect(0, 0, 2048, 840);
  const rows = [14, 14, 13, 12, 11];
  const kw = 2048 / 14.6;
  rows.forEach((n, r) => {
    const y = 20 + r * 150;
    const off = (14 - n) * kw * 0.5;
    for (let i = 0; i < n; i++) {
      g.fillStyle = "#0c0c0e";
      roundRect(g, 18 + off + i * kw, y, kw - 14, 132, 14);
      g.fill();
    }
  });
  g.fillStyle = "#0c0c0e";
  roundRect(g, 520, 770, 1000, 60, 12);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function appleTexture() {
  const c = makeCanvas(1024, 512), g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, "#5c0a0e");
  grd.addColorStop(0.25, "#b3141c");
  grd.addColorStop(0.7, "#c41e22");
  grd.addColorStop(1, "#9a2a16");
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 160; i++) {
    const x = rand(i) * 1024;
    g.strokeStyle = `rgba(${rand(i + 9) > 0.6 ? "240,190,80" : "120,10,15"},${0.08 + rand(i + 4) * 0.2})`;
    g.lineWidth = 2 + rand(i + 2) * 10;
    g.beginPath();
    g.moveTo(x, 40);
    g.bezierCurveTo(x + 20, 180, x - 20, 330, x + rand(i + 7) * 30, 480);
    g.stroke();
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = "rgba(250,220,150,.35)";
    g.fillRect(rand(i * 3) * 1024, 60 + rand(i * 5) * 400, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- stol va xona ----------
const table = new THREE.Mesh(
  new THREE.PlaneGeometry(4, 4),
  new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.55, metalness: 0.0 })
);
table.rotation.x = -Math.PI / 2;
table.receiveShadow = true;
scene.add(table);

const wall = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), new THREE.MeshStandardMaterial({ color: "#14110e", roughness: 1 }));
wall.position.set(0, 1.2, -1.4);
scene.add(wall);

// orqa fondagi xira chiroqlar (bokeh)
function bokehTexture() {
  const c = makeCanvas(128, 128), g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.55, "rgba(255,255,255,.75)");
  grd.addColorStop(0.75, "rgba(255,255,255,.25)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const bokehTex = bokehTexture();
const bokehs = [];
for (let i = 0; i < 14; i++) {
  const col = ["#ffb36b", "#ff7a3d", "#ffd59a", "#ff4712"][i % 4];
  const m = new THREE.SpriteMaterial({ map: bokehTex, color: col, transparent: true, opacity: 0.12 + rand(i) * 0.18, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m);
  s.position.set(-0.6 + rand(i + 1) * 1.6, 0.15 + rand(i + 2) * 0.6, -1.0 - rand(i + 3) * 0.3);
  const sc = 0.06 + rand(i + 4) * 0.1;
  s.scale.set(sc, sc, 1);
  s.userData.phase = rand(i + 5) * 6.28;
  scene.add(s);
  bokehs.push(s);
}

// ---------- noutbuk ----------
const alu = new THREE.MeshStandardMaterial({ color: "#44464c", metalness: 0.7, roughness: 0.38 });
const laptop = new THREE.Group();
scene.add(laptop);
const BW = 0.31, BD = 0.215, BH = 0.012;
const base = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BD, 4, 0.004), alu);
base.position.y = BH / 2;
base.castShadow = true;
base.receiveShadow = true;
laptop.add(base);
const kb = new THREE.Mesh(new THREE.PlaneGeometry(0.272, 0.112), new THREE.MeshStandardMaterial({ map: keyboardTexture(), roughness: 0.7, metalness: 0.2 }));
kb.rotation.x = -Math.PI / 2;
kb.position.set(0, BH + 0.0002, -0.032);
laptop.add(kb);
const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.07), new THREE.MeshStandardMaterial({ color: "#686b73", metalness: 0.5, roughness: 0.25 }));
pad.rotation.x = -Math.PI / 2;
pad.position.set(0, BH + 0.0002, 0.062);
laptop.add(pad);

const hinge = new THREE.Group();
hinge.position.set(0, BH, -BD / 2 + 0.004);
hinge.rotation.x = -0.24;
laptop.add(hinge);
const LH = 0.205;
const lid = new THREE.Mesh(new RoundedBoxGeometry(BW, LH, 0.006, 4, 0.003), alu);
lid.position.set(0, LH / 2, -0.003);
lid.castShadow = true;
hinge.add(lid);
const bezel = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.006, LH - 0.006), new THREE.MeshStandardMaterial({ color: "#060606", roughness: 0.15, metalness: 0.1 }));
bezel.position.set(0, LH / 2, 0.0002);
hinge.add(bezel);

const scr = createScreen(T);
const screenTex = new THREE.CanvasTexture(scr.canvas);
screenTex.colorSpace = THREE.SRGBColorSpace;
screenTex.anisotropy = 16;
screenTex.minFilter = THREE.LinearMipmapLinearFilter;
const SCR_W = 0.292, SCR_H = (SCR_W * scr.layout.SH) / scr.layout.SW;
const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W, SCR_H), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
const SCR_Y = LH / 2 + 0.003;
screen.position.set(0, SCR_Y, 0.0004);
hinge.add(screen);

// ekrandan chiqadigan nur
const screenLight = new THREE.RectAreaLight("#ffffff", 4, SCR_W, SCR_H);
screenLight.position.set(0, SCR_Y, 0.002);
screenLight.lookAt(0, SCR_Y, 1); // hinge koordinatasida
hinge.add(screenLight);
screenLight.rotation.set(0, 0, 0);
// RectAreaLight -z tomonga qaraydi; ekran oldiga qaratish uchun burish
screenLight.rotateY(Math.PI);

// ---------- olma ----------
function appleGeometry(R) {
  const pts = [];
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / N;
    const sa = Math.sin(a);
    // yuqori qismi kengroq, past qismi torayadi
    let x = R * Math.cos(a) * (1 + 0.1 * sa);
    let y = R * sa * 0.88;
    // yuqorida chuqurcha (band joyi), pastda kichik chuqurcha
    const top = Math.max(0, sa);
    const bot = Math.max(0, -sa);
    y -= Math.pow(top, 10) * R * 0.32;
    y += Math.pow(bot, 12) * R * 0.14;
    pts.push(new THREE.Vector2(Math.max(0.00001, x), y));
  }
  return new THREE.LatheGeometry(pts, 72);
}
const AR = 0.04;
const appleGroup = new THREE.Group();
const appleGeo = appleGeometry(AR);
appleGeo.computeBoundingBox();
const appleMesh = new THREE.Mesh(
  appleGeo,
  new THREE.MeshPhysicalMaterial({ map: appleTexture(), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.18, sheen: 0.3, sheenColor: new THREE.Color("#ff9a7a") })
);
appleMesh.castShadow = true;
appleMesh.receiveShadow = true;
appleGroup.add(appleMesh);
const topY = appleGeo.boundingBox.max.y;
const stemCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, topY - 0.012, 0), new THREE.Vector3(0.002, topY + 0.01, 0), new THREE.Vector3(0.008, topY + 0.02, 0.002));
const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 12, 0.0018, 8), new THREE.MeshStandardMaterial({ color: "#4a2c14", roughness: 0.8 }));
stem.castShadow = true;
appleGroup.add(stem);
const leafShape = new THREE.Shape();
leafShape.moveTo(0, 0);
leafShape.bezierCurveTo(0.008, 0.01, 0.024, 0.01, 0.032, 0);
leafShape.bezierCurveTo(0.024, -0.008, 0.008, -0.008, 0, 0);
const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
const lp = leafGeo.attributes.position;
for (let i = 0; i < lp.count; i++) lp.setZ(i, Math.pow(lp.getX(i) / 0.032, 2) * -0.006);
leafGeo.computeVertexNormals();
const leaf = new THREE.Mesh(leafGeo, new THREE.MeshStandardMaterial({ color: "#2f7a22", roughness: 0.6, side: THREE.DoubleSide }));
leaf.position.set(0.004, topY + 0.008, 0.001);
leaf.rotation.set(-0.9, 0.5, 0.35);
leaf.castShadow = true;
appleGroup.add(leaf);
appleGroup.scale.setScalar(0.8);
appleGroup.position.set(0.219, -appleGeo.boundingBox.min.y * 0.8, 0.142);
appleGroup.rotation.y = 0.6;
scene.add(appleGroup);

// ---------- yorug'lik ----------
scene.add(new THREE.AmbientLight("#2a1d14", 0.25));
const key = new THREE.SpotLight("#ffb27a", 2.2, 3, 0.5, 0.8, 1.2);
key.position.set(0.9, 0.7, 0.4);
key.target.position.set(0.1, 0.0, 0.0);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.bias = -0.0004;
key.shadow.radius = 6;
scene.add(key, key.target);
const rim = new THREE.SpotLight("#ff6a2a", 3.5, 3, 0.45, 0.9, 1.2);
rim.position.set(0.5, 0.35, -0.7);
rim.target.position.set(0.2, 0.03, 0.04);
scene.add(rim, rim.target);
// ekran nuridan soya
const scrSpot = new THREE.SpotLight("#ffffff", 0.9, 1.2, 1.0, 1, 1.5);
scrSpot.castShadow = true;
scrSpot.shadow.mapSize.set(1024, 1024);
scrSpot.shadow.radius = 10;
scrSpot.shadow.bias = -0.0005;
scene.add(scrSpot, scrSpot.target);
{
  const p = new THREE.Vector3();
  screen.getWorldPosition(p);
  scrSpot.position.copy(p).add(new THREE.Vector3(0.0, 0.0, 0.03));
  scrSpot.target.position.set(0.15, 0, 0.2);
}

// ---------- kamera ----------
const camera = new THREE.PerspectiveCamera(38, W / H, 0.005, 10);
scene.updateMatrixWorld(true);

function posterWorldCorners() {
  const L = scr.layout;
  const toLocal = (px, py) => new THREE.Vector3((px / L.SW - 0.5) * SCR_W, (0.5 - py / L.SH) * SCR_H, 0.0004);
  return [
    toLocal(L.PX, L.PY), toLocal(L.PX + L.PW, L.PY), toLocal(L.PX + L.PW, L.PY + L.PH), toLocal(L.PX, L.PY + L.PH),
  ].map((v) => screen.localToWorld(v));
}
const corners = posterWorldCorners();
const posterCenter = corners.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(0.25);
const screenNormal = new THREE.Vector3(0, 0, 1).applyQuaternion(screen.getWorldQuaternion(new THREE.Quaternion()));

// past burchak, ekranning o'ng cheti tomonda, sekin yaqinlashadi
export const CAM = Object.assign({ ang: 0.3, d0: 0.66, d1: 0.565, fov: 30, y0: 0.08, y1: 0.085, lookDy: -0.026, lookDx: 0.0 }, window.__CAM__ || {});
function setCamera(t) {
  const k = easeInOutCubic(t / T.duration) * 0.6 + (t / T.duration) * 0.4;
  const d = lerp(CAM.d0, CAM.d1, k);
  camera.fov = CAM.fov;
  camera.updateProjectionMatrix();
  const pos = new THREE.Vector3(posterCenter.x + Math.sin(CAM.ang) * d, lerp(CAM.y0, CAM.y1, k), posterCenter.z + Math.cos(CAM.ang) * d);
  pos.x += Math.sin(t * 0.7) * 0.0015;
  pos.y += Math.sin(t * 0.9 + 1) * 0.001;
  camera.position.copy(pos);
  camera.lookAt(posterCenter.clone().add(new THREE.Vector3(CAM.lookDx, CAM.lookDy, 0)));
  camera.rotateZ(Math.sin(t * 0.5) * 0.002);
  camera.updateMatrixWorld();
}
window.setCam = (o) => Object.assign(CAM, o);

// ---------- kompozit (yorliq, vinyetka, don) ----------
const out = makeCanvas(W, H);
const octx = out.getContext("2d");
const grain = makeCanvas(256, 256);
{
  const g = grain.getContext("2d"), id = g.createImageData(256, 256);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = Math.floor(rand(i * 0.37) * 255);
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
    id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
}

export const LABEL = { y: 118, h: 112 };
function labelRect() {
  octx.font = "800 50px Montserrat";
  const tw = octx.measureText(T.label).width;
  const w = tw + 96;
  return { x: (W - w) / 2, y: LABEL.y, w, h: LABEL.h, tw };
}
function drawLabel(t) {
  const r = labelRect();
  const a = clamp(t / 0.35);
  octx.save();
  octx.globalAlpha = a;
  octx.translate(0, (1 - a) * -30);
  octx.shadowColor = "rgba(0,0,0,.35)";
  octx.shadowBlur = 30;
  octx.shadowOffsetY = 8;
  octx.fillStyle = "#FFFFFF";
  roundRect(octx, r.x, r.y, r.w, r.h, r.h / 2);
  octx.fill();
  octx.shadowColor = "transparent";
  octx.fillStyle = "#14120E";
  octx.font = "800 50px Montserrat";
  octx.textAlign = "center";
  octx.textBaseline = "middle";
  octx.fillText(T.label, W / 2, r.y + r.h / 2 + 3);
  octx.restore();
}

function composite(t) {
  octx.globalCompositeOperation = "source-over";
  octx.drawImage(renderer.domElement, 0, 0);
  const vg = octx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, H * 0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,.55)");
  octx.fillStyle = vg;
  octx.fillRect(0, 0, W, H);
  octx.globalAlpha = 0.045;
  octx.globalCompositeOperation = "overlay";
  const ox = Math.floor(rand(Math.floor(t * 30)) * 256), oy = Math.floor(rand(Math.floor(t * 30) + 7) * 256);
  for (let x = -ox; x < W; x += 256) for (let y = -oy; y < H; y += 256) octx.drawImage(grain, x, y);
  octx.globalAlpha = 1;
  octx.globalCompositeOperation = "source-over";
  // boshida va oxirida qorong'ilik
  const fade = Math.max(1 - clamp(t / 0.4), clamp((t - (T.duration - 0.5)) / 0.5));
  if (fade > 0) {
    octx.fillStyle = `rgba(0,0,0,${fade})`;
    octx.fillRect(0, 0, W, H);
  }
  drawLabel(t);
}

function update(t) {
  scr.draw(t);
  screenTex.needsUpdate = true;
  const [r, g, b] = hexToRgb(scr.screenTint(t));
  const tint = new THREE.Color(r / 255, g / 255, b / 255).convertSRGBToLinear();
  screenLight.color.copy(tint).lerp(new THREE.Color(1, 1, 1), 0.45);
  scrSpot.color.copy(screenLight.color);
  bokehs.forEach((s) => (s.material.opacity = (0.1 + 0.15 * (0.5 + 0.5 * Math.sin(t * 0.8 + s.userData.phase)))));
  setCamera(t);
  renderer.render(scene, camera);
  composite(t);
}

// ---------- tekshiruv: plakat kadrda to'liqmi, matn chegarada-mi ----------
function project(v) {
  const p = v.clone().project(camera);
  return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H];
}
// olma uchlaridan birortasi plakat to'rtburchagi ichiga tushadimi (aniq tekshiruv)
function appleInPoster(pc) {
  const inside = (x, y) => {
    let c = false;
    for (let i = 0, j = 3; i < 4; j = i++) {
      const [xi, yi] = pc[i], [xj, yj] = pc[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  appleGroup.updateMatrixWorld(true);
  let hit = false;
  appleGroup.traverse((o) => {
    if (!o.isMesh || hit) return;
    const pos = o.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      const [x, y] = project(v);
      if (inside(x, y)) { hit = true; break; }
    }
  });
  return hit;
}
function check(t) {
  setCamera(t);
  const pc = corners.map(project);
  const lab = labelRect();
  const box = new THREE.Box3().setFromObject(appleGroup);
  const ac = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) ac.push(project(new THREE.Vector3(x, y, z)));
  const appleBox = { x0: Math.min(...ac.map((p) => p[0])), x1: Math.max(...ac.map((p) => p[0])), y0: Math.min(...ac.map((p) => p[1])), y1: Math.max(...ac.map((p) => p[1])) };
  const pb = { x0: Math.min(...pc.map((p) => p[0])), x1: Math.max(...pc.map((p) => p[0])), y0: Math.min(...pc.map((p) => p[1])), y1: Math.max(...pc.map((p) => p[1])) };
  const texts = T.posters.map((p) => {
    const L = layoutText(p);
    return { i: p.index, size: L.size, lines: L.lines, bounds: L.bounds, box: TEXT_BOX, ok: L.bounds.left >= TEXT_BOX.x && L.bounds.right <= TEXT_BOX.x + TEXT_BOX.w && L.bounds.bottom <= TEXT_BOX.y + TEXT_BOX.h && L.bounds.right <= PL_W - 90 && L.bounds.bottom <= PL_H - 90 };
  });
  return {
    t,
    poster: pb,
    posterInFrame: pb.x0 >= 0 && pb.x1 <= W && pb.y0 >= 0 && pb.y1 <= H,
    posterBelowLabel: pb.y0 > lab.y + lab.h,
    label: lab,
    labelInFrame: lab.x >= 40 && lab.x + lab.w <= W - 40,
    apple: appleBox,
    appleOverlapsPoster: appleInPoster(pc),
    texts,
  };
}

window.renderFrame = (t, type = "image/jpeg", q = 0.94) => {
  update(t);
  return out.toDataURL(type, q);
};
window.checkFrame = check;
window.sceneReady = true;
window.setApple = (x, z) => { appleGroup.position.x = x; appleGroup.position.z = z; appleGroup.updateMatrixWorld(true); };
window.rayToTable = (sx, sy, h, t) => {
  setCamera(t);
  const v = new THREE.Vector3((sx / W) * 2 - 1, -(sy / H) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
  const k = (h - camera.position.y) / v.y;
  const p = camera.position.clone().addScaledVector(v, k);
  return [p.x, p.z, k];
};
window.setAppleScale = (s) => { appleGroup.scale.setScalar(s); appleGroup.position.y = -appleGeo.boundingBox.min.y * s; appleGroup.updateMatrixWorld(true); };
