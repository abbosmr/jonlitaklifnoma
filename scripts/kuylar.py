"""Original taklifnoma kuylari: notalar, sintez va aralashtirish (faqat numpy)."""
import numpy as np, wave, sys

SR = 44100
rng = np.random.default_rng(7)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)

# ---------------- Asboblar ----------------
def piano(m, dur, vel):
    f = hz(m); rel = 0.35
    n = int((dur + rel) * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * (1 + 0.0004 * k * k)          # yengil noaniqlik — jonli pianino tovushi
        if fk > 12000: break
        dec = 0.9 + 0.55 * k + f / 900
        out += (1 / k ** 1.25) * np.sin(2 * np.pi * fk * t + k) * np.exp(-t * dec)
    att = np.minimum(1, t / 0.004)
    off = np.clip(1 - (t - dur) / rel, 0, 1) ** 2
    return out * att * off * vel * 0.32

def bell(m, dur, vel):
    f = hz(m); n = int((dur + 1.2) * SR); t = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, amp, dec in [(1, 1, 2.2), (2.76, .45, 4.5), (5.4, .25, 7), (8.93, .12, 10)]:
        out += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t * dec)
    return out * np.minimum(1, t / 0.002) * vel * 0.22

def pad(m, dur, vel, bright=0.25):
    f = hz(m); rel = 1.2; n = int((dur + rel) * SR); t = np.arange(n) / SR
    vib = 1 + 0.0025 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / 1.0)
    out = np.zeros(n)
    for d in (-0.004, 0, 0.0045):
        ph = 2 * np.pi * f * (1 + d) * np.cumsum(vib) / SR
        out += np.sin(ph) + bright * np.sin(2 * ph) + bright * .5 * np.sin(3 * ph)
    env = np.minimum(1, t / 0.7) * np.clip(1 - (t - dur) / rel, 0, 1)
    return out * env * vel * 0.06

def bass(m, dur, vel):
    f = hz(m); rel = 0.25; n = int((dur + rel) * SR); t = np.arange(n) / SR
    out = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 3)
    env = np.minimum(1, t / 0.01) * np.exp(-t * 0.9) * np.clip(1 - (t - dur) / rel, 0, 1)
    return out * env * vel * 0.30

def doira_bum(vel):
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 95 * np.exp(-t * 6) + 55
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * vel * 0.55

def doira_tak(vel):
    n = int(0.12 * SR); t = np.arange(n) / SR
    # Shovqinni 1.5–6 kHz oralig'ida qoldiramiz: keskin shitir emas, yumshoq "tak"
    spec = np.fft.rfft(rng.standard_normal(n)); fr = np.fft.rfftfreq(n, 1 / SR)
    spec *= np.exp(-((np.log(fr + 1) - np.log(3200)) ** 2) / 0.35)
    noise = np.fft.irfft(spec, n); noise /= np.abs(noise).max()
    ring = np.sin(2 * np.pi * 1900 * t) * 0.25 + np.sin(2 * np.pi * 330 * t) * 0.35 * np.exp(-t * 30)
    return (noise * 0.5 + ring) * np.exp(-t * 38) * vel * 0.22

def timp(vel):
    n = int(1.4 * SR); t = np.arange(n) / SR
    f = 73.4 * (1 + 0.08 * np.exp(-t * 20))
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(2 * np.pi * np.cumsum(f * 1.5) / SR)) * np.exp(-t * 2.6) * vel * 0.4

# ---------------- Aralashtirish ----------------
class Song:
    def __init__(s, bpm, beats):
        s.spb = 60 / bpm; s.length = beats * s.spb
        s.L = int(s.length * SR); s.buf = np.zeros((2, s.L + SR * 5))
    def add(s, beat, sig, pan=0.0):
        i = int(beat * s.spb * SR)
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        s.buf[0, i:i + len(sig)] += sig * l * 1.41
        s.buf[1, i:i + len(sig)] += sig * r * 1.41
    def note(s, inst, beat, m, beats, vel=0.8, pan=0.0, **kw):
        if m: s.add(beat, inst(m, beats * s.spb, vel, **kw), pan)
    def render(s, path, wet=0.22, decay=0.55):
        # Reverb: eksponensial so'nuvchi shovqin bilan konvolyutsiya
        n = int(2.6 * SR); t = np.arange(n) / SR
        out = np.zeros_like(s.buf)
        for c in range(2):
            ir = rng.standard_normal(n) * np.exp(-t / decay); ir[:int(.012 * SR)] = 0
            ir /= np.sqrt((ir ** 2).sum())
            N = 1 << int(np.ceil(np.log2(s.buf.shape[1] + n)))
            w = np.fft.irfft(np.fft.rfft(s.buf[c], N) * np.fft.rfft(ir, N), N)[:s.buf.shape[1]]
            out[c] = s.buf[c] + wet * w
        # Uzluksiz aylanish: oxiridagi "dum"ni boshiga qo'shamiz
        loop = out[:, :s.L].copy()
        tail = out[:, s.L:]
        k = min(tail.shape[1], s.L); loop[:, :k] += tail[:, :k]
        loop = np.tanh(loop / (np.abs(loop).max() * 0.85) * 1.1)
        loop = loop / np.abs(loop).max() * 0.89
        pcm = (loop.T * 32767).astype('<i2')
        with wave.open(path, 'wb') as wf:
            wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes(pcm.tobytes())
        print(path, f"{s.length:.1f}s")

def play_melody(song, inst, start, mel, vel=0.8, oct=0, pan=0.0, **kw):
    assert abs(sum(d for _, d in mel) - 64) < 1e-9, sum(d for _, d in mel)
    b = start
    for m, d in mel:
        song.note(inst, b, m + oct if m else 0, d * 0.95, vel, pan, **kw); b += d
    return b

# ======================= 1. NIKOH — "Oq tong" (F major, 72 bpm) =======================
def nikoh(path):
    F, C, Dm, Bb, Gm = 53, 48, 50, 46, 43   # akkord asoslari (bass oktavasi)
    # (asos, akkord turi) har bir takt uchun; 'GC' — takt o'rtasida almashadi
    A = [(F, 'M'), (C, 'M6'), (Dm, 'm'), (Bb, 'M'), (F, 'M6'), (Gm, 'm'), (C, 'M'), (C, 'M')]
    B = [(Dm, 'm'), (Bb, 'M'), (F, 'M'), (C, 'M'), (Dm, 'm'), (Bb, 'M'), ('GC', ''), (F, 'M')]
    melA = [(69,1.5),(67,.5),(69,1),(72,1), (67,3),(72,1), (74,1.5),(72,.5),(69,2), (70,1),(69,1),(67,1),(65,1),
            (69,1.5),(70,.5),(72,2), (74,1),(72,1),(70,1),(67,1), (69,2),(67,1),(64,1), (67,4)]
    melB = [(77,1.5),(76,.5),(74,2), (74,1),(72,1),(70,1),(74,1), (72,3),(69,1), (67,1),(69,1),(70,1),(72,1),
            (74,1.5),(76,.5),(77,2), (79,1),(77,1),(74,1),(70,1), (70,1),(69,1),(67,1),(64,1), (65,4)]
    bars = A + B
    song = Song(72, len(bars) * 4 * 2)
    def triad(root, kind):
        third = 3 if kind == 'm' else 4
        return [root, root + 7, root + 12, root + 12 + third]
    for p in range(2):
        for i, (root, kind) in enumerate(bars):
            b0 = (p * len(bars) + i) * 4
            halves = [(Gm, 'm', 0, 2), (C, 'M', 2, 2)] if root == 'GC' else [(root, kind, 0, 4)]
            for r, k, off, ln in halves:
                if k == 'M6': r_b, k = r + 4, 'M'   # birinchi aylanma: bassda terts
                else: r_b = r
                song.note(bass, b0 + off, r_b - 12, ln, 0.75)
                tones = triad(r, k)
                patt = [0, 1, 2, 3, 2, 1, 2, 3][:ln * 2]
                for j, ti in enumerate(patt):
                    song.note(piano, b0 + off + j * .5, tones[ti] + 12, .9, 0.38 + 0.06 * (j % 2 == 0), -0.25)
                if p == 1:
                    song.note(pad, b0 + off, tones[2] + 12, ln, 0.9)
                    song.note(pad, b0 + off, tones[3] + 12, ln, 0.7)
        mel = melA + melB
        play_melody(song, piano, p * len(bars) * 4, mel, 0.85 if p == 0 else 0.9, 0, 0.2)
        if p == 1: play_melody(song, piano, p * len(bars) * 4, mel, 0.35, 12, 0.3)
    song.render(path, wet=0.3, decay=0.75)

# ======================= 2. SUNNAT — "Shodiyona" (G major, 116 bpm) =======================
def sunnat(path):
    G, C, D, Em, Bm = 55, 48, 50, 52, 47
    bars = [(G,'M'),(C,'M'),(D,'M'),(G,'M'),(Em,'m'),(C,'M'),(D,'M'),(D,'M'),
            (C,'M'),(D,'M'),(Bm,'m'),(Em,'m'),(C,'M'),(D,'M'),(G,'M'),(G,'M')]
    mel = [(74,.5),(71,.5),(74,.5),(79,.5),(78,.5),(76,.5),(74,1), (76,.5),(72,.5),(76,.5),(79,.5),(76,1),(72,1),
           (69,.5),(74,.5),(78,.5),(81,.5),(79,.5),(78,.5),(76,1), (74,1),(71,1),(67,2),
           (71,.5),(76,.5),(79,.5),(76,.5),(71,1),(76,1), (72,.5),(76,.5),(79,1),(76,.5),(74,.5),(72,1),
           (74,.5),(76,.5),(78,.5),(76,.5),(74,1),(69,1), (74,2),(78,1),(81,1),
           (79,1),(76,.5),(72,.5),(79,1),(76,1), (78,1),(74,.5),(69,.5),(78,1),(74,1),
           (74,.5),(78,.5),(83,1),(81,.5),(78,.5),(74,1), (76,1),(79,1),(83,2),
           (84,.5),(83,.5),(81,.5),(79,.5),(76,1),(79,1), (78,.5),(79,.5),(81,.5),(78,.5),(74,1),(78,1),
           (79,1),(74,.5),(71,.5),(74,1),(71,1), (67,2),(0,2)]
    song = Song(116, len(bars) * 4 * 2)
    for p in range(2):
        for i, (r, k) in enumerate(bars):
            b0 = (p * len(bars) + i) * 4
            third = 3 if k == 'm' else 4
            song.note(bass, b0, r - 12, 1.5, 0.8); song.note(bass, b0 + 2, r - 5, 1.5, 0.7)
            for off in (1, 3):                    # "um-pa" akkordlar
                for tn in (r + 12, r + 12 + third, r + 19):
                    song.note(piano, b0 + off, tn, .45, 0.3, -0.3)
            # Doira: bum . tak tak | bum tak . tak
            for off, kind in [(0,'b'),(1,'t'),(1.5,'t'),(2,'b'),(2.5,'t'),(3.5,'t')]:
                song.add(b0 + off, doira_bum(0.8) if kind == 'b' else doira_tak(0.7 if off % 1 else 0.9), 0.1)
        b = p * len(bars) * 4
        play_melody(song, bell, b, mel, 0.9, 0, 0.25)
        play_melody(song, piano, b, mel, 0.45 if p == 0 else 0.6, -12 if p == 0 else 0, -0.1)
    song.render(path, wet=0.18, decay=0.45)

# ======================= 3. TADBIR — "Tantana" (D major, 92 bpm) =======================
def tadbir(path):
    D, A, Bm, Fm, G, Em = 50, 45, 47, 42, 43, 52
    bars = [(D,'M'),(A,'M'),(Bm,'m'),(Fm,'m'),(G,'M'),(D,'M'),(Em,'m'),(A,'M'),
            (G,'M'),(A,'M'),(Fm,'m'),(Bm,'m'),(G,'M'),(A,'M'),(D,'M'),(D,'M')]
    mel = [(78,2),(81,1),(78,1), (76,3),(73,1), (74,2),(78,1),(74,1), (73,3),(69,1),
           (71,2),(74,1),(79,1), (78,2),(76,1),(74,1), (76,2),(79,1),(76,1), (73,2),(76,2),
           (74,1),(79,1),(83,2), (81,1.5),(79,.5),(76,2), (78,2),(73,1),(78,1), (74,1.5),(73,.5),(71,2),
           (71,1),(74,1),(79,1),(83,1), (81,2),(79,1),(76,1), (78,1.5),(76,.5),(74,2), (74,4)]
    song = Song(92, len(bars) * 4 * 2)
    for p in range(2):
        for i, (r, k) in enumerate(bars):
            b0 = (p * len(bars) + i) * 4
            third = 3 if k == 'm' else 4
            song.note(bass, b0, r - 12, 4, 0.85)
            for off in (0, 2):                    # tantanali akkordlar
                for tn in (r + 12, r + 12 + third, r + 19, r + 24):
                    song.note(piano, b0 + off, tn, 1.8, 0.33, -0.2)
            for tn in (r + 12, r + 12 + third, r + 19):
                song.note(pad, b0, tn, 4, 0.8 if p == 0 else 1.1, bright=0.45)
            if i % 2 == 0 or p == 1:
                song.add(b0, timp(0.7 if i % 4 else 0.9), -0.1)
        b = p * len(bars) * 4
        play_melody(song, pad, b, mel, 1.6, 0, 0.15, bright=0.6)
        play_melody(song, piano, b, mel, 0.7, 0 if p == 0 else 12, 0.2)
    song.render(path, wet=0.28, decay=0.7)

if __name__ == "__main__":
    out = sys.argv[1]
    nikoh(out + "/nikoh.wav"); sunnat(out + "/sunnat.wav"); tadbir(out + "/tadbir.wav")
