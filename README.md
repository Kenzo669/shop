# La Fabrik' à Sion — site du restaurant

Site du restaurant **La Fabrik' à Sion** (Rue du Rhône 11, 1950 Sion), qui remplace le site Wix.
HTML/CSS/JS pur, effets de profondeur en CSS 3D, sans bibliothèque. Aucun abonnement, aucun outil à installer.

## Pages (mêmes adresses que l'ancien site Wix, pour garder le référencement Google)

| Adresse | Fichier |
|---|---|
| `/` | `index.html` |
| `/menu` | `menu/index.html` |
| `/réservations` | `réservations/index.html` |
| `/experiences` | `experiences/index.html` |

S'y ajoutent `404.html`, `sitemap.xml` et `robots.txt`.

## À vérifier ou compléter avec le restaurant

- [ ] **Assiettes détourées** : déposer les PNG à fond transparent dans `images/plats/` sous les noms `entrecote.png`, `burger.png`, `pates-boeuf.png` et `profiteroles.png`. La section « Dans nos assiettes » de l'accueil n'apparaît qu'une fois les fichiers présents.
- [ ] **Prix manquants** sur la carte (`menu/index.html`) : entrecôte, profiteroles, plats du jour. Ajouter aussi les autres plats : poisson, entrées, desserts, vins.
- [ ] **Horaires** à confirmer. Ils sont à modifier à 4 endroits : `HORAIRES` en haut de `app.js`, le tableau `.hours` de `index.html` et de `réservations/index.html`, le pied de page, et `openingHoursSpecification` dans `index.html`.
- [ ] **4ᵉ burger** (chèvre, miel, espelette) : son vrai nom n'a pas été trouvé. Il s'appelle « Le Chèvre-Miel » en attendant.
- [ ] **Réservations en ligne** : brancher Netlify Forms ou Formspree via `FORM_ENDPOINT` dans `app.js`, avec l'e-mail de la personne qui reçoit les réservations.

## Mise en ligne (gratuite) sans perdre le référencement

1. Héberger le dossier sur **Netlify** ou **Cloudflare Pages** (glisser-déposer le dossier, ou connecter ce dépôt GitHub).
2. Chez le registrar du domaine (ou dans Wix > Domaines), pointer `lafabrikasion.com` et `www.lafabrikasion.com` vers le nouvel hébergeur. **Garder le même domaine.**
3. Ne résilier l'abonnement Wix qu'une fois le nouveau site en ligne sur le domaine. Attention : si le domaine a été acheté via Wix, il faut d'abord le transférer.
4. Dans **Google Search Console**, ajouter le domaine et envoyer `https://www.lafabrikasion.com/sitemap.xml`.
5. Mettre à jour la **fiche Google Business** : lien du site, horaires et photos.

## Tester en local

```bash
python3 -m http.server 8000
```

Ouvrir ensuite http://localhost:8000.
