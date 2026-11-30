# Boutique — thème Shopify « Cocon »

Thème Shopify en français, multi-produits, prêt à importer : `cocon-theme.zip`.

## Ce qu'il contient

- **Accueil** : bannière promo de Noël avec compte à rebours (elle disparaît seule à la date de fin), grande image, best-sellers, atouts (livraison, retours, paiement), catégories, texte de marque, avis clients (vrais avis uniquement), idées cadeaux, FAQ.
- **Fiche produit** : galerie photo/vidéo (glisser sur mobile), choix taille/couleur, prix barré + % de réduction, quantité, paiement express (Apple Pay, Shop Pay…), garanties, description, guide des tailles, livraison & retours, barre « Ajouter au panier » collante sur mobile, produits recommandés. Compatible avec les blocs d'applis (Judge.me, Loox…).
- **Collections** : tri, filtres (taille, couleur, prix), pagination.
- **Panier** : barre « plus que X € pour la livraison offerte », codes promo, paiement express.
- Pages contact, recherche, blog, compte client, carte cadeau, page « bientôt disponible ».

## Mise en ligne, étape par étape

### 1. Shopify
1. Crée ta boutique sur shopify.com (essai gratuit).
2. **Boutique en ligne → Thèmes → Ajouter un thème → Importer un fichier ZIP** → choisis `cocon-theme.zip`.
3. Clique sur **Publier**, puis **Personnaliser** pour mettre ton logo, tes images et tes couleurs.

### 2. Fournisseur + envoi automatique
1. **Applis** → installe **DSers** (AliExpress) ou **CJdropshipping**.
2. Importe tes produits et pousse-les vers Shopify.
3. Dans DSers : active la synchronisation automatique des commandes et du suivi, choisis le transporteur par défaut, et associe bien chaque taille/couleur à la variante du fournisseur.
4. Pour chaque produit, renseigne un **prix barré (« Prix avant réduction »)** uniquement si c'est un vrai ancien prix.

### 3. Collections et menus
1. **Produits → Collections** : crée « Tous les produits », « Best-sellers », « Idées cadeaux » et tes catégories.
2. Dans **Personnaliser → Accueil** : choisis ces collections dans « Grille de produits » et « Liste de collections ».
3. **Boutique en ligne → Navigation** :
   - Menu principal : Accueil, Boutique, Contact.
   - Menu « footer » : Contact, FAQ, Suivi de commande.
4. **Pages** : crée une page « Contact » avec le modèle `page.contact`, et une page « Guide des tailles ». Copie le guide des tailles de ton fournisseur, puis relie cette page dans le bloc « Choix des variantes » de la fiche produit.

### 4. Promo de Noël
1. **Réductions → Créer** : code `NOEL20`, -20 %, fin le 24/12 à 23 h 59.
2. Si tu changes le code ou la date, change-les aussi dans **Personnaliser → Promo + compte à rebours**.

### 5. Légal et paiements
1. **Paramètres → Politiques** : génère les conditions de remboursement, la confidentialité, les CGV et la politique d'expédition. Elles s'affichent automatiquement dans le pied de page.
2. **Paramètres → Paiements** : active Shopify Payments (ou Stripe) et PayPal.
3. **Paramètres → Expédition** : livraison offerte à partir de 50 €. Si tu changes ce montant, change-le aussi dans **Personnaliser → Panier**.
4. Vérifie les délais réels de ton fournisseur et adapte les textes « 7 à 12 jours » (FAQ, fiche produit) et la date limite pour Noël.

### 6. Avis clients (vrais)
Installe **Judge.me** (gratuit) :
- importe les avis de la fiche AliExpress/CJ en indiquant qu'ils viennent du fournisseur ;
- active l'e-mail automatique de demande d'avis après livraison ;
- ajoute le bloc d'appli Judge.me dans la fiche produit (Personnaliser → Fiche produit → Ajouter un bloc).

### 7. Avant de lancer les pubs
- Passe une **vraie commande test** de bout en bout (paiement, puis DSers, puis suivi).
- Teste le site sur ton téléphone.
- Ajoute ton nom de domaine (Paramètres → Domaines).

## Modifier le thème
Les fichiers sont dans `theme/`. Pour refaire le zip :

```bash
cd theme && zip -r ../cocon-theme.zip . -x '.*'
```
