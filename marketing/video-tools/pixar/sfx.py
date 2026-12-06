# Bruitages calés sur l'histoire (pas de musique : ajoute un son tendance dans TikTok).
# python3 sfx.py <story.json> <sortie.wav>
import json, sys, wave, numpy as np
SR = 44100
S = json.load(open(sys.argv[1]))
N = int(S["duration"] * SR); out = np.zeros(N)
def load(name):
    w = wave.open(f"{__file__.rsplit('/', 1)[0]}/../neon/{name}.wav")
    a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
    if w.getnchannels() == 2: a = a.reshape(-1, 2).mean(1)
    if w.getframerate() != SR: a = np.interp(np.arange(0, len(a), w.getframerate() / SR), np.arange(len(a)), a)
    return a
def add(sig, t, g):
    i = int(t * SR)
    if i < N: sig = sig[: N - i]; out[i : i + len(sig)] += sig * g
hit, whoosh, pop = load("hit"), load("whoosh"), load("pop")
add(hit, 0, 0.6)
for k in range(1, int(S["duration"] // S["shot"])): add(whoosh, k * S["shot"] - 0.15, 0.4)
for i in S["items"]:
    if i["type"] == "cta": add(hit, i["at"], 0.6)
    elif i["type"] == "notif": add(pop, i["at"], 0.6); add(pop, i["at"] + 0.18, 0.6)
    else: add(pop, i["at"], 0.35)
fade = int(0.4 * SR); out[-fade:] *= np.linspace(1, 0, fade)
out = out / max(1e-9, np.abs(out).max()) * 0.9
w = wave.open(sys.argv[2], "w"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
