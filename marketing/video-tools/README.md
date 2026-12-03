# Vidéos TikTok / Reels

Fabrication automatique d'une vidéo verticale (1080×1920) à partir du bureau 3D d'Équipia :

1. Voix off générée avec ElevenLabs (avec les horaires de chaque mot).
2. `render.js` lance l'application en mode tournage (`/?film`), place la caméra plan par plan
   et capture chaque image avec le calque `overlay.js` (sous-titres mot à mot, panneaux, carte de fin).
3. `ffmpeg` assemble les images et la voix.

```bash
npx next dev -p 3123
```

```bash
node marketing/video-tools/render.js <dossier contenant words.json et overlay.js>
```

Les vidéos produites vont dans `marketing/videos/` (non versionnées).
