// input.js — keyboard map for the duel. Mouse clicks are wired where the
// cards are built; every key here mirrors a visible button or card hint.

export function bindKeyboard(actions) {
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '7') {
      actions.playCardAtIndex(Number(key) - 1);
    } else if (key === ' ' || key === 'enter') {
      event.preventDefault();
      actions.primary();
    } else if (key === 'h' || key === '?') {
      actions.toggleHelp();
    } else if (key === 'p' || key === 'escape') {
      actions.togglePause();
    } else if (key === 'm') {
      actions.toggleMute();
    } else if (key === 'r') {
      actions.restart();
    }
  });
}

export const KEY_HELP = [
  ['1 – 7', 'Play that card from your hand'],
  ['Space / Enter', 'End turn (or confirm on menus)'],
  ['H', 'How to play'],
  ['P / Esc', 'Pause'],
  ['M', 'Mute sound'],
  ['R', 'Restart this duel'],
  ['Mouse', 'Click any glowing card to play it'],
];
