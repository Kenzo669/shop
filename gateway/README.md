# Passerelle Équipia

Petit serveur (Cloudflare Workers, gratuit) entre le logiciel des clients et Claude :

- il garde **votre** clé API Claude : elle n'est jamais dans le logiciel téléchargé ;
- il vérifie la **clé de licence** du client (licences vendues par **Polar**, ou licences de test), au plus une fois par heure ;
- il compte le **coût réel** de chaque requête et bloque une licence qui dépasse sa limite du mois.

## Mise en ligne (une seule fois)

1. Créez un compte gratuit sur **dash.cloudflare.com**.
2. **My Profile → API Tokens → Create Token**, modèle « Edit Cloudflare Workers ». Copiez le jeton.
3. Notez votre **Account ID** (colonne de droite de la page Workers & Pages).
4. Sur GitHub, dans le dépôt : **Settings → Secrets and variables → Actions → New repository secret** :
   - `CLOUDFLARE_API_TOKEN` : le jeton ;
   - `CLOUDFLARE_ACCOUNT_ID` : l'identifiant du compte.
5. Lancez le workflow **« Passerelle Équipia »** (onglet Actions → Run workflow), ou modifiez un fichier de `gateway/`.
6. Dans Cloudflare : **Workers & Pages → equipia-gateway → Settings → Variables and Secrets**, ajoutez en *Secret* :
   - `ANTHROPIC_API_KEY` : votre clé API Claude ;
   - `MANUAL_LICENSES` : vos licences de test, par exemple `{"EQP-TEST-0001": {"plan": "test", "limit_usd": 5}}` ;
   - avec Polar : `POLAR_ORGANIZATION_ID` et `PLANS` (limite par formule).
   Exemple de `PLANS` (les clés sont les identifiants des 4 avantages « License Key » créés dans Polar, un par formule) :
   ```json
   {
     "<benefit_id Essentiel>": { "name": "Essentiel", "limit_usd": 7 },
     "<benefit_id Pro>": { "name": "Pro", "limit_usd": 17 },
     "<benefit_id Business>": { "name": "Business", "limit_usd": 40 },
     "<benefit_id Non-stop>": { "name": "Non-stop 24/7", "limit_usd": 110, "hourly": true }
   }
   ```
   Polar révoque la clé quand l'abonnement prend fin : la passerelle la refuse alors (au plus une heure après).
   Pour tester sans vrai paiement : `POLAR_SERVER` = `sandbox` avec une organisation créée sur sandbox.polar.sh.
   `limit_usd` est la consommation Claude maximale par mois et par licence ; `hourly` autorise la veille toutes les heures.
7. Copiez l'adresse du worker (`https://equipia-gateway.<vous>.workers.dev`) dans `desktop/package.json`, champ `equipia.gatewayUrl`, puis publiez une nouvelle version de l'application.

## Tester en local

`npm install && npx wrangler dev` avec un fichier `.dev.vars` contenant `ANTHROPIC_API_KEY=...` et `MANUAL_LICENSES=...`.
