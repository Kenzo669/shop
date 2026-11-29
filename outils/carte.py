# Carte mot pour mot (source : lafabrikasion.com/menu). (nom, description, prix, slug image)
CARTE = [
 ("LES ENTRÉES", "", [
  ("SALADE VERTE", "sauce vinaigrette maison", "4 CHF", "salade-verte"),
  ("SALADE MÊLÉE", "carottes, betteraves, tomates cerises, radis, vinaigrette maison", "7 CHF", "salade-melee")]),
 ("LES SUGGESTIONS", "", [
  ("ENTRECÔTE DE BOEUF SAUCE AU POIVRE", "frites maison et légumes", "35 CHF", "entrecote"),
  ("FILET DE DAURADE SAUCE BADIANE", "riz 3 saveurs et légumes", "30 CHF", "daurade"),
  ("FILET MIGNON DE PORC SAUCE MOUTARDE À L'ANCIENNE", "Tagliatelles et légumes", "33 CHF", "filet-mignon"),
  ("CÔTE DE BOEUF BEURRE CAFE DE PARIS", "Frites maison, Légumes", "39 CHF", "cote-de-boeuf")]),
 ("LE MIDI À 23", "Entrée et plat servi les midis du lundi au vendredi hors vacances scolaires", []),
 ("BURGER DU MOIS", "", [
  ("BURGER DU MOIS", "Le burger du mois comme l'indique son nom, change au fil des mois et au gré des saisons.", "32 CHF", "burger-du-mois")]),
 ("SPÉCIALITÉS FROMAGERES", "", [
  ("VACHERIN MONT D'OR FONDANT", "frites maison, saucisse neuchâteloise, salade verte", "29 CHF", "vacherin"),
  ("TARTIFLETTE", "salade verte, pomme de terre, lardons, oignons, reblochon cuit au four", "27 CHF", "tartiflette")]),
 ("LES SALADES (Période estivale)", "", [
  ("PAULETTE", "salade verte, filet de poulet pané maison, tomates cerises, pâtes, pommes, fromage de chèvre, noix, vinaigrette maison", "25 CHF", "paulette"),
  ("JOSETTE", "salade verte, toasts de fromage de chèvre chaud, tomates cerises, lard grillé, miel, noix, vinaigrette maison", "25 CHF", "josette"),
  ("GINETTE", "salade verte, carottes râpées, radis, betteraves, quinoa, pois chiches poêlés au paprika", "25 CHF", "ginette"),
  ("JEANINE", "salade verte, carottes râpées, radis,<br>betteraves, quinoa, galettes de pois chiches", "25 CHF", "jeanine")]),
 ("HAMBURGER", "", [
  ("BERNARD LE SAVOYARD", "Pain buns maison, 150g steak haché de boeuf, reblochon, tranches de lard grillées compoté d'oignons, salade, tomate, sauce la Fabrik accompagné frites maison", "28 CHF", "bernard"),
  ("JEAN LE VALAISAN", "Pain buns maison, 150g steak haché de boeuf, raclette, tranche de jambon cru grillées, compoté d'oignons, salade, tomate, sauce la Fabrik accompagné frites maison", "28 CHF", "jean"),
  ("FERNAND LE CATALAN", "Pain buns maison, 150g steak haché de boeuf, raclette, tranches de chorizo grillées, compoté d'oignons, salade, tomate, sauce la Fabrik accompagné frites maison", "28 CHF", "fernand"),
  ("LUCIEN L'INDIEN", "Pain buns maison, 150g filet de poulet pané, raclette, compoté d'oignons, salade, tomate, sauce curry accompagné frites maison", "28 CHF", "lucien"),
  ("DÉDÉ LE FROMAGER", "Pain buns maison, 150g steak haché de boeuf, fromage de chèvre, miel, compoté d'oignons, salade, tomate, sauce espelette accompagné frites maison", "28 CHF", "dede"),
  ("AUGUSTIN LE VÉGÉTARIEN", "Pain buns maison, steak végétal de légumineuse, raclette, compoté d'oignons, salade, tomate, sauce la Fabrik accompagné frites maison", "28 CHF", "augustin")]),
 ("LES GAMINS", "pour les enfants jusqu'à 10 ans", [
  ("BURGER DU GAMIN", "pain maison, steak haché, cheddar, ketchup, frites", "17 CHF", "burger-gamin"),
  ("STEAK HACHÉ FRITES", "", "17 CHF", "steak-hache"),
  ("FILET DE POULET PANÉ FRITES", "", "17 CHF", "poulet-pane")]),
 ("LES DOUCEURS MAISON", "", [
  ("TIRAMISU MALTESERS", "", "12 CHF", "tiramisu"),
  ("TARTE TATIN SERVIE TIÈDE, GLACE VANILLE", "", "13 CHF", "tarte-tatin"),
  ("PROFITEROLES GLACEES VANILLE, SAUCE CHOCOLAT AMANDES EFFILEES", "", "14 CHF", "profiteroles"),
  ("PANACOTTA COULIS DE SAISON", "", "10 CHF", "panacotta"),
  ("CAFÉ GOURMAND 3 PIÈCES", "", "14 CHF", "cafe-gourmand"),
  ("LA CARTE DES GLACES ET SORBETS ARTISANAUX", "", "", None)]),
 ("BOULE DE GLACE ARTISANALE", "période estivale", "BOULES"),
 ("COUPE DE GLACE", "Période estivale", [
  ("LA DANEMARK", "3 boules vanille, coulis chocolat et chantilly maison", "12.90 CHF", "danemark"),
  ("LE KINDER BUENO", "Glace vanille noisette et caramel beurre salé, kinder bueno coulis caramel et chantilly maison", "13.80 CHF", "kinder-bueno"),
  ("LE CAFÉ GLACÉ", "3 boules café, expresso et chantilly maison", "12.90 CHF", "cafe-glace"),
  ("LA CARAMELITA", "Glace caramel, coulis caramel,  chantilly maison", "12.90 CHF", "caramelita"),
  ("LA FRUITIÈRE", "Sorbet framboise, abricot, passion, fruit de saison frais, coulis de fraises, amandes effilés et chantilly maison", "13.90 CHF", "fruitiere"),
  ("LE FRAISIER", "2 boules fraise, 1 boule vanille, fraises fraiches, coulis de fraises amandes effilées et chantilly maison", "13.90 CHF", "fraisier"),
  ("LE LIMONCELLO", "2 boules sorbet citron arrosé de limoncello", "14.90 CHF", "limoncello"),
  ("LE VALAISAN", "2 boules sorbet abricot arrosé d'Abricotine Morand", "14.90 CHF", "valaisan"),
  ("LE WILLIAMS", "2 boules sorbet poire arrosé de Williamine Morand", "14.90 CHF", "williams")]),
]
SAVEURS = ["VANILLE","CAFÉ","CHOCOLAT","BIMBO","STRACCIATELLA","CARAMEL BEURRE SALÉ","NOISETTE","PISTACHE","FRAISE","ABRICOT","POIRE WILLIAMS","CITRON","FRAMBOISE","PASSION"]
