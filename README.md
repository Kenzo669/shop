# La Fabrik' à Sion — site du restaurant

Site du restaurant **La Fabrik' à Sion** (Rue du Rhône 11, 1950 Sion), qui remplace le site Wix.
HTML/CSS/JS pur, thème sombre et typographique, carrousel 3D des avis en CSS, sans bibliothèque. Aucun abonnement, aucun outil à installer.

## Pages (mêmes adresses que l'ancien site Wix, pour garder le référencement Google)

| Adresse | Fichier |
|---|---|
| `/` | `index.html` |
| `/menu` | `menu/index.html` |
| `/réservations` | `réservations/index.html` |
| `/experiences` | `experiences/index.html` |

S'y ajoutent `404.html`, `sitemap.xml` et `robots.txt`.

## À vérifier ou compléter avec le restaurant

- [ ] **Avis clients** : copier au moins 3 vrais avis (Google, Tripadvisor) dans la liste `AVIS` en haut de `app.js`. Ils s'affichent automatiquement dans le carrousel 3D de l'accueil. Tant que la liste est vide, seuls la note et les boutons Google sont visibles.
- [ ] **Note Google** : « 4,7 sur plus de 200 avis » vient d'un agrégateur. À vérifier sur la fiche Google, puis à corriger dans `index.html` (section `#avis`).
- [x] **Horaires** : confirmés d'après le site Wix. Si ça change, les modifier à 4 endroits : `HORAIRES` dans `app.js`, le tableau `.hours` de `index.html` et de `réservations/index.html`, le pied de page, et `openingHoursSpecification` dans `index.html`.

## La carte

La carte (`menu/index.html`) reprend **mot pour mot** celle du site Wix. Elle est générée à partir de `outils/carte.py` :

1. Modifier un plat, un prix ou une description dans `outils/carte.py`.
2. Lancer `python3 outils/build_menu.py` : la page et les données Google sont mises à jour.

Photos des plats : `images/carte/<nom>.webp` (format 4:3, assiette noire sur ardoise sombre, vue de trois quarts, lumière chaude). Un plat dont la photo existe l'affiche automatiquement à la prochaine génération.

- [x] Avec photo (18) : entrecote, daurade, filet-mignon, cote-de-boeuf, burger-du-mois, vacherin, tartiflette, jeanine, profiteroles et les 9 coupes de glace
- [ ] Sans photo pour l'instant (18) : salade-verte, salade-melee, paulette, josette, ginette, bernard, jean, fernand, lucien, dede, augustin, burger-gamin, steak-hache, poulet-pane, tiramisu, tarte-tatin, panacotta, cafe-gourmand

Toutes les photos sont harmonisées par `outils/harmoniser_photos.py` : le plat est détouré puis posé sur le même fond ardoise, avec la même assiette noire, la même lumière et la même ombre.

## Photos

Le site n'utilise pour l'instant aucune photo : seulement le logo (`images/logo.webp`) et l'image d'aperçu pour les réseaux sociaux (`images/og.jpg`). Les anciennes photos restent récupérables dans l'historique git si besoin.

## Réservations

Les réservations se font uniquement par téléphone : tous les boutons « Réserver » appellent le 027 321 14 25 (lien `tel:`). La page `/réservations` est conservée (adresse de l'ancien site, utile pour Google) et invite à appeler.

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
