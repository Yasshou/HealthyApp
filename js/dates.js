/* =====================================================================
   DATES LOCALES — l'unique endroit où l'appli calcule « aujourd'hui »
   et « cette semaine ».
   ---------------------------------------------------------------------
   Règles :
   - Toujours l'heure LOCALE du téléphone. Jamais toISOString() pour un
     jour : elle donne la date de Londres (UTC), donc la journée
     changerait à 1 h ou 2 h du matin en France.
   - Un jour = de 00:00:00 à 23:59:59,999.
   - Une semaine = du LUNDI 00:00:00 au DIMANCHE 23:59:59,999.
   - Les changements d'heure (dernier dimanche de mars et d'octobre)
     sont gérés en passant par setDate / setHours (jamais « + 24 h »).
   ===================================================================== */

const DateLocale = (() => {
  const z = (n) => String(n).padStart(2, '0');
  const enDate = (d) => (d instanceof Date ? new Date(d.getTime()) : new Date(d ?? Date.now()));

  /** Clé du jour « AAAA-MM-JJ » (heure locale) */
  const cleJour = (d = new Date()) => { const x = enDate(d); return `${x.getFullYear()}-${z(x.getMonth() + 1)}-${z(x.getDate())}`; };

  /** Date (à midi, pour éviter tout souci de changement d'heure) depuis une clé « AAAA-MM-JJ » */
  const depuisCle = (cle) => { const [a, m, j] = cle.split('-').map(Number); return new Date(a, m - 1, j, 12); };

  /** Début du jour (00:00:00,000) en millisecondes */
  const debutJour = (d = Date.now()) => { const x = enDate(d); x.setHours(0, 0, 0, 0); return x.getTime(); };

  /** Fin du jour (23:59:59,999) en millisecondes */
  const finJour = (d = Date.now()) => { const x = enDate(d); x.setHours(23, 59, 59, 999); return x.getTime(); };

  /** Prochain minuit (00:00:00 du lendemain) en millisecondes */
  const prochainMinuit = (d = Date.now()) => { const x = enDate(d); x.setHours(24, 0, 0, 0); return x.getTime(); };

  /** Décale une clé de jour de n jours : decalerJour('2026-03-31', 1) → '2026-04-01' */
  const decalerJour = (cle, n) => { const x = depuisCle(cle); x.setDate(x.getDate() + n); return cleJour(x); };

  /** Lundi 00:00:00 de la semaine de d, en millisecondes */
  const debutSemaine = (d = Date.now()) => { const x = enDate(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.getTime(); };

  /** Dimanche 23:59:59,999 de la semaine de d, en millisecondes */
  const finSemaine = (d = Date.now()) => { const x = new Date(debutSemaine(d)); x.setDate(x.getDate() + 6); x.setHours(23, 59, 59, 999); return x.getTime(); };

  /** Clé de la semaine = clé du lundi « AAAA-MM-JJ » */
  const cleSemaine = (d = Date.now()) => cleJour(debutSemaine(d));

  /** Numéro du jour dans la semaine : 1 = lundi … 7 = dimanche */
  const jourSemaine = (d = Date.now()) => ((enDate(d).getDay() + 6) % 7) + 1;

  return { cleJour, depuisCle, debutJour, finJour, prochainMinuit, decalerJour, debutSemaine, finSemaine, cleSemaine, jourSemaine };
})();

/** Date du jour au format AAAA-MM-JJ (heure locale) — raccourci utilisé partout */
function aujourdhui(d = new Date()) {
  return DateLocale.cleJour(d);
}
