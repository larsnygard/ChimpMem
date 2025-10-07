const grid = document.getElementById("grid");
const startCircle = document.getElementById("start-circle");
const scorebar = document.getElementById("scorebar");
const winScreen = document.getElementById("win-screen");
const countSelect = document.getElementById("count");

let sequence = [];
let next = 1;
let currentScore = 0;
let lastScore = 0;
let highScore = 0;
let blankingTime = 2000;

function updateScorebar() {
  scorebar.innerHTML = `
    <div>Last Score: ${lastScore}</div>
    <div>Current Score: ${currentScore}</div>
    <div>High Score: ${highScore}</div>
  `;
}

function playTone(freq, duration = 0.2) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = freq;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}
function playClick() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const bufferSize = ctx.sampleRate * 0.05; // 50ms
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Fill buffer with white noise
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
function showWinScreen() {
  winScreen.style.display = "block";
}

startCircle.onclick = () => {
  winScreen.style.display = "none";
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
        currentScore++;
        next++;
        updateScorebar();
        if (next > numCount) {
          lastScore = currentScore;
          if (currentScore > highScore) highScore = currentScore;
          updateScorebar();

          // Adjust blanking time
          if (blankingTime > 100) {
            blankingTime = Math.round(blankingTime * 0.9 / 100) * 100;
          } else if (blankingTime > 0) {
            blankingTime = Math.max(0, blankingTime - 10);
          }

          if (blankingTime === 0) {
            showWinScreen();
          }
        }
      } else {
  playTone(120); // buzzer
  
  lastScore = currentScore;
  if (currentScore > highScore) highScore = currentScore;
  currentScore = 0;
  next = 1;
  updateScorebar();
	      blankingTime = 2000;
  startCircle.click(); // regenerate board
}
    };
  });
};

updateScorebar();

