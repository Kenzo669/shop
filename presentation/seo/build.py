"""Génère les pages de référencement du site Équipia (métiers, besoins, outils gratuits).

Usage : python3 presentation/seo/build.py
Écrit les pages HTML à la racine de presentation/ et met à jour sitemap.xml.
"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://equipia.pages.dev"
TODAY = "2026-12-03"

# ------------------------------------------------------------------ Gabarit commun

CSS = """
:root { --bg:#f7f6fb; --surface:#fff; --ink:#1b1530; --muted:#625c76; --line:#e6e2ef; --accent:#b5179e; --soft:#f1ecfa;
  --shadow:0 1px 2px rgba(27,21,48,.06),0 12px 32px -12px rgba(27,21,48,.18);
  --display:"Bricolage Grotesque","Avenir Next","Segoe UI",system-ui,sans-serif; --body:"Figtree","Segoe UI",system-ui,sans-serif; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg:#121019; --surface:#1b1826; --ink:#f1eef8; --muted:#a8a2bb; --line:#2d2939; --accent:#e25bd0; --soft:#231e31; color-scheme:dark; } }
:root[data-theme="dark"] { --bg:#121019; --surface:#1b1826; --ink:#f1eef8; --muted:#a8a2bb; --line:#2d2939; --accent:#e25bd0; --soft:#231e31; color-scheme:dark; }
* { box-sizing:border-box; }
body { margin:0; background:var(--bg); color:var(--ink); font:17px/1.65 var(--body); }
a { color:var(--accent); }
.wrap { max-width:960px; margin:0 auto; padding:0 16px; }
header.top { display:flex; align-items:center; gap:16px; padding:18px 0; flex-wrap:wrap; }
.brand { display:flex; align-items:center; gap:10px; font:800 20px var(--display); color:var(--ink); text-decoration:none; }
.brand i { width:34px; height:34px; border-radius:10px; display:grid; place-items:center; color:#fff; font-style:normal; background:linear-gradient(135deg,#8b5cf6,#d946ef 60%,#fbbf24); }
header.top nav { margin-left:auto; display:flex; gap:14px; flex-wrap:wrap; font-size:15px; }
header.top nav a { color:var(--muted); text-decoration:none; }
.btn { display:inline-block; padding:12px 20px; border-radius:999px; font-weight:600; text-decoration:none; border:1px solid var(--line); color:var(--ink); background:var(--surface); }
.btn.primary { background:var(--ink); color:var(--bg); border-color:var(--ink); }
.hero { padding:40px 0 24px; }
.eyebrow { font:600 13px var(--body); letter-spacing:.08em; text-transform:uppercase; color:var(--accent); }
h1 { font:800 clamp(32px,5vw,52px)/1.05 var(--display); letter-spacing:-.02em; margin:10px 0 16px; }
h2 { font:700 clamp(24px,3.4vw,32px)/1.15 var(--display); margin:56px 0 12px; }
h3 { font:700 19px/1.3 var(--display); margin:0 0 6px; }
.lead { font-size:20px; color:var(--muted); max-width:720px; margin:0 0 24px; }
.ctas { display:flex; gap:10px; flex-wrap:wrap; }
p, li { color:var(--muted); }
strong { color:var(--ink); }
.grid { display:grid; gap:14px; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); }
.card { background:var(--surface); border:1px solid var(--line); border-radius:18px; padding:20px; box-shadow:var(--shadow); }
.card p { margin:0; }
.shot { margin:24px 0 0; border-radius:16px; overflow:hidden; border:1px solid var(--line); box-shadow:var(--shadow); background:var(--surface); }
.shot img { display:block; width:100%; height:auto; }
.pains li { margin:6px 0; }
details { background:var(--surface); border:1px solid var(--line); border-radius:14px; padding:14px 18px; margin:10px 0; }
summary { cursor:pointer; font-weight:600; color:var(--ink); }
details p { margin:10px 0 0; }
.band { margin:56px 0; padding:28px; border-radius:22px; background:var(--soft); }
.band h2 { margin-top:0; }
.tool { background:var(--surface); border:1px solid var(--line); border-radius:18px; padding:20px; box-shadow:var(--shadow); }
.tool label { display:block; font-weight:600; color:var(--ink); margin:12px 0 6px; font-size:15px; }
.tool input, .tool select { width:100%; padding:12px; border-radius:12px; border:1px solid var(--line); background:var(--bg); color:var(--ink); font:inherit; }
.tool .row { display:grid; gap:12px; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); }
.result { margin-top:16px; padding:16px; border-radius:14px; background:var(--soft); }
.result b { font:800 26px var(--display); color:var(--ink); display:block; }
pre.letter { white-space:pre-wrap; background:var(--surface); border:1px solid var(--line); border-radius:14px; padding:18px; font:15px/1.6 var(--body); color:var(--ink); }
.links a { display:inline-block; margin:4px 8px 4px 0; padding:8px 14px; border:1px solid var(--line); border-radius:999px; text-decoration:none; color:var(--ink); background:var(--surface); font-size:15px; }
footer { margin:64px 0 0; padding:28px 0 40px; border-top:1px solid var(--line); font-size:14px; color:var(--muted); }
footer a { color:var(--muted); }
"""

NAV = [
    ("Coiffeurs", "logiciel-coiffeur-barbier"),
    ("Restaurants", "logiciel-restaurant"),
    ("Indépendants", "logiciel-independant"),
    ("E-commerce", "logiciel-e-commerce"),
    ("Artisans", "logiciel-artisan"),
]

ALL_LINKS = [
    ("Logiciel pour coiffeurs et barbiers", "logiciel-coiffeur-barbier"),
    ("Logiciel pour restaurants", "logiciel-restaurant"),
    ("Logiciel pour indépendants", "logiciel-independant"),
    ("Logiciel e-commerce et dropshipping", "logiciel-e-commerce"),
    ("Logiciel pour artisans", "logiciel-artisan"),
    ("Factures et devis", "logiciel-facturation-devis"),
    ("Relancer une facture impayée", "relance-facture-impayee"),
    ("Planning des employés", "planning-employes"),
    ("Calculateur de TVA", "calculateur-tva"),
    ("Calculateur de tarif", "calculateur-tarif-independant"),
]


def page(slug, title, description, body, faq=None, extra_ld=None):
    url = f"{SITE}/{slug}"
    ld = [{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Équipia", "item": f"{SITE}/"},
            {"@type": "ListItem", "position": 2, "name": title.split(" | ")[0], "item": url},
        ],
    }]
    if faq:
        ld.append({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq],
        })
    if extra_ld:
        ld.append(extra_ld)
    faq_html = ""
    if faq:
        faq_html = "<h2>Questions fréquentes</h2>" + "".join(
            f"<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>" for q, a in faq
        )
    links = "".join(f'<a href="/{s}">{html.escape(n)}</a>' for n, s in ALL_LINKS if s != slug)
    nav = "".join(f'<a href="/{s}">{n}</a>' for n, s in NAV)
    ld_html = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>' for x in ld)
    return f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Équipia">
<meta property="og:locale" content="fr_FR">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(description)}">
<meta property="og:image" content="{SITE}/img/office-day.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%238b5cf6'/%3E%3Cstop offset='.6' stop-color='%23d946ef'/%3E%3Cstop offset='1' stop-color='%23fbbf24'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Cpath d='M32 12l4 16 16 4-16 4-4 16-4-16-16-4 16-4z' fill='white'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;600&display=swap">
<style>{CSS}</style>
{ld_html}
</head>
<body>
<div class="wrap">
<header class="top"><a class="brand" href="/"><i>✦</i>Équipia</a><nav>{nav}<a href="/#formules">Tarifs</a></nav></header>
<main>
{body}
{faq_html}
<section class="band">
  <h2>Essayez Équipia sur votre ordinateur</h2>
  <p>Mac et Windows. L'IA est comprise dans l'abonnement, dès 39 € HT par mois, sans engagement et satisfait ou remboursé 14 jours.</p>
  <div class="ctas"><a class="btn primary" href="/#formules">Voir les formules</a><a class="btn" href="/#telecharger">Télécharger</a></div>
</section>
<h2>Pour aller plus loin</h2>
<p class="links">{links}</p>
</main>
<footer>Équipia · logiciel de gestion avec agents IA pour les petites entreprises · <a href="/legal#cgv">Conditions de vente</a> · <a href="/legal#confidentialite">Confidentialité</a> · <a href="/legal#mentions">Mentions légales</a> · <a href="mailto:equipia.support@etik.com">Contact</a></footer>
</div>
</body>
</html>
"""


def hero(eyebrow, h1, lead):
    return f"""<section class="hero"><div class="eyebrow">{eyebrow}</div><h1>{h1}</h1><p class="lead">{lead}</p>
<div class="ctas"><a class="btn primary" href="/#formules">Voir les formules</a><a class="btn" href="/#telecharger">Télécharger Équipia</a></div></section>"""


def cards(items):
    return '<div class="grid">' + "".join(f'<div class="card"><h3>{t}</h3><p>{d}</p></div>' for t, d in items) + "</div>"


def shot(img, alt):
    return f'<figure class="shot"><img src="/img/{img}" alt="{html.escape(alt)}" loading="lazy"></figure>'


def pains(items):
    return '<ul class="pains">' + "".join(f"<li>{x}</li>" for x in items) + "</ul>"


PAGES = {}

# ------------------------------------------------------------------ Métiers

PAGES["logiciel-coiffeur-barbier"] = page(
    "logiciel-coiffeur-barbier",
    "Logiciel de gestion pour coiffeur et barbier | Équipia",
    "Coiffeurs, barbiers, instituts : Équipia prépare vos posts Instagram, réponses aux avis, factures, compta et planning de l'équipe. Gardez votre agenda de réservation, on s'occupe du reste.",
    hero("Coiffeurs · barbiers · instituts de beauté",
         "Le logiciel de gestion qui s'occupe de tout ce qui n'est pas la coupe",
         "Vous avez déjà un agenda de réservation. Équipia fait le reste : publications, réponses aux avis, factures, compta, planning de l'équipe. Vos agents IA préparent, vous validez entre deux clients.")
    + "<h2>Ce qui vous prend du temps aujourd'hui</h2>"
    + pains([
        "Poster régulièrement sur Instagram et TikTok, trouver quoi dire chaque semaine.",
        "Répondre aux avis Google, aux messages et aux demandes de rendez-vous.",
        "Faire le planning des collaborateurs et des fauteuils, gérer les congés.",
        "Tenir la compta, préparer les montants de TVA pour la fiduciaire.",
        "Relancer les clients qui ne sont pas revenus depuis des mois.",
    ])
    + "<h2>Ce qu'Équipia fait pour votre salon</h2>"
    + cards([
        ("📸 Vos réseaux sociaux", "Chloé prépare un mois de posts et de vidéos courtes (idées, textes, hashtags) adaptés à votre salon, et rédige vos réponses aux avis Google."),
        ("✉️ Messages et mails", "Léa prépare les réponses aux demandes de vos clients. Rien ne part sans votre accord."),
        ("📅 Planning de l'équipe", "Inès fait le planning de la semaine selon les contrats, les congés et les limites d'heures, et signale les dépassements."),
        ("💶 Compta et factures", "Marc tient le journal des recettes et dépenses, fait les factures et récapitule la TVA pour votre fiduciaire."),
        ("🌐 Votre site internet", "Chloé crée un site rapide et bien référencé, avec vos prestations, vos horaires et un bouton pour réserver."),
        ("🎯 Faire revenir les clients", "Sami prépare des messages pour les clients qui ne sont pas revenus depuis longtemps."),
    ])
    + shot("planning.jpg", "Planning de l'équipe préparé par Équipia, avec les alertes d'heures et de repos.")
    + "<h2>Gardez votre agenda de réservation</h2><p>Équipia ne remplace pas votre outil de prise de rendez-vous : il s'occupe de tout le travail <strong>autour</strong>. Vous continuez à prendre vos rendez-vous comme d'habitude, et vos agents préparent le reste.</p>",
    faq=[
        ("Équipia remplace-t-il mon logiciel de réservation ?", "Non. Équipia s'occupe du marketing, des messages, de la compta, des factures et du planning de l'équipe. Vous gardez votre agenda de réservation habituel."),
        ("Est-ce adapté à un barbier qui travaille seul ?", "Oui. Seul, vous utiliserez surtout les posts pour les réseaux, les réponses aux avis, les factures et la compta. Le planning sert dès que vous avez un collaborateur ou un fauteuil loué."),
        ("Faut-il savoir utiliser l'IA ?", "Non. Vous écrivez votre demande en une phrase, comme à un collègue, ou vous cliquez sur une suggestion. Tout ce qui part vers vos clients attend votre validation."),
        ("Combien ça coûte ?", "Dès 39 € HT par mois, l'IA est comprise. Sans engagement, et satisfait ou remboursé pendant 14 jours."),
    ],
)

PAGES["logiciel-restaurant"] = page(
    "logiciel-restaurant",
    "Logiciel de gestion pour restaurant : coût des plats, planning, compta | Équipia",
    "Restaurants, cafés, traiteurs : calculez le coût de revient de chaque plat, préparez le planning de la salle et de la cuisine, répondez aux avis et tenez la compta avec des agents IA.",
    hero("Restaurants · cafés · traiteurs",
         "Le bureau de votre restaurant, tenu par une équipe IA",
         "Coût de revient des plats, planning midi et soir, réponses aux avis, posts du menu, compta : Équipia prépare tout et vous validez en quelques minutes, au lieu d'y passer vos soirées.")
    + "<h2>Les soirées que vous passez sur l'administratif</h2>"
    + pains([
        "Recalculer le prix des plats quand le prix du beurre ou de la viande augmente.",
        "Faire le planning avec les coupures entre midi et soir sans dépasser les heures.",
        "Répondre aux avis Google et TripAdvisor, poster le plat du jour.",
        "Classer les factures des fournisseurs et préparer la compta pour la fiduciaire.",
    ])
    + "<h2>Ce qu'Équipia fait pour votre restaurant</h2>"
    + cards([
        ("🍽️ Coût de revient de chaque plat", "Fiches techniques avec pertes, coût matière, coefficient et prix minimum pour garder votre marge. Les plats trop chers à produire sont signalés."),
        ("📅 Planning midi et soir", "Inès prépare la semaine de la salle et de la cuisine selon les contrats, les congés et les règles de repos."),
        ("⭐ Avis et réseaux", "Chloé rédige vos réponses aux avis et les posts du menu de la semaine."),
        ("💶 Compta et TVA", "Marc tient le journal, suit les factures fournisseurs et récapitule la TVA par taux pour votre fiduciaire."),
        ("🧠 Un conseiller qui connaît vos chiffres", "Créer un plat rentable autour de 16 €, construire un menu de saison, baisser le coût matière : il calcule avec vos vrais prix."),
        ("🌐 Site du restaurant", "Un site rapide avec la carte, les horaires, l'accès et un bouton pour réserver."),
    ])
    + shot("resto.jpg", "Carte et coût de revient des plats calculés par Équipia, avec le ratio de coût matière.")
    + shot("assistant-resto.jpg", "Le conseiller d'Équipia aide à créer un plat rentable à partir des prix réels des ingrédients."),
    faq=[
        ("Comment Équipia calcule-t-il le coût d'un plat ?", "À partir de vos ingrédients (prix d'achat, unité, pourcentage de perte) et de la recette (quantités, nombre de portions). Il en déduit le coût par portion, le ratio de coût matière et le prix de vente minimum pour atteindre votre cible."),
        ("Le planning respecte-t-il le droit du travail ?", "Équipia contrôle des seuils indicatifs du pays choisi (heures par jour et par semaine, repos entre deux journées, jour de repos) et signale les dépassements. Les conventions collectives particulières restent à vérifier."),
        ("Est-ce que ça remplace ma caisse ?", "Non. Équipia s'occupe de la gestion autour : coûts, planning, compta, marketing. Votre caisse reste votre caisse."),
        ("Combien ça coûte ?", "Dès 39 € HT par mois, l'IA est comprise. Pour une équipe de plusieurs personnes, la formule Business permet plusieurs utilisateurs."),
    ],
)

PAGES["logiciel-independant"] = page(
    "logiciel-independant",
    "Logiciel pour indépendant et freelance : devis, factures, clients | Équipia",
    "Indépendants, freelances, auto-entrepreneurs : trouvez des clients, envoyez vos devis, faites-vous payer à temps et récupérez des heures d'administratif chaque semaine grâce à des agents IA.",
    hero("Indépendants · freelances · auto-entrepreneurs",
         "Moins d'administratif, plus de clients, des factures payées",
         "Chercher des clients, faire les devis, relancer ceux qui ne paient pas, tenir la compta : Équipia s'en charge avec sept agents IA. Vous gardez la main, ils font le travail.")
    + "<h2>Les trois choses qui coûtent le plus de temps</h2>"
    + cards([
        ("1. Trouver des clients", "Sami cherche des entreprises qui correspondent à votre offre, prépare un premier message personnalisé, puis les relances au bon moment."),
        ("2. Se faire payer", "Marc fait vos devis et factures, transforme un devis accepté en facture en un clic, et prépare les relances en trois étapes quand un client tarde."),
        ("3. L'administratif", "Journal des recettes et dépenses, récapitulatif de TVA, mails, documents : tout est préparé, vous relisez et validez."),
    ])
    + shot("invoices.jpg", "Liste des factures dans Équipia, avec les factures en retard et les relances.")
    + "<h2>Le bon tarif, calculé pour vous</h2><p>Le conseiller calcule votre tarif journalier minimum à partir de ce que vous voulez gagner, de vos charges et de vos jours vraiment facturables. Essayez notre <a href=\"/calculateur-tarif-independant\">calculateur de tarif gratuit</a>.</p>"
    + "<h2>Ce que vous récupérez</h2><p>Équipia affiche chaque mois le <strong>temps gagné</strong> : chaque mail préparé, devis, relance ou document compte. Le pilote automatique relance vos factures et vos prospects chaque semaine, tout seul, et ne vous demande que de valider.</p>",
    faq=[
        ("Équipia fonctionne-t-il en Suisse, en France et en Belgique ?", "Oui. Vous choisissez votre pays : devise, taux de taxe, mentions des factures et échéances s'adaptent. Quatorze pays sont disponibles."),
        ("Mes factures sont-elles conformes ?", "Elles comportent la numérotation et les mentions habituelles du pays choisi. Vérifiez les mentions propres à votre statut avec votre comptable lors de la première facture."),
        ("Équipia envoie-t-il des mails tout seul ?", "Non. Les mails sont préparés en brouillon et attendent votre validation avant tout envoi."),
        ("Combien ça coûte ?", "Dès 39 € HT par mois, l'IA est comprise. Sans engagement, satisfait ou remboursé 14 jours."),
    ],
)

PAGES["logiciel-e-commerce"] = page(
    "logiciel-e-commerce",
    "Logiciel e-commerce et dropshipping : marges, produits, pubs | Équipia",
    "E-commerce et dropshipping : trouvez une niche et un produit gagnant, comparez les fournisseurs à partir d'une photo, calculez votre marge nette après pub, CPA maximal et ROAS minimum, et préparez vos pubs.",
    hero("E-commerce · dropshipping",
         "De la niche au produit rentable, avec les vrais chiffres",
         "Équipia calcule la marge nette de chaque produit après frais et publicité, vous donne le CPA maximal et le ROAS minimum, trouve des fournisseurs à partir d'une photo et écrit vos pubs.")
    + "<h2>Votre parcours, étape par étape</h2>"
    + cards([
        ("🔎 Niche et produit gagnant", "Le conseiller cherche les tendances, les publicités actives et les avis, puis classe les produits selon la marge et la demande."),
        ("📷 Fournisseur à partir d'une photo", "Envoyez la photo d'un produit : il compare les fournisseurs (prix, délai, avis, minimum de commande) et refuse les copies de marques."),
        ("📦 Marges et rentabilité pub", "Marge nette par vente après frais de paiement, livraison, commissions et pub, CPA maximal et ROAS de rentabilité pour chaque produit."),
        ("🎬 Pubs et vidéos courtes", "Chloé écrit les accroches, les scripts TikTok et Reels, les textes de pubs et les fiches produits."),
        ("🛍️ Pages légales de la boutique", "Hugo rédige conditions de vente, retours, livraison et confidentialité, à compléter avec vos informations."),
        ("💰 Quand l'argent arrive", "Combien mettre de côté pour les impôts, quand changer de statut, comment réinvestir : le conseiller vous fait un plan."),
    ])
    + shot("drop.jpg", "Tableau des produits dans Équipia : marge nette, CPA maximal et ROAS de rentabilité.")
    + "<p>Équipia ne remplace pas votre boutique (Shopify, WooCommerce) : il s'occupe des décisions et du travail autour.</p>",
    faq=[
        ("Qu'est-ce que le CPA maximal ?", "C'est le coût publicitaire maximum par vente au-delà duquel vous perdez de l'argent sur ce produit. Équipia le calcule à partir de votre prix de vente et de tous vos coûts."),
        ("Comment fonctionne la recherche de fournisseur par photo ?", "Vous joignez une photo dans le conseiller. Il identifie le produit, cherche plusieurs fournisseurs et compare prix, délais de livraison vers votre pays et fiabilité, avec les liens."),
        ("Équipia crée-t-il ma boutique Shopify ?", "Non, il ne se connecte pas à votre boutique pour la créer. Il vous guide pas à pas, rédige les textes, les pages légales et peut créer une page de présentation."),
        ("Combien ça coûte ?", "Dès 39 € HT par mois, l'IA est comprise."),
    ],
)

PAGES["logiciel-artisan"] = page(
    "logiciel-artisan",
    "Logiciel pour artisan : devis, factures, relances, planning | Équipia",
    "Artisans du bâtiment, dépannage, rénovation : faites vos devis plus vite, transformez-les en factures en un clic, relancez les impayés et organisez le planning de l'équipe avec des agents IA.",
    hero("Artisans · bâtiment · dépannage · rénovation",
         "Vos devis et factures faits le soir ? Plus maintenant.",
         "Équipia prépare vos devis, les transforme en factures, relance les clients qui tardent et organise le planning de l'équipe. Vous passez moins de temps au bureau et plus sur les chantiers.")
    + "<h2>Ce qu'Équipia fait pour votre entreprise</h2>"
    + cards([
        ("📝 Devis rapides", "Décrivez le chantier en une phrase : Marc prépare un devis numéroté, avec la zone « bon pour accord » et vos conditions (acompte, délais)."),
        ("🧾 Du devis à la facture", "Devis accepté ? Il devient une facture en un clic, sans rien ressaisir."),
        ("⏰ Relances d'impayés", "Rappel amical, relance ferme, dernier rappel : les relances sont préparées au bon moment, vous validez l'envoi."),
        ("📅 Planning de l'équipe", "Inès répartit les journées selon les contrats et les congés, et signale les dépassements d'heures."),
        ("✉️ Demandes de devis", "Léa prépare les réponses aux demandes reçues par mail pour ne laisser aucun client sans réponse."),
        ("🌐 Site et fiche Google", "Un site avec vos réalisations et votre zone d'intervention, et une fiche Google pour être trouvé près de chez vous."),
    ])
    + shot("invoices.jpg", "Factures et relances dans Équipia."),
    faq=[
        ("Puis-je ajouter un acompte sur le devis ?", "Oui, vous indiquez vos conditions (acompte, délais, validité) et elles apparaissent sur le devis."),
        ("Les relances partent-elles automatiquement ?", "Elles sont préparées automatiquement au bon moment, mais attendent toujours votre validation avant envoi."),
        ("Est-ce adapté à une petite équipe ?", "Oui. La formule Business permet plusieurs utilisateurs, et le planning gère vos collaborateurs."),
        ("Combien ça coûte ?", "Dès 39 € HT par mois, l'IA est comprise."),
    ],
)

# ------------------------------------------------------------------ Besoins

PAGES["logiciel-facturation-devis"] = page(
    "logiciel-facturation-devis",
    "Logiciel de facturation et devis avec IA | Équipia",
    "Créez des devis et factures numérotés avec les mentions du pays, transformez un devis accepté en facture en un clic, suivez les paiements et relancez les retards. Suisse, France, Belgique et 11 autres pays.",
    hero("Factures · devis · paiements",
         "Devis, factures et paiements, sans y passer vos soirées",
         "Devis et factures numérotés avec les mentions de votre pays, dans la langue de vos clients. Un devis accepté devient une facture en un clic. Les retards de paiement sont relancés au bon moment.")
    + "<h2>Tout le cycle, du devis à l'encaissement</h2>"
    + cards([
        ("Devis", "Numérotés, avec date de validité, conditions et zone de signature. Les devis sans réponse sont signalés pour être relancés."),
        ("Factures", "Numérotation continue, mentions du pays (franchise, pénalités de retard…), fichier imprimable, à enregistrer en PDF."),
        ("Paiements", "Marquer une facture payée enregistre automatiquement la recette dans le journal, par taux de TVA."),
        ("Relances", "Trois étapes : rappel amical, relance ferme, dernier rappel avant mise en demeure."),
        ("Langue des clients", "Factures et devis en français, allemand, anglais, espagnol, italien, portugais ou néerlandais."),
        ("14 pays", "Suisse, France, Belgique, Luxembourg, Allemagne, Autriche, Espagne, Italie, Portugal, Pays-Bas, Royaume-Uni, Irlande, États-Unis et Canada."),
    ])
    + shot("invoices.jpg", "Factures dans Équipia : en attente, en retard, payées.")
    + shot("tva.jpg", "Récapitulatif de TVA d'Équipia, calculé à partir du journal."),
    faq=[
        ("Le devis peut-il devenir une facture automatiquement ?", "Oui, en un clic : la facture reprend les mêmes lignes, sans ressaisie, et le devis passe au statut « facturé »."),
        ("Équipia dépose-t-il ma déclaration de TVA ?", "Non. Il récapitule les montants de TVA à partir de votre journal, rangés comme sur le formulaire de votre pays. Vous ou votre fiduciaire vérifiez et déclarez."),
        ("Puis-je facturer en francs suisses ?", "Oui. La devise suit le pays choisi : CHF pour la Suisse, euro, livre, dollar américain ou canadien selon le pays."),
        ("Combien ça coûte ?", "Dès 39 € HT par mois, l'IA est comprise, avec les autres agents (mails, prospection, planning, marketing)."),
    ],
)

LETTERS = [
    ("1. Rappel amical (quelques jours après l'échéance)", """Objet : Rappel – facture n° [NUMÉRO] du [DATE]

Bonjour [Prénom],

Sauf erreur de notre part, la facture n° [NUMÉRO] d'un montant de [MONTANT], arrivée à échéance le [DATE D'ÉCHÉANCE], ne nous est pas encore parvenue.

Il s'agit peut-être d'un simple oubli : vous trouverez la facture en pièce jointe. Le paiement peut être effectué sur le compte [IBAN].

Si le règlement est déjà en cours, merci de ne pas tenir compte de ce message.

Belle journée,
[Votre nom]"""),
    ("2. Relance ferme (environ 10 jours de retard)", """Objet : Deuxième rappel – facture n° [NUMÉRO]

Bonjour [Prénom],

Malgré notre premier rappel, la facture n° [NUMÉRO] de [MONTANT], échue depuis le [DATE D'ÉCHÉANCE], reste impayée.

Pourriez-vous nous indiquer la date à laquelle le paiement sera effectué ? Si un problème empêche le règlement, nous restons à votre disposition pour en parler.

Merci d'avance pour votre retour rapide.

Cordialement,
[Votre nom]"""),
    ("3. Dernier rappel avant mise en demeure (environ 30 jours de retard)", """Objet : Dernier rappel avant mise en demeure – facture n° [NUMÉRO]

Bonjour [Prénom],

La facture n° [NUMÉRO] de [MONTANT], échue le [DATE D'ÉCHÉANCE], reste impayée malgré nos deux rappels.

Sans règlement de votre part d'ici au [DATE LIMITE, par exemple 8 jours], nous serons contraints d'engager les démarches prévues par la loi, y compris l'application des intérêts et frais de retard mentionnés sur la facture.

Nous préférerions vivement trouver une solution à l'amiable : n'hésitez pas à nous contacter.

Cordialement,
[Votre nom]"""),
]

PAGES["relance-facture-impayee"] = page(
    "relance-facture-impayee",
    "Relancer une facture impayée : 3 modèles de lettres gratuits | Équipia",
    "Comment relancer une facture impayée sans froisser le client : les trois étapes (rappel amical, relance ferme, dernier rappel) et trois modèles de lettres gratuits à copier.",
    hero("Modèles gratuits",
         "Relancer une facture impayée : la méthode en 3 étapes",
         "La plupart des retards de paiement sont des oublis. Une relance au bon moment, sur le bon ton, suffit souvent. Voici la méthode et trois modèles gratuits à copier.")
    + "<h2>La méthode : trois relances, trois tons</h2>"
    + cards([
        ("Étape 1 · Rappel amical", "Quelques jours après l'échéance. On suppose un oubli et on facilite le paiement : facture jointe, coordonnées bancaires."),
        ("Étape 2 · Relance ferme", "Environ 10 jours de retard. Poli mais direct : on demande une date de paiement précise."),
        ("Étape 3 · Dernier rappel", "Environ 30 jours de retard. On annonce la suite (mise en demeure, intérêts de retard) tout en laissant la porte ouverte."),
    ])
    + "<h2>Les trois modèles à copier</h2>"
    + "".join(f"<h3>{html.escape(t)}</h3><pre class=\"letter\">{html.escape(l)}</pre>" for t, l in LETTERS)
    + "<h2>Bon à savoir</h2><p>Les intérêts et indemnités de retard dépendent du pays et doivent figurer sur la facture : en Suisse, l'intérêt moratoire légal est de 5 % par an (art. 104 CO) ; en France, la facture doit mentionner les pénalités de retard et l'indemnité forfaitaire de 40 € pour frais de recouvrement. En cas de doute, demandez conseil à votre fiduciaire ou à un avocat avant une mise en demeure.</p>"
    + "<div class=\"band\"><h2>Ne plus jamais oublier une relance</h2><p>Équipia repère chaque facture en retard, prépare la bonne relance au bon moment (avec le numéro, le montant et l'échéance déjà remplis) et vous demande seulement de valider. Après trois relances, il vous prévient pour la suite.</p></div>",
    faq=[
        ("Quand relancer une facture impayée ?", "Dès les premiers jours de retard, avec un rappel amical. Plus la relance est rapide, plus le paiement a de chances d'arriver vite."),
        ("Combien de relances avant une mise en demeure ?", "En pratique, deux à trois relances écrites, espacées de quelques jours à quelques semaines, avant d'envoyer une mise en demeure formelle."),
        ("Peut-on facturer des intérêts de retard ?", "Oui, selon le droit du pays et ce qui figure sur la facture. En Suisse, l'intérêt moratoire légal est de 5 % par an ; en France, les pénalités et l'indemnité forfaitaire de 40 € doivent être mentionnées sur la facture."),
    ],
)

PAGES["planning-employes"] = page(
    "planning-employes",
    "Planning des employés : faire le planning de la semaine avec l'IA | Équipia",
    "Faites le planning hebdomadaire de votre équipe en une minute : contrats, congés et absences pris en compte, alertes sur les heures par jour et par semaine et sur les repos. Restaurants, salons, commerces.",
    hero("Planning · équipe · congés",
         "Le planning de la semaine prochaine, prêt en une minute",
         "Inès, votre agente RH, prépare le planning selon les contrats, les congés et vos horaires d'ouverture, puis signale ce qui ne va pas : trop d'heures, repos trop court, aucun jour de repos.")
    + "<h2>Comment ça marche</h2>"
    + cards([
        ("1. Votre équipe", "Ajoutez vos employés avec leurs heures de contrat, leurs disponibilités et leurs contraintes."),
        ("2. Une phrase suffit", "« Fais le planning de la semaine : service midi 11h-15h, soir 18h30-23h, fermé lundi. »"),
        ("3. Les alertes", "Heures par jour et par semaine, repos entre deux journées, jour de repos, créneau pendant une absence : tout est contrôlé selon les seuils du pays."),
    ])
    + shot("planning.jpg", "Planning de la semaine préparé par Équipia avec les alertes d'heures.")
    + "<p>Le pilote automatique peut préparer le planning de la semaine suivante <strong>chaque jeudi</strong>, tout seul. Vous n'avez plus qu'à le relire.</p>",
    faq=[
        ("Quelles règles sont contrôlées ?", "Des seuils indicatifs du pays choisi : heures maximales par jour et par semaine, repos minimum entre deux journées, au moins un jour de repos, pas de créneau pendant une absence. Les conventions collectives particulières restent à vérifier."),
        ("Les congés sont-ils pris en compte ?", "Oui : vous enregistrez congés, maladie ou formation, et Équipia évite de planifier ces jours-là."),
        ("Combien ça coûte ?", "Dès 39 € HT par mois, l'IA est comprise, avec les autres agents (compta, factures, mails, marketing)."),
    ],
)

# ------------------------------------------------------------------ Outils gratuits

VAT_JS = """
<script>
(function(){
  const rates = { CH: [8.1, 2.6, 3.8, 0], FR: [20, 10, 5.5, 2.1, 0], BE: [21, 12, 6, 0], LU: [17, 14, 8, 3, 0] };
  const cur = { CH: "CHF", FR: "EUR", BE: "EUR", LU: "EUR" };
  const $ = (id) => document.getElementById(id);
  function fillRates(){
    const c = $("country").value; $("rate").innerHTML = rates[c].map(r => `<option value="${r}">${String(r).replace(".", ",")} %</option>`).join("");
    calc();
  }
  function fmt(n, c){ return n.toLocaleString(c === "CH" ? "fr-CH" : "fr-FR", { style: "currency", currency: cur[c] }); }
  function calc(){
    const c = $("country").value, r = Number($("rate").value) / 100, a = Number(String($("amount").value).replace(",", "."));
    if (!(a >= 0)) { $("out").innerHTML = "Entrez un montant."; return; }
    const ht = $("mode").value === "ht" ? a : a / (1 + r);
    const ttc = ht * (1 + r);
    $("out").innerHTML = `<span>Montant hors taxe</span><b>${fmt(ht, c)}</b><span>TVA</span><b>${fmt(ttc - ht, c)}</b><span>Montant TTC</span><b>${fmt(ttc, c)}</b>`;
  }
  ["country"].forEach(id => $(id).addEventListener("change", fillRates));
  ["rate", "mode", "amount"].forEach(id => { $(id).addEventListener("change", calc); $(id).addEventListener("input", calc); });
  fillRates();
})();
</script>
"""

PAGES["calculateur-tva"] = page(
    "calculateur-tva",
    "Calculateur de TVA gratuit : Suisse, France, Belgique | Équipia",
    "Calculez la TVA en un instant : passer du HT au TTC ou du TTC au HT avec les taux suisses (8,1 %, 2,6 %, 3,8 %), français, belges et luxembourgeois. Gratuit, sans inscription.",
    hero("Outil gratuit",
         "Calculateur de TVA : HT, TTC et montant de la taxe",
         "Choisissez le pays et le taux, entrez un montant : le calcul se fait instantanément. Taux suisses 2024 et suivants : 8,1 % normal, 2,6 % réduit, 3,8 % hébergement.")
    + """<div class="tool">
  <div class="row">
    <div><label for="country">Pays</label><select id="country"><option value="CH">Suisse (CHF)</option><option value="FR">France (EUR)</option><option value="BE">Belgique (EUR)</option><option value="LU">Luxembourg (EUR)</option></select></div>
    <div><label for="rate">Taux de TVA</label><select id="rate"></select></div>
  </div>
  <div class="row">
    <div><label for="mode">Le montant saisi est</label><select id="mode"><option value="ht">Hors taxe (HT)</option><option value="ttc">Toutes taxes comprises (TTC)</option></select></div>
    <div><label for="amount">Montant</label><input id="amount" inputmode="decimal" value="100"></div>
  </div>
  <div class="result" id="out" aria-live="polite"></div>
</div>"""
    + VAT_JS
    + "<h2>Les formules</h2><p><strong>TTC = HT × (1 + taux)</strong> et <strong>HT = TTC ÷ (1 + taux)</strong>. Exemple en Suisse au taux normal : 100 CHF HT donnent 108,10 CHF TTC, dont 8,10 CHF de TVA.</p>"
    + "<h2>Quel taux appliquer ?</h2><p>En Suisse, le taux normal de 8,1 % s'applique à la plupart des biens et services ; le taux réduit de 2,6 % concerne notamment les denrées alimentaires et les livres ; le taux spécial de 3,8 % concerne l'hébergement. En France, le taux normal est de 20 %, avec des taux réduits de 10 %, 5,5 % et 2,1 %. En Belgique, 21 % normal, 12 % et 6 % réduits. En cas de doute sur un produit précis, vérifiez auprès de l'administration fiscale ou de votre fiduciaire.</p>"
    + "<div class=\"band\"><h2>Toute votre TVA récapitulée automatiquement</h2><p>Dans Équipia, chaque recette et dépense est enregistrée avec son taux : le récapitulatif de TVA de la période est calculé tout seul, rangé comme sur le formulaire de votre pays, prêt à vérifier avec votre fiduciaire.</p></div>",
    faq=[
        ("Quel est le taux de TVA en Suisse ?", "Depuis le 1er janvier 2024 : 8,1 % (taux normal), 2,6 % (taux réduit) et 3,8 % (taux spécial pour l'hébergement)."),
        ("Comment calculer le prix HT à partir du TTC ?", "Divisez le montant TTC par 1 plus le taux. Par exemple, 108,10 CHF TTC au taux de 8,1 % : 108,10 ÷ 1,081 = 100 CHF HT."),
        ("Le calculateur est-il gratuit ?", "Oui, gratuit et sans inscription. Le calcul se fait dans votre navigateur."),
    ],
    extra_ld={"@context": "https://schema.org", "@type": "WebApplication", "name": "Calculateur de TVA Équipia", "url": f"{SITE}/calculateur-tva", "applicationCategory": "FinanceApplication", "operatingSystem": "Web", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}},
)

RATE_JS = """
<script>
(function(){
  const $ = (id) => document.getElementById(id);
  const num = (id) => Number(String($(id).value).replace(",", ".")) || 0;
  function calc(){
    const share = Math.min(Math.max(num("charges"), 0), 90) / 100;
    const ca = num("net") / (1 - share) + num("fixed");
    const days = num("days") * num("billable") / 100;
    const tjm = days > 0 ? ca / days : 0;
    const h = tjm / Math.max(num("hours"), 1);
    const f = (n) => Math.round(n).toLocaleString("fr-CH");
    $("out").innerHTML = days > 0
      ? `<span>Chiffre d'affaires nécessaire</span><b>${f(ca)} par an (${f(ca/12)} par mois)</b><span>Jours facturables par an</span><b>${f(days)}</b><span>Tarif journalier minimum</span><b>${f(tjm)} HT</b><span>Taux horaire minimum</span><b>${f(h)} HT</b>`
      : "Indiquez vos jours de travail.";
  }
  document.querySelectorAll(".tool input").forEach(i => i.addEventListener("input", calc));
  calc();
})();
</script>
"""

PAGES["calculateur-tarif-independant"] = page(
    "calculateur-tarif-independant",
    "Calculateur de tarif journalier (TJM) pour indépendant | Équipia",
    "Calculez votre tarif journalier et votre taux horaire minimum d'indépendant à partir du revenu net voulu, de vos charges sociales, de vos frais fixes et de vos jours vraiment facturables. Gratuit.",
    hero("Outil gratuit",
         "Combien facturer ? Calculez votre tarif minimum",
         "Indiquez ce que vous voulez gagner, vos charges et vos jours de travail : le calculateur donne le chiffre d'affaires nécessaire, le tarif journalier et le taux horaire minimum.")
    + """<div class="tool">
  <div class="row">
    <div><label for="net">Revenu net voulu par an</label><input id="net" inputmode="decimal" value="60000"></div>
    <div><label for="charges">Part des charges sociales et impôts (% du CA)</label><input id="charges" inputmode="decimal" value="30"></div>
  </div>
  <div class="row">
    <div><label for="fixed">Frais fixes par an (logiciels, local, assurances…)</label><input id="fixed" inputmode="decimal" value="6000"></div>
    <div><label for="days">Jours travaillés par an</label><input id="days" inputmode="decimal" value="218"></div>
  </div>
  <div class="row">
    <div><label for="billable">Part des jours vraiment facturés (%)</label><input id="billable" inputmode="decimal" value="70"></div>
    <div><label for="hours">Heures par jour</label><input id="hours" inputmode="decimal" value="8"></div>
  </div>
  <div class="result" id="out" aria-live="polite"></div>
</div>"""
    + RATE_JS
    + "<h2>Comment le calcul fonctionne</h2><p><strong>Chiffre d'affaires nécessaire = revenu net ÷ (1 − part des charges) + frais fixes.</strong> On le divise ensuite par les jours réellement facturés : une partie de votre temps part en prospection, administratif et formation, et n'est payée par personne. C'est pour cela que le taux de jours facturables compte autant.</p>"
    + "<h2>Les erreurs les plus courantes</h2>"
    + pains([
        "Compter 100 % de jours facturables : en réalité, beaucoup d'indépendants facturent entre 60 et 75 % de leur temps.",
        "Oublier les vacances, les jours fériés et la maladie dans le nombre de jours travaillés.",
        "Comparer son tarif journalier à un salaire brut d'employé, sans charges ni frais.",
    ])
    + "<p>Les valeurs par défaut sont des exemples : la part de charges dépend fortement de votre pays et de votre statut. Vérifiez-la avec votre fiduciaire ou votre caisse de compensation.</p>"
    + "<div class=\"band\"><h2>Et ensuite, trouver les clients</h2><p>Avec Équipia, le conseiller vérifie chaque devis par rapport à ce tarif minimum, Sami trouve des prospects et prépare les messages, et Marc relance les factures en retard.</p></div>",
    faq=[
        ("Qu'est-ce que le TJM ?", "Le tarif journalier moyen : le prix d'une journée de travail facturée à un client, hors taxe."),
        ("Pourquoi mon tarif doit-il être bien plus élevé qu'un salaire journalier ?", "Parce que vous payez vous-même vos charges sociales, vos frais, vos vacances, et que tous vos jours ne sont pas facturés : prospection, administratif et formation ne sont payés par personne."),
        ("Le calculateur est-il gratuit ?", "Oui, gratuit et sans inscription. Le calcul se fait dans votre navigateur."),
    ],
    extra_ld={"@context": "https://schema.org", "@type": "WebApplication", "name": "Calculateur de tarif journalier Équipia", "url": f"{SITE}/calculateur-tarif-independant", "applicationCategory": "FinanceApplication", "operatingSystem": "Web", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR"}},
)

# ------------------------------------------------------------------ Écriture

for slug, content in PAGES.items():
    (ROOT / f"{slug}.html").write_text(content, encoding="utf-8")

urls = [("", "1.0")] + [(s, "0.8") for s in PAGES] + [("legal", "0.2")]
sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
sitemap += "".join(f"  <url><loc>{SITE}/{u}</loc><lastmod>{TODAY}</lastmod><priority>{p}</priority></url>\n" for u, p in urls)
sitemap += "</urlset>\n"
(ROOT / "sitemap.xml").write_text(sitemap, encoding="utf-8")
print(f"{len(PAGES)} pages écrites, sitemap mis à jour.")
