// Rang d'une commune dans le classement de son département (sans accès à la page, donc testable)
import { MIN_RANKING_SALES } from './config.js';

export const TOP = 5;

// Position d'une commune dans le classement du département (même règle que showRanking : au moins MIN_RANKING_SALES ventes)
// Renvoie null si la commune est inconnue, sinon { eligible, sales, total, fromTop, fromBottom, top, inTop: 'high' | 'low' | null }
export function rankOf(items, code) {
  const me = items.find(it => it.code === code);
  if (!me) return null;
  const sales = me.sales ?? 0;
  if (sales < MIN_RANKING_SALES) return { eligible: false, sales };
  const eligible = items.filter(it => (it.sales ?? 0) >= MIN_RANKING_SALES);
  const fromTop = 1 + eligible.filter(it => it.price > me.price).length;
  const fromBottom = 1 + eligible.filter(it => it.price < me.price).length;
  let inTop = null;
  if (fromTop <= TOP) inTop = 'high';
  else if (fromBottom <= TOP) inTop = 'low';
  return { eligible: true, sales, total: eligible.length, fromTop, fromBottom, top: TOP, inTop };
}
