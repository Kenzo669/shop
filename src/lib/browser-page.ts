const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Page affichée dans le navigateur à la fin d'une connexion lancée depuis le logiciel. */
export function browserPage(ok: boolean, title: string, message: string) {
  return new Response(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Équipia</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:17px/1.6 system-ui,sans-serif;background:#f7f6fb;color:#1b1530}
@media (prefers-color-scheme:dark){body{background:#121019;color:#f1eef8}}main{max-width:460px;padding:24px;text-align:center}h1{font-size:26px;margin:12px 0}</style></head>
<body><main><div style="font-size:48px">${ok ? "✅" : "⚠️"}</div><h1>${esc(title)}</h1><p>${esc(message)}</p></main></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
