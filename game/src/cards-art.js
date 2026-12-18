// cards-art.js — how a card looks: big cost gem, giant power number,
// a suit emblem drawn as its own shape (sun disc, leaf, waves, crescent,
// prism diamond) and a one-line rule. Legible at thumbnail size by design.

import { SUITS, CARD_TYPES, cardRuleText } from './deck.js';

// Inline SVG emblems: shape first, colour second, so suits read even
// for colour-blind players and in a shrunken screenshot.
export function suitEmblemSvg(suitId, size = 54) {
  const suit = SUITS[suitId];
  const c = suit.color;
  const shapes = {
    sun: `<circle cx="30" cy="30" r="13" fill="${c}"/>
      ${Array.from({ length: 8 }, (_, i) => {
        const a = (i * Math.PI) / 4;
        const x1 = 30 + Math.cos(a) * 17, y1 = 30 + Math.sin(a) * 17;
        const x2 = 30 + Math.cos(a) * 26, y2 = 30 + Math.sin(a) * 26;
        return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
      }).join('')}`,
    leaf: `<path d="M46 12 C26 14 14 28 14 46 C32 46 46 32 46 12 Z" fill="${c}"/>
      <path d="M16 46 C24 34 34 24 44 15" stroke="#ffffff" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    wave: `<path d="M6 24 q8 -10 16 0 t16 0 t16 0" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M6 40 q8 -10 16 0 t16 0 t16 0" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.55"/>`,
    moon: `<path d="M40 8 A24 24 0 1 0 40 52 A19 19 0 1 1 40 8 Z" fill="${c}"/>
      <circle cx="44" cy="18" r="3.4" fill="${c}"/><circle cx="50" cy="34" r="2.4" fill="${c}"/>`,
    prism: `<path d="M30 6 L50 30 L30 54 L10 30 Z" fill="${c}"/>
      <path d="M30 6 L38 30 L30 54 L22 30 Z" fill="#ffffff" opacity="0.45"/>`,
  };
  return `<svg class="suit-emblem" width="${size}" height="${size}" viewBox="0 0 60 60" aria-hidden="true">${shapes[suitId] || shapes.sun}</svg>`;
}

// Build one card element. `opts`: { small, playable, resonating, keyHint,
// onClick, faceDown } — the rival's open hand uses the small variant.
export function buildCardElement(card, opts = {}) {
  const suit = SUITS[card.suit];
  const el = document.createElement('div');
  el.className = 'card' + (opts.small ? ' card-small' : '')
    + (opts.playable ? ' playable' : '') + (opts.resonating ? ' resonating' : '')
    + (opts.dimmed ? ' dimmed' : '');
  el.style.setProperty('--suit', suit.color);
  el.style.setProperty('--suit-deep', suit.deep);
  el.style.setProperty('--suit-paper', suit.paper);
  el.style.setProperty('--suit-edge', suit.edge);
  el.dataset.uid = card.uid;
  el.title = `${card.name} — ${cardRuleText(card)} (cost ${card.cost})`;

  const type = CARD_TYPES[card.type];
  el.innerHTML = `
    <div class="card-cost" title="Energy cost">${card.cost}</div>
    ${opts.keyHint ? `<div class="card-key">${opts.keyHint}</div>` : ''}
    <div class="card-name">${card.name}</div>
    <div class="card-art">${suitEmblemSvg(card.suit, opts.small ? 34 : 58)}
      <div class="card-power">${card.power}</div>
    </div>
    <div class="card-type">${type.icon} ${type.label} · ${suit.name.toUpperCase()}</div>
    <div class="card-text">${cardRuleText(card)}</div>
    ${opts.resonating ? '<div class="card-resonance">✦ RESONANCE +3</div>' : ''}`;
  if (opts.onClick) {
    el.classList.add('clickable');
    el.addEventListener('click', () => opts.onClick(card, el));
  }
  return el;
}

// The four suit showcase cards fanned on the title screen.
export function buildTitleFan(container) {
  const showcase = [
    { uid: -1, suit: 'sun', type: 'strike', name: 'Solar Lance', cost: 2, power: 7 },
    { uid: -2, suit: 'leaf', type: 'bloom', name: 'Orchard Bloom', cost: 2, power: 8 },
    { uid: -3, suit: 'wave', type: 'guard', name: 'Foam Bulwark', cost: 1, power: 6 },
    { uid: -4, suit: 'moon', type: 'hex', name: 'Nightmare Hex', cost: 2, power: 5 },
    { uid: -5, suit: 'prism', type: 'strike', name: 'Prism Ray', cost: 2, power: 6 },
  ];
  container.innerHTML = '';
  showcase.forEach((card, i) => {
    const el = buildCardElement(card, {});
    el.style.transform = `rotate(${(i - 2) * 7}deg) translateY(${Math.abs(i - 2) * 10}px)`;
    el.style.zIndex = String(10 - Math.abs(i - 2));
    container.appendChild(el);
  });
}

export function lifeHearts(life, maxLife) {
  const full = Math.max(0, Math.round((life / maxLife) * 10));
  return '♥'.repeat(full) + '♡'.repeat(10 - full);
}
