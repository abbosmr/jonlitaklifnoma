"""Musiqa va effektlar — hammasi kodda sintez qilinadi.

python3 audio.py out/timeline.json out/audio.wav [ovoz.mp3]
"""
import json
import subprocess
import sys
import wave

import numpy as np

SR = 44100
rng = np.random.default_rng(7)

tl = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
VOICE = sys.argv[3] if len(sys.argv) > 3 else None
D = tl["duration"]
B = tl["build"]
BEAT = 60.0 / tl["bpm"]
N = int(D * SR)
ev = tl["events"]

music = np.zeros((N, 2))
sfx = np.zeros((N, 2))


# ---------------- yordamchilar ----------------
def t_arr(dur):
    return np.arange(int(dur * SR)) / SR


def add(buf, sig, at, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= N or i + len(sig) <= 0:
        return
    if i < 0:
        sig = sig[-i:]
        i = 0
    sig = sig[: N - i]
    l = np.cos((pan + 1) * np.pi / 4)
    r = np.sin((pan + 1) * np.pi / 4)
    buf[i : i + len(sig), 0] += sig * gain * l * 1.414
    buf[i : i + len(sig), 1] += sig * gain * r * 1.414


def fft_filter(x, lo=None, hi=None):
    """Statik filtr (chastota sohasida yumshoq chegaralar bilan)."""
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    m = np.ones_like(f)
    if hi:
        m *= 1 / (1 + (f / hi) ** 4)
    if lo:
        m *= 1 / (1 + (lo / np.maximum(f, 1)) ** 4)
    return np.fft.irfft(X * m, n)


def onepole_lp(x, cutoff):
    """Vaqt bo'yicha o'zgaruvchan bir qutbli past chastota filtri (bloklab)."""
    cutoff = np.broadcast_to(cutoff, x.shape)
    y = np.empty_like(x)
    z = 0.0
    blk = 64
    for s in range(0, len(x), blk):
        a = 1 - np.exp(-2 * np.pi * cutoff[s] / SR)
        seg = x[s : s + blk]
        out = np.empty_like(seg)
        for j, v in enumerate(seg):
            z += a * (v - z)
            out[j] = z
        y[s : s + blk] = out
    return y


def note(n):
    names = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
    pitch = names[n[0]] + (1 if "#" in n else 0)
    octave = int(n[-1])
    return 440.0 * 2 ** ((pitch + 12 * (octave + 1) - 69) / 12)


def saw(freq, t):
    # yumshoq arra to'lqin (bir nechta garmonika)
    out = np.zeros_like(t)
    for k in range(1, 14):
        if freq * k > 9000:
            break
        out += np.sin(2 * np.pi * freq * k * t) / k
    return out * 0.6


# ---------------- musiqa: 120 BPM, Am – F – C – G ----------------
CHORDS = [
    ("A2", ["A3", "C4", "E4"], ["A4", "C5", "E5", "C5"]),
    ("F2", ["F3", "A3", "C4"], ["F4", "A4", "C5", "A4"]),
    ("C3", ["G3", "C4", "E4"], ["E4", "G4", "C5", "G4"]),
    ("G2", ["G3", "B3", "D4"], ["D4", "G4", "B4", "G4"]),
]
BAR = BEAT * 4
END = D - 0.6  # oxirgi akkord shu yerda tugaydi
drums_on = lambda t: B <= t < END - 0.4

# pad (uzun akkordlar)
pad = np.zeros(N)
bar = 0
t0 = 0.0
while t0 < D:
    root, ch, _ = CHORDS[bar % 4]
    dur = min(BAR + 0.3, D - t0)
    tt = t_arr(dur)
    sig = np.zeros_like(tt)
    for nn in ch:
        f = note(nn)
        sig += saw(f * 1.003, tt) + saw(f * 0.997, tt)
    env = np.minimum(1, tt / 0.25) * np.minimum(1, (dur - tt) / 0.3)
    i = int(t0 * SR)
    pad[i : i + len(sig)] += (sig * env)[: N - i] * 0.06
    bar += 1
    t0 += BAR
# filtr yig'ish qismida yopiq, keyin ochiladi
tt = np.arange(N) / SR
cut = np.where(tt < B, 400 + 1400 * (tt / B) ** 2, 2600)
pad = onepole_lp(pad, cut)
music[:, 0] += pad
music[:, 1] += pad


def kick():
    tt = t_arr(0.4)
    f = 45 + 95 * np.exp(-tt * 28)
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt * 7.5) + 0.3 * np.sin(ph * 2) * np.exp(-tt * 30)


def clap():
    tt = t_arr(0.22)
    n = fft_filter(rng.standard_normal(len(tt)), lo=900, hi=5000)
    env = np.exp(-tt * 22)
    for d in (0.0, 0.011, 0.022):
        env += 0.6 * np.exp(-np.maximum(tt - d, 0) * 120) * (tt >= d)
    return n * env * 0.5


def hat(open_=False):
    tt = t_arr(0.25 if open_ else 0.06)
    n = fft_filter(rng.standard_normal(len(tt)), lo=7000)
    return n * np.exp(-tt * (14 if open_ else 70)) * 0.5


K, C, H, HO = kick(), clap(), hat(), hat(True)
sidechain = np.ones(N)
beat_i = 0
t = 0.0
while t < D:
    if drums_on(t):
        add(music, K, t, 0.9)
        i = int(t * SR)
        L = int(0.28 * SR)
        sc = 1 - 0.65 * np.exp(-np.arange(L) / SR * 9)
        sidechain[i : i + L] = np.minimum(sidechain[i : i + L], sc[: max(0, min(L, N - i))])
        if beat_i % 2 == 1:
            add(music, C, t, 0.55, 0.05)
        add(music, H, t + BEAT / 2, 0.35, 0.3)
        if beat_i % 4 == 3:
            add(music, HO, t + BEAT / 2, 0.18, 0.35)
    elif t < B:
        # yig'ish qismi: tez 16-liklar (shoshilinch)
        for s in range(4):
            add(music, H, t + s * BEAT / 4, 0.2 + 0.12 * (s % 2), -0.3 + 0.2 * s)
    beat_i += 1
    t += BEAT

# bas
bass = np.zeros(N)
# yig'ish qismida pulsatsiyalanuvchi past bas (16-liklar)
st = 0.0
while st < B - 0.01:
    tt = t_arr(BEAT / 4 * 0.9)
    f = note(CHORDS[int(st // BAR) % 4][0])
    sig = (np.sin(2 * np.pi * f * tt) + 0.25 * np.sin(4 * np.pi * f * tt)) * np.exp(-tt * 14)
    i = int(st * SR)
    bass[i : i + len(sig)] += sig[: N - i] * 0.22 * (0.5 + 0.5 * st / B)
    st += BEAT / 4
bar = 0
t0 = B
while t0 < END:
    root = note(CHORDS[bar % 4][0])
    for e in range(8):
        st = t0 + e * BEAT / 2
        if st >= END:
            break
        tt = t_arr(BEAT / 2 * 0.95)
        f = root * (2 if e in (3, 7) else 1)
        sig = np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(4 * np.pi * f * tt) + 0.12 * saw(f, tt)
        env = np.minimum(1, tt / 0.005) * np.exp(-tt * 3)
        i = int(st * SR)
        bass[i : i + len(sig)] += (sig * env)[: N - i] * 0.3
    bar += 1
    t0 += BAR
bass *= sidechain
music[:, 0] += bass
music[:, 1] += bass

# arpedjio (pluck), boshidan
t0 = 0.0
bar = 0
while t0 < END:
    arp = CHORDS[bar % 4][2]
    for s in range(16):
        st = t0 + s * BEAT / 4
        if st >= END:
            break
        f = note(arp[s % 4]) * (2 if (s // 4) % 2 and st >= B else 1)
        tt = t_arr(0.3)
        sig = (np.sin(2 * np.pi * f * tt) + 0.3 * np.sin(6 * np.pi * f * tt)) * np.exp(-tt * 16)
        g = 0.13 if st < B else 0.12
        add(music, sig * (sidechain[int(st * SR)] if int(st * SR) < N else 1), st, g, -0.4 if s % 2 else 0.4)
    bar += 1
    t0 += BAR

# yakuniy akkord
tt = t_arr(D - END + 0.2)
fin = sum(saw(note(n), tt) for n in ["A3", "C4", "E4", "A4"]) * np.exp(-tt * 1.6) * 0.08
fin = fft_filter(fin, hi=3000)
add(music, fin, END, 1.0)
add(music, kick(), END, 0.8)

# ---------------- effektlar ----------------
def click():
    tt = t_arr(0.05)
    n = fft_filter(rng.standard_normal(len(tt)), lo=2500, hi=9000)
    return n * np.exp(-tt * 260) * 0.8 + np.sin(2 * np.pi * 1800 * tt) * np.exp(-tt * 300) * 0.4


def whoosh(dur=0.6):
    tt = t_arr(dur)
    n = rng.standard_normal(len(tt))
    # o'zgaruvchan markazli tasma filtri: bloklab FFT
    out = np.zeros_like(n)
    blk = 1024
    win = np.hanning(blk * 2)
    for s in range(0, len(n) - blk, blk):
        seg = n[s : s + blk * 2]
        if len(seg) < blk * 2:
            break
        p = s / len(n)
        fc = 300 + 4200 * np.sin(np.pi * p) ** 1.5
        X = np.fft.rfft(seg * win)
        f = np.fft.rfftfreq(len(seg), 1 / SR)
        X *= np.exp(-((np.log2(np.maximum(f, 1) / fc)) ** 2) / 0.5)
        out[s : s + blk * 2] += np.fft.irfft(X, len(seg))
    env = np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 2
    return out * env * 1.6


def pop(bold):
    tt = t_arr(0.12)
    f = (520 if bold else 880) * (1 + 0.6 * np.exp(-tt * 40))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-tt * (22 if bold else 38))
    if bold:
        s += 0.6 * np.sin(2 * np.pi * 110 * tt) * np.exp(-tt * 18)
    return s


def impact():
    tt = t_arr(1.6)
    f = 32 + 70 * np.exp(-tt * 6)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 2.2)
    crash = fft_filter(rng.standard_normal(len(tt)), lo=3000) * np.exp(-tt * 3.5) * 0.25
    return boom + crash


def riser(dur):
    tt = t_arr(dur)
    n = rng.standard_normal(len(tt))
    p = tt / dur
    lp = onepole_lp(n, 200 + 7000 * p**2)
    tone = np.sin(2 * np.pi * np.cumsum(220 + 660 * p**2) / SR) * 0.25
    return (lp + tone) * p**2


def keytap():
    tt = t_arr(0.035)
    n = fft_filter(rng.standard_normal(len(tt)), lo=1500, hi=7000)
    return n * np.exp(-tt * 180)


for c in ev["clicks"]:
    add(sfx, click(), c, 0.5, float(rng.uniform(-0.5, 0.5)))
for w in ev["whooshes"]:
    add(sfx, whoosh(0.62), w - 0.08, 0.5, 0.0)
for w in ev["words"]:
    add(sfx, pop(w["bold"]), w["t"], 0.16 if w["bold"] else 0.09, float(rng.uniform(-0.25, 0.25)))
r0, r1 = ev["riser"]
add(sfx, riser(r1 - r0), r0, 0.35)
add(sfx, impact(), ev["impact"], 0.6)
# klaviatura shiqirlashi (kod yozilyapti)
t = 0.05
while t < D - 1:
    g = 0.12 if t < B else 0.05
    add(sfx, keytap(), t, g * float(rng.uniform(0.6, 1.0)), float(rng.uniform(-0.3, 0.3)))
    t += float(rng.uniform(0.05, 0.13)) if t < B else float(rng.uniform(0.09, 0.22))

# ---------------- ovoz (bo'lsa) ----------------
mix_music_gain = np.ones(N)
voice = None
if VOICE:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", VOICE, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
        capture_output=True, check=True,
    ).stdout
    v = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)[:N]
    voice = np.zeros((N, 2))
    voice[: len(v)] = v
    # ovoz bor joyda musiqani pasaytirish (ducking)
    envv = np.abs(voice).mean(axis=1)
    k = int(0.15 * SR)
    envv = np.convolve(envv, np.ones(k) / k, mode="same")
    duck = np.clip(envv / (envv.max() * 0.15 + 1e-9), 0, 1)
    mix_music_gain = 1 - 0.6 * duck

mix = music * 0.85 * mix_music_gain[:, None] + sfx
if voice is not None:
    mix += voice * 1.1

# boshi va oxiri
fade_in = np.minimum(1, np.arange(N) / (0.05 * SR))
fade_out = np.clip((D - np.arange(N) / SR) / 0.5, 0, 1)
mix *= (fade_in * fade_out)[:, None]

# yumshoq limiter
peak = np.max(np.abs(mix))
mix = mix / peak * 1.25
mix = np.tanh(mix) * 0.89
pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
with wave.open(OUT, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print(f"ovoz tayyor: {OUT}  ({D}s, ovoz fayli: {'bor' if voice is not None else 'yoq'})")
