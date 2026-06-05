/**
 * renderer.js
 * All DOM rendering for the poker table.
 * Reads from game state — never modifies it.
 */

import { RED_SUITS, SEAT_POSITIONS, PHASES } from './game.js';

// ── Card HTML ────────────────────────────────────────────────────────────────

export function cardHTML(card, faceDown = false, highlight = false) {
  if (!card || faceDown) return `<div class="card face-down"></div>`;
  const color = RED_SUITS.has(card.s) ? 'red' : 'black';
  const winClass = highlight ? ' winner-card' : '';
  return `<div class="card ${color}${winClass}">${card.r}${card.s}</div>`;
}

// ── Phase tracker ────────────────────────────────────────────────────────────

export function renderPhase(state) {
  const dots = document.querySelectorAll('.phase-dot');
  dots.forEach((dot, i) => {
    dot.className = 'phase-dot';
    if (i < state.phase) dot.classList.add('done');
    else if (i === state.phase) dot.classList.add('current');
  });
}

// ── Community cards ──────────────────────────────────────────────────────────

export function renderCommunity(state) {
  const el = document.getElementById('communityCards');
  const counts = [0, 3, 4, 5, 5];
  const show = state.phase >= 0 ? (counts[state.phase] || 0) : 0;

  let html = '';
  for (let i = 0; i < 5; i++) {
    if (i < show && state.community[i]) {
      html += cardHTML(state.community[i]);
    } else {
      html += `<div class="card placeholder"></div>`;
    }
  }
  el.innerHTML = html;

  document.getElementById('stageLabel').textContent =
    state.phase >= 0 ? PHASES[Math.min(state.phase, 4)] : 'Waiting to deal';
  document.getElementById('potDisplay').textContent = '$' + state.pot;
}

// ── Player seats ─────────────────────────────────────────────────────────────

export function renderSeats(state) {
  const table = document.getElementById('feltTable');
  document.querySelectorAll('.seat').forEach((s) => s.remove());

  state.players.forEach((p, i) => {
    const pos = SEAT_POSITIONS[i];
    const seat = document.createElement('div');
    seat.className = 'seat';
    seat.style.cssText = `top:${pos.top};left:${pos.left};transform:translate(-50%,-50%)`;

    const isWinner = state.winners.some((w) => w.player.name === p.name);
    const isActive = state.currentPlayer === i && state.phase >= 0 && state.phase < 4;

    let boxClass = 'player-box';
    if (isActive) boxClass += ' active';
    if (p.folded) boxClass += ' folded';
    if (isWinner) boxClass += ' winner';

    const dealerMark =
      i === state.dealerIdx ? `<div class="dealer-btn" title="Dealer">D</div>` : '';
    const betText = p.bet > 0 ? `<div class="player-bet">Bet: $${p.bet}</div>` : '';
    const rankText =
      p.handRank && state.phase >= 4
        ? `<div class="player-hand-rank">${p.handRank}</div>`
        : '';

    const showCards = state.phase === 4 || p.isHuman;
    const holeHTML = p.cards.length
      ? `<div class="hole-cards">${p.cards.map((c) => cardHTML(c, !showCards)).join('')}</div>`
      : '';

    seat.innerHTML = `
      <div class="${boxClass}">
        ${dealerMark}
        <div class="player-name">${p.name}</div>
        <div class="player-chips">$${p.chips}</div>
        ${betText}
        ${rankText}
      </div>
      ${holeHTML}
    `;
    table.appendChild(seat);
  });
}

// ── Winner banner ────────────────────────────────────────────────────────────

export function renderWinnerBanner(state) {
  const banner = document.getElementById('winnerBanner');
  if (!state.winners.length || state.phase < 4) {
    banner.classList.remove('show');
    return;
  }
  banner.classList.add('show');
  const names = state.winners.map((w) => w.player.name).join(' & ');
  document.getElementById('winnerName').textContent = `🏆 ${names} wins $${state.pot}`;
  document.getElementById('winnerDetail').textContent =
    state.winners[0].handName + (state.winners.length > 1 ? ' (split pot)' : '');
}

// ── Action buttons ───────────────────────────────────────────────────────────

export function renderActions(state, onAction) {
  const title = document.getElementById('actionTitle');
  const btns = document.getElementById('actionButtons');
  const raiseRow = document.getElementById('raiseRow');

  if (state.phase < 0 || state.phase >= 4) {
    title.textContent = state.phase === 4 ? 'Showdown complete' : 'Ready to play';
    btns.innerHTML = `<button class="action-btn btn-deal" id="dealBtn">Deal New Hand</button>`;
    document.getElementById('dealBtn').addEventListener('click', () => onAction('deal'));
    raiseRow.style.display = 'none';
    return;
  }

  const p = state.players[state.currentPlayer];
  title.textContent = `Your turn — ${p.name}`;
  const toCall = Math.max(0, state.currentBet - p.bet);
  const canCheck = toCall === 0;

  btns.innerHTML = `
    <button class="action-btn btn-fold" id="btn-fold">Fold</button>
    <button class="action-btn ${canCheck ? 'btn-check' : 'btn-call'}" id="btn-checkcall">
      ${canCheck ? 'Check' : `Call $${toCall}`}
    </button>
    <button class="action-btn btn-raise" id="btn-raise">Raise</button>
    <button class="action-btn btn-allin" id="btn-allin">All In</button>
  `;

  document.getElementById('btn-fold').addEventListener('click', () => onAction('fold'));
  document.getElementById('btn-checkcall').addEventListener('click', () =>
    onAction(canCheck ? 'check' : 'call')
  );
  document.getElementById('btn-raise').addEventListener('click', () => {
    const amt = parseInt(document.getElementById('raiseSlider').value, 10);
    onAction(`raise:${amt}`);
  });
  document.getElementById('btn-allin').addEventListener('click', () => onAction('allin'));

  // Raise slider
  const slider = document.getElementById('raiseSlider');
  const minRaise = Math.max(20, state.currentBet * 2);
  slider.min = minRaise;
  slider.max = Math.max(minRaise, p.chips);
  slider.value = minRaise;
  document.getElementById('raiseDisplay').textContent = '$' + minRaise;
  raiseRow.style.display = 'flex';
}

// ── Log ──────────────────────────────────────────────────────────────────────

export function renderLog(state) {
  const el = document.getElementById('logArea');
  el.innerHTML = state.log
    .slice(0, 30)
    .map((l) => `<div class="log-entry">${l}</div>`)
    .join('');
}

// ── Full render pass ─────────────────────────────────────────────────────────

export function render(state, onAction) {
  renderPhase(state);
  renderCommunity(state);
  renderSeats(state);
  renderWinnerBanner(state);
  renderActions(state, onAction);
  renderLog(state);
}
