"use client";

import { useState } from "react";
import { AskButton, askAdvisor, postJson, usePoll } from "./shared";

type SiteInfo = { exists: boolean; file: string; updated: string | null; size: number; domain: string };
type OnAsked = (taskId: number, agentId: string) => void;

const STYLES = ["Moderne et épuré", "Chaleureux et convivial", "Haut de gamme", "Coloré et dynamique", "Naturel et doux"];
const GOALS = ["Prendre des rendez-vous", "Recevoir des appels", "Recevoir des demandes de devis", "Vendre en ligne", "Faire venir en boutique"];

const QUOTE_SECTORS = ["artisan", "nettoyage", "garage", "creatif", "agence", "evenementiel", "services", "immobilier", "transport"];
const SHOP_SECTORS = ["commerce", "boulangerie", "restaurant"];
function defaultGoal(sector: string) {
  if (sector === "ecommerce" || sector === "dropshipping") return GOALS[3];
  if (SHOP_SECTORS.includes(sector)) return GOALS[4];
  if (QUOTE_SECTORS.includes(sector)) return GOALS[2];
  return GOALS[0];
}

/** Onglet « Site internet » : création par Chloé, aperçu, publication gratuite, nom de domaine et référencement. */
export default function Website({ onAsked, sector }: { onAsked: OnAsked; sector: string }) {
  const [info, reload] = usePoll<SiteInfo>("/api/website", 8000);
  const [style, setStyle] = useState(STYLES[0]);
  const [goal, setGoal] = useState(defaultGoal(sector));
  const [colors, setColors] = useState("");
  const [extra, setExtra] = useState("");
  const [change, setChange] = useState("");
  const [domain, setDomain] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [v, setV] = useState(0);
  if (!info) return <p className="text-sm text-gray-500">Chargement…</p>;

  const create = `Crée le site internet de l'entreprise (une page) à partir du profil de l'entreprise. Style : ${style}. Objectif principal du site : ${goal.toLowerCase()}.${colors ? ` Couleurs souhaitées : ${colors}.` : ""}${extra ? ` Précisions : ${extra}` : ""} Respecte les règles de save_website (référencement, données structurées, mobile, aucun faux avis), puis enregistre-le avec save_website.`;

  return (
    <div className="space-y-5">
      {!info.exists ? (
        <div className="rounded-xl border bg-slate-50 p-4">
          <h3 className="text-base font-semibold">🌐 Votre site internet, prêt en quelques minutes</h3>
          <p className="mt-1 text-sm text-gray-600">
            Chloé le crée à partir du profil de votre entreprise : adapté au téléphone, bien référencé sur Google, avec vos services, vos
            horaires et un bouton pour vous contacter. Vous le publiez ensuite gratuitement.
          </p>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <label className="text-xs text-gray-600">
              Style
              <select className="mt-1 w-full rounded border p-2 text-sm" value={style} onChange={(e) => setStyle(e.target.value)}>
                {STYLES.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-gray-600">
              Ce que le site doit apporter
              <select className="mt-1 w-full rounded border p-2 text-sm" value={goal} onChange={(e) => setGoal(e.target.value)}>
                {GOALS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <input className="rounded border p-2" placeholder="Couleurs (facultatif) : ex. noir et doré" value={colors} onChange={(e) => setColors(e.target.value)} />
            <input className="rounded border p-2" placeholder="Autre précision (facultatif)" value={extra} onChange={(e) => setExtra(e.target.value)} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <AskButton agentId="marketing" label="✨ Créer mon site avec Chloé" instruction={create} onAsked={onAsked} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white" />
            <span className="text-xs text-gray-500">Astuce : complétez d&apos;abord le profil (⚙️ Entreprise) : adresse, téléphone, horaires, services et prix.</span>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto text-base font-semibold">🌐 Votre site</h3>
            <a className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50" href={`/api/files/${info.file}`} target="_blank" rel="noreferrer">
              Ouvrir en grand
            </a>
            <a className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white" href="/api/website?download=zip">
              ⬇ Télécharger pour publier (.zip)
            </a>
            <button className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50" onClick={() => (reload(), setV((x) => x + 1))}>
              ↻
            </button>
          </div>
          <div className="overflow-hidden rounded-xl border bg-white shadow-sm">
            <iframe key={v + (info.updated ?? "")} title="Aperçu du site" src={`/api/files/${info.file}`} className="h-[520px] w-full" sandbox="" />
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              className="min-w-[240px] flex-1 rounded border p-2 text-sm"
              placeholder="Une modification ? Ex. : ajoute mes tarifs, change les couleurs en bleu, ajoute une section équipe…"
              value={change}
              onChange={(e) => setChange(e.target.value)}
            />
            <AskButton
              agentId="marketing"
              label="Modifier avec Chloé"
              instruction={`Modifie le site internet (read_website puis save_website) : ${change || "améliore le design et les textes"}. Garde tout le reste et les règles de référencement.`}
              onAsked={onAsked}
            />
          </div>
          <p className="text-xs text-gray-500">
            Remplacez les emplacements « Votre photo ici » par vos photos : demandez à Chloé, ou modifiez le fichier index.html du .zip.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-violet-50 p-3 text-sm">
        <span className="font-medium">📚 Méthodes d&apos;expert :</span>
        {[
          ["seo-seo", "Analyse SEO complète"],
          ["seo-seo-local", "SEO local et fiche Google"],
          ["geo-geo", "Être visible dans ChatGPT"],
          ["mk-copywriting", "Textes qui vendent"],
        ].map(([id, t]) => (
          <button
            key={id}
            className="rounded-full bg-white px-3 py-1 text-xs ring-1 ring-violet-200 hover:ring-violet-400"
            onClick={() => askAdvisor(`Applique la méthode « ${t} » à mon entreprise et à mon site : commence par me poser les questions nécessaires, une à la fois.`, id)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <Guide title="1. Le mettre en ligne gratuitement" emoji="🚀">
          <ol className="list-inside list-decimal space-y-1">
            <li>Téléchargez le .zip ci-dessus.</li>
            <li>
              Créez un compte gratuit sur <strong>Cloudflare Pages</strong> (ou Netlify).
            </li>
            <li>« Créer un projet » → « Importer des fichiers » → glissez le .zip.</li>
            <li>Votre site est en ligne en 1 minute, gratuitement, à une adresse du type monsalon.pages.dev.</li>
          </ol>
          <Ask q="Explique-moi pas à pas comment mettre mon site en ligne gratuitement sur Cloudflare Pages, avec les captures d'écran à chercher et les pièges à éviter." />
        </Guide>
        <Guide title="2. Votre nom de domaine (votre-nom.ch, .fr, .com…)" emoji="🏷️">
          <ul className="list-inside list-disc space-y-1">
            <li>Comptez en général une dizaine d&apos;euros par an (selon l&apos;extension et le vendeur : comparez le prix du renouvellement, pas seulement la 1re année).</li>
            <li>
              Où l&apos;acheter : <strong>Cloudflare</strong> (vendu à prix coûtant), <strong>Infomaniak</strong> (Suisse), <strong>OVH</strong> ou{" "}
              <strong>Gandi</strong> (France), Namecheap…
            </li>
            <li>Ensuite, dans Cloudflare Pages : « Domaines personnalisés » → ajoutez votre domaine, la configuration est guidée.</li>
          </ul>
          <DomainField info={info} domain={domain} setDomain={setDomain} setMsg={setMsg} reload={reload} />
          {msg && <p className="mt-1 text-xs text-emerald-700">{msg}</p>}
          <Ask q="Aide-moi à choisir et acheter le meilleur nom de domaine pour mon entreprise : propose 5 noms disponibles probables, l'extension à prendre dans mon pays, où l'acheter au meilleur prix (renouvellement compris) et comment le relier à mon site." />
        </Guide>
        <Guide title="3. Être trouvé sur Google (référencement)" emoji="🔎">
          <ul className="list-inside list-disc space-y-1">
            <li>
              <strong>Fiche Google Business Profile</strong> (gratuite) : c&apos;est elle qui vous fait apparaître sur Google Maps. Priorité n°1 pour un
              commerce local.
            </li>
            <li>Demandez des avis à vos clients satisfaits, et répondez à tous.</li>
            <li>Inscrivez le site sur Google Search Console et envoyez le sitemap (inclus dans le .zip si le domaine est renseigné).</li>
            <li>Annuaires locaux de votre pays (ex. local.ch, PagesJaunes…), réseaux sociaux reliés au site.</li>
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <AskButton
              agentId="marketing"
              label="Chloé prépare ma fiche Google"
              instruction="Rédige ma fiche Google Business Profile complète (description optimisée, catégories, services, horaires, 10 questions/réponses, 5 premiers posts) et un message type pour demander un avis à mes clients. Enregistre le tout en fichier."
              onAsked={onAsked}
            />
          </div>
          <Ask q="Fais-moi un plan de référencement pour mon entreprise sur 30 jours : quoi faire chaque semaine, gratuitement, pour apparaître sur Google dans ma ville." />
        </Guide>
        <Guide title={sector === "ecommerce" || sector === "dropshipping" ? "4. Vendre en ligne (boutique)" : "4. Le faire vivre"} emoji="📈">
          {sector === "ecommerce" || sector === "dropshipping" ? (
            <ul className="list-inside list-disc space-y-1">
              <li>
                Pour encaisser des paiements, une plateforme de boutique est le plus simple : <strong>Shopify</strong> (rapide, payant au mois),{" "}
                <strong>WooCommerce</strong> (moins cher, plus technique).
              </li>
              <li>Ce site peut servir de page de présentation ou de page produit qui renvoie vers la boutique.</li>
              <li>Pages obligatoires : conditions de vente, retours, livraison, confidentialité, mentions légales : Hugo peut les rédiger.</li>
            </ul>
          ) : (
            <ul className="list-inside list-disc space-y-1">
              <li>Ajoutez vos nouveautés, vos tarifs et vos photos régulièrement.</li>
              <li>Mettez le lien du site sur Instagram, Google, vos cartes de visite et vos factures.</li>
              <li>Vérifiez chaque mois que le téléphone et les horaires sont à jour.</li>
            </ul>
          )}
          <Ask
            q={
              sector === "ecommerce" || sector === "dropshipping"
                ? "Shopify ou WooCommerce pour ma boutique ? Compare le coût réel par mois (abonnement, applications, frais de paiement) pour mon volume, et dis-moi comment créer la boutique pas à pas."
                : "Comment faire venir des clients avec mon site ce mois-ci ? Donne-moi 5 actions concrètes et gratuites."
            }
          />
        </Guide>
      </div>
    </div>
  );
}

function Guide({ title, emoji, children }: { title: string; emoji: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border p-4 text-sm text-gray-700">
      <h4 className="mb-2 font-semibold text-gray-900">
        {emoji} {title}
      </h4>
      {children}
    </div>
  );
}

function Ask({ q }: { q: string }) {
  return (
    <button className="mt-2 text-xs font-medium text-fuchsia-700 underline underline-offset-2" onClick={() => askAdvisor(q)}>
      ✦ Demander au conseiller
    </button>
  );
}

function DomainField({
  info,
  domain,
  setDomain,
  setMsg,
  reload,
}: {
  info: SiteInfo;
  domain: string | null;
  setDomain: (d: string) => void;
  setMsg: (m: string | null) => void;
  reload: () => void;
}) {
  return (
    <div className="mt-2 flex gap-2">
      <input
        className="flex-1 rounded border p-1.5 text-xs"
        placeholder="Votre domaine une fois acheté : ex. mon-salon.ch"
        value={domain ?? info.domain}
        onChange={(e) => setDomain(e.target.value)}
      />
      <button
        className="rounded border px-2 text-xs hover:bg-gray-50"
        onClick={async () => {
          try {
            await postJson("/api/website", { domain: domain ?? info.domain });
            setMsg("Domaine enregistré : le sitemap est ajouté au .zip ✓");
            reload();
          } catch (e) {
            setMsg(e instanceof Error ? e.message : String(e));
          }
        }}
      >
        Enregistrer
      </button>
    </div>
  );
}
