const grid = document.getElementById("grid");
const startRing = document.getElementById("start-ring");
const scorebar = document.getElementById("scorebar");
const winScreen = document.getElementById("win-screen");
const countSelect = document.getElementById("count");
const fullscreenBtn = document.getElementById("fullscreen-btn");

let sequence = [];
let next = 1;
let currentScore = 0;
let lastScore = 0;
let highScore = 0;
const START_BLANKING_TIME = 2000; // Fixed starting blanking time
let blankingTime = START_BLANKING_TIME; // current mutable blanking time
const MIN_BLANKING_TIME = 20; // Minimum blanking time safeguard

function getBlankingTimeReduction() {
  // Smaller numbers = bigger reduction (faster progression, easier boards)
  // Larger numbers = smaller reduction (slower progression, harder boards)
  const numberCount = parseInt(countSelect.value);
  
  // Reduction amounts based on number count
  const reductions = {
    3: 200,  // Biggest reduction - fast progression
    4: 170,
    5: 140,
    6: 110,
    7: 80,
    8: 60,
    9: 40    // Smallest reduction - slow progression
  };
  
  return reductions[numberCount] || 100; // Default fallback
}

function checkWinCondition() {
  const numberCount = parseInt(countSelect.value);
  const timePerNumber = blankingTime / numberCount;
  
  // Win when time per number drops below 10ms
  // This scales difficulty appropriately:
  // 3 numbers: win at 30ms total
  // 6 numbers: win at 60ms total  
  // 9 numbers: win at 90ms total
  return timePerNumber < 10;
}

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
  const numCount = parseInt(countSelect.value) || 1;
  const timePerNumber = Math.round((blankingTime / numCount) * 10) / 10; // 1 decimal
  scorebar.innerHTML = `
    <div>Last: ${lastScore}</div>
    <div>Score: ${currentScore}</div>
    <div>Blanking: ${blankingTime}ms (${timePerNumber}ms/num)</div>
    <div>High: ${highScore}</div>
  `;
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

function showWinScreen() {
  winScreen.style.display = "block";
}

function hideWinScreen() {
  winScreen.style.display = "none";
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

  const numCount = parseInt(countSelect.value);
  const allIndices = Array.from({ length: 40 }, (_, i) => i);
  const numberIndices = allIndices.sort(() => Math.random() - 0.5).slice(0, numCount);
  const nums = Array.from({ length: numCount }, (_, i) => i + 1).sort(() => Math.random() - 0.5);

  for (let i = 0; i < 40; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";

    const numIndex = numberIndices.indexOf(i);
    if (numIndex !== -1) {
      const num = nums[numIndex];
      cell.textContent = num;
      sequence.push({ num, el: cell });
    }

    grid.appendChild(cell);
  }

  setTimeout(() => {
    sequence.forEach(({ el }) => el.classList.add("hidden"));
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

          // Reduce blanking time based on current number selection
          const reduction = getBlankingTimeReduction();
          blankingTime = Math.max(MIN_BLANKING_TIME, blankingTime - reduction);

          if (checkWinCondition()) {
            showWinScreen();
            blankingTime = START_BLANKING_TIME;
          }
        }
      } else {
        playBuzzer();
        lastScore = currentScore;
        if (currentScore > highScore) highScore = currentScore;
        currentScore = 0;
        next = 1;
  blankingTime = START_BLANKING_TIME;
        updateScorebar();
        showStartRing();
        generateBoard();
      }
    };
  });
}

startRing.onclick = () => {
  hideWinScreen();
  hideStartRing();
  generateBoard();
};

// Fullscreen event listeners
fullscreenBtn.onclick = toggleFullscreen;

document.addEventListener('fullscreenchange', updateFullscreenButton);

// Initialize scorebar with starting values

updateScorebar();

