// Calculs statistiques purs (sans accès à la page), utilisés par la fenêtre de détail

export const mean = arr => arr.reduce((s, v) => s + v, 0) / arr.length;

// Valeurs d'une colonne mensuelle alignées sur la liste de mois (null si le mois manque ou si la valeur est sous `min`)
export const align = (months, rows, column, min = -Infinity) => {
  const byMonth = new Map(rows.map(r => [r.annee_mois, r[column]]));
  return months.map(m => {
    const v = byMonth.get(m) ?? null;
    return v != null && v >= min ? v : null;
  });
};

// Évolution en % de la moyenne des `window` derniers mois par rapport aux `window` précédents.
// null s'il y a moins de `minPoints` valeurs sur l'une des deux périodes.
export function trendPercent(values, window = 12, minPoints = 3) {
  const last = values.slice(-window).filter(v => v != null);
  const prev = values.slice(-2 * window, -window).filter(v => v != null);
  return last.length >= minPoints && prev.length >= minPoints ? (mean(last) / mean(prev) - 1) * 100 : null;
}

// Somme des `n` dernières valeurs (null compté pour 0)
export const sumLast = (values, n) => values.slice(-n).reduce((s, v) => s + (v ?? 0), 0);

// Écart en % de `price` par rapport à `reference` (null si l'un des deux manque)
export const vsPercent = (price, reference) => (price != null && reference ? (price / reference - 1) * 100 : null);
