/**
 * main.js
 * App controller — wires together game logic, AI loop, and renderer.
 */

import { createInitialState, dealNewHand, applyAction, aiDecide } from './game.js';
import { render } from './renderer.js';

let state = createInitialState();
let aiTimeout = null;

/** Re-render and, if it's an AI's turn, schedule their action */
function update() {
  render(state, handleAction);

  const p = state.players[state.currentPlayer];
  if (state.phase >= 0 && state.phase < 4 && p && !p.isHuman && !p.folded) {
    clearTimeout(aiTimeout);
    aiTimeout = setTimeout(() => {
      state = aiDecide(state);
      update();
    }, 480);
  }
}

/** Handle all player + UI actions */
function handleAction(type) {
  if (type === 'deal') {
    clearTimeout(aiTimeout);
    state = dealNewHand(state);
    update();
    return;
  }

  // Only accept human actions when it's the human's turn
  const p = state.players[state.currentPlayer];
  if (!p || !p.isHuman) return;

  state = applyAction(state, type);
  update();
}

// Boot
update();
