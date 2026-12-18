// deck.js — the Four Skies suits, every card in the game, and deck building.
// A suit is told apart by colour AND shape, never by text alone:
//   Sun  = amber disc with rays      Leaf = green leaf
//   Wave = teal double wave          Moon = indigo crescent
//   Prism = rainbow diamond (wild: resonates with any suit)

export const SUITS = {
  sun:   { id: 'sun',   name: 'Sun',   glyph: '☀', color: '#d97706', deep: '#92400e', paper: '#fff3d6', edge: '#f5b83d' },
  leaf:  { id: 'leaf',  name: 'Leaf',  glyph: '❧', color: '#15803d', deep: '#14532d', paper: '#e4f6df', edge: '#4cc38a' },
  wave:  { id: 'wave',  name: 'Wave',  glyph: '≋', color: '#0e7490', deep: '#164e63', paper: '#dcf4fb', edge: '#38b6d3' },
  moon:  { id: 'moon',  name: 'Moon',  glyph: '☾', color: '#5b54c7', deep: '#312e81', paper: '#e6e4ff', edge: '#8b84e8' },
  prism: { id: 'prism', name: 'Prism', glyph: '◆', color: '#c2410c', deep: '#7c2d12', paper: '#ffe9dc', edge: '#fb923c' },
};

// Sky Chain order: playing the next suit in this ring refunds 1 energy.
export const SKY_CYCLE = ['sun', 'leaf', 'wave', 'moon'];

export function nextSuitInCycle(suit) {
  const i = SKY_CYCLE.indexOf(suit);
  return i < 0 ? null : SKY_CYCLE[(i + 1) % SKY_CYCLE.length];
}

export const CARD_TYPES = {
  strike: { label: 'STRIKE', verb: 'Deal',        icon: '🗡' },
  guard:  { label: 'GUARD',  verb: 'Gain',        icon: '⛨' },
  bloom:  { label: 'BLOOM',  verb: 'Restore',     icon: '✿' },
  draw:   { label: 'DRAW',   verb: 'Draw',        icon: '▣' },
  surge:  { label: 'SURGE',  verb: 'Gain',        icon: '⚡' },
  hex:    { label: 'HEX',    verb: 'Deal',        icon: '☄' },
};

// One named card per suit and kind, so every card on the table is a person
// with a name, not a number with a colour. [name, cost, power]
const CARD_TABLE = {
  sun: {
    strike: ['Solar Lance', 2, 7], jab: ['Dawn Jab', 1, 4],
    guard: ['Dawn Aegis', 1, 6], bloom: ['Sunfruit Feast', 2, 7],
    draw: ['Sunbeam Insight', 1, 2], hex: ['Sunburn Hex', 2, 4],
  },
  leaf: {
    strike: ['Bramble Volley', 2, 7], jab: ['Thorn Flick', 1, 4],
    guard: ['Canopy Wall', 1, 7], bloom: ['Orchard Bloom', 2, 8],
    draw: ['Seedling Ideas', 1, 2], surge: ['Photosurge', 0, 2],
  },
  wave: {
    strike: ['Tidal Slam', 3, 10], jab: ['Splash Jab', 1, 4],
    guard: ['Foam Bulwark', 1, 6], bloom: ['Spring Tide', 2, 6],
    draw: ['Undertow', 1, 2], hex: ['Riptide Hex', 2, 4],
  },
  moon: {
    strike: ['Eclipse Edge', 3, 10], jab: ['Moonlit Jab', 1, 4],
    guard: ['Veil of Night', 2, 9], bloom: ['Dream Draught', 2, 7],
    surge: ['Starlight Surge', 0, 2], hex: ['Nightmare Hex', 2, 5],
  },
};

let nextCardUid = 1;

export function makeCard(suit, kind, powerBonus = 0) {
  const [name, cost, power] = CARD_TABLE[suit][kind];
  const type = kind === 'jab' ? 'strike' : kind;
  return {
    uid: nextCardUid++, suit, type, name, cost,
    power: power + (type === 'draw' || type === 'surge' ? 0 : powerBonus),
  };
}

export function makePrismCard() {
  return { uid: nextCardUid++, suit: 'prism', type: 'strike', name: 'Prism Ray', cost: 2, power: 6 };
}

export function cardRuleText(card) {
  switch (card.type) {
    case 'strike': return `Deal ${card.power} damage`;
    case 'guard':  return `Gain ${card.power} shield`;
    case 'bloom':  return `Restore ${card.power} life`;
    case 'draw':   return `Draw ${card.power} cards`;
    case 'surge':  return `Gain ${card.power} energy`;
    case 'hex':    return `Deal ${card.power}, weaken −3`;
    default: return '';
  }
}

// The player's 28-card deck: every suit brings a jab, a heavy strike, a
// guard and two tricks, plus two wild Prism Rays for Resonance lines.
export function buildPlayerDeck() {
  const deck = [];
  for (const suit of SKY_CYCLE) {
    deck.push(makeCard(suit, 'jab'), makeCard(suit, 'jab'));
    deck.push(makeCard(suit, 'strike'));
    deck.push(makeCard(suit, 'guard'));
    for (const kind of Object.keys(CARD_TABLE[suit])) {
      if (kind === 'bloom' || kind === 'draw' || kind === 'hex' || kind === 'surge') {
        deck.push(makeCard(suit, kind));
      }
    }
  }
  deck.push(makePrismCard(), makePrismCard());
  return shuffle(deck);
}

// A rival deck leans on its home suit and scales with the ladder rung:
// later duelists hit harder and carry more heavy strikes.
export function buildRivalDeck(rival) {
  const deck = [];
  const bonus = rival.powerBonus;
  for (const suit of SKY_CYCLE) {
    deck.push(makeCard(suit, 'jab', bonus));
    deck.push(makeCard(suit, 'guard', bonus));
    if (suit === rival.homeSuit) {
      deck.push(makeCard(suit, 'strike', bonus), makeCard(suit, 'strike', bonus));
      deck.push(makeCard(suit, 'jab', bonus));
    } else {
      deck.push(makeCard(suit, 'strike', bonus));
    }
    for (const kind of Object.keys(CARD_TABLE[suit])) {
      if (kind === 'bloom' || kind === 'draw' || kind === 'hex' || kind === 'surge') {
        deck.push(makeCard(suit, kind, bonus));
      }
    }
  }
  if (rival.rung >= 3) deck.push(makePrismCard());
  if (rival.rung >= 5) deck.push(makePrismCard());
  return shuffle(deck);
}

export function shuffle(cards) {
  const out = [...cards];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
