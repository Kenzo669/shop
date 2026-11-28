# Passerelle Équipia

Petit serveur (Cloudflare Workers, gratuit) entre le logiciel des clients et Claude :

- il garde **votre** clé API Claude : elle n'est jamais dans le logiciel téléchargé ;
- il vérifie la **clé de licence** du client à chaque requête (licences Lemon Squeezy, ou licences de test) ;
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
   - plus tard, avec Lemon Squeezy : `LEMONSQUEEZY_STORE_ID` et `PLANS` (limite par formule).
   Exemple de `PLANS` (les numéros sont les « variant ID » de vos formules dans Lemon Squeezy) :
   ```json
   {
     "111111": { "name": "Essentiel", "limit_usd": 7 },
     "222222": { "name": "Pro", "limit_usd": 17 },
     "333333": { "name": "Business", "limit_usd": 40 },
     "444444": { "name": "Non-stop 24/7", "limit_usd": 110, "hourly": true }
   }
   ```
   `limit_usd` est la consommation Claude maximale par mois et par licence ; `hourly` autorise la veille toutes les heures.
7. Copiez l'adresse du worker (`https://equipia-gateway.<vous>.workers.dev`) dans `desktop/package.json`, champ `equipia.gatewayUrl`, puis publiez une nouvelle version de l'application.

## Tester en local

`npm install && npx wrangler dev` avec un fichier `.dev.vars` contenant `ANTHROPIC_API_KEY=...` et `MANUAL_LICENSES=...`.
