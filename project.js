// Slot game logic adapted for browser UI
const ROWS = 3;
const COLS = 3;

const SYMBOLS_COUNT = {
  A: 2,
  B: 4,
  C: 6,
  D: 8,
};

const SYMBOLS_VALUES = {
  A: 5,
  B: 4,
  C: 3,
  D: 2,
};
const SYMBOL_ICONS = {
  A: "7️⃣",
  B: "🔔",
  C: "🍒",
  D: "🍋",
};
const SYMBOL_KEYS = Object.keys(SYMBOLS_COUNT);

let balance = 0;
let isSpinning = false;
let soundEnabled = true;
let audioContext = null;

const balanceEl = document.getElementById("balance");
const lastWinEl = document.getElementById("last-win");
const messageEl = document.getElementById("message");
const reelsEl = document.getElementById("reels");

const depositPanelEl = document.getElementById("deposit-panel");
const controlsPanelEl = document.getElementById("controls-panel");
const reelsPanelEl = document.getElementById("reels-panel");

const depositInputEl = document.getElementById("deposit");
const linesInputEl = document.getElementById("lines");
const betInputEl = document.getElementById("bet");

const depositBtnEl = document.getElementById("deposit-btn");
const spinBtnEl = document.getElementById("spin-btn");
const soundBtnEl = document.getElementById("sound-btn");
const resetBtnEl = document.getElementById("reset-btn");

const setMessage = (text, isError = false) => {
  messageEl.textContent = text;
  messageEl.classList.toggle("error", isError);
};

const updateBalance = () => {
  balanceEl.textContent = `$${balance.toFixed(2)}`;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getRandomSymbol = () => SYMBOL_KEYS[Math.floor(Math.random() * SYMBOL_KEYS.length)];

const getAudioContext = () => {
  if (!audioContext) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioContext = new AudioCtx();
    }
  }
  return audioContext;
};

const ensureAudioReady = async () => {
  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
};

const playTone = (frequency, duration, type = "sine", volume = 0.03, delay = 0) => {
  if (!soundEnabled) {
    return;
  }

  const ctx = getAudioContext();
  if (!ctx) {
    return;
  }

  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gainNode = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);

  gainNode.gain.setValueAtTime(0.0001, start);
  gainNode.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gainNode);
  gainNode.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
};

const playSpinStartSound = () => {
  playTone(460, 0.08, "square", 0.025, 0);
  playTone(380, 0.08, "square", 0.025, 0.09);
};

const playSpinTickSound = () => {
  playTone(170, 0.04, "triangle", 0.01, 0);
};

const playWinSound = () => {
  playTone(460, 0.08, "sine", 0.04, 0);
  playTone(580, 0.1, "sine", 0.04, 0.09);
  playTone(760, 0.14, "sine", 0.045, 0.2);
};

const playLoseSound = () => {
  playTone(170, 0.14, "sawtooth", 0.025, 0);
};

const drawRows = (rows, activeLines, winningLines) => {
  reelsEl.innerHTML = "";

  for (let i = 0; i < ROWS; i += 1) {
    for (let j = 0; j < COLS; j += 1) {
      const cell = document.createElement("div");
      const isWinningLine = winningLines.includes(i);
      cell.className = `cell${isWinningLine ? " winning" : ""}`;
      const symbol = rows[i]?.[j];
      cell.textContent = symbol ? SYMBOL_ICONS[symbol] : "❔";
      cell.title = i < activeLines ? `Line ${i + 1}` : "Inactive line";
      reelsEl.appendChild(cell);
    }
  }
};

const randomRows = () =>
  Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => getRandomSymbol()));

const animateSpin = async (finalRows, activeLines) => {
  const spinDurationMs = 1000;
  const frameDelayMs = 90;
  const startTime = Date.now();

  reelsEl.classList.add("spinning");
  playSpinStartSound();

  while (Date.now() - startTime < spinDurationMs) {
    drawRows(randomRows(), activeLines, []);
    playSpinTickSound();
    await wait(frameDelayMs);
  }

  reelsEl.classList.remove("spinning");
  drawRows(finalRows, activeLines, []);
};

const spin = () => {
  const symbols = [];

  for (const [symbol, count] of Object.entries(SYMBOLS_COUNT)) {
    for (let i = 0; i < count; i += 1) {
      symbols.push(symbol);
    }
  }

  const reels = [];
  for (let i = 0; i < COLS; i += 1) {
    reels.push([]);
    const reelSymbols = [...symbols];

    for (let j = 0; j < ROWS; j += 1) {
      const randomIndex = Math.floor(Math.random() * reelSymbols.length);
      const selectedSymbol = reelSymbols[randomIndex];
      reels[i].push(selectedSymbol);
      reelSymbols.splice(randomIndex, 1);
    }
  }

  return reels;
};

const transpose = (reels) => {
  const rows = [];

  for (let i = 0; i < ROWS; i += 1) {
    rows.push([]);
    for (let j = 0; j < COLS; j += 1) {
      rows[i].push(reels[j][i]);
    }
  }

  return rows;
};

const getWinnings = (rows, bet, lines) => {
  let winnings = 0;
  const winningLines = [];

  for (let row = 0; row < lines; row += 1) {
    const symbols = rows[row];
    const allSame = symbols.every((symbol) => symbol === symbols[0]);

    if (allSame) {
      winnings += bet * SYMBOLS_VALUES[symbols[0]];
      winningLines.push(row);
    }
  }

  return { winnings, winningLines };
};

const resetGame = () => {
  balance = 0;
  updateBalance();
  lastWinEl.textContent = "$0.00";
  reelsEl.innerHTML = "";
  setMessage("Add a deposit to begin.");

  depositInputEl.value = "";
  linesInputEl.value = "1";
  betInputEl.value = "1";

  depositPanelEl.classList.remove("hidden");
  controlsPanelEl.classList.add("hidden");
  reelsPanelEl.classList.add("hidden");
};

depositBtnEl.addEventListener("click", () => {
  const depositAmount = Number.parseFloat(depositInputEl.value);

  if (Number.isNaN(depositAmount) || depositAmount <= 0) {
    setMessage("Invalid deposit amount, try again.", true);
    return;
  }

  balance = depositAmount;
  updateBalance();
  setMessage("Deposit successful. Set lines and bet, then spin.");

  depositPanelEl.classList.add("hidden");
  controlsPanelEl.classList.remove("hidden");
  reelsPanelEl.classList.remove("hidden");

  drawRows([], 0, []);
});

spinBtnEl.addEventListener("click", async () => {
  if (isSpinning) {
    return;
  }

  await ensureAudioReady();

  const numberOfLines = Number.parseInt(linesInputEl.value, 10);
  const bet = Number.parseFloat(betInputEl.value);

  if (Number.isNaN(numberOfLines) || numberOfLines < 1 || numberOfLines > 3) {
    setMessage("Enter valid lines between 1 and 3.", true);
    return;
  }

  if (Number.isNaN(bet) || bet <= 0) {
    setMessage("Enter a valid bet per line.", true);
    return;
  }

  const totalBet = numberOfLines * bet;
  if (totalBet > balance) {
    setMessage("Not enough balance for this bet.", true);
    return;
  }

  isSpinning = true;
  spinBtnEl.disabled = true;
  linesInputEl.disabled = true;
  betInputEl.disabled = true;

  balance -= totalBet;
  updateBalance();
  setMessage("Spinning...");

  const reels = spin();
  const rows = transpose(reels);
  await animateSpin(rows, numberOfLines);

  const { winnings, winningLines } = getWinnings(rows, bet, numberOfLines);
  balance += winnings;
  updateBalance();
  drawRows(rows, numberOfLines, winningLines);

  lastWinEl.textContent = `$${winnings.toFixed(2)}`;

  if (winnings > 0) {
    setMessage(`You won $${winnings.toFixed(2)} on ${winningLines.length} line(s)!`);
    reelsEl.classList.add("win-flash");
    setTimeout(() => reelsEl.classList.remove("win-flash"), 1300);
    playWinSound();
  } else {
    setMessage("No win this spin. Try again.");
    playLoseSound();
  }

  isSpinning = false;
  linesInputEl.disabled = false;
  betInputEl.disabled = false;

  if (balance <= 0) {
    setMessage("You ran out of money. Start a new game.", true);
    spinBtnEl.disabled = true;
    return;
  }

  spinBtnEl.disabled = false;
});

soundBtnEl.addEventListener("click", async () => {
  soundEnabled = !soundEnabled;
  soundBtnEl.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
  if (soundEnabled) {
    await ensureAudioReady();
    playTone(620, 0.06, "sine", 0.02, 0);
  }
});

resetBtnEl.addEventListener("click", () => {
  spinBtnEl.disabled = false;
  linesInputEl.disabled = false;
  betInputEl.disabled = false;
  isSpinning = false;
  resetGame();
});

resetGame();
