// battle.js — duel state and rules: turns, energy, Resonance, Sky Chain,
// shield, weaken, damage, score. Rendering and AI live in their own files;
// this module only moves numbers and reports what happened as events.

import { buildPlayerDeck, buildRivalDeck, nextSuitInCycle, shuffle } from './deck.js';
import { rivalAtRung } from './ladder.js';

export const PLAYER_MAX_LIFE = 32;
export const HAND_LIMIT = 7;
export const RESONANCE_BONUS = 3;

export function newDuelist(name, face, life, deck) {
  return {
    name, face, life, maxLife: life, shield: 0, weak: 0,
    hand: [], deck, discard: [], energy: 0, maxEnergy: 0,
  };
}

export function createBattle(rung, carriedScore, streak) {
  const rival = rivalAtRung(rung);
  const state = {
    rung, rival, turn: 1, phase: 'player', // player | rival | over
    player: newDuelist('You', '🌞', PLAYER_MAX_LIFE, buildPlayerDeck()),
    foe: newDuelist(rival.name, rival.face, rival.life, buildRivalDeck(rival)),
    lastSuitThisTurn: null, chainCount: 0, cardsPlayedThisTurn: 0,
    score: carriedScore, streak, log: [], winner: null,
    stats: { damageDealt: 0, shieldGained: 0, healed: 0, bestChain: 0, resonances: 0 },
  };
  drawCards(state, state.player, 5);
  drawCards(state, state.foe, 5);
  beginTurn(state, state.player);
  logEvent(state, `⚔ Duel ${rung}: ${rival.name} — “${rival.taunt}”`);
  return state;
}

export function logEvent(state, text) {
  state.log.unshift(text);
  if (state.log.length > 30) state.log.pop();
}

export function drawCards(state, duelist, count) {
  let drawn = 0;
  for (let i = 0; i < count; i++) {
    if (duelist.hand.length >= HAND_LIMIT) break;
    if (duelist.deck.length === 0) {
      if (duelist.discard.length === 0) break;
      duelist.deck = shuffle(duelist.discard);
      duelist.discard = [];
      logEvent(state, `↻ ${duelist.name} reshuffles the discard pile.`);
    }
    duelist.hand.push(duelist.deck.pop());
    drawn++;
  }
  return drawn;
}

// Energy grows by one each round (3, 4, 5 … capped at 8), shield fades,
// and the duelist draws two cards so hands stay full of decisions.
// The very first turn of the duel draws none extra.
export function beginTurn(state, duelist) {
  duelist.shield = 0;
  duelist.maxEnergy = Math.min(2 + state.turn, 8);
  duelist.energy = duelist.maxEnergy;
  state.lastSuitThisTurn = null;
  state.chainCount = 0;
  state.cardsPlayedThisTurn = 0;
  if (state.turn > 1) drawCards(state, duelist, 2);
}

export function energyForTurn(turn) {
  return Math.min(2 + turn, 8);
}

// Would this card resonate if played right now? Same suit as the previous
// card this turn, with Prism wild on either side.
export function resonatesWith(state, card) {
  const last = state.lastSuitThisTurn;
  if (!last) return false;
  return card.suit === 'prism' || last === 'prism' || card.suit === last;
}

export function followsSkyChain(state, card) {
  if (!state.lastSuitThisTurn || card.suit === 'prism') return false;
  return nextSuitInCycle(state.lastSuitThisTurn) === card.suit;
}

export function effectivePower(state, card) {
  let power = card.power;
  if (resonatesWith(state, card) && card.type !== 'draw' && card.type !== 'surge') {
    power += RESONANCE_BONUS;
  }
  return power;
}

export function canPlay(state, duelist, card) {
  return state.phase !== 'over' && card.cost <= duelist.energy;
}

// Play one card for `actor` against `target`. Returns an event describing
// the outcome so the renderer can animate numbers, particles and sound.
export function playCard(state, actor, target, card) {
  const index = actor.hand.indexOf(card);
  if (index < 0 || !canPlay(state, actor, card)) return null;
  actor.hand.splice(index, 1);
  actor.discard.push(card);
  actor.energy -= card.cost;

  const resonance = resonatesWith(state, card);
  const skyChain = followsSkyChain(state, card);
  let power = effectivePower(state, card);
  const event = {
    actor, target, card, resonance, skyChain, power,
    damage: 0, blocked: 0, healed: 0, shielded: 0, drew: 0, energyGained: 0,
  };

  if (card.type === 'strike' || card.type === 'hex') {
    let hit = power;
    if (actor.weak > 0) { hit = Math.max(0, hit - actor.weak); actor.weak = 0; }
    event.blocked = Math.min(target.shield, hit);
    target.shield -= event.blocked;
    event.damage = hit - event.blocked;
    target.life = Math.max(0, target.life - event.damage);
    if (card.type === 'hex') target.weak = 3;
    if (actor === state.player) state.stats.damageDealt += event.damage;
  } else if (card.type === 'guard') {
    actor.shield += power;
    event.shielded = power;
    if (actor === state.player) state.stats.shieldGained += power;
  } else if (card.type === 'bloom') {
    event.healed = Math.min(power, actor.maxLife - actor.life);
    actor.life += event.healed;
    if (actor === state.player) state.stats.healed += event.healed;
  } else if (card.type === 'draw') {
    event.drew = drawCards(state, actor, power);
  } else if (card.type === 'surge') {
    actor.energy += power;
    event.energyGained = power;
  }

  if (skyChain) { actor.energy += 1; event.energyGained += 1; }
  if (resonance) {
    state.chainCount++;
    if (actor === state.player) {
      state.stats.resonances++;
      state.stats.bestChain = Math.max(state.stats.bestChain, state.chainCount);
    }
  } else {
    state.chainCount = 1;
  }
  state.lastSuitThisTurn = card.suit;
  state.cardsPlayedThisTurn++;

  if (actor === state.player) {
    state.score += event.damage * 10 + event.shielded * 3 + event.healed * 5
      + (resonance ? 25 : 0) + (skyChain ? 15 : 0);
  }
  logEvent(state, describePlay(state, event));
  checkForWinner(state);
  return event;
}

function describePlay(state, event) {
  const who = event.actor === state.player ? 'You play' : `${state.rival.shortName} plays`;
  const tags = [event.resonance ? '✦RESONANCE' : '', event.skyChain ? '↻SKY CHAIN +1⚡' : '']
    .filter(Boolean).join(' ');
  let effect = '';
  if (event.damage || event.blocked) {
    effect = `→ ${event.damage} damage${event.blocked ? ` (${event.blocked} blocked)` : ''}`;
  } else if (event.shielded) effect = `→ +${event.shielded} shield`;
  else if (event.healed) effect = `→ +${event.healed} life`;
  else if (event.drew) effect = `→ drew ${event.drew}`;
  else if (event.energyGained) effect = `→ +${event.energyGained} energy`;
  return `${who} ${event.card.name} ${effect} ${tags}`.trim();
}

export function endPlayerTurn(state) {
  if (state.phase !== 'player') return;
  state.phase = 'rival';
  beginTurn(state, state.foe);
  logEvent(state, `— ${state.rival.shortName}'s turn (energy ${state.foe.energy}) —`);
}

export function endRivalTurn(state) {
  if (state.phase !== 'rival') return;
  state.turn++;
  state.phase = 'player';
  beginTurn(state, state.player);
  logEvent(state, `— Round ${state.turn}: your turn (energy ${state.player.energy}) —`);
}

export function checkForWinner(state) {
  if (state.phase === 'over') return state.winner;
  if (state.foe.life <= 0) {
    state.winner = 'player';
    state.phase = 'over';
    state.score += 300 + state.player.life * 10 + state.rung * 100;
    logEvent(state, `🏆 ${state.foe.name} is defeated!`);
  } else if (state.player.life <= 0) {
    state.winner = 'foe';
    state.phase = 'over';
    logEvent(state, `🌙 You fall to ${state.foe.name}.`);
  }
  return state.winner;
}

// The biggest single hit sitting in a hand — what a smart rival guards against.
export function biggestThreatInHand(hand) {
  let best = 0;
  for (const card of hand) {
    if (card.type === 'strike' || card.type === 'hex') best = Math.max(best, card.power);
  }
  return best;
}
