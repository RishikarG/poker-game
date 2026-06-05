/**
 * game.js
 * Core game state, deck management, betting logic, and AI.
 */

import { bestHand, determineWinners } from './evaluator.js';

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
export const RED_SUITS = new Set(['♥', '♦']);

export const PLAYER_NAMES = ['You', 'Alex', 'Sam', 'Morgan', 'Jordan', 'Casey', 'Taylor'];

export const PHASES = ['Pre-Flop', 'Flop', 'Turn', 'River', 'Showdown'];

export const SEAT_POSITIONS = [
  { top: '82%', left: '50%' },
  { top: '70%', left: '12%' },
  { top: '35%', left: '5%' },
  { top: '10%', left: '25%' },
  { top: '10%', left: '75%' },
  { top: '35%', left: '95%' },
  { top: '70%', left: '88%' },
];

/** Shuffle and return a fresh 52-card deck */
export function makeDeck() {
  const deck = [];
  for (const s of SUITS) for (const r of RANKS) deck.push({ r, s });
  return deck.sort(() => Math.random() - 0.5);
}

/** Create 7 fresh player objects */
export function initPlayers() {
  return PLAYER_NAMES.map((name, i) => ({
    name,
    chips: 1000,
    bet: 0,
    folded: false,
    cards: [],
    isHuman: i === 0,
    handRank: '',
  }));
}

/**
 * Master game state object.
 * phase: -1 = idle, 0–3 = betting rounds, 4 = showdown
 */
export function createInitialState() {
  return {
    phase: -1,
    deck: [],
    community: [],
    players: [],
    pot: 0,
    currentPlayer: 0,
    dealerIdx: 0,
    currentBet: 0,
    log: [],
    winners: [],
  };
}

/** Deal a new hand, post blinds, return updated state */
export function dealNewHand(prevState) {
  const state = createInitialState();
  state.dealerIdx = (prevState.dealerIdx + 1) % 7;
  state.deck = makeDeck();
  state.players = initPlayers();

  // Preserve chip counts from previous hand
  if (prevState.players.length) {
    prevState.players.forEach((prev, i) => {
      state.players[i].chips = Math.max(prev.chips, 0) || 1000;
    });
  }

  // Draw 5 community cards (held face-down until revealed per phase)
  state.community = state.deck.splice(0, 5);

  // Deal 2 hole cards each
  state.players.forEach((p) => {
    p.cards = [state.deck.shift(), state.deck.shift()];
  });

  // Post blinds
  const sbIdx = (state.dealerIdx + 1) % 7;
  const bbIdx = (state.dealerIdx + 2) % 7;
  state.players[sbIdx].bet = 5;
  state.players[sbIdx].chips -= 5;
  state.players[bbIdx].bet = 10;
  state.players[bbIdx].chips -= 10;
  state.pot = 15;
  state.currentBet = 10;
  state.currentPlayer = (bbIdx + 1) % 7;
  state.phase = 0;

  state.log.push(`<span>New hand.</span> Dealer: <em>${state.players[state.dealerIdx].name}</em>`);
  state.log.push(`Blinds — SB $5 (<em>${state.players[sbIdx].name}</em>), BB $10 (<em>${state.players[bbIdx].name}</em>)`);

  return state;
}

/** Apply a player action and return the next state */
export function applyAction(state, type) {
  // Deep-clone to avoid mutation
  state = JSON.parse(JSON.stringify(state));
  const p = state.players[state.currentPlayer];
  const toCall = Math.max(0, state.currentBet - p.bet);

  switch (type) {
    case 'fold':
      p.folded = true;
      state.log.unshift(`<em>${p.name}</em> folds.`);
      break;
    case 'check':
      state.log.unshift(`<em>${p.name}</em> checks.`);
      break;
    case 'call': {
      const amt = Math.min(toCall, p.chips);
      p.chips -= amt; p.bet += amt; state.pot += amt;
      state.log.unshift(`<em>${p.name}</em> calls <em>$${amt}</em>.`);
      break;
    }
    case 'allin': {
      const amt = p.chips;
      state.pot += amt; p.bet += amt; p.chips = 0;
      if (p.bet > state.currentBet) state.currentBet = p.bet;
      state.log.unshift(`<em>${p.name}</em> goes <em>all in $${amt}</em>!`);
      break;
    }
    default:
      if (type.startsWith('raise:')) {
        const raiseAmt = parseInt(type.split(':')[1], 10);
        const diff = raiseAmt - p.bet;
        if (diff > 0 && diff <= p.chips) {
          p.chips -= diff; state.pot += diff; p.bet = raiseAmt;
          state.currentBet = raiseAmt;
          state.log.unshift(`<em>${p.name}</em> raises to <em>$${raiseAmt}</em>.`);
        }
      }
  }

  return advanceTurn(state);
}

/** Move to the next player or phase */
export function advanceTurn(state) {
  const active = state.players.filter((p) => !p.folded);

  // Only one player left — skip to showdown
  if (active.length <= 1) return advancePhase(state);

  // Check if all active players have matched the current bet
  const allEven = active.every((p) => p.bet === state.currentBet || p.chips === 0);

  // Find next non-folded player
  let next = (state.currentPlayer + 1) % 7;
  let laps = 0;
  while (state.players[next].folded && laps < 7) { next = (next + 1) % 7; laps++; }

  // If round is complete, advance phase
  if (allEven) {
    // Verify we've gone around at least once past the last raiser
    const allActed = state.players.every(
      (p) => p.folded || p.bet === state.currentBet || p.chips === 0
    );
    if (allActed) return advancePhase(state);
  }

  state.currentPlayer = next;
  return state;
}

/** Move to the next betting phase or showdown */
export function advancePhase(state) {
  state.players.forEach((p) => (p.bet = 0));
  state.currentBet = 0;
  state.phase += 1;

  if (state.phase <= 4) {
    state.log.unshift(`<span>— ${PHASES[Math.min(state.phase, 4)]} —</span>`);
  }

  if (state.phase >= 4) {
    return runShowdown(state);
  }

  // Find first active player after dealer
  let start = (state.dealerIdx + 1) % 7;
  while (state.players[start].folded) start = (start + 1) % 7;
  state.currentPlayer = start;

  return state;
}

/** Evaluate all hands, determine winners, award pot */
export function runShowdown(state) {
  state.phase = 4;
  const community = state.community;

  state.winners = determineWinners(state.players, community);

  // Annotate hand ranks on all active players
  state.players
    .filter((p) => !p.folded)
    .forEach((p) => {
      p.handRank = bestHand(p.cards, community).name;
    });

  // Award pot (split if tie)
  const share = Math.floor(state.pot / state.winners.length);
  state.winners.forEach((w) => {
    state.players.find((p) => p.name === w.player.name).chips += share;
  });

  const winNames = state.winners.map((w) => `<em>${w.player.name}</em>`).join(' & ');
  state.log.unshift(`${winNames} wins <em>$${state.pot}</em> — ${state.winners[0].handName}`);

  state.players
    .filter((p) => !p.folded && !state.winners.some((w) => w.player.name === p.name))
    .forEach((p) => state.log.unshift(`<em>${p.name}</em> shows ${p.handRank}`));

  return state;
}

/** Simple AI decision for a CPU player */
export function aiDecide(state) {
  const p = state.players[state.currentPlayer];
  const toCall = Math.max(0, state.currentBet - p.bet);
  const r = Math.random();

  if (toCall === 0) {
    if (r < 0.65) return applyAction(state, 'check');
    // Occasionally bet small
    const betAmt = Math.min(20, p.chips);
    return applyAction(state, `raise:${p.bet + betAmt}`);
  } else if (r < 0.28) {
    return applyAction(state, 'fold');
  } else {
    return applyAction(state, 'call');
  }
}
