// Site internet de l'entreprise : une page HTML autonome écrite par l'agent marketing,
// prête à publier gratuitement (Cloudflare Pages, Netlify, GitHub Pages) avec robots.txt et sitemap.xml.
import fs from "fs";
import path from "path";
import { filesDir, getSetting, setSetting } from "./db";

export const SITE_FILE = "site-internet.html";

const sitePath = () => path.join(filesDir(), SITE_FILE);

export function getSiteDomain() {
  return getSetting<string>("site_domain", "");
}

/** Nettoie un nom de domaine saisi (« https://www.Mon-Salon.ch/ » → « www.mon-salon.ch »). */
export function cleanDomain(d: string) {
  const v = d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(v) ? v : "";
}

export function saveWebsite(html: string, domain?: string) {
  if (!/<html[\s>]/i.test(html) || html.length < 500) throw new Error("Le site doit être une page HTML complète.");
  if (html.length > 400_000) throw new Error("Page trop lourde (400 000 caractères maximum).");
  fs.writeFileSync(sitePath(), html, "utf8");
  if (domain !== undefined) setSetting("site_domain", cleanDomain(domain));
  return `Site enregistré (${Math.round(html.length / 1000)} ko). Aperçu dans l'onglet Site internet.`;
}

export function readWebsite() {
  return fs.existsSync(sitePath()) ? fs.readFileSync(sitePath(), "utf8") : null;
}

export function websiteInfo() {
  const exists = fs.existsSync(sitePath());
  return {
    exists,
    file: SITE_FILE,
    updated: exists ? fs.statSync(sitePath()).mtime.toISOString() : null,
    size: exists ? fs.statSync(sitePath()).size : 0,
    domain: getSiteDomain(),
  };
}

// ---------------------------------------------------------------- Archive .zip à publier

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Archive .zip minimale (sans compression), lisible partout. */
function zip(files: { name: string; data: Buffer }[]) {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const crc = crc32(f.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // noms en UTF-8
    local.writeUInt16LE(0, 8); // stockage
    local.writeUInt32LE(0, 10); // date/heure
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(f.data.length, 18);
    local.writeUInt32LE(f.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, name, f.data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt32LE(0, 12);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(f.data.length, 20);
    central.writeUInt32LE(f.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, name);
    offset += 30 + name.length + f.data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

/** Dossier prêt à glisser sur Cloudflare Pages ou Netlify : index.html, robots.txt, sitemap.xml. */
export function websiteZip() {
  const html = readWebsite();
  if (!html) return null;
  const domain = getSiteDomain();
  const files = [{ name: "index.html", data: Buffer.from(html, "utf8") }];
  if (domain) {
    const url = `https://${domain}/`;
    files.push({ name: "robots.txt", data: Buffer.from(`User-agent: *\nAllow: /\n\nSitemap: ${url}sitemap.xml\n`, "utf8") });
    files.push({
      name: "sitemap.xml",
      data: Buffer.from(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`,
        "utf8",
      ),
    });
  } else {
    files.push({ name: "robots.txt", data: Buffer.from("User-agent: *\nAllow: /\n", "utf8") });
  }
  return zip(files);
}

/** Consignes de conception remises à l'agent qui crée le site. */
export const WEBSITE_BRIEF = `Règles pour créer le site :
- Une seule page HTML complète et autonome (<!doctype html>, <html lang="…">), tout le CSS dans une balise <style>, aucune bibliothèque externe, JavaScript facultatif et minime (le site doit fonctionner sans).
- Mobile d'abord, responsive, rapide, accessible (contrastes, textes alternatifs, tailles de police lisibles), design moderne et soigné adapté au métier ; pas de photos externes : dégradés, formes CSS et emplacements clairement marqués « Votre photo ici » que le patron remplacera.
- Référencement : <title> de 50 à 60 caractères avec le métier et la ville, meta description de 140 à 160 caractères, un seul <h1>, des <h2> par section, balises Open Graph, données structurées JSON-LD schema.org adaptées (LocalBusiness ou sous-type : Restaurant, HairSalon, Store…), avec nom, adresse, téléphone et horaires tirés du profil (champs vides plutôt qu'inventés).
- Sections conseillées : accroche avec bouton d'action principal (réserver, appeler, demander un devis, acheter), services ou produits avec prix si connus, pourquoi nous choisir, avis clients (emplacements à remplir : n'invente JAMAIS de faux avis), zone desservie / accès, horaires, contact (téléphone cliquable tel:, email mailto:, lien Google Maps), questions fréquentes, pied de page avec mentions légales du pays.
- Textes dans la langue des clients, concrets et vendeurs, sans promesses trompeuses. N'invente ni adresse, ni téléphone, ni chiffre : utilise le profil de l'entreprise ou laisse un emplacement à compléter.
- Enregistre le résultat avec save_website (jamais avec create_file).`;
