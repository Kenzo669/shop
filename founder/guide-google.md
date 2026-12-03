# Activer la connexion Google (Gmail et Agenda) dans Équipia

Pour que tes clients puissent relier leur Gmail, Google doit connaître l'application « Équipia ». Ça se fait une seule fois, dans la console Google Cloud (gratuit).

## 1. Créer le projet
1. Va sur **console.cloud.google.com** et connecte-toi avec le compte Google d'Équipia.
2. En haut, sélecteur de projet → **Nouveau projet** → nom : `Equipia` → **Créer**.

## 2. Activer les deux services
Menu ☰ → **API et services** → **Bibliothèque** :
- cherche **Gmail API** → **Activer** ;
- cherche **Google Calendar API** → **Activer** ;
- cherche **Google Drive API** → **Activer**.

## 3. L'écran de consentement (ce que voit le client)
Menu ☰ → **API et services** → **Écran de consentement OAuth** (ou « Google Auth Platform ») → **Commencer** :
- **Nom de l'application** : `Équipia`
- **Adresse e-mail d'assistance** : `equipia.support@etik.com`
- **Audience** : **Externe**
- **Coordonnées** : ton email → **Créer**

Ensuite, dans **Branding** (ou « Informations sur l'application ») :
- **Page d'accueil** : `https://equipia.pages.dev`
- **Règles de confidentialité** : `https://equipia.pages.dev/legal#confidentialite`
- **Conditions d'utilisation** : `https://equipia.pages.dev/legal#cgv`

Dans **Accès aux données** → **Ajouter ou supprimer des niveaux d'accès** → coche :
- `.../auth/gmail.readonly`
- `.../auth/gmail.send`
- `.../auth/calendar.events`
- `.../auth/drive.file` (Équipia ne voit que les fichiers qu'il dépose lui-même dans Drive)
- `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`

Dans **Audience** → **Utilisateurs tests** → **Ajouter des utilisateurs** : ton email et celui de chaque testeur (100 maximum).

## 4. Créer l'identifiant de l'application
**Clients** (ou « Identifiants ») → **Créer un client** (ID client OAuth) :
- **Type d'application** : **Application de bureau** (pas « Application Web »)
- **Nom** : `Équipia bureau` → **Créer**

Google affiche un **ID client** (finit par `.apps.googleusercontent.com`) et un **Code secret du client**.

➡️ **Envoie-les-moi.** Pour une application de bureau, Google indique lui-même que ce « secret » n'est pas confidentiel : il est intégré au logiciel. Je les ajoute et je prépare la nouvelle version.

## Ce qu'il faut savoir
- **Mode « test »** : seuls les utilisateurs tests (100 max) peuvent se connecter, avec un écran « Google n'a pas validé cette application » sur lequel ils cliquent « Continuer ». Parfait pour tes premiers clients.
- **Pour tout le monde** : il faudra demander la **validation de Google**. Lire les mails (`gmail.readonly`) fait partie des accès « restreints » : Google exige alors un audit de sécurité annuel réalisé par un cabinet agréé, qui coûte de l'argent. On en reparlera quand tu auras assez de clients ; en attendant, le mode test suffit.
