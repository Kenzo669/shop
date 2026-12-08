import { getConnection } from "./connections";
import { accessTokenFor, type OAuthProvider } from "./oauth";

/** Dropbox : dépôt de fichiers dans le dossier de l'application (Applications/Équipia), seul dossier auquel elle a accès. */
export const DROPBOX: OAuthProvider = {
  id: "dropbox",
  name: "Dropbox",
  clientId: () => process.env.DROPBOX_APP_KEY,
  authUrl: "https://www.dropbox.com/oauth2/authorize",
  tokenUrl: "https://api.dropboxapi.com/oauth2/token",
  scopes: "account_info.read files.content.write",
  extraAuth: { token_access_type: "offline" },
  whoami: async (t) => {
    const r = await fetch("https://api.dropboxapi.com/2/users/get_current_account", { method: "POST", headers: { Authorization: `Bearer ${t}` } });
    const d = (await r.json()) as { email?: string };
    if (!d.email) throw new Error("Impossible de lire l'adresse du compte Dropbox.");
    return d.email;
  },
};

export const dropboxConfigured = () => Boolean(process.env.DROPBOX_APP_KEY);
export const dropboxConnected = () => getConnection("dropbox") !== null;

// L'en-tête Dropbox-API-Arg n'accepte que de l'ASCII : les accents sont échappés en \uXXXX.
const asciiJson = (o: unknown) => JSON.stringify(o).replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

export async function dropboxUpload(name: string, content: Buffer) {
  const t = await accessTokenFor(DROPBOX);
  const r = await fetch("https://content.dropboxapi.com/2/files/upload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${t}`,
      "Content-Type": "application/octet-stream",
      "Dropbox-API-Arg": asciiJson({ path: `/${name}`, mode: "overwrite", autorename: false }),
    },
    body: new Uint8Array(content),
  });
  if (!r.ok) throw new Error(`Dropbox ${r.status} : ${(await r.text()).slice(0, 300)}`);
  return { lien: "https://www.dropbox.com/home/Applications" };
}
