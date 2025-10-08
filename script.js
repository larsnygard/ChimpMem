const grid = document.getElementById("grid");
const startRing = document.getElementById("start-ring");
const scorebar = document.getElementById("scorebar");
const winScreen = document.getElementById("win-screen");
const gameOverScreen = document.getElementById("game-over-screen");
const countSelect = document.getElementById("count");
const fullscreenBtn = document.getElementById("fullscreen-btn");
const numberPicker = document.getElementById("number-picker");
const settingsPanel = document.getElementById("settings");
const settingsToggle = document.getElementById("settings-toggle");

function updateSettingsGearVisibility() {
  if (!settingsToggle || !settingsPanel) return;
  const visible = !settingsPanel.classList.contains('hidden');
  // Hide gear if panel visible
  if (visible) settingsToggle.classList.add('hidden'); else settingsToggle.classList.remove('hidden');
  settingsToggle.setAttribute('aria-expanded', visible ? 'true' : 'false');
}
// Countdown animation state using existing sb-progress bar
let restoreWinProgressTimeout = null;
function startMemorizeCountdown(durationMs) {
  const progEl = document.getElementById('sb-progress');
  const targetTotal = getWinTargetTotal();
  if (!progEl || durationMs <= 0) return;
  // Cancel any pending restore
  if (restoreWinProgressTimeout) {
    clearTimeout(restoreWinProgressTimeout);
    restoreWinProgressTimeout = null;
  }
  // Capture current win-progress percentage (based on blankingTime vs target)
  const currentWinPct = Math.min(100, Math.max(0, Math.round(((targetTotal - blankingTime) / targetTotal) * 100)));
  // We'll restore this after countdown finishes.
  progEl.dataset.winPct = currentWinPct;
  // Immediately set bar full then animate to 0 over duration
  progEl.style.transition = 'none';
  progEl.style.width = '100%';
  void progEl.offsetWidth; // reflow
  progEl.style.transition = `width ${durationMs}ms linear`;
  requestAnimationFrame(() => { progEl.style.width = '0%'; });
  restoreWinProgressTimeout = setTimeout(() => {
    // Restore width to the stored win progress with standard ease transition
    progEl.style.transition = 'width .25s ease';
    progEl.style.width = currentWinPct + '%';
    restoreWinProgressTimeout = null;
  }, durationMs + 30);
}

let sequence = [];
let next = 1;
let currentScore = 0;
let lastScore = 0;
let highScore = 0;
const START_BLANKING_TIME = 2000; // Fixed starting blanking time
let blankingTime = START_BLANKING_TIME; // current mutable blanking time
const MIN_BLANKING_TIME = 15; // Minimum realistic safeguard (matches per-number win target)
const PER_NUMBER_WIN_MS = 15; // Target milliseconds per number to achieve win

// Fisher-Yates shuffle with crypto fallback for better randomness
function shuffle(arr) {
  let n = arr.length;
  const useCrypto = typeof crypto !== 'undefined' && crypto.getRandomValues;
  while (n > 1) {
    const r = useCrypto
      ? (crypto.getRandomValues(new Uint32Array(1))[0] % n)
      : Math.floor(Math.random() * n);
    n--;
    [arr[n], arr[r]] = [arr[r], arr[n]];
  }
  return arr;
}

// Helper to constrain number count selection (enforces minimum 3)
function getNumberCount() {
  const raw = parseInt(countSelect.value);
  if (isNaN(raw) || raw < 3) return 3;
  if (raw > 9) return 9;
  return raw;
}

// Dynamic layout sizing
function resizeGrid() {
  const vh = window.innerHeight;
  const vw = window.innerWidth;

  const verticalReserved = 190; // space for controls + scorebar
  const availableHeight = Math.max(200, vh - verticalReserved);

  const landscape = vw >= vh;
  const aspect = landscape ? (8 / 5) : (5 / 8);

  let sizeByWidth = vw * 0.9; // margin
  let sizeByHeight = availableHeight;

  // Constrain height so that width = aspect * height fits available width
  const maxHeightFromWidth = (vw * 0.9) / aspect;
  sizeByHeight = Math.min(sizeByHeight, maxHeightFromWidth);

  const finalSize = Math.floor(Math.min(sizeByWidth, sizeByHeight));

  const root = document.documentElement;
  root.style.setProperty('--grid-size', finalSize + 'px');

  const cellsAcross = landscape ? 8 : 5;
  const cellSize = finalSize / cellsAcross;
  const fontSize = Math.max(14, Math.min(cellSize * 0.55, 80));
  root.style.setProperty('--cell-font', fontSize + 'px');
}

function getBlankingTimeReduction() {
  const numberCount = getNumberCount();
  const reductions = { 3:200, 4:170, 5:140, 6:110, 7:80, 8:60, 9:40 };
  return reductions[numberCount] || 100;
}

function getWinTargetTotal() { return getNumberCount() * PER_NUMBER_WIN_MS; }

function checkWinCondition() { return blankingTime <= getWinTargetTotal(); }
// Shared audio context for all sounds
let audioContext = null;

function getAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  
  // Resume context if it's suspended (required by some browsers)
  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
  
  return audioContext;
}

function updateScorebar() {
  const numCount = getNumberCount();
  const timePerNumber = Math.round((blankingTime / numCount) * 10) / 10;
  const targetTotal = getWinTargetTotal();
  const progress = Math.min(100, Math.round(((targetTotal - blankingTime) / targetTotal) * 100));
  const scoreEl = document.getElementById('sb-score');
  const lastEl = document.getElementById('sb-last');
  const highEl = document.getElementById('sb-high');
  const blankEl = document.getElementById('sb-blanking');
  const perEl = document.getElementById('sb-per');
  const targetEl = document.getElementById('sb-target');
  const progEl = document.getElementById('sb-progress');
  if (scoreEl) scoreEl.textContent = currentScore;
  if (lastEl) lastEl.textContent = lastScore;
  if (highEl) highEl.textContent = highScore;
  if (blankEl) blankEl.textContent = blankingTime;
  if (perEl) perEl.textContent = timePerNumber;
  if (targetEl) targetEl.textContent = targetTotal;
  if (progEl) {
    progEl.style.width = Math.max(0, progress) + '%';
    const wrapper = progEl.parentElement;
    if (wrapper) wrapper.setAttribute('aria-valuenow', '' + Math.max(0, progress));
  }
}

// Number picker initialization
function initNumberPicker() {
  if (!numberPicker) return;
  numberPicker.innerHTML = '';
  // Clamp initial select value
  if (parseInt(countSelect.value) < 3) countSelect.value = 3;
  for (let n = 3; n <= 9; n++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = n;
    btn.setAttribute('data-value', n);
    btn.setAttribute('aria-pressed', countSelect.value == n ? 'true' : 'false');
    btn.onclick = () => {
      if (countSelect.value == n) return; // no change
      // Update select value
      countSelect.value = n;
      // Reset blankingTime only if starting new run (when next===1 & sequence empty) OR allow mid-run adaptation? We'll allow mid-run adaptation consistent with earlier design.
      updateNumberPickerPressed();
      updateScorebar();
    };
    numberPicker.appendChild(btn);
  }
  // Add placeholders to fill 4x2 (8 slots) if fewer than 8 buttons
  const GRID_CAPACITY = 8;
  const needed = GRID_CAPACITY - numberPicker.querySelectorAll('button').length;
  for (let i = 0; i < needed; i++) {
    const ph = document.createElement('button');
    ph.type = 'button';
    ph.className = 'placeholder';
    ph.tabIndex = -1;
    ph.disabled = true;
    ph.textContent = '';
    numberPicker.appendChild(ph);
  }
}

function updateNumberPickerPressed() {
  numberPicker.querySelectorAll('button').forEach(btn => {
    const val = btn.getAttribute('data-value');
    btn.setAttribute('aria-pressed', countSelect.value === val ? 'true' : 'false');
  });
}

function playClick() {
  const ctx = getAudioContext();
  const bufferSize = ctx.sampleRate * 0.05;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.3;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.05);
  noise.connect(gain);
  gain.connect(ctx.destination);
  noise.start();
}

function playBuzzer() {
  const ctx = getAudioContext();
  const osc = ctx.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.value = 120;
  osc.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.4);
}

function playWhistle(startFreq, endFreq, timeMs) {
  const ctx = getAudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  // Convert milliseconds to seconds
  const duration = timeMs / 1000;
  
  osc.type = "sine";
  osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);
  
  gain.gain.setValueAtTime(0.3, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function showWinScreen(finalScore) {
  winScreen.textContent = `You are a chimp!!!\nTotal score ${finalScore}`;
  winScreen.style.display = "block";
}

function hideWinScreen() {
  winScreen.style.display = "none";
}

function showGameOverScreen(finalScore) {
  gameOverScreen.textContent = `You are just human!\nTotal score ${finalScore}`;
  gameOverScreen.style.display = "block";
}

function hideGameOverScreen() {
  gameOverScreen.style.display = "none";
}

function showStartRing() {
  startRing.style.display = "block";
}

function hideStartRing() {
  startRing.style.display = "none";
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => {
      console.log('Error attempting to enable fullscreen:', err.message);
    });
    fullscreenBtn.textContent = "⛶ Exit Fullscreen";
  } else {
    document.exitFullscreen().catch(err => {
      console.log('Error attempting to exit fullscreen:', err.message);
    });
    fullscreenBtn.textContent = "⛶ Fullscreen";
  }
}

function updateFullscreenButton() {
  if (document.fullscreenElement) {
    fullscreenBtn.textContent = "⛶ Exit Fullscreen";
  } else {
    fullscreenBtn.textContent = "⛶ Fullscreen";
  }
}

function generateBoard() {
  grid.innerHTML = "";
  sequence = [];
  next = 1;

  updateNumberPickerPressed();
  // Hide settings during active round for clarity
  if (settingsPanel) settingsPanel.classList.add('hidden');
  updateSettingsGearVisibility();

  const numCount = parseInt(countSelect.value);
  // Build an array of cell objects to allow deterministic placement
  const indices = Array.from({ length: 40 }, (_, i) => i);
  shuffle(indices); // randomize index order
  const chosenIndices = indices.slice(0, numCount).sort((a,b)=>a-b); // keep chosen but for layout we still iterate sequentially

  // Shuffle numbers separately
  const nums = Array.from({ length: numCount }, (_, i) => i + 1);
  shuffle(nums);

  // Map chosen indices to shuffled numbers
  const indexToNumber = new Map();
  chosenIndices.forEach((idx, i) => indexToNumber.set(idx, nums[i]));

  for (let i = 0; i < 40; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    if (indexToNumber.has(i)) {
      const num = indexToNumber.get(i);
      cell.textContent = num;
      sequence.push({ num, el: cell });
    }
    grid.appendChild(cell);
  }

  // Start memorize phase countdown using existing progress bar
  startMemorizeCountdown(blankingTime);
  // Hide numbers after blankingTime, then play a whistle cue indicating play can begin
  setTimeout(() => {
    sequence.forEach(({ el }) => el.classList.add("hidden"));
    // Downward whistle to signal transition from memorization to recall phase
    playWhistle(3000, 1000, 200);
  }, blankingTime);

  
  sequence.forEach(({ num, el }) => {
    el.onclick = () => {
      if (!el.classList.contains("hidden")) return;

      if (num === next) {
        el.classList.remove("hidden");
        el.textContent = "";
        playClick();
        currentScore += num;
        next++;
        updateScorebar();
        if (next > numCount) {
          lastScore = currentScore;
          if (currentScore > highScore) highScore = currentScore;
          updateScorebar();
          playWhistle(1000, 3000, 200);
          showStartRing();
          // Round ended; allow settings change
          if (settingsPanel) settingsPanel.classList.remove('hidden');
          updateSettingsGearVisibility();

          // Reduce blanking time based on current number selection but not below absolute target
          const reduction = getBlankingTimeReduction();
          const targetTotal = getWinTargetTotal();
          blankingTime = Math.max(targetTotal, blankingTime - reduction);

          // Only show win AFTER finishing a board AND meeting target
          if (checkWinCondition()) {
            showWinScreen(currentScore);
            blankingTime = START_BLANKING_TIME;
          }
        }
      } else {
        playBuzzer();
        lastScore = currentScore;
        if (currentScore > highScore) highScore = currentScore;
        showGameOverScreen(currentScore);
        currentScore = 0;
        next = 1;
        blankingTime = START_BLANKING_TIME;
        updateScorebar();
        showStartRing();
        if (settingsPanel) settingsPanel.classList.remove('hidden');
        updateSettingsGearVisibility();
      }
    };
  });
}

startRing.onclick = () => {
  hideWinScreen();
  hideGameOverScreen();
  hideStartRing();
  generateBoard();
};

// Fullscreen event listeners
fullscreenBtn.onclick = toggleFullscreen;

document.addEventListener('fullscreenchange', updateFullscreenButton);

// Initialize scorebar with starting values

updateScorebar();
resizeGrid();
window.addEventListener('resize', resizeGrid);
initNumberPicker();

if (settingsToggle) {
  settingsToggle.addEventListener('click', () => {
    if (!settingsPanel) return;
    const nowHidden = !settingsPanel.classList.contains('hidden');
    // Toggle to opposite of current visibility
    if (nowHidden) settingsPanel.classList.add('hidden'); else settingsPanel.classList.remove('hidden');
    updateSettingsGearVisibility();
  });
}

// Initial visibility sync
updateSettingsGearVisibility();

