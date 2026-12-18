// main.js — Sunfall Duel game flow: title → ladder duels → win/loss
// overlays. Owns the campaign (rung, score, streak), runs the rival's
// animated turn, and turns battle events into sound, numbers and particles.

import { createBattle, playCard, endPlayerTurn, endRivalTurn, canPlay } from './battle.js';
import { chooseRivalCard } from './ai-opponent.js';
import { renderBattle, floatText, burstParticles, shakeZone, showToast } from './render-table.js';
import { buildTitleFan } from './cards-art.js';
import { LADDER } from './ladder.js';
import { sfx, toggleMute, isMuted } from './sound.js';
import { bindKeyboard, KEY_HELP } from './input.js';

const $ = (id) => document.getElementById(id);
const campaign = { rung: 1, cleared: 0, score: 0, streak: 0, bestScore: 0 };
let state = null;
let overlayMode = null; // null | help | pause | win | loss | champion
let rivalTimer = null;
let paused = false;

try { campaign.bestScore = Number(localStorage.getItem('sunfall-best') || 0); } catch { /* private mode */ }

function saveBest() {
  if (campaign.score > campaign.bestScore) {
    campaign.bestScore = campaign.score;
    try { localStorage.setItem('sunfall-best', String(campaign.bestScore)); } catch { /* ignore */ }
  }
}

// ---------- screens ----------
function showScreen(name) {
  $('screen-title').classList.toggle('hidden', name !== 'title');
  $('screen-battle').classList.toggle('hidden', name !== 'battle');
}

function renderTitle() {
  buildTitleFan($('title-fan'));
  $('ladder-preview').innerHTML = '<h2>🏆 The Sunfall Ladder</h2>' + LADDER.map((r) =>
    `<div class="ladder-row"><span class="ladder-face">${r.face}</span>
     <span><b>${r.rung}. ${r.name}</b><br><small>${r.title} · ♥ ${r.life}</small></span></div>`).join('');
  $('title-best').textContent = campaign.bestScore > 0
    ? `Best campaign score so far: ${campaign.bestScore.toLocaleString()}`
    : 'Beat all five duelists to take the Four Skies.';
}

function startCampaign() {
  campaign.rung = 1; campaign.cleared = 0; campaign.score = 0; campaign.streak = 0;
  startDuel();
}

function startDuel() {
  clearTimeout(rivalTimer);
  paused = false;
  hideOverlay();
  state = createBattle(campaign.rung, campaign.score, campaign.streak);
  showScreen('battle');
  render();
  showToast(`⚔ Duel ${campaign.rung} of 5 — ${state.rival.name} (♥ ${state.rival.life})`);
  sfx.draw();
}

function render() {
  if (state) renderBattle(state, campaign.cleared, { onCardClick: onPlayerCard });
}

// ---------- playing cards ----------
function announceEvent(event) {
  const targetSide = event.target === state.foe ? 'rival' : 'player';
  const actorSide = event.actor === state.player ? 'player' : 'rival';
  sfx.playCard(event.card.suit);
  if (event.resonance) {
    sfx.resonance(state.chainCount);
    floatText(`✦ RESONANCE +3`, 'resonance', actorSide);
  }
  if (event.skyChain) floatText('↻ SKY CHAIN +1⚡', 'chain', actorSide);
  if (event.damage > 0) {
    sfx.hit(event.damage >= 8);
    floatText(`−${event.damage} ♥`, 'damage', targetSide);
    burstParticles(event.card.suit, targetSide, event.damage >= 8 ? 22 : 13);
    shakeZone(targetSide);
  }
  if (event.blocked > 0) {
    sfx.blocked();
    floatText(`⛨ blocked ${event.blocked}`, 'blocked', targetSide);
  }
  if (event.shielded > 0) { sfx.shield(); floatText(`+${event.shielded} ⛨`, 'shield', actorSide); }
  if (event.healed > 0) { sfx.heal(); floatText(`+${event.healed} ♥`, 'heal', actorSide); burstParticles('leaf', actorSide, 10); }
  if (event.drew > 0) { sfx.draw(); floatText(`drew ${event.drew} cards`, 'draw', actorSide); }
  if (event.energyGained > 0 && event.card.type === 'surge') { sfx.surge(); floatText(`+${event.energyGained} ⚡`, 'chain', actorSide); }
  if (event.card.type === 'hex') sfx.hex();
}

function onPlayerCard(card) {
  if (!state || state.phase !== 'player' || overlayMode || paused) return;
  if (!canPlay(state, state.player, card)) {
    sfx.denied();
    showToast(`Not enough energy for ${card.name} (cost ${card.cost}, you have ${state.player.energy})`);
    return;
  }
  const event = playCard(state, state.player, state.foe, card);
  campaign.score = state.score;
  announceEvent(event);
  render();
  if (state.phase === 'over') finishDuel();
}

function onEndTurn() {
  if (!state || state.phase !== 'player' || overlayMode || paused) return;
  sfx.endTurn();
  endPlayerTurn(state);
  render();
  rivalTimer = setTimeout(rivalStep, 750);
}

function rivalStep() {
  if (!state || state.phase !== 'rival' || paused) return;
  const card = chooseRivalCard(state);
  if (!card) {
    endRivalTurn(state);
    render();
    sfx.draw();
    return;
  }
  const event = playCard(state, state.foe, state.player, card);
  announceEvent(event);
  render();
  if (state.phase === 'over') { finishDuel(); return; }
  rivalTimer = setTimeout(rivalStep, 900);
}

// ---------- duel end ----------
function finishDuel() {
  clearTimeout(rivalTimer);
  campaign.score = state.score;
  saveBest();
  const won = state.winner === 'player';
  if (won) {
    campaign.cleared = Math.max(campaign.cleared, campaign.rung);
    campaign.streak++;
    sfx.win();
    burstParticles('sun', 'rival', 30);
    setTimeout(() => showWinOverlay(), 650);
  } else {
    campaign.streak = 0;
    sfx.lose();
    setTimeout(() => showLossOverlay(), 650);
  }
  render();
}

function statsHtml() {
  const s = state.stats;
  return `<div class="stat-grid">
    <div><b>${state.score.toLocaleString()}</b><span>campaign score</span></div>
    <div><b>${s.damageDealt}</b><span>damage dealt</span></div>
    <div><b>${s.resonances}</b><span>resonances ✦</span></div>
    <div><b>×${Math.max(s.bestChain, 1)}</b><span>best chain</span></div>
    <div><b>${state.turn}</b><span>rounds</span></div>
    <div><b>${campaign.bestScore.toLocaleString()}</b><span>best score</span></div>
  </div>`;
}

function showWinOverlay() {
  const lastRung = campaign.rung >= LADDER.length;
  overlayMode = lastRung ? 'champion' : 'win';
  $('overlay-card').innerHTML = `
    <div class="overlay-emblem emblem-win">🏆</div>
    <h2 class="overlay-title win-title">${lastRung ? 'CHAMPION OF THE FOUR SKIES!' : 'VICTORY!'}</h2>
    <p class="overlay-sub">${state.rival.face} ${state.rival.name} bows: “${state.rival.beaten}”</p>
    <p class="overlay-life">You stand at ♥ ${state.player.life} / ${state.player.maxLife} · Ladder ${campaign.cleared} / 5 cleared · 🔥 streak ${campaign.streak}</p>
    ${statsHtml()}
    <div class="overlay-buttons">
      ${lastRung
        ? '<button class="btn btn-big btn-coral" id="ov-again">▶ NEW CAMPAIGN</button>'
        : `<button class="btn btn-big btn-coral" id="ov-next">▶ NEXT: ${LADDER[campaign.rung].name.toUpperCase()}</button>`}
      <button class="btn btn-big btn-teal" id="ov-title">TITLE</button>
    </div>`;
  showOverlay();
  const next = $('ov-next');
  if (next) next.onclick = () => { campaign.rung++; sfx.click(); startDuel(); };
  const again = $('ov-again');
  if (again) again.onclick = () => { sfx.click(); startCampaign(); };
  $('ov-title').onclick = backToTitle;
}

function showLossOverlay() {
  overlayMode = 'loss';
  $('overlay-card').innerHTML = `
    <div class="overlay-emblem emblem-loss">☾</div>
    <h2 class="overlay-title loss-title">DEFEAT</h2>
    <p class="overlay-sub">${state.rival.face} ${state.rival.name} wins this duel at ♥ ${state.foe.life} / ${state.foe.maxLife}.</p>
    <p class="overlay-life">Tip: guard the INTENT card, heal before ♥ 10, and chain one suit for ✦ Resonance +3.</p>
    ${statsHtml()}
    <div class="overlay-buttons">
      <button class="btn btn-big btn-coral" id="ov-retry">↻ REMATCH ${state.rival.shortName.toUpperCase()}</button>
      <button class="btn btn-big btn-teal" id="ov-title">TITLE</button>
    </div>`;
  showOverlay();
  $('ov-retry').onclick = () => { sfx.click(); startDuel(); };
  $('ov-title').onclick = backToTitle;
}

function backToTitle() {
  sfx.click();
  hideOverlay();
  renderTitle();
  showScreen('title');
}

// ---------- help / pause ----------
function showHelp() {
  overlayMode = 'help';
  $('overlay-card').innerHTML = `
    <h2 class="overlay-title">HOW TO PLAY</h2>
    <div class="help-body">
      <p><b>Goal:</b> drop the rival to ♥ 0 before they drop you. Beat all <b>5 ladder duelists</b>.</p>
      <p><b>Open hands:</b> the rival's cards and <b>👁 INTENT</b> are face-up. Guard its big strike, strike before it heals.</p>
      <p><b>Energy ⚡</b> refills and grows each round (3 → 8) and you draw 2 cards a round. Cards cost the gem in their corner; the giant number is power.</p>
      <p><b>✦ Resonance:</b> play two cards of the same suit in a row — the second gains <b>+3 power</b>. Prism ◆ is wild.</p>
      <p><b>↻ Sky Chain:</b> Sun→Leaf→Wave→Moon in order refunds <b>1 energy</b>.</p>
      <p><b>⛨ Shield</b> absorbs damage, then fades at your next turn. <b>☄ Hex</b> weakens the next hit by 3.</p>
      <table class="key-table">${KEY_HELP.map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}</table>
    </div>
    <div class="overlay-buttons"><button class="btn btn-big btn-coral" id="ov-close">GOT IT ▶</button></div>`;
  showOverlay();
  $('ov-close').onclick = () => { sfx.click(); hideOverlay(); };
}

function showPause() {
  overlayMode = 'pause';
  paused = true;
  $('overlay-card').innerHTML = `
    <div class="overlay-emblem">❚❚</div>
    <h2 class="overlay-title">PAUSED</h2>
    <p class="overlay-sub">Duel ${campaign.rung} of 5 · Score ${campaign.score.toLocaleString()} · Round ${state ? state.turn : 1}</p>
    <div class="overlay-buttons">
      <button class="btn btn-big btn-coral" id="ov-resume">▶ RESUME</button>
      <button class="btn btn-big btn-teal" id="ov-restart">↻ RESTART DUEL</button>
      <button class="btn btn-big btn-teal" id="ov-title">TITLE</button>
    </div>`;
  showOverlay();
  $('ov-resume').onclick = resumeFromPause;
  $('ov-restart').onclick = () => { paused = false; startDuel(); };
  $('ov-title').onclick = () => { paused = false; backToTitle(); };
}

function resumeFromPause() {
  paused = false;
  hideOverlay();
  sfx.click();
  if (state && state.phase === 'rival') rivalTimer = setTimeout(rivalStep, 500);
}

function showOverlay() { $('overlay').classList.remove('hidden'); }
function hideOverlay() { $('overlay').classList.add('hidden'); overlayMode = null; }

// ---------- wiring ----------
$('btn-start').onclick = () => { sfx.click(); startCampaign(); };
$('btn-how').onclick = () => { sfx.click(); showHelp(); };
$('btn-end-turn').onclick = onEndTurn;
$('btn-help').onclick = () => { sfx.click(); showHelp(); };
$('btn-pause').onclick = () => { if (state) showPause(); };
$('btn-mute').onclick = () => {
  const nowMuted = toggleMute();
  $('btn-mute').textContent = nowMuted ? '✕ Muted (M)' : '♫ Sound (M)';
  if (!nowMuted) sfx.click();
};

bindKeyboard({
  playCardAtIndex(i) {
    if (!state || overlayMode) return;
    const card = state.player.hand[i];
    if (card) onPlayerCard(card);
  },
  primary() {
    if (overlayMode === 'win') { campaign.rung++; startDuel(); }
    else if (overlayMode === 'loss' || overlayMode === 'champion') startCampaignOrRetry();
    else if (overlayMode) hideOverlay();
    else if (state && !$('screen-battle').classList.contains('hidden')) onEndTurn();
    else startCampaign();
  },
  toggleHelp() { overlayMode === 'help' ? hideOverlay() : showHelp(); },
  togglePause() {
    if (overlayMode === 'pause') resumeFromPause();
    else if (state && !overlayMode) showPause();
  },
  toggleMute() { $('btn-mute').click(); },
  restart() { if (state && !overlayMode) startDuel(); },
});

function startCampaignOrRetry() {
  if (overlayMode === 'champion') startCampaign();
  else startDuel();
}

renderTitle();
showScreen('title');

// Small handle for automated playtests (read-only state peek).
window.__sunfall = { get state() { return state; }, campaign };
