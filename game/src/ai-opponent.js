// ai-opponent.js — the rival's brain. It scores every affordable card in
// context (lethal first, guard the player's visible big strike, heal when
// hurt, keep Resonance chains alive, save energy for next round's curve)
// and plays the best line it can afford. Higher ladder rungs read deeper:
// wits 1 plays almost greedily, wits 5 plans chains and counters properly.

import { biggestThreatInHand, effectivePower, resonatesWith } from './battle.js';

function scoreCard(state, card) {
  const foe = state.foe;
  const player = state.player;
  const power = effectivePower(state, card);
  const resonance = resonatesWith(state, card);
  const wits = state.rival.wits;
  let score = Math.random() * (6 - wits); // low rungs wobble, champions don't

  if (card.type === 'strike' || card.type === 'hex') {
    const throughShield = Math.max(0, power - player.shield);
    score += throughShield * 3 + power;
    if (throughShield >= player.life) score += 500;            // lethal: take it
    if (player.shield >= power && wits >= 3) score -= 14;       // don't feed a wall
    if (card.type === 'hex' && biggestThreatInHand(player.hand) >= 7) score += 8;
  } else if (card.type === 'guard') {
    const threat = biggestThreatInHand(player.hand);
    const missing = Math.max(0, threat - foe.shield);
    score += Math.min(power, missing) * (wits >= 3 ? 3.2 : 1.6);
    if (foe.life <= threat && missing > 0) score += 60;         // survival guard
    if (threat <= 4 && wits >= 4) score -= 10;                  // no need to turtle
  } else if (card.type === 'bloom') {
    const missing = foe.maxLife - foe.life;
    score += Math.min(power, missing) * (foe.life <= foe.maxLife * 0.45 ? 3.4 : 1.2);
    if (missing === 0) score -= 30;                             // never overheal
  } else if (card.type === 'draw') {
    score += foe.hand.length <= 3 ? 16 : 7;
  } else if (card.type === 'surge') {
    const pricey = foe.hand.some((c) => c !== card && c.cost > foe.energy);
    score += pricey ? 18 : 4;
  }

  if (resonance) score += 9;                                    // keep the chain singing
  // Holding a same-suit partner makes this card a chain starter.
  const partner = foe.hand.some((c) => c !== card && c.suit === card.suit && c.cost <= foe.energy - card.cost);
  if (partner && wits >= 2) score += 5;
  score -= card.cost * 0.6;                                     // mild thrift
  return score;
}

// The rival's planned first card, shown to the player as the intent chip
// so every counter is an informed decision, never a guess.
export function plannedIntent(state) {
  const affordable = state.foe.hand.filter((c) => c.cost <= nextTurnEnergy(state));
  if (affordable.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const card of affordable) {
    const s = scoreCard(state, card);
    if (s > bestScore) { bestScore = s; best = card; }
  }
  return best;
}

function nextTurnEnergy(state) {
  return Math.min(2 + state.turn + (state.phase === 'player' ? 0 : 1), 8);
}

// Pick the next card the rival actually plays this turn, or null to pass.
// It stops when nothing scores above the pass threshold, saving cards for
// a Resonance line next round instead of dumping its hand.
export function chooseRivalCard(state) {
  const foe = state.foe;
  let best = null;
  let bestScore = 2.5;
  for (const card of foe.hand) {
    if (card.cost > foe.energy) continue;
    const s = scoreCard(state, card);
    if (s > bestScore) { bestScore = s; best = card; }
  }
  return best;
}

export function intentLabel(card) {
  if (!card) return '💭 Rival is plotting…';
  const icons = { strike: '🗡 ATTACK', hex: '☄ HEX', guard: '⛨ GUARD', bloom: '✿ HEAL', draw: '▣ DRAW', surge: '⚡ SURGE' };
  return `👁 INTENT: ${icons[card.type]} ${card.power} · ${card.name}`;
}
