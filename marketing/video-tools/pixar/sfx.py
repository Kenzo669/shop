# Bande-son : voix des personnages + bruitages ElevenLabs, chacun calé à son moment.
# python3 sfx.py <story.json> <sortie.wav>
# story["audio"] = [{"f": nom (sans .mp3, dans story["audioDir"]), "at": s, "g": gain, "trim": coupe le silence du début, "phone": filtre téléphone, "ss": début en s, "tempo": vitesse}]
import json, os, subprocess, sys, wave, numpy as np
SR = 44100
S = json.load(open(sys.argv[1]))
D = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), S["audioDir"])
N = int(S["duration"] * SR); out = np.zeros(N)
for a in S["audio"]:
    af = [x for x, on in (("silenceremove=start_periods=1:start_threshold=-40dB", a.get("trim")), ("highpass=f=250,lowpass=f=4500", a.get("phone")), (f"atempo={a.get('tempo')}", a.get("tempo"))) if on]
    raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(a.get("ss", 0)), "-i", os.path.join(D, a["f"] + ".mp3"), *(["-af", ",".join(af)] if af else []),
                          "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    sig = np.frombuffer(raw, dtype=np.float32).astype(float)
    i = int(a["at"] * SR)
    if i < N: sig = sig[: N - i]; out[i : i + len(sig)] += sig * a.get("g", 1)
fade = int(0.4 * SR); out[-fade:] *= np.linspace(1, 0, fade)
out = out / max(1e-9, np.abs(out).max()) * 0.9
w = wave.open(sys.argv[2], "w"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((out * 32767).astype(np.int16).tobytes()); w.close()
