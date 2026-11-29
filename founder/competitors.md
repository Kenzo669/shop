# Les concurrents d'Équipia, et quoi répondre quand on te dit « j'ai déjà un outil »

Recherches faites en novembre 2026, à partir de sources publiques (liens ci-dessous). Les prix sont ceux trouvés en ligne, à vérifier avant de les citer à un prospect.

## 1. Qui est déjà là

Aucun concurrent direct n'a été trouvé, c'est-à-dire un logiciel avec plusieurs agents IA qui fait l'administratif des petits indépendants francophones. Les comparatifs français parlent d'assistants généralistes, d'automatisation no-code et d'agents « sur mesure » par des agences ([comptoirweb](https://comptoirweb.fr/articles/agents-ia-pme-guide-2026/), [europe-telesecretariat](https://www.europe-telesecretariat.fr/meilleur-assistant-ia-tpe-pme/)). Ça peut vouloir dire deux choses : soit il y a un vrai trou, soit le besoin n'est pas exprimé de cette façon par les clients. Seuls les entretiens peuvent trancher.

Le vrai concurrent, c'est **l'empilement d'outils spécialisés qu'ils ont déjà, et le patron lui-même, le soir**.

### Barbier ou coiffeur

| Outil | Ce qu'il fait | Prix |
|---|---|---|
| [Planity](https://pabau.com/fr/blog/planity-pro-prix/) | réservation, agenda, caisse | sur devis (tarif non affiché) |
| [Salonkee](https://www.capterra.fr/software/179980/salonkee) | réservation et gestion du salon (présent en Suisse) | dès 49 €/mois (prix en CHF non publié) |

### Restaurant

| Outil | Ce qu'il fait | Prix |
|---|---|---|
| [Zenchef](https://www.lafabriquedunet.fr/logiciels/alternatives/alternative-zenchef) | réservations et fichier clients | 150 € HT/mois en tarif public, 75 € en offre de lancement, engagement d'un an |
| [Lightspeed](https://www.lightspeedhq.com/fr/caisse/restaurant/pricing/) | caisse et gestion | 89 / 159 / 249 €/mois (prix France) |
| [Skello](https://hackceleration.com/fr/labs/meilleur/logiciel-planning-personnel-restaurants) | planning jusqu'à la paie | 79 à 109 €/mois par établissement |
| [Combo](https://hackceleration.com/fr/labs/meilleur/planning-restaurant) | planning | 68 €/mois par établissement |

### Compta (tous métiers)

| Outil | Pays | Prix |
|---|---|---|
| [bexio](https://magicheidi.ch/fr/bexio-preise) | Suisse | 35 / 42 / 69 / 119 CHF par mois (en annuel) |
| [Pennylane](https://www.pennylane.com/fr/tarifs) | France | dès 14 € HT/mois pour un indépendant |
| La **fiduciaire** ou le comptable | partout | prix inconnu, **à demander en entretien** |

### IA généraliste (substituts)

| Outil | Ce qu'il fait | Prix |
|---|---|---|
| [ChatGPT Business](https://openai.com/fr-FR/business/chatgpt-pricing/) | assistant IA généraliste | 25 $ par utilisateur et par mois, minimum 2 licences ; la version perso est bien moins chère |
| [Copilot Business](https://www.lemondeinformatique.fr/actualites/lire-microsoft-baisse-le-prix-de-m365%A0copilot%A0pour-les-pme-98552.html) | IA dans Outlook, Word, Excel | 21 $ par utilisateur et par mois, plus la licence Microsoft 365 |
| [Shopify Sidekick](https://help.shopify.com/fr/manual/ai-powered-tools) | agent IA dans l'administration de la boutique (pour l'e-commerce) | une bonne partie des fonctions sans frais en plus, selon le forfait |
| Make, Zapier, n8n | automatisations à monter soi-même | (prix non relevés) |

Le tableau complet est dans `competitors.csv`.

## 2. Fourchette de prix

| Catégorie | Prix par mois |
|---|---|
| Outils métier (réservation, caisse, planning) | **environ 50 à 250 €**, médiane autour de 80 € |
| Compta | **14 à 119** €/CHF |
| IA généraliste | **environ 20 à 25 $** par utilisateur |

**Équipia (39 / 79 / 149 / 249 €) est donc au prix d'un outil métier, pas d'un ChatGPT.** Pour justifier ce prix, il faut faire *mieux* que ChatGPT sur le métier, et ne pas faire double emploi avec ce qu'ils paient déjà.

## 3. La carte du positionnement

Deux axes comptent pour un petit indépendant : est-ce que **ça connaît mon métier**, et est-ce que **ça fait le travail à ma place**.

```
              Connaît mon métier
                     ▲
  Planity, Zenchef,  │   ← LE TROU : connaît le métier
  Lightspeed, Skello │     ET fait le travail
  (outils : vous     │     (où Équipia doit aller)
   faites le travail)│
 ────────────────────┼────────────────────► Fait le travail à ma place
  bexio, Pennylane   │   ChatGPT, Copilot
  (vous saisissez)   │   (fait, mais ne connaît
                     │    ni vos chiffres ni votre métier)
```

Une exception : **la fiduciaire** se trouve en haut à droite pour la compta. Elle connaît le métier et elle fait le travail, mais elle coûte cher et elle est lente.

## 4. Ce que les clients reprochent à leurs outils

Les données sont **minces** : peu d'avis détaillés lisibles, et plusieurs sources sont des concurrents. À confirmer en entretien.

1. **Des prix opaques ou qui augmentent.**
   - Planity et Zenchef ne publient pas de tarif clair ([Pabau](https://pabau.com/fr/blog/planity-pro-prix/), [Shine](https://www.shine.fr/blog/meilleurs-logiciels-reservation-restaurant/)).
   - Des hausses chez Planity sont rapportées dans des groupes de pros (source concurrente, *mince*).
2. **Des engagements longs.** Zenchef demande un an minimum ([La Fabrique du Net](https://www.lafabriquedunet.fr/logiciels/alternatives/alternative-zenchef)).
3. **Des options qui s'additionnent.** La pointeuse et la paie sont en supplément chez Combo ([hackceleration](https://hackceleration.com/fr/labs/meilleur/planning-restaurant)). Les modules de Salonkee ne sont pas chiffrés publiquement ([Capterra](https://www.capterra.fr/software/179980/salonkee)).
4. **Un service client et une partie gestion jugés moyens**, malgré la bonne visibilité apportée par la marketplace : c'est le cas de Planity sur [Capterra](https://www.capterra.fr/software/1027177/planity) (*mince*).

**Ce qu'on en tire :**
- Un **prix clair, sans engagement** et « IA comprise » est un vrai argument.
- **Ne pas ajouter une 5e plateforme de plus** : se brancher sur celles qu'ils ont déjà.

## 5. Le trou à prendre

**Aucun outil ne fait le travail administratif à la place du patron en connaissant son métier ET ses chiffres.**

- **Les outils métier** stockent les données (réservations, ventes, horaires), mais c'est toujours le patron qui fait le travail.
- **ChatGPT** fait le travail, mais ne voit rien : il faut lui recopier les chiffres à chaque fois.

Équipia peut se placer **par-dessus** ces outils : lire les réservations, la caisse et la compta, puis préparer chaque semaine ce que le patron fait aujourd'hui le soir. Par exemple :
- le planning ;
- les commandes ;
- les réponses aux avis ;
- les relances ;
- le dossier pour la fiduciaire.

**Condition :** que les entretiens confirment que ce travail « entre les outils » prend vraiment des heures. Si ce n'est pas le cas, il n'y a pas de trou, et c'est le résultat le plus utile qu'on puisse obtenir.

## 6. La menace : qui peut copier le plus vite

1. **Les outils métier qui ajoutent leur propre IA.** Shopify le fait déjà avec Sidekick ([Shopify](https://help.shopify.com/fr/manual/ai-powered-tools)). Planity, Lightspeed et bexio ont les données et les clients. Ils gagneront dans *leur* domaine (agenda, caisse, compta), mais aucun ne fera le travail *entre* les outils.
2. **Microsoft et Google**, avec leurs agents « prêts à l'emploi » dans les suites de bureautique. Les petits indépendants (barbiers, restaurants) en sont peu équipés ; c'est une hypothèse à vérifier en entretien.
3. **La défense :** être celui qui est branché sur *tous* leurs outils et qui connaît *un* métier par cœur (droit du travail suisse, TVA, habitudes du métier), plutôt que de remplacer l'un d'eux.

---

## Que répondre quand un prospect dit « j'ai déjà un outil »

| Il dit… | Tu réponds… |
|---|---|
| « J'ai Planity / Salonkee » | « Parfait, garde-le. Planity prend tes rendez-vous. Équipia fait ce qui reste après : relancer les clients qui ne reviennent plus, répondre aux avis, préparer tes posts, ta compta. Tu passes combien de temps là-dessus par semaine ? » |
| « J'ai Lightspeed / Zenchef » | « Ta caisse sait ce que tu vends, mais elle ne fait pas ton planning, ne calcule pas le coût de tes plats quand les prix fournisseurs montent, et ne répond pas à tes avis. C'est ça qu'Équipia prépare, tu valides. » |
| « J'ai Skello / Combo » | « Super pour le planning. Équipia ne le remplace pas : il s'occupe du reste (fournisseurs, avis, compta, marketing). » *(ne pas vendre le planning à celui-là)* |
| « J'ai bexio / Pennylane » | « Ton logiciel attend que tu saisisses. Équipia prépare les factures, les relances et le dossier TVA, et te dit ce qui cloche. Il travaille avec ta compta, pas contre. » |
| « Ma fiduciaire s'en occupe » | « Elle fait la compta en fin de mois. Équipia, c'est tout ce qu'elle ne fait pas : tes mails, tes clients, tes réseaux, ton planning. Et tu lui envoies un dossier propre, donc souvent moins d'heures facturées. » *(argument à vérifier en entretien)* |
| « J'utilise déjà ChatGPT » | « Il est très fort, mais il ne connaît ni tes chiffres ni tes clients : tu lui recopies tout, à chaque fois. Équipia les connaît déjà, travaille tout seul et te demande juste de valider. » |
| « Je fais tout moi-même, ça va » | « Combien d'heures le soir ou le dimanche ? Si c'est 4 heures par semaine, Équipia coûte moins d'une heure de ton temps. On teste un mois gratuitement et on compte. » |

**La règle d'or : ne jamais dire « remplacez votre outil ».** Dire plutôt : « gardez-le, Équipia fait le travail autour ».

## La suite
1. **Les entretiens.** Les reproches ci-dessus deviennent les questions à creuser, et les objections qu'ils te feront.
2. **Le prix.** Il faut se situer par rapport aux 50 à 150 €/mois qu'ils paient déjà pour leurs outils.
