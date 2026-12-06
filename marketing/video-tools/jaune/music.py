# Musique originale (libre de droits) + bruitages calés sur les phrases.
# python3 music.py <beats.json> <sortie.wav>
import json, sys, wave, numpy as np

SR = 44100
B = json.load(open(sys.argv[1]))
DUR = B["duration"]
N = int(DUR * SR)
out = np.zeros(N)
BPM = 140
beat = 60 / BPM
rng = np.random.default_rng(7)

def add(sig, t, gain=1.0):
    i = int(t * SR)
    if i >= N: return
    sig = sig[: N - i]
    out[i : i + len(sig)] += sig * gain

def env(n, a=0.002, d=0.2):
    t = np.arange(n) / SR
    return np.minimum(t / a, 1) * np.exp(-t / d)

def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 50 + 110 * np.exp(-t * 35)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.12)

def clap():
    n = int(0.25 * SR)
    s = rng.standard_normal(n) * env(n, 0.001, 0.06)
    return np.convolve(s, np.ones(4) / 4, "same")

def hat(d=0.03):
    n = int(0.08 * SR)
    s = rng.standard_normal(n)
    s = s - np.convolve(s, np.ones(6) / 6, "same")  # passe-haut grossier
    return s * env(n, 0.0005, d)

def bass(freq, length):
    n = int(length * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * freq * t) + 0.25 * np.sin(4 * np.pi * freq * t)
    return np.tanh(1.8 * s) * env(n, 0.005, length * 0.7)

def pad(freqs, length):
    n = int(length * SR); t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 1.005 * t) for f in freqs)
    a = np.minimum(t / 0.05, 1) * np.minimum((length - t) / 0.1, 1).clip(0)
    return s * a / len(freqs)

# Am – F – C – G, une mesure (4 temps) par accord
CH = [(220.0, [220.0, 261.6, 329.6]), (174.6, [174.6, 220.0, 261.6]), (130.8, [261.6, 329.6, 392.0]), (196.0, [196.0, 246.9, 293.7])]
bar = 4 * beat
k = 0
t = 0.0
while t < DUR and not B.get("voice"):  # avec voix : pas de musique, juste les bruitages
    root, chord = CH[k % 4]
    add(pad(chord, bar), t, 0.10)
    add(bass(root / 4, beat * 1.5), t, 0.45)
    add(bass(root / 4, beat * 1.2), t + beat * 2.5, 0.4)
    for b in range(4):
        tb = t + b * beat
        if b in (0,): add(kick(), tb, 0.9)
        if b == 2: add(kick(), tb + beat * 0.5, 0.7); add(clap(), tb, 0.5)
        for h in range(2): add(hat(), tb + h * beat / 2, 0.12)
        if b == 3 and k % 2: [add(hat(0.015), tb + r * beat / 6, 0.09) for r in range(6)]  # roulement
    t += bar; k += 1

# Bruitages : impact au début, whoosh à chaque phrase, pop quand la bulle arrive
def load(name):
    w = wave.open(f"{__file__.rsplit('/', 1)[0]}/../neon/{name}.wav")
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
    if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(1)
    if w.getframerate() != SR: a = np.interp(np.arange(0, len(a), w.getframerate() / SR), np.arange(len(a)), a)
    return a
hit, whoosh, pop = load("hit"), load("whoosh"), load("pop")
add(hit, 0, 0.6)
for b in B["beats"][1:]:
    add(whoosh, max(0, b["at"] - 0.12), 0.45)
for b in B["beats"]:
    if b.get("bubble"): add(pop, b.get("bubbleAt", b["at"] + 0.5), 0.5)
    for la in (b.get("lineAt") or [])[1:]: add(pop, la, 0.4)
add(hit, B["beats"][-1]["at"], 0.5)

# fondu de sortie, normalisation
fade = int(0.4 * SR); out[-fade:] *= np.linspace(1, 0, fade)
out = out / max(1e-9, np.abs(out).max()) * 0.9
w = wave.open(sys.argv[2], "w"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
