/**
 * evaluator.js
 * Texas Hold'em hand evaluator — finds the best 5-card hand
 * from any 5–7 cards and returns a rank name + comparable score.
 */

export const RANK_ORDER = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];

/** Numeric rank value (0 = '2', 12 = 'A') */
export const rv = (r) => RANK_ORDER.indexOf(r);

/** All k-sized combinations from arr */
export function getCombinations(arr, k) {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  return [
    ...getCombinations(rest, k - 1).map((c) => [first, ...c]),
    ...getCombinations(rest, k),
  ];
}

/**
 * Evaluate a 5-card hand.
 * Returns { score: number[], name: string, cards: Card[] }
 * Higher score = better hand. Compare lexicographically.
 */
export function evaluateFiveCard(cards) {
  const ranks = cards.map((c) => rv(c.r)).sort((a, b) => b - a);
  const suits = cards.map((c) => c.s);
  const isFlush = suits.every((s) => s === suits[0]);

  const rankCounts = {};
  ranks.forEach((r) => (rankCounts[r] = (rankCounts[r] || 0) + 1));
  const counts = Object.values(rankCounts).sort((a, b) => b - a);
  const uniqueRanks = Object.keys(rankCounts)
    .map(Number)
    .sort((a, b) => b - a);

  // Straight detection (including A-2-3-4-5 wheel)
  let isStraight = false;
  let straightHigh = ranks[0];
  if (uniqueRanks.length === 5) {
    if (uniqueRanks[0] - uniqueRanks[4] === 4) {
      isStraight = true;
    } else if (JSON.stringify(uniqueRanks) === JSON.stringify([12, 3, 2, 1, 0])) {
      isStraight = true;
      straightHigh = 3; // Five-high straight
    }
  }

  let score, name;

  if (isFlush && isStraight && straightHigh === 12) {
    score = [9];
    name = 'Royal Flush';
  } else if (isFlush && isStraight) {
    score = [8, straightHigh];
    name = 'Straight Flush';
  } else if (counts[0] === 4) {
    const quad = uniqueRanks.find((r) => rankCounts[r] === 4);
    const kicker = uniqueRanks.find((r) => rankCounts[r] === 1);
    score = [7, quad, kicker];
    name = 'Four of a Kind';
  } else if (counts[0] === 3 && counts[1] === 2) {
    const trips = uniqueRanks.find((r) => rankCounts[r] === 3);
    const pair = uniqueRanks.find((r) => rankCounts[r] === 2);
    score = [6, trips, pair];
    name = 'Full House';
  } else if (isFlush) {
    score = [5, ...uniqueRanks];
    name = 'Flush';
  } else if (isStraight) {
    score = [4, straightHigh];
    name = 'Straight';
  } else if (counts[0] === 3) {
    const trips = uniqueRanks.find((r) => rankCounts[r] === 3);
    const kickers = uniqueRanks.filter((r) => rankCounts[r] === 1);
    score = [3, trips, ...kickers];
    name = 'Three of a Kind';
  } else if (counts[0] === 2 && counts[1] === 2) {
    const pairs = uniqueRanks.filter((r) => rankCounts[r] === 2).sort((a, b) => b - a);
    const kicker = uniqueRanks.find((r) => rankCounts[r] === 1);
    score = [2, ...pairs, kicker];
    name = 'Two Pair';
  } else if (counts[0] === 2) {
    const pair = uniqueRanks.find((r) => rankCounts[r] === 2);
    const kickers = uniqueRanks.filter((r) => rankCounts[r] === 1);
    score = [1, pair, ...kickers];
    name = 'One Pair';
  } else {
    score = [0, ...uniqueRanks];
    name = 'High Card';
  }

  return { score, name, cards };
}

/** Compare two score arrays lexicographically. Returns >0, 0, or <0. */
export function compareScore(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** Find the best 5-card hand from hole cards + community cards */
export function bestHand(holeCards, communityCards) {
  const all = [...holeCards, ...communityCards];
  const combos = getCombinations(all, 5);
  let best = null;
  for (const combo of combos) {
    const ev = evaluateFiveCard(combo);
    if (!best || compareScore(ev.score, best.score) > 0) best = ev;
  }
  return best;
}

/**
 * Given the full player list and community cards,
 * returns an array of winner objects: { player, handName, best }
 * (multiple entries = split pot)
 */
export function determineWinners(players, communityCards) {
  const active = players.filter((p) => !p.folded);

  if (active.length === 1) {
    return [{ player: active[0], handName: 'Last standing', best: null }];
  }

  const evals = active.map((p) => ({
    player: p,
    best: bestHand(p.cards, communityCards),
  }));

  let topScore = evals[0].best.score;
  evals.forEach((e) => {
    if (compareScore(e.best.score, topScore) > 0) topScore = e.best.score;
  });

  return evals
    .filter((e) => compareScore(e.best.score, topScore) === 0)
    .map((e) => ({ player: e.player, handName: e.best.name, best: e.best }));
}
