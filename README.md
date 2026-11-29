# La Fabrik' à Sion — site du restaurant

Site du restaurant **La Fabrik' à Sion** (Rue du Rhône 11, 1950 Sion), qui remplace le site Wix.
HTML/CSS/JS pur avec un burger 3D (Three.js). Aucun abonnement, aucun outil à installer.

## Pages (mêmes adresses que l'ancien site Wix, pour garder le référencement Google)

| Adresse | Fichier |
|---|---|
| `/` | `index.html` |
| `/menu` | `menu/index.html` |
| `/réservations` | `réservations/index.html` |
| `/experiences` | `experiences/index.html` |

S'y ajoutent `404.html`, `sitemap.xml` et `robots.txt`.

## À vérifier ou compléter avec le restaurant

- [ ] **Photos** : déposer dans `images/` les fichiers `burger.jpg`, `frites.jpg`, `salle.jpg`, `terrasse.jpg`, `vins.jpg` et `vieille-ville.jpg` (format paysage, environ 1600 px de large, moins de 300 Ko). Tant qu'une photo manque, un emoji s'affiche à sa place.
- [ ] **Horaires** : ils sont repris du site Wix, mais d'autres annuaires donnent des horaires différents. Ils sont à confirmer, puis à modifier à 3 endroits : `HORAIRES` en haut de `app.js`, les tableaux `.hours` de `index.html` et de `réservations/index.html`, et `openingHoursSpecification` dans `index.html`.
- [ ] **4ᵉ burger** (chèvre, miel, sauce espelette) : son vrai nom n'a pas été trouvé. Il s'appelle « Le Chèvre-Miel » en attendant.
- [ ] **Reste de la carte** : entrées, plats à la plancha, poisson, desserts, boissons et vins (avec leurs prix) sont à ajouter dans `menu/index.html`.
- [ ] **Réservations en ligne** : créer un formulaire gratuit sur formspree.io et coller son adresse dans `FORM_ENDPOINT` (`app.js`). Sans ça, le formulaire invite le client à appeler.
- [ ] **E-mail** du restaurant, à ajouter dans le pied de page si besoin.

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
