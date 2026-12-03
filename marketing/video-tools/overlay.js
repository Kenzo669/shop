// Calque injecté par-dessus le bureau 3D : sous-titres mot à mot + panneaux, piloté par window.__setT(t).
(function () {
  const WORDS = window.__WORDS;
  const css = `
  #ov{position:fixed;inset:0;z-index:100000;pointer-events:none;font-family:Inter,system-ui,-apple-system,sans-serif;color:#fff}
  #ov .cap{position:absolute;left:28px;right:28px;top:150px;text-align:center;font-weight:800;font-size:31px;line-height:1.18;letter-spacing:-.01em;text-shadow:0 2px 14px rgba(0,0,0,.85),0 0 2px rgba(0,0,0,.9)}
  #ov .cap span{display:inline-block;margin:0 .14em}
  #ov .card{position:absolute;left:50%;width:400px;border-radius:22px;padding:16px 18px;background:rgba(17,14,35,.78);backdrop-filter:blur(14px);
     box-shadow:0 0 0 1px rgba(255,255,255,.12),0 0 34px rgba(168,85,247,.35),0 18px 40px rgba(0,0,0,.5)}
  #ov .row{display:flex;align-items:center;gap:12px;padding:10px 4px;font-size:19px;font-weight:600}
  #ov .row + .row{border-top:1px solid rgba(255,255,255,.08)}
  #ov .badge{margin-left:auto;min-width:46px;text-align:center;border-radius:999px;padding:3px 10px;font-weight:800;font-size:17px}
  #ov .av{display:grid;place-items:center;width:34px;height:34px;border-radius:999px;font-weight:800;font-size:16px}
  #ov .bub{max-width:82%;border-radius:18px;padding:10px 14px;font-size:18px;font-weight:600;margin:6px 0}
  #ov .me{margin-left:auto;background:#fff;color:#111;border-bottom-right-radius:6px}
  #ov .ia{background:rgba(255,255,255,.08);border-bottom-left-radius:6px}
  #ov .big{font-size:40px;font-weight:900;background:linear-gradient(90deg,#a78bfa,#f0abfc,#fbbf24);-webkit-background-clip:text;color:transparent}
  #ov .pill{position:absolute;left:50%;top:250px;border-radius:999px;padding:8px 18px;font-weight:700;font-size:20px;background:rgba(17,14,35,.8);box-shadow:0 0 0 1px rgba(255,255,255,.14),0 0 24px rgba(99,102,241,.45)}
  #ov .end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:radial-gradient(ellipse at 50% 40%,#2a1d55,#0d0b1a 70%)}
  #ov .logo{width:112px;height:112px;border-radius:30px;display:grid;place-items:center;font-size:56px;background:linear-gradient(135deg,#8b5cf6,#ec4899,#fbbf24);box-shadow:0 18px 50px rgba(236,72,153,.45)}
  #ov .stat{font-size:64px;font-weight:900;line-height:1}
  `;
  const st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);
  const ov = document.createElement("div");
  ov.id = "ov";
  document.body.appendChild(ov);

  // Sous-titres : morceaux coupés à la ponctuation (4 mots max).
  const chunks = [];
  let cur = [];
  WORDS.forEach((w, i) => {
    cur.push({ text: w[0], s: w[1], e: w[2] });
    if (/[.,?…!]$/.test(w[0]) || cur.length >= 4 || i === WORDS.length - 1) {
      chunks.push(cur);
      cur = [];
    }
  });

  const ease = (x) => 1 - Math.pow(1 - Math.min(Math.max(x, 0), 1), 3);
  // Apparition (glisse + fondu) entre t0 et t1, disparition en 0,3 s.
  const vis = (t, t0, t1) => (t < t0 || t > t1 + 0.3 ? 0 : ease((t - t0) / 0.35) * (t > t1 ? 1 - (t - t1) / 0.3 : 1));
  const pop = (o) => `opacity:${o};transform:translate(-50%,${(1 - o) * 24}px) scale(${0.94 + 0.06 * o})`;
  const item = (t, t0) => {
    const o = ease((t - t0) / 0.3);
    return `opacity:${t < t0 ? 0 : o};transform:translateY(${(1 - o) * 12}px)`;
  };

  const AG = { L: ["Léa", "#ec4899"], M: ["Marc", "#10b981"], S: ["Sami", "#f59e0b"] };

  window.__setT = (t) => {
    let h = "";
    // ----- Sous-titres
    if (t < 27.1) {
      const c = chunks.find((ch, i) => t >= ch[0].s - 0.05 && t < (chunks[i + 1] ? chunks[i + 1][0].s - 0.05 : 99));
      if (c) {
        h += `<div class="cap">${c
          .map((w) => `<span style="color:${t >= w.s && t < w.e + 0.15 ? "#fbbf24" : "#fff"}">${w.text}</span>`)
          .join("")}</div>`;
      }
    }
    // ----- Heure de fermeture
    let o = vis(t, 0.3, 2.3);
    if (o) h += `<div class="pill" style="${pop(o)}">🌙 22:05 · fermeture</div>`;
    // ----- La deuxième journée
    o = vis(t, 5.2, 7.95);
    if (o)
      h += `<div class="card" style="top:560px;${pop(o)}">
        <div class="row" style="${item(t, 5.36)}">🧾 Factures à faire<span class="badge" style="background:#ef4444">12</span></div>
        <div class="row" style="${item(t, 6.4)}">🔁 Relances à envoyer<span class="badge" style="background:#ef4444">3</span></div>
        <div class="row" style="${item(t, 7.36)}">✉️ Mails non lus<span class="badge" style="background:#ef4444">38</span></div></div>`;
    // ----- La question
    o = vis(t, 10.2, 16.85);
    if (o)
      h += `<div class="card" style="top:470px;${pop(o)}">
        <div style="font-size:13px;opacity:.6;font-weight:700;letter-spacing:.08em">🎙️ CONSEILLER ÉQUIPIA</div>
        <div class="bub me" style="${item(t, 10.35)}">Combien j'ai facturé ce mois ?</div>
        <div class="bub ia" style="${item(t, 11.75)}"><div class="big">4 800 CHF</div>
          <div style="${item(t, 12.92)};margin-top:4px">⚠️ 2 clients n'ont pas encore payé</div>
          <div style="${item(t, 14.36)};margin-top:4px">📨 Relances prêtes · on envoie ?</div></div>
        <div class="bub me" style="${item(t, 16.22)}">Vas-y.</div>
        <div style="${item(t, 16.5)};color:#34d399;font-weight:800;font-size:17px;margin-top:4px">✓ 2 relances envoyées</div></div>`;
    // ----- L'équipe
    o = vis(t, 17.85, 22.65);
    if (o) {
      const row = (k, txt, t0) =>
        `<div class="row" style="${item(t, t0)}"><span class="av" style="background:${AG[k][1]}">${k}</span><span><b>${AG[k][0]}</b><br><span style="font-size:15px;opacity:.75;font-weight:500">${txt}</span></span><span class="badge" style="background:#10b981">✓</span></div>`;
      h += `<div class="card" style="top:600px;${pop(o)}">${row("L", "38 mails triés", 17.92)}${row("M", "TVA préparée", 19.4)}${row("S", "3 nouveaux clients", 20.84)}</div>`;
    }
    // ----- 7 agents, 0 salaire
    o = vis(t, 22.7, 24.95);
    if (o)
      h += `<div class="card" style="top:560px;width:360px;display:flex;justify-content:space-around;text-align:center;${pop(o)}">
        <div style="${item(t, 22.76)}"><div class="stat big">7</div><div style="font-weight:700;opacity:.8">agents</div></div>
        <div style="${item(t, 23.56)}"><div class="stat" style="color:#34d399">0</div><div style="font-weight:700;opacity:.8">salaire</div></div></div>`;
    // ----- Carte de fin
    if (t >= 27.15) {
      const e = ease((t - 27.15) / 0.5);
      h += `<div class="end" style="opacity:${e}">
        <div class="logo" style="transform:scale(${0.8 + 0.2 * e})">✦</div>
        <div style="font-size:46px;font-weight:900;${item(t, 27.3)}">Équipia</div>
        <div style="font-size:24px;font-weight:600;opacity:.85;${item(t, 28.25)}">Ton équipe, dans ton ordi.</div>
        <div style="margin-top:18px;border-radius:999px;padding:10px 22px;font-size:20px;font-weight:800;background:#fff;color:#111;${item(t, 29.4)}">equipia.eu</div></div>`;
    }
    ov.innerHTML = h;
  };
})();
