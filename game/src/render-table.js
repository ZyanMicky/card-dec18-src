// render-table.js — draws the whole table from battle state: ladder strip,
// fighter plates with life/shield, both open hands, piles, energy gems,
// intent chip, chain meter and the duel log. Pure view; rules stay in
// battle.js and clicks are wired by input.js through callbacks.

import { buildCardElement, lifeHearts } from './cards-art.js';
import { canPlay, resonatesWith } from './battle.js';
import { intentLabel, plannedIntent } from './ai-opponent.js';
import { ladderStars } from './ladder.js';
import { SUITS } from './deck.js';

const $ = (id) => document.getElementById(id);

export function renderLadderStrip(state, clearedRungs) {
  const stars = ladderStars(clearedRungs, state.rung);
  $('ladder-strip').innerHTML =
    `<span class="ladder-title">☀ SUNFALL LADDER</span>` +
    stars.map((s) => `<span class="ladder-rung ${s.state}">${
      s.state === 'cleared' ? '★' : s.state === 'current' ? '▶' : '☆'} ${s.rung}. ${s.name}</span>`).join('<span class="ladder-arrow">›</span>') +
    `<span class="score-badge">SCORE ${state.score.toLocaleString()}</span>` +
    (state.streak > 0 ? `<span class="streak-badge">🔥 streak ${state.streak}</span>` : '');
}

function fighterPlateHtml(state, duelist, isPlayer) {
  const pct = Math.max(0, Math.round((duelist.life / duelist.maxLife) * 100));
  const suit = isPlayer ? null : SUITS[state.rival.homeSuit];
  return `
    <div class="plate-face" ${suit ? `style="background:${suit.paper};border-color:${suit.edge}"` : ''}>${duelist.face}</div>
    <div class="plate-main">
      <div class="plate-name">${isPlayer ? 'YOU — Sky Duelist' : `${duelist.name}`}
        ${suit ? `<span class="plate-suit" style="color:${suit.color}">${suit.glyph} ${suit.name} house</span>` : ''}
      </div>
      <div class="life-bar"><div class="life-fill ${pct <= 30 ? 'life-low' : ''}" style="width:${pct}%"></div>
        <span class="life-numbers">♥ ${duelist.life} / ${duelist.maxLife}</span></div>
      <div class="plate-badges">
        <span class="hearts">${lifeHearts(duelist.life, duelist.maxLife)}</span>
        ${duelist.shield > 0 ? `<span class="badge badge-shield">⛨ SHIELD ${duelist.shield}</span>` : ''}
        ${duelist.weak > 0 ? `<span class="badge badge-weak">☄ WEAKENED −${duelist.weak}</span>` : ''}
        <span class="badge badge-energy">⚡ ${duelist.energy} energy</span>
      </div>
    </div>`;
}

function pileCountsHtml(duelist) {
  return `<div class="pile"><div class="pile-card pile-deck">☀</div><span>Deck<br><b>${duelist.deck.length}</b></span></div>
          <div class="pile"><div class="pile-card pile-discard">✦</div><span>Discard<br><b>${duelist.discard.length}</b></span></div>`;
}

export function renderBattle(state, clearedRungs, handlers) {
  renderLadderStrip(state, clearedRungs);
  $('rival-plate').innerHTML = fighterPlateHtml(state, state.foe, false);
  $('player-plate').innerHTML = fighterPlateHtml(state, state.player, true);
  $('rival-piles').innerHTML = pileCountsHtml(state.foe);
  $('player-piles').innerHTML = pileCountsHtml(state.player);

  // Rival's hand is face-up: open-hand duelling is the whole game.
  const rivalHand = $('rival-hand');
  rivalHand.innerHTML = '';
  state.foe.hand.forEach((card) => {
    rivalHand.appendChild(buildCardElement(card, { small: true }));
  });
  if (state.foe.hand.length === 0) rivalHand.innerHTML = '<div class="empty-hand">— empty hand —</div>';

  const playerHand = $('player-hand');
  playerHand.innerHTML = '';
  const myTurn = state.phase === 'player';
  state.player.hand.forEach((card, i) => {
    const playable = myTurn && canPlay(state, state.player, card);
    playerHand.appendChild(buildCardElement(card, {
      playable,
      dimmed: myTurn && !playable,
      resonating: myTurn && playable && resonatesWith(state, card),
      keyHint: i + 1,
      onClick: handlers.onCardClick,
    }));
  });
  if (state.player.hand.length === 0) playerHand.innerHTML = '<div class="empty-hand">— no cards: end your turn to draw —</div>';

  $('intent-chip').textContent = state.phase === 'player'
    ? intentLabel(plannedIntent(state)) : '⚔ Rival is playing…';
  $('intent-chip').classList.toggle('intent-danger',
    state.phase === 'player' && plannedIntent(state)?.type === 'strike');

  $('turn-banner').textContent = state.phase === 'over' ? 'DUEL OVER'
    : state.phase === 'player' ? `ROUND ${state.turn} — YOUR TURN` : `${state.foe.name.toUpperCase()} PLAYS…`;
  $('turn-banner').className = state.phase === 'player' ? 'banner-player' : 'banner-rival';

  const chain = state.chainCount;
  $('chain-meter').innerHTML = state.cardsPlayedThisTurn === 0
    ? 'Chain same-suit cards for <b>✦ RESONANCE +3</b> · Sun→Leaf→Wave→Moon refunds ⚡'
    : `Chain ×${chain} ${'✦'.repeat(Math.min(chain, 6))} — next ${state.lastSuitThisTurn ? SUITS[state.lastSuitThisTurn].name : ''} card resonates +3`;

  $('energy-gems').innerHTML =
    `<span class="energy-label">ENERGY</span>` +
    Array.from({ length: state.player.maxEnergy }, (_, i) =>
      `<span class="gem ${i < state.player.energy ? 'gem-full' : 'gem-empty'}">◆</span>`).join('') +
    `<span class="energy-count">${state.player.energy}/${state.player.maxEnergy}</span>`;

  $('log-list').innerHTML = state.log.slice(0, 9).map((line) => `<li>${line}</li>`).join('');
  $('btn-end-turn').disabled = !myTurn;
  $('hint-line').textContent = myTurn
    ? 'Click a glowing card (or press 1–7) · Space = end turn · H = help'
    : 'Watch the rival — its hand and intent are face-up.';
}

// ---- floating combat text & particles over the arena ----
export function floatText(text, kind, side) {
  const layer = $('fx-layer');
  const el = document.createElement('div');
  el.className = `float-text float-${kind}`;
  el.textContent = text;
  el.style.left = `${38 + Math.random() * 24}%`;
  el.style.top = side === 'rival' ? '6%' : '58%';
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1400);
}

export function burstParticles(suitId, side, count = 16) {
  const layer = $('fx-layer');
  const suit = SUITS[suitId];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.textContent = suit.glyph;
    p.style.color = suit.color;
    p.style.left = `${42 + Math.random() * 16}%`;
    p.style.top = side === 'rival' ? '14%' : '66%';
    p.style.setProperty('--dx', `${(Math.random() - 0.5) * 260}px`);
    p.style.setProperty('--dy', `${(Math.random() - 0.7) * 200}px`);
    p.style.fontSize = `${14 + Math.random() * 18}px`;
    layer.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
}

export function shakeZone(side) {
  const zone = $(side === 'rival' ? 'rival-zone' : 'player-zone');
  zone.classList.remove('shake');
  void zone.offsetWidth;
  zone.classList.add('shake');
  setTimeout(() => zone.classList.remove('shake'), 450);
}

export function showToast(text) {
  const toast = $('toast');
  toast.textContent = text;
  toast.classList.remove('hidden');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.add('hidden'), 2200);
}
