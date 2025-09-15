// app.js - Tap Grid PWA with per-tap timer and progress bar (final)
const GRID_SIZE = 7, TILE_COUNT = GRID_SIZE * GRID_SIZE;
const IMAGE_DISPLAY_MS = 60000, PER_TAP_TIMEOUT_MS = 10000;
const STORAGE_KEY = 'tap_state';

let state = { currentTarget: 100, tapsCount: 0, lastResetMonth: null, inImagePhase: false, imagePhaseStartedAt: null, imageInterrupted: false, highlightedIndex: 0 };
let imageTimer = null, tapTimer = null, tapTimerStart = null, tapTimerDuration = null, tapRaf = null;
let imageOverlayEl, counterEl;

function nowMonth() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function saveState() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { } }
function loadState() { const raw = localStorage.getItem(STORAGE_KEY); if (raw) try { Object.assign(state, JSON.parse(raw)); } catch (e) { } const month = nowMonth(); if (state.lastResetMonth !== month) { state.currentTarget = 100; state.tapsCount = 0; state.lastResetMonth = month; state.inImagePhase = false; state.imageInterrupted = false; state.imagePhaseStartedAt = null; saveState(); } }

function createGrid() { const grid = document.getElementById('grid'); grid.innerHTML = ''; for (let i = 0; i < TILE_COUNT; i++) { const tile = document.createElement('div'); tile.className = 'tile'; tile.dataset.index = i; tile.setAttribute('role', 'button'); tile.setAttribute('tabindex', '0'); tile.addEventListener('click', () => onTileClick(i)); tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTileClick(i); } }); grid.appendChild(tile); } renderHighlight(); }

function renderHighlight() { const tiles = document.querySelectorAll('.tile'); tiles.forEach(t => t.classList.remove('highlight')); const el = tiles[state.highlightedIndex]; if (el) el.classList.add('highlight'); updateCounter(); }
function randomDifferentIndex(exclude) { let idx = Math.floor(Math.random() * TILE_COUNT); while (idx === exclude) idx = Math.floor(Math.random() * TILE_COUNT); return idx; }

function onTileClick(index) { if (index !== state.highlightedIndex) return; state.tapsCount += 1; state.highlightedIndex = randomDifferentIndex(state.highlightedIndex); saveState(); renderHighlight(); if (state.tapsCount >= 1) startTapTimer(PER_TAP_TIMEOUT_MS); if (state.tapsCount >= state.currentTarget) { clearTapTimer(); startImagePhase(); } }

function updateCounter() { counterEl.textContent = `${state.tapsCount} / ${state.currentTarget}`; }
function setProgressBar(p) { const bar = document.getElementById('tapTimerBar'); if (bar) bar.style.width = p + '%'; }

function startTapTimer(ms) { clearTapTimer(); tapTimerStart = Date.now(); tapTimerDuration = ms; tapTimer = setTimeout(() => { resetRunDueToTimeout(); }, ms); updateTapProgress(); }
function clearTapTimer() { if (tapTimer) { clearTimeout(tapTimer); tapTimer = null; } if (tapRaf) { cancelAnimationFrame(tapRaf); tapRaf = null; } tapTimerStart = null; tapTimerDuration = null; setProgressBar(0); }
function updateTapProgress() { if (!tapTimerStart || !tapTimerDuration) { setProgressBar(0); return; } const elapsed = Date.now() - tapTimerStart; const remaining = Math.max(0, tapTimerDuration - elapsed); const percent = (remaining / tapTimerDuration) * 100; setProgressBar(percent); if (remaining <= 0) return; tapRaf = requestAnimationFrame(updateTapProgress); }

function resetRunDueToTimeout() { clearTapTimer(); state.tapsCount = 0; state.highlightedIndex = Math.floor(Math.random() * TILE_COUNT); saveState(); renderHighlight(); }

function startImagePhase() { if (document.hidden) { state.imageInterrupted = true; finalizeAfterImageSkip(); return; } state.inImagePhase = true; state.imagePhaseStartedAt = Date.now(); state.imageInterrupted = false; saveState(); imageOverlayEl.style.display = 'flex'; imageOverlayEl.setAttribute('aria-hidden', 'false'); imageTimer = setTimeout(() => { completeImagePhase(); }, IMAGE_DISPLAY_MS); }
function completeImagePhase() { clearTimeout(imageTimer); imageTimer = null; imageOverlayEl.style.display = 'none'; imageOverlayEl.setAttribute('aria-hidden', 'true'); state.inImagePhase = false; state.imagePhaseStartedAt = null; state.tapsCount = 0; state.currentTarget += 100; state.highlightedIndex = Math.floor(Math.random() * TILE_COUNT); saveState(); renderHighlight(); }
function finalizeAfterImageSkip() { if (imageTimer) { clearTimeout(imageTimer); imageTimer = null; } imageOverlayEl.style.display = 'none'; imageOverlayEl.setAttribute('aria-hidden', 'true'); state.inImagePhase = false; state.imagePhaseStartedAt = null; state.imageInterrupted = false; state.tapsCount = 0; state.currentTarget += 100; state.highlightedIndex = Math.floor(Math.random() * TILE_COUNT); saveState(); renderHighlight(); }

function onVisibilityChange() { if (document.hidden) { if (state.inImagePhase) { state.imageInterrupted = true; saveState(); if (imageTimer) { clearTimeout(imageTimer); imageTimer = null; } imageOverlayEl.style.display = 'none'; imageOverlayEl.setAttribute('aria-hidden', 'true'); } if (tapTimer) { resetRunDueToTimeout(); } localStorage.setItem('tap_last_hidden_at', Date.now().toString()); } else { if (state.imageInterrupted || (state.inImagePhase && state.imagePhaseStartedAt && state.imagePhaseStartedAt + IMAGE_DISPLAY_MS < Date.now())) { finalizeAfterImageSkip(); } else if (state.inImagePhase) { const elapsed = Date.now() - (state.imagePhaseStartedAt || Date.now()); const remaining = Math.max(0, IMAGE_DISPLAY_MS - elapsed); if (remaining <= 0) { completeImagePhase(); } else { imageOverlayEl.style.display = 'flex'; imageOverlayEl.setAttribute('aria-hidden', 'false'); imageTimer = setTimeout(completeImagePhase, remaining); } } else { if (state.tapsCount > 0) startTapTimer(PER_TAP_TIMEOUT_MS); } } }

function init() { counterEl = document.getElementById('counter'); imageOverlayEl = document.getElementById('imageOverlay'); loadState(); if (typeof state.highlightedIndex !== 'number' || state.highlightedIndex < 0 || state.highlightedIndex >= TILE_COUNT) state.highlightedIndex = Math.floor(Math.random() * TILE_COUNT); createGrid(); document.addEventListener('visibilitychange', onVisibilityChange); window.addEventListener('beforeunload', () => { if (state.inImagePhase) { state.imageInterrupted = true; state.inImagePhase = false; saveState(); } if (tapTimer) { clearTapTimer(); state.tapsCount = 0; saveState(); } }); if (state.inImagePhase) { const elapsed = Date.now() - (state.imagePhaseStartedAt || 0); if (elapsed >= IMAGE_DISPLAY_MS) completeImagePhase(); else { imageOverlayEl.style.display = 'flex'; imageOverlayEl.setAttribute('aria-hidden', 'false'); imageTimer = setTimeout(completeImagePhase, IMAGE_DISPLAY_MS - elapsed); } } else if (state.imageInterrupted) finalizeAfterImageSkip(); else { renderHighlight(); if (state.tapsCount > 0) startTapTimer(PER_TAP_TIMEOUT_MS); } if ('serviceWorker' in navigator) navigator.serviceWorker.register('./service-worker.js').catch(() => { }); } document.addEventListener('DOMContentLoaded', init);
