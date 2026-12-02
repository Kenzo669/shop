# Mettre en place les paiements d'Équipia (Polar)

## Comment ça marche, en une phrase
Le client paie son abonnement sur **Polar**, reçoit une **clé de licence**, la colle dans Équipia. Ta **passerelle** vérifie la clé et fait tourner l'IA avec **ta** clé Claude, dans la limite de sa formule.

```
Client ──paie──▶ Polar ──envoie la clé──▶ Client ──colle la clé──▶ Équipia
                   │                                                 │
                   └── te verse l'argent          ta passerelle ◀────┘
                       (moins sa commission)      (vérifie la clé, paie Claude avec ta clé)
```

Pourquoi Polar : c'est un **« vendeur officiel » (Merchant of Record)**. Polar encaisse, gère la TVA des clients de tous les pays et les factures, puis te reverse l'argent. Tu n'as pas besoin d'une société pour commencer. Commission annoncée : **4 % + 0,40 $ par paiement** ([tarifs Polar](https://polar.sh/resources/pricing)), plus d'éventuels frais du versement par Stripe.

> ⚠️ Vérifie à l'inscription que la **Suisse** est bien dans la liste des pays acceptés pour les versements ([liste des pays](https://polar.sh/docs/merchant-of-record/supported-countries)). Polar verse l'argent via Stripe Connect Express, disponible pour les particuliers des pays listés.

---

## L'ordre des étapes

| # | Étape | Qui | Temps |
|---|---|---|---|
| 1 | Compte Claude (Anthropic) + crédit | toi | 10 min |
| 2 | Compte Cloudflare + mise en ligne de la passerelle | toi + moi | 20 min |
| 3 | Compte Polar + les 4 formules | toi | 30 min |
| 4 | M'envoyer les identifiants (pas secrets) | toi | 2 min |
| 5 | Je branche tout : site, logiciel, passerelle | moi | — |
| 6 | Test complet avec une vraie carte, puis remboursement | toi | 10 min |

---

## Étape 1 : ton compte Claude
1. Va sur **console.anthropic.com**, crée un compte.
2. **Billing** : ajoute une carte et un premier crédit (par exemple 20 $). Active si possible la recharge automatique avec un plafond.
3. **API Keys → Create Key** : copie la clé (elle commence par `sk-ant-`).
4. ⚠️ **Ne me l'envoie jamais dans le chat.** Tu la colleras toi-même dans Cloudflare (étape 2).

## Étape 2 : la passerelle sur Cloudflare (gratuit)
Suis le fichier `gateway/README.md`, étapes 1 à 6. En résumé :
1. Compte gratuit sur **dash.cloudflare.com**.
2. Crée un jeton API (modèle « Edit Cloudflare Workers ») et note ton **Account ID**.
3. Sur GitHub, dans le dépôt : **Settings → Secrets and variables → Actions**, ajoute `CLOUDFLARE_API_TOKEN` et `CLOUDFLARE_ACCOUNT_ID`.
4. Onglet **Actions** → « Passerelle Équipia » → **Run workflow**.
5. Dans Cloudflare → **Workers & Pages → equipia-gateway → Settings → Variables and Secrets**, ajoute en *Secret* :
   - `ANTHROPIC_API_KEY` : ta clé Claude ;
   - `MANUAL_LICENSES` : une licence de test pour toi, par exemple `{"EQP-TEST-0001": {"plan": "test", "limit_usd": 5}}`.
6. Note l'adresse de la passerelle : `https://equipia-gateway.<ton-nom>.workers.dev`.

## Étape 3 : Polar
1. Crée un compte sur **polar.sh** et une organisation « Équipia ». Complète le profil de paiement (identité, compte bancaire / Revolut) pour recevoir les versements.
2. **Crée 4 avantages (Benefits) de type « License Key »**, un par formule : *Équipia Essentiel*, *Équipia Pro*, *Équipia Business*, *Équipia Non-stop*. Pas de limite d'activations nécessaire.
3. **Crée les produits en abonnement** (prix hors TVA, Polar ajoute la TVA du pays du client) :

   | Formule | Mensuel | Annuel (2 mois offerts) | Avantage à attacher |
   |---|---|---|---|
   | Essentiel | 39 € / mois | 390 € / an | License Key Essentiel |
   | Pro | 79 € / mois | 790 € / an | License Key Pro |
   | Business | 149 € / mois | 1 490 € / an | License Key Business |
   | Non-stop 24/7 | 249 € / mois | 2 490 € / an | License Key Non-stop |

   Si Polar permet un prix mensuel et un prix annuel sur le même produit, fais 4 produits ; sinon, fais 8 produits (un par formule et par période) avec le même avantage pour le mensuel et l'annuel d'une formule.
4. Pour chaque produit, crée un **lien de paiement (Checkout Link)** et copie-le.
5. Récupère ton **Organization ID** (dans les réglages de l'organisation) et l'**ID de chacun des 4 avantages**.

💡 Pour t'entraîner sans vrai paiement, Polar a un **bac à sable** : sandbox.polar.sh (on le branche avec `POLAR_SERVER = sandbox`).

## Étape 4 : ce que tu m'envoies
Ces informations **ne sont pas secrètes**, tu peux les coller ici :
- l'adresse de ta passerelle (étape 2) ;
- ton Polar Organization ID ;
- les 4 benefit ID (en précisant la formule de chacun) ;
- les 8 liens de paiement (formule + mensuel/annuel).

❌ Ne m'envoie jamais : ta clé Claude, ton jeton Cloudflare, un jeton d'accès Polar.

## Étape 5 : ce que je fais
- Je mets les liens de paiement sur les boutons « Choisir » du site (mensuel et annuel).
- Je mets l'adresse de la passerelle et le lien d'achat dans le logiciel, puis je prépare la nouvelle version.
- Je te donne le texte exact de `PLANS` et de `POLAR_ORGANIZATION_ID` à coller dans Cloudflare.

Les limites de consommation IA par formule (ce que la passerelle laisse dépenser par mois et par client) :

| Formule | Prix | Limite IA par mois |
|---|---|---|
| Essentiel | 39 € | 7 $ |
| Pro | 79 € | 17 $ |
| Business | 149 € | 40 $ |
| Non-stop | 249 € | 110 $ (et veille toutes les heures) |

## Étape 6 : le test
1. Achète toi-même la formule Essentiel avec ta carte.
2. Vérifie que tu reçois la clé de licence.
3. Colle-la dans Équipia (« Activer Équipia ») et confie une tâche à un agent.
4. Annule l'abonnement et rembourse-toi dans Polar. Au plus une heure après la fin de l'abonnement, la clé ne marche plus.

---

## Et côté impôts ?
Polar s'occupe de la TVA de tes clients. Toi, l'argent que Polar te verse est **un revenu d'indépendant** à déclarer en Suisse : inscris-toi auprès de ta caisse de compensation AVS comme indépendant dès que l'activité démarre vraiment, et garde chaque relevé de versement Polar. Au-delà de 100 000 CHF de chiffre d'affaires par an, la question de la TVA suisse se posera : on en reparlera à ce moment-là, avec une fiduciaire.
