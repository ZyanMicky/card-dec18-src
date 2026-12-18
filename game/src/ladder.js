// ladder.js — the five duelists of the Sunfall ladder, easiest first.
// Each rung raises life, card power and how sharply the AI reads the table.

export const LADDER = [
  {
    rung: 1, name: 'Pippa the Kite-Mender', shortName: 'Pippa',
    homeSuit: 'leaf', life: 18, powerBonus: -1, wits: 1,
    face: '🪁', title: 'Kite-Mender of the Low Fields',
    taunt: 'Mind the string, friend — my kites bite!',
    beaten: 'Oh! My best kite… a fair duel, sky-friend.',
  },
  {
    rung: 2, name: 'Bramble Bard', shortName: 'Bramble',
    homeSuit: 'leaf', life: 23, powerBonus: 0, wits: 2,
    face: '🎻', title: 'Bard of the Thorny Ballads',
    taunt: 'I shall compose your defeat in four verses.',
    beaten: 'A better refrain than mine. Encore, champion!',
  },
  {
    rung: 3, name: 'Captain Lumen', shortName: 'Lumen',
    homeSuit: 'sun', life: 27, powerBonus: 0, wits: 3,
    face: '🧭', title: 'Captain of the Dawn Patrol',
    taunt: 'The sun rises on my victory. Stand aside.',
    beaten: 'The dawn… belongs to you today, duelist.',
  },
  {
    rung: 4, name: 'Madame Tide', shortName: 'Tide',
    homeSuit: 'wave', life: 31, powerBonus: 1, wits: 4,
    face: '🐚', title: 'Oracle of the Returning Tide',
    taunt: 'The tide has already shown me your last card.',
    beaten: 'The tide turns… and carries you onward.',
  },
  {
    rung: 5, name: 'The Gilded Storm', shortName: 'Storm',
    homeSuit: 'moon', life: 36, powerBonus: 1, wits: 5,
    face: '⛈', title: 'Champion of the Four Skies',
    taunt: 'Four skies kneel. You will be the fifth.',
    beaten: 'The storm breaks. The skies are yours, champion.',
  },
];

export function rivalAtRung(rung) {
  return LADDER[Math.min(Math.max(rung, 1), LADDER.length) - 1];
}

export function ladderStars(clearedRungs, currentRung) {
  return LADDER.map((r) => ({
    rung: r.rung, name: r.shortName,
    state: r.rung <= clearedRungs ? 'cleared' : r.rung === currentRung ? 'current' : 'locked',
  }));
}
