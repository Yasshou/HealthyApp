/* =====================================================================
   BASE D'ALIMENTS INTÉGRÉE
   ---------------------------------------------------------------------
   - Tous les aliments sont halal (pas de porc, pas d'alcool).
   - Valeurs pour 100 g, arrondies, d'après la table Ciqual (ANSES)
     quand l'aliment y figure ; sinon valeurs moyennes d'étiquettes
     françaises (msemen, galette, labneh, whey…).
   - p = protéines (g), l = lipides (g), g = glucides (g), kcal
   - piece = poids moyen d'une pièce / portion en grammes (optionnel)
   - unite = nom de la pièce affiché dans l'app (optionnel)
   Pour ajouter un aliment : copiez une ligne et changez l'id (unique).
   ===================================================================== */

const CATEGORIES = [
  'Féculents', 'Viandes, poissons, œufs', 'Produits laitiers', 'Légumineuses',
  'Légumes', 'Fruits', 'Matières grasses et oléagineux', 'Autres', 'Compléments'
];

const ALIMENTS_BASE = [
  // ---------- Féculents ----------
  { id: 'riz-basmati-cuit',  nom: 'Riz basmati cuit',          cat: 'Féculents', p: 3.0,  l: 0.4, g: 28.4, kcal: 131 },
  { id: 'riz-basmati-cru',   nom: 'Riz basmati cru',           cat: 'Féculents', p: 8.1,  l: 0.9, g: 77.5, kcal: 353 },
  { id: 'semoule-cuite',     nom: 'Semoule de blé cuite (couscous)', cat: 'Féculents', p: 3.8, l: 0.2, g: 23.2, kcal: 112 },
  { id: 'semoule-crue',      nom: 'Semoule de blé crue',       cat: 'Féculents', p: 12.0, l: 1.2, g: 72.0, kcal: 354 },
  { id: 'pates-cuites',      nom: 'Pâtes cuites',              cat: 'Féculents', p: 5.1,  l: 0.8, g: 29.3, kcal: 150 },
  { id: 'pates-crues',       nom: 'Pâtes crues',               cat: 'Féculents', p: 12.5, l: 1.5, g: 70.9, kcal: 357 },
  { id: 'pomme-de-terre',    nom: 'Pomme de terre cuite à l\'eau', cat: 'Féculents', p: 1.9, l: 0.1, g: 17.0, kcal: 79, piece: 150, unite: 'pomme de terre' },
  { id: 'puree',             nom: 'Purée de pommes de terre (lait, beurre)', cat: 'Féculents', p: 1.9, l: 3.5, g: 13.0, kcal: 88 },
  { id: 'frites-four',       nom: 'Frites au four',            cat: 'Féculents', p: 3.0,  l: 5.5, g: 31.0, kcal: 190 },
  { id: 'patate-douce',      nom: 'Patate douce cuite',        cat: 'Féculents', p: 1.6,  l: 0.2, g: 17.9, kcal: 86, piece: 200, unite: 'patate douce' },
  { id: 'pain-complet',      nom: 'Pain complet',              cat: 'Féculents', p: 9.0,  l: 2.5, g: 43.0, kcal: 243, piece: 30, unite: 'tranche' },
  { id: 'baguette',          nom: 'Baguette',                  cat: 'Féculents', p: 9.0,  l: 1.3, g: 56.6, kcal: 280, piece: 250, unite: 'baguette' },
  { id: 'pain-arabe',        nom: 'Pain arabe (khobz, pita)',  cat: 'Féculents', p: 9.1,  l: 1.2, g: 55.7, kcal: 275, piece: 80, unite: 'pain' },
  { id: 'galette-kesra',     nom: 'Galette (kesra / matlouh)', cat: 'Féculents', p: 7.5,  l: 4.5, g: 52.0, kcal: 280, piece: 150, unite: 'galette' },
  { id: 'msemen',            nom: 'Msemen',                    cat: 'Féculents', p: 7.0,  l: 14.0, g: 48.0, kcal: 345, piece: 80, unite: 'msemen' },
  { id: 'flocons-avoine',    nom: 'Flocons d\'avoine',         cat: 'Féculents', p: 13.5, l: 7.0, g: 58.7, kcal: 370 },
  { id: 'boulgour-cuit',     nom: 'Boulgour cuit',             cat: 'Féculents', p: 3.1,  l: 0.4, g: 18.6, kcal: 91 },
  { id: 'boulgour-cru',      nom: 'Boulgour cru',              cat: 'Féculents', p: 12.3, l: 1.3, g: 69.0, kcal: 342 },

  // ---------- Viandes, poissons, œufs (viandes halal) ----------
  { id: 'poulet-blanc-cru',  nom: 'Blanc de poulet halal (cru)',   cat: 'Viandes, poissons, œufs', p: 23.4, l: 1.2, g: 0, kcal: 104, piece: 130, unite: 'filet' },
  { id: 'poulet-blanc-cuit', nom: 'Blanc de poulet halal (cuit)',  cat: 'Viandes, poissons, œufs', p: 30.0, l: 3.0, g: 0, kcal: 148 },
  { id: 'poulet-cuisse',     nom: 'Cuisse de poulet halal avec peau (crue)', cat: 'Viandes, poissons, œufs', p: 18.1, l: 10.4, g: 0, kcal: 166, piece: 180, unite: 'cuisse (sans os)' },
  { id: 'steak-hache-5',     nom: 'Steak haché 5 % MG halal (cru)',  cat: 'Viandes, poissons, œufs', p: 21.2, l: 5.0, g: 0, kcal: 129, piece: 100, unite: 'steak' },
  { id: 'steak-hache-15',    nom: 'Steak haché 15 % MG halal (cru)', cat: 'Viandes, poissons, œufs', p: 17.9, l: 15.0, g: 0, kcal: 207, piece: 100, unite: 'steak' },
  { id: 'boeuf',             nom: 'Bœuf halal, rumsteck (cru)',  cat: 'Viandes, poissons, œufs', p: 21.3, l: 3.9, g: 0, kcal: 120 },
  { id: 'agneau',            nom: 'Agneau halal, gigot (cru)',   cat: 'Viandes, poissons, œufs', p: 19.5, l: 8.5, g: 0, kcal: 155 },
  { id: 'merguez',           nom: 'Merguez halal (crue)',        cat: 'Viandes, poissons, œufs', p: 13.8, l: 24.8, g: 1.0, kcal: 284, piece: 50, unite: 'merguez' },
  { id: 'dinde',             nom: 'Escalope de dinde halal (crue)', cat: 'Viandes, poissons, œufs', p: 24.1, l: 1.0, g: 0, kcal: 105, piece: 120, unite: 'escalope' },
  { id: 'oeuf',              nom: 'Œuf entier',                  cat: 'Viandes, poissons, œufs', p: 12.5, l: 9.8, g: 0.6, kcal: 140, piece: 50, unite: 'œuf' },
  { id: 'blanc-oeuf',        nom: 'Blanc d\'œuf',                cat: 'Viandes, poissons, œufs', p: 10.7, l: 0.2, g: 0.7, kcal: 47, piece: 33, unite: 'blanc' },
  { id: 'saumon',            nom: 'Saumon (cru)',                cat: 'Viandes, poissons, œufs', p: 20.4, l: 13.4, g: 0, kcal: 202, piece: 125, unite: 'pavé' },
  { id: 'thon-naturel',      nom: 'Thon au naturel en boîte (égoutté)', cat: 'Viandes, poissons, œufs', p: 25.5, l: 1.0, g: 0, kcal: 111, piece: 104, unite: 'boîte égouttée' },
  { id: 'sardines-huile',    nom: 'Sardines à l\'huile (égouttées)', cat: 'Viandes, poissons, œufs', p: 24.0, l: 13.0, g: 0, kcal: 213, piece: 90, unite: 'boîte égouttée' },
  { id: 'cabillaud',         nom: 'Cabillaud (cru)',             cat: 'Viandes, poissons, œufs', p: 18.0, l: 0.6, g: 0, kcal: 77, piece: 125, unite: 'pavé' },
  { id: 'crevettes',         nom: 'Crevettes cuites décortiquées', cat: 'Viandes, poissons, œufs', p: 21.2, l: 1.4, g: 0, kcal: 97 },

  // ---------- Produits laitiers ----------
  { id: 'fromage-blanc-0',   nom: 'Fromage blanc 0 %',          cat: 'Produits laitiers', p: 7.5, l: 0.2, g: 4.0, kcal: 48 },
  { id: 'skyr',              nom: 'Skyr nature',                cat: 'Produits laitiers', p: 9.8, l: 0.2, g: 3.9, kcal: 57, piece: 150, unite: 'pot' },
  { id: 'yaourt-nature',     nom: 'Yaourt nature',              cat: 'Produits laitiers', p: 4.2, l: 1.4, g: 5.5, kcal: 52, piece: 125, unite: 'pot' },
  { id: 'yaourt-grec',       nom: 'Yaourt à la grecque',        cat: 'Produits laitiers', p: 4.0, l: 8.5, g: 4.5, kcal: 112, piece: 150, unite: 'pot' },
  { id: 'lait-demi',         nom: 'Lait demi-écrémé',           cat: 'Produits laitiers', p: 3.3, l: 1.6, g: 4.7, kcal: 46, piece: 250, unite: 'verre (250 ml)' },
  { id: 'lben',              nom: 'Lben / lait fermenté',       cat: 'Produits laitiers', p: 3.2, l: 1.5, g: 4.5, kcal: 45, piece: 250, unite: 'verre' },
  { id: 'labneh',            nom: 'Labneh',                     cat: 'Produits laitiers', p: 6.0, l: 10.0, g: 4.0, kcal: 130 },
  { id: 'emmental',          nom: 'Emmental',                   cat: 'Produits laitiers', p: 28.5, l: 29.5, g: 0.5, kcal: 377 },
  { id: 'feta',              nom: 'Feta',                       cat: 'Produits laitiers', p: 15.0, l: 21.5, g: 1.0, kcal: 257 },
  { id: 'mozzarella',        nom: 'Mozzarella',                 cat: 'Produits laitiers', p: 18.0, l: 17.0, g: 1.0, kcal: 230, piece: 125, unite: 'boule' },
  { id: 'vache-qui-rit',     nom: 'Fromage fondu en portion',   cat: 'Produits laitiers', p: 10.0, l: 20.0, g: 6.0, kcal: 245, piece: 17, unite: 'portion' },

  // ---------- Légumineuses (cuites) ----------
  { id: 'lentilles',         nom: 'Lentilles cuites',           cat: 'Légumineuses', p: 9.0, l: 0.6, g: 16.4, kcal: 116 },
  { id: 'pois-chiches',      nom: 'Pois chiches cuits',         cat: 'Légumineuses', p: 8.0, l: 2.6, g: 15.5, kcal: 133 },
  { id: 'haricots-rouges',   nom: 'Haricots rouges cuits',      cat: 'Légumineuses', p: 8.4, l: 0.6, g: 13.6, kcal: 110 },
  { id: 'feves',             nom: 'Fèves cuites',               cat: 'Légumineuses', p: 7.0, l: 0.5, g: 10.0, kcal: 84 },
  { id: 'lentilles-crues',   nom: 'Lentilles crues',            cat: 'Légumineuses', p: 25.0, l: 1.5, g: 48.0, kcal: 336 },

  // ---------- Légumes ----------
  { id: 'tomate',            nom: 'Tomate',                     cat: 'Légumes', p: 0.9, l: 0.3, g: 2.5, kcal: 19, piece: 120, unite: 'tomate' },
  { id: 'concombre',         nom: 'Concombre',                  cat: 'Légumes', p: 0.6, l: 0.1, g: 2.0, kcal: 13, piece: 300, unite: 'concombre' },
  { id: 'salade-tomate-concombre', nom: 'Salade tomate-concombre (sans huile)', cat: 'Légumes', p: 0.8, l: 0.2, g: 2.3, kcal: 16 },
  { id: 'courgette',         nom: 'Courgette',                  cat: 'Légumes', p: 1.2, l: 0.3, g: 1.8, kcal: 16, piece: 200, unite: 'courgette' },
  { id: 'carotte',           nom: 'Carotte',                    cat: 'Légumes', p: 0.7, l: 0.2, g: 7.6, kcal: 36, piece: 80, unite: 'carotte' },
  { id: 'navet',             nom: 'Navet',                      cat: 'Légumes', p: 0.9, l: 0.2, g: 3.5, kcal: 22, piece: 100, unite: 'navet' },
  { id: 'legumes-couscous',  nom: 'Légumes couscous (courgette, carotte, navet)', cat: 'Légumes', p: 0.9, l: 0.2, g: 4.3, kcal: 25 },
  { id: 'poivron',           nom: 'Poivron',                    cat: 'Légumes', p: 0.9, l: 0.3, g: 4.6, kcal: 27, piece: 150, unite: 'poivron' },
  { id: 'oignon',            nom: 'Oignon',                     cat: 'Légumes', p: 1.1, l: 0.2, g: 6.6, kcal: 36, piece: 100, unite: 'oignon' },
  { id: 'salade-verte',      nom: 'Salade verte (laitue)',      cat: 'Légumes', p: 1.2, l: 0.2, g: 1.4, kcal: 13 },
  { id: 'brocoli',           nom: 'Brocoli cuit',               cat: 'Légumes', p: 2.8, l: 0.4, g: 2.6, kcal: 28 },
  { id: 'epinards',          nom: 'Épinards cuits',             cat: 'Légumes', p: 2.9, l: 0.4, g: 1.1, kcal: 22 },
  { id: 'haricots-verts',    nom: 'Haricots verts cuits',       cat: 'Légumes', p: 2.0, l: 0.2, g: 3.6, kcal: 29 },
  { id: 'aubergine',         nom: 'Aubergine cuite',            cat: 'Légumes', p: 1.0, l: 0.2, g: 3.0, kcal: 20 },
  { id: 'petits-pois',       nom: 'Petits pois cuits',          cat: 'Légumes', p: 5.4, l: 0.4, g: 9.4, kcal: 72 },

  // ---------- Fruits ----------
  { id: 'banane',            nom: 'Banane',                     cat: 'Fruits', p: 1.1, l: 0.3, g: 19.7, kcal: 90, piece: 120, unite: 'banane (sans peau)' },
  { id: 'pomme',             nom: 'Pomme',                      cat: 'Fruits', p: 0.3, l: 0.2, g: 11.6, kcal: 53, piece: 150, unite: 'pomme' },
  { id: 'orange',            nom: 'Orange',                     cat: 'Fruits', p: 0.9, l: 0.2, g: 8.3, kcal: 46, piece: 150, unite: 'orange (sans peau)' },
  { id: 'clementine',        nom: 'Clémentine',                 cat: 'Fruits', p: 0.8, l: 0.2, g: 9.6, kcal: 47, piece: 60, unite: 'clémentine' },
  { id: 'kiwi',              nom: 'Kiwi',                       cat: 'Fruits', p: 1.0, l: 0.5, g: 10.0, kcal: 56, piece: 75, unite: 'kiwi' },
  { id: 'fraises',           nom: 'Fraises',                    cat: 'Fruits', p: 0.7, l: 0.3, g: 6.0, kcal: 33 },
  { id: 'pasteque',          nom: 'Pastèque',                   cat: 'Fruits', p: 0.6, l: 0.2, g: 7.4, kcal: 36 },
  { id: 'dattes-deglet',     nom: 'Dattes Deglet Nour',         cat: 'Fruits', p: 2.2, l: 0.3, g: 65.0, kcal: 287, piece: 8, unite: 'datte' },
  { id: 'dattes-medjool',    nom: 'Dattes Medjool',             cat: 'Fruits', p: 1.8, l: 0.2, g: 66.5, kcal: 277, piece: 22, unite: 'datte' },
  { id: 'raisins-secs',      nom: 'Raisins secs',               cat: 'Fruits', p: 2.9, l: 0.5, g: 66.0, kcal: 298 },
  { id: 'figue-fraiche',     nom: 'Figue fraîche',              cat: 'Fruits', p: 0.8, l: 0.3, g: 14.5, kcal: 69, piece: 50, unite: 'figue' },
  { id: 'figue-seche',       nom: 'Figue sèche',                cat: 'Fruits', p: 3.3, l: 1.0, g: 56.0, kcal: 255, piece: 20, unite: 'figue' },

  // ---------- Matières grasses et oléagineux ----------
  { id: 'huile-olive',       nom: 'Huile d\'olive',             cat: 'Matières grasses et oléagineux', p: 0, l: 100, g: 0, kcal: 900, piece: 10, unite: 'c. à soupe' },
  { id: 'beurre',            nom: 'Beurre doux',                cat: 'Matières grasses et oléagineux', p: 0.7, l: 82, g: 0.7, kcal: 745, piece: 10, unite: 'noisette' },
  { id: 'smen',              nom: 'Smen (beurre clarifié)',     cat: 'Matières grasses et oléagineux', p: 0.3, l: 99.5, g: 0, kcal: 897, piece: 10, unite: 'c. à soupe' },
  { id: 'amandes',           nom: 'Amandes',                    cat: 'Matières grasses et oléagineux', p: 21.4, l: 51.4, g: 8.8, kcal: 615, piece: 1.2, unite: 'amande' },
  { id: 'noix',              nom: 'Noix (cerneaux)',            cat: 'Matières grasses et oléagineux', p: 15.0, l: 64.0, g: 7.0, kcal: 690, piece: 5, unite: 'noix' },
  { id: 'cacahuetes',        nom: 'Cacahuètes grillées',        cat: 'Matières grasses et oléagineux', p: 25.0, l: 49.6, g: 10.0, kcal: 602 },
  { id: 'beurre-cacahuete',  nom: 'Beurre de cacahuète',        cat: 'Matières grasses et oléagineux', p: 25.0, l: 50.0, g: 14.0, kcal: 620, piece: 16, unite: 'c. à soupe' },
  { id: 'olives-vertes',     nom: 'Olives vertes',              cat: 'Matières grasses et oléagineux', p: 1.1, l: 13.0, g: 0.6, kcal: 128, piece: 4, unite: 'olive' },
  { id: 'olives-noires',     nom: 'Olives noires',              cat: 'Matières grasses et oléagineux', p: 1.8, l: 25.0, g: 1.8, kcal: 245, piece: 4, unite: 'olive' },

  // ---------- Autres ----------
  { id: 'houmous',           nom: 'Houmous',                    cat: 'Autres', p: 7.4, l: 18.0, g: 12.0, kcal: 248, piece: 15, unite: 'c. à soupe' },
  { id: 'miel',              nom: 'Miel',                       cat: 'Autres', p: 0.4, l: 0, g: 81.0, kcal: 327, piece: 10, unite: 'c. à café' },
  { id: 'chocolat-noir',     nom: 'Chocolat noir 70 %',         cat: 'Autres', p: 9.5, l: 42.0, g: 31.0, kcal: 575, piece: 5, unite: 'carré' },
  { id: 'sucre',             nom: 'Sucre blanc',                cat: 'Autres', p: 0, l: 0, g: 100, kcal: 400, piece: 5, unite: 'morceau' },
  { id: 'confiture',         nom: 'Confiture',                  cat: 'Autres', p: 0.4, l: 0.1, g: 60.0, kcal: 245, piece: 15, unite: 'c. à soupe' },
  { id: 'jus-orange',        nom: 'Jus d\'orange 100 % pur jus', cat: 'Autres', p: 0.7, l: 0.1, g: 9.0, kcal: 43, piece: 200, unite: 'verre (200 ml)' },
  { id: 'the-menthe-sucre',  nom: 'Thé à la menthe sucré',      cat: 'Autres', p: 0, l: 0, g: 8.0, kcal: 32, piece: 150, unite: 'verre' },

  // ---------- Compléments ----------
  { id: 'whey',              nom: 'Whey (protéine de lactosérum, générique)', cat: 'Compléments', p: 75.0, l: 6.0, g: 8.0, kcal: 390, piece: 30, unite: 'dose' },
  { id: 'whey-isolate',      nom: 'Whey isolate (générique)',   cat: 'Compléments', p: 88.0, l: 1.0, g: 2.0, kcal: 370, piece: 30, unite: 'dose' },
  { id: 'creatine',          nom: 'Créatine monohydrate',       cat: 'Compléments', p: 0, l: 0, g: 0, kcal: 0, piece: 5, unite: 'dose' }
];

/* Menu « Jour type » chargé au premier lancement.
   Chaque ligne : [id de l'aliment, grammes] */
const MENU_JOUR_TYPE = {
  petitdej: [['oeuf', 100], ['pain-arabe', 60], ['fromage-blanc-0', 150], ['dattes-deglet', 24]],
  dejeuner: [['riz-basmati-cuit', 150], ['poulet-blanc-cru', 150], ['houmous', 30], ['salade-tomate-concombre', 150], ['huile-olive', 5]],
  diner:    [['steak-hache-5', 125], ['semoule-cuite', 150], ['legumes-couscous', 200], ['pois-chiches', 50], ['huile-olive', 10]],
  complements: [['whey', 30], ['banane', 120], ['dattes-deglet', 16]],
  autres:   [['amandes', 20], ['pomme', 150]]
};
