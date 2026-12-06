# Fatigue musculaire : ce que dit la recherche (et comment l'appli s'en sert)

> **À lire d'abord.** Aucune étude ne donne « le pourcentage de fatigue d'un muscle ».
> Les chercheurs mesurent des choses différentes (force maximale, vitesse de la barre,
> saut, courbatures, marqueurs sanguins), sur des groupes différents (débutants, sportifs
> entraînés, hommes, femmes) et avec des protocoles très variés.
> Le modèle de l'appli est donc une **estimation raisonnable inspirée de ces travaux**,
> pas une mesure. Chaque nombre du fichier `js/fatigue-reglages.js` indique s'il vient
> d'une étude ou s'il s'agit d'une **estimation** (marquée ⚠️ ESTIMATION).
>
> Dans l'appli : *« Estimation basée sur la recherche scientifique ; écoute aussi tes sensations. »*

Recherche faite en décembre 2026. Les liens mènent au résumé officiel (DOI ou PubMed).

---

## 1. Combien de temps pour récupérer après une séance ?

### Morán-Navarro R. et al. (2017)
*Time course of recovery following resistance training leading or not to failure.*
European Journal of Applied Physiology, 117(12), 2387–2399.
DOI [10.1007/s00421-017-3725-7](https://doi.org/10.1007/s00421-017-3725-7) · PubMed [28965198](https://pubmed.ncbi.nlm.nih.gov/28965198/)

**Ce que j'en retiens :** aller jusqu'à l'échec (3 × 10 répétitions à l'échec) ralentit nettement
la récupération par rapport au même travail arrêté avant l'échec. Sans échec, la performance
revient en 24 à 48 h ; avec échec, certains marqueurs restent perturbés jusqu'à 72 h.
→ Dans l'appli : une série proche de l'échec (RIR 0-1) compte plus qu'une série « facile ».

### Pareja-Blanco F. et al. (2019)
*Time Course of Recovery Following Resistance Exercise with Different Loading Magnitudes and Velocity Loss in the Set.*
Sports, 7(3), 59.
DOI [10.3390/sports7030059](https://doi.org/10.3390/sports7030059) · [Texte complet (PMC6473797)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6473797/)

**Ce que j'en retiens :** une charge légère (60 % du max) poussée très loin (grosse perte de vitesse,
proche de l'échec) fatigue **plus** et plus longtemps qu'une charge lourde (80 %) arrêtée tôt.
Les baisses de performance durent jusqu'à 24-48 h.
→ Dans l'appli : charge légère + série très dure = petit bonus de fatigue ; charge très lourde
avec peu de répétitions = un peu moins de fatigue « musculaire ».

### Belcher D. J. et al. (2019)
*Time course of recovery is similar for the back squat, bench press, and deadlift in well-trained males.*
Applied Physiology, Nutrition, and Metabolism, 44(10), 1033–1042.
PubMed [30779596](https://pubmed.ncbi.nlm.nih.gov/30779596/)

**Ce que j'en retiens :** chez des hommes entraînés (4 séries à l'échec à 80 %), courbatures et
marqueurs de dommage culminent puis disparaissent en 48 à 72 h ; le squat est récupéré en 96 h
au plus. Le développé couché a montré la plus grosse perte de vitesse.
→ Dans l'appli : gros muscles des jambes ≈ 72 h, pectoraux un peu plus que les autres muscles du haut.

### Korak J. A., Green J. M., O'Neal E. K. (2015)
*Resistance Training Recovery: Considerations for Single vs. Multi-joint Movements and Upper vs. Lower Body Muscles.*
International Journal of Exercise Science, 8(1), 85–96.
DOI [10.70252/PNGM5741](https://doi.org/10.70252/PNGM5741)

**Ce que j'en retiens :** à 24 h, les exercices poly-articulaires (squat, développé, soulevé de terre)
perdent plus de répétitions que les mono-articulaires (≈ −1,7 contre −0,5 répétition).
À 48 h, 80 % des personnes sont revenues à ±1 répétition, sauf au développé couché (70 %) et au
soulevé de terre (60 %). Les auteurs suggèrent ~72 h entre deux séances lourdes poly-articulaires.
→ Dans l'appli : pectoraux 60 h, dos 54 h, petits muscles des bras 48 h.

### Davies R. W., Carson B. P., Jakeman P. M. (2018)
*Sex Differences in the Temporal Recovery of Neuromuscular Function Following Resistance Training in Resistance Trained Men and Women 18 to 35 Years.*
Frontiers in Physiology, 9, 1480.
DOI [10.3389/fphys.2018.01480](https://doi.org/10.3389/fphys.2018.01480)

**Ce que j'en retiens :** après un squat lourd (5 × 5 à 80 % + une série à l'échec), la performance
baisse de +4 h à +72 h. Dans cette étude, les **femmes** ont eu une baisse plus grande et plus longue
(saut à +24 h : −10 % chez les hommes, −20 % chez les femmes).
⚠️ **Désaccord :** d'autres travaux trouvent l'inverse (les femmes récupèrent plus vite, par exemple
Judge & Burke 2010 au développé couché — je n'ai pu lire que le résumé). **L'appli ne fait donc
aucune différence selon le sexe.**

---

## 2. Tous les muscles ne récupèrent pas à la même vitesse

### Chen T. C., Lin K. Y., Chen H. L., Lin M. J., Nosaka K. (2011)
*Comparison in eccentric exercise-induced muscle damage among four limb muscles.*
European Journal of Applied Physiology, 111(2), 211–223.
DOI [10.1007/s00421-010-1648-7](https://doi.org/10.1007/s00421-010-1648-7)

**Ce que j'en retiens :** après un exercice excentrique maximal (personnes non entraînées),
les muscles des **bras** subissent plus de dommages que ceux des jambes, et les **ischios**
(fléchisseurs du genou) plus que les quadriceps.
⚠️ Ce sont des exercices excentriques extrêmes, pas une séance de musculation classique : je
m'en sers seulement pour ne pas donner aux ischios moins de temps qu'aux quadriceps.

### Lievens E., Klass M., Bex T., Derave W. (2020)
*Muscle fiber typology substantially influences time to recover from high-intensity exercise.*
Journal of Applied Physiology, 128(3), 648–659.
DOI [10.1152/japplphysiol.00636.2019](https://doi.org/10.1152/japplphysiol.00636.2019)

**Ce que j'en retiens :** les personnes avec plus de fibres « lentes » récupèrent leur force
beaucoup plus vite (20 min) que celles avec plus de fibres « rapides » (pas récupéré à 5 h).
→ Dans l'appli ⚠️ ESTIMATION : les muscles réputés riches en fibres lentes (mollets — surtout le
soléaire —, abdos, avant-bras) reçoivent un temps plus court (36 h). Aucune étude ne donne
directement ces durées.

---

## 3. Ce qui rend une série plus ou moins fatigante

### Vieira J. G. et al. (2022) — méta-analyse
*Effects of Resistance Training to Muscle Failure on Acute Fatigue: A Systematic Review and Meta-Analysis.*
Sports Medicine, 52(5), 1103–1125.
DOI [10.1007/s40279-021-01602-x](https://doi.org/10.1007/s40279-021-01602-x) · PubMed [34881412](https://pubmed.ncbi.nlm.nih.gov/34881412/)

**Ce que j'en retiens :** aller à l'échec produit plus de fatigue immédiate que s'arrêter avant.
→ Facteur « proximité de l'échec » (RIR) dans le calcul.

### Zourdos M. C. et al. (2016)
*Novel Resistance Training-Specific Rating of Perceived Exertion Scale Measuring Repetitions in Reserve.*
Journal of Strength and Conditioning Research, 30(1), 267–275.
DOI [10.1519/JSC.0000000000001049](https://doi.org/10.1519/JSC.0000000000001049) · PubMed [26049792](https://pubmed.ncbi.nlm.nih.gov/26049792/)

**Ce que j'en retiens :** l'échelle RPE basée sur les « répétitions en réserve » : RPE 10 = 0 rep
en réserve (échec), RPE 9 = 1, RPE 8 = 2… On estime moins bien son RIR quand on est loin de
l'échec ou quand les séries sont longues.
→ Conversion RPE → RIR = 10 − RPE dans l'appli.

### Refalo M. C., Helms E. R., Trexler E. T., Hamilton D. L., Fyfe J. J. (2023) — méta-analyse
*Influence of Resistance Training Proximity-to-Failure on Skeletal Muscle Hypertrophy.*
Sports Medicine, 53(3), 649–665.
DOI [10.1007/s40279-022-01784-y](https://doi.org/10.1007/s40279-022-01784-y)

**Ce que j'en retiens :** s'approcher de l'échec n'apporte qu'un petit avantage pour le muscle,
et la relation n'est pas linéaire. Utile pour le coach : pas besoin d'aller à l'échec à chaque série.

### Rendements décroissants des séries (⚠️ ESTIMATION)
Aucune étude trouvée ne chiffre « la 8ᵉ série fatigue X % de moins que la 1ʳᵉ ».
Les études sur le volume (Schoenfeld 2017, ci-dessous) montrent un bénéfice qui augmente puis
plafonne. L'appli applique donc une baisse douce : la k-ième série d'un muscle dans la séance
compte `1 / (1 + 0,1 × (k − 1))` (la 6ᵉ série compte ~67 % de la 1ʳᵉ).

---

## 4. Exercices très excentriques ou en étirement

### Nosaka K., Sakamoto K. (2001)
*Effect of elbow joint angle on the magnitude of muscle damage to the elbow flexors.*
Medicine & Science in Sports & Exercise, 33(1), 22–29.
PubMed [11194107](https://pubmed.ncbi.nlm.nih.gov/11194107/)

**Ce que j'en retiens :** travailler les biceps en position allongée (muscle étiré) crée plus de
dommages et de courbatures qu'en position raccourcie.

### Hyldahl R. D., Chen T. C., Nosaka K. (2017)
*Mechanisms and Mediators of the Skeletal Muscle Repeated Bout Effect.*
Exercise and Sport Sciences Reviews, 45(1), 24–33.
DOI [10.1249/JES.0000000000000095](https://doi.org/10.1249/JES.0000000000000095)

**Ce que j'en retiens :** après une première séance « choc », les suivantes du même type font
beaucoup moins de dommages (effet de la séance répétée). C'est une raison pour laquelle un
pratiquant habitué récupère plus vite.

→ Dans l'appli ⚠️ ESTIMATION : les exercices qui étirent fortement le muscle sous charge
(soulevé roumain, jambes tendues, good morning, nordic curl, écartés, pull-over, curl incliné,
extensions au-dessus de la tête, squat bulgare, fentes) allongent la récupération de **20 %**.
Le chiffre 20 % n'est pas tiré d'une étude : l'effet existe mais sa taille varie beaucoup.

---

## 5. Ce qui change d'une personne à l'autre

### Niveau d'entraînement — Newton M. J. et al. (2008)
*Comparison of responses to strenuous eccentric exercise of the elbow flexors between resistance-trained and untrained men.*
Journal of Strength and Conditioning Research, 22(2), 597–607.
DOI [10.1519/JSC.0b013e3181660003](https://doi.org/10.1519/JSC.0b013e3181660003)

**Ce que j'en retiens :** les pratiquants entraînés ont retrouvé leur force en 3 jours ;
les non-entraînés étaient encore ~40 % plus bas.
→ ⚠️ ESTIMATION : débutant ×1,25, intermédiaire ×1,0, confirmé ×0,9 sur le temps de récupération.

### Âge — Fell J., Williams A. (2008)
*The effect of aging on skeletal-muscle recovery from exercise: possible implications for aging athletes.*
Journal of Aging and Physical Activity, 16(1), 97–115.
DOI [10.1123/japa.16.1.97](https://doi.org/10.1123/japa.16.1.97) · PubMed [18268815](https://pubmed.ncbi.nlm.nih.gov/18268815/)

**Ce que j'en retiens :** une récupération plus lente avec l'âge est plausible, mais les preuves
sont mélangées (le niveau d'entraînement et le mode de vie brouillent les résultats).
→ ⚠️ ESTIMATION prudente : +10 % après 40 ans, +20 % après 55 ans.

### Sommeil — Knowles O. E. et al. (2018)
*Inadequate sleep and muscle strength: Implications for resistance training.*
Journal of Science and Medicine in Sport, 21(9), 959–968.
DOI [10.1016/j.jsams.2018.01.012](https://doi.org/10.1016/j.jsams.2018.01.012) · PubMed [29422383](https://pubmed.ncbi.nlm.nih.gov/29422383/)

**Ce que j'en retiens :** le manque de sommeil réduit la force sur les mouvements poly-articulaires.
→ L'appli ne connaît pas ton sommeil : c'est pour ça que le petit questionnaire
« Courbatures ? » sert à corriger l'estimation.

### Sèche (déficit calorique) — Murphy C., Koehler K. (2022) — méta-analyse
*Energy deficiency impairs resistance training gains in lean mass but not strength: A meta-analysis and meta-regression.*
Scandinavian Journal of Medicine & Science in Sports, 32(1), 125–137.
DOI [10.1111/sms.14075](https://doi.org/10.1111/sms.14075) · PubMed [34623696](https://pubmed.ncbi.nlm.nih.gov/34623696/)

**Ce que j'en retiens :** un déficit d'environ 500 kcal/jour freine la prise de muscle (pas la force).
Rien de direct sur la vitesse de récupération.
→ ⚠️ ESTIMATION : +10 % de temps de récupération quand ton objectif est « perte de poids ».

---

## 6. Fréquence et volume (utilisé par le coach)

- **Schoenfeld B. J., Ogborn D., Krieger J. W. (2016)** — *Effects of Resistance Training Frequency on Measures of Muscle Hypertrophy: A Systematic Review and Meta-Analysis.* Sports Medicine, 46(11), 1689–1697. DOI [10.1007/s40279-016-0543-8](https://doi.org/10.1007/s40279-016-0543-8). → Travailler un muscle au moins 2 fois par semaine semble préférable à 1 fois.
- **Schoenfeld B. J., Ogborn D., Krieger J. W. (2017)** — *Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis.* Journal of Sports Sciences, 35(11), 1073–1082. DOI [10.1080/02640414.2016.1210197](https://doi.org/10.1080/02640414.2016.1210197). → Plus de séries par semaine = un peu plus de muscle, avec un repère d'environ 10 séries ou plus.
- **Damas F. et al. (2016)** — *Resistance training-induced changes in integrated myofibrillar protein synthesis are related to hypertrophy only after attenuation of muscle damage.* The Journal of Physiology, 594(18), 5209–5222. PubMed [27219125](https://pubmed.ncbi.nlm.nih.gov/27219125/). → Les dommages sont surtout importants au début d'un programme, puis diminuent.

---

## 7. Le modèle de l'appli, en résumé

1. **Chaque série de travail cochée** (pas les échauffements) ajoute de la fatigue :
   - muscle principal : 100 % de l'apport ; muscles secondaires : 50 % (⚠️ ESTIMATION) ;
   - apport de base : 12 points pour une série « classique » (⚠️ ESTIMATION, calibrée pour que
     ~12 séries dures d'un même muscle donnent ~90 %) ;
   - × facteur **RIR** (RPE noté, sinon estimé à partir de tes performances précédentes) ;
   - × facteur **charge** (légère et poussée à l'échec : ×1,1 ; très lourde > 85 % du max : ×0,9) ;
   - × **rendements décroissants** selon le rang de la série pour ce muscle dans la séance.
2. **L'heure de chaque série** est enregistrée quand tu la coches : la séance en cours compte déjà.
3. **Baisse progressive** (exponentielle) avec le temps réel écoulé : rapide au début, plus lente
   ensuite. Aucune remise à zéro à minuit. Les séances s'additionnent, plafond 100 %.
4. **Muscle « prêt »** quand il passe sous 20 %. Le temps pour passer de 100 % à 20 % est le
   « temps de récupération » du muscle (36 à 72 h), ajusté par : exercice en étirement,
   niveau, âge, sèche, et ton ressenti (questionnaire courbatures).
5. **Questionnaire du lendemain** « Courbatures ? Aucune / Légères / Fortes » : ajuste petit à
   petit le rythme de récupération de chaque muscle (de ×0,75 à ×1,35).
