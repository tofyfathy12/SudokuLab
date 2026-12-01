const grid = document.querySelector("#sudoku-grid");
const feedback = document.querySelector("#feedback");
const difficulty = document.querySelector("#difficulty");
const difficultyTag = document.querySelector("#difficulty-tag");
const metricsTag = document.querySelector("#metrics-tag");
const timerTag = document.querySelector("#timer-tag");
const statusPill = document.querySelector("#status-pill");
const traceLog = document.querySelector("#trace-log");
const traceCount = document.querySelector("#trace-count");
const noopToggle = document.querySelector("#noop-toggle");
const speedSelect = document.querySelector("#speed-select");
const soundToggle = document.querySelector("#sound-toggle");
const timerMinutes = document.querySelector("#timer-minutes");
const generateButton = document.querySelector("#generate-button");
const playButton = document.querySelector("#play-button");
const stopButton = document.querySelector("#stop-button");
const solveButton = document.querySelector("#solve-button");
const skipButton = document.querySelector("#skip-button");
const clearButton = document.querySelector("#clear-button");

const cells = [];
let givenMask = Array(81).fill(false);
let lastSteps = [];
let skipAnimation = false;
let isPlaying = false;
let timerInterval = null;
let remainingSeconds = 0;
let audioCtx = null;

function playTone(freq, durationMs, type = "sine", delayMs = 0, gainVal = 0.08) {
  if (!soundToggle.checked) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  if (!audioCtx) audioCtx = new AudioContext();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const start = audioCtx.currentTime + delayMs / 1000;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(gainVal, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationMs / 1000);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(start);
  osc.stop(start + durationMs / 1000);
}

function playSound(kind) {
  if (kind === "tap") playTone(540, 45, "sine");
  else if (kind === "start") playTone(440, 70, "sine");
  else if (kind === "conflict") playTone(180, 120, "triangle", 0, 0.1);
  else if (kind === "timeout") {
    playTone(330, 140, "triangle", 0, 0.09);
    playTone(220, 220, "triangle", 150, 0.09);
  } else if (kind === "win") {
    playTone(523.25, 110, "sine", 0, 0.09);
    playTone(659.25, 110, "sine", 110, 0.09);
    playTone(783.99, 200, "sine", 220, 0.1);
  }
}

for (let row = 0; row < 9; row += 1) {
  for (let col = 0; col < 9; col += 1) {
    const idx = row * 9 + col;
    const cell = document.createElement("input");
    cell.className = "cell";
    cell.type = "text";
    cell.inputMode = "numeric";
    cell.maxLength = 1;
    cell.autocomplete = "off";
    cell.setAttribute("aria-label", `Row ${row + 1}, column ${col + 1}`);
    if ((Math.floor(row / 3) + Math.floor(col / 3)) % 2 === 1) cell.classList.add("is-shaded");

    cell.addEventListener("focus", () => highlightPeersAndMatches(idx));

    cell.addEventListener("input", () => {
      if (cell.readOnly) return;
      cell.value = cell.value.replace(/[^1-9]/g, "").slice(-1);
      cell.classList.remove("is-solved", "is-active-step");
      if (!isPlaying) {
        givenMask[idx] = Boolean(cell.value);
        cell.classList.toggle("is-given", givenMask[idx]);
        difficultyTag.textContent = "Custom";
      }
      metricsTag.hidden = true;
      highlightPeersAndMatches(idx);
      const hasConflict = updateConflicts();
      if (cell.value) playSound(hasConflict ? "conflict" : "tap");
      if (isPlaying && !hasConflict && isBoardComplete()) finishPlayWin();
    });

    cell.addEventListener("keydown", (event) => moveWithArrowKeys(event, row, col));
    grid.append(cell);
    cells.push(cell);
  }
}

function highlightPeersAndMatches(selectedIdx) {
  cells.forEach((c) => c.classList.remove("is-peer", "is-same-value"));
  if (selectedIdx === null || selectedIdx === undefined) return;

  const r = Math.floor(selectedIdx / 9);
  const c = selectedIdx % 9;
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  const val = cells[selectedIdx].value;

  for (let i = 0; i < 81; i += 1) {
    const ir = Math.floor(i / 9);
    const ic = i % 9;
    if (i !== selectedIdx && (ir === r || ic === c || (ir >= br && ir < br + 3 && ic >= bc && ic < bc + 3))) {
      cells[i].classList.add("is-peer");
    }
    if (val && cells[i].value === val) {
      cells[i].classList.add("is-same-value");
    }
  }
}

function moveWithArrowKeys(event, row, col) {
  const offsets = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const offset = offsets[event.key];
  if (!offset) return;
  event.preventDefault();
  const nextRow = (row + offset[0] + 9) % 9;
  const nextCol = (col + offset[1] + 9) % 9;
  cells[nextRow * 9 + nextCol].focus();
}

function boardString() {
  return cells.map((cell) => cell.value || ".").join("");
}

function isBoardComplete() {
  return cells.every((cell) => cell.value !== "");
}

function setStatus(text, state = "ready") {
  statusPill.textContent = text;
  statusPill.dataset.state = state;
}

function setFeedback(message, state = "") {
  feedback.textContent = message;
  feedback.dataset.state = state;
}

function setBusy(isBusy) {
  generateButton.disabled = isBusy || isPlaying;
  solveButton.disabled = isBusy || isPlaying;
  playButton.disabled = isBusy;
  clearButton.disabled = isBusy;
}

function formatTimer(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function renderTimer() {
  timerTag.textContent = formatTimer(remainingSeconds);
  timerTag.dataset.state = remainingSeconds <= 60 ? "low" : "";
}

function startPlayMode() {
  if (!cells.some((cell) => cell.value)) {
    setStatus("Empty", "error");
    setFeedback("Add clues or generate a puzzle before starting Play mode", "error");
    return;
  }
  if (updateConflicts()) return;
  const mins = Math.min(60, Math.max(1, Number.parseInt(timerMinutes.value, 10) || 10));
  timerMinutes.value = String(mins);
  remainingSeconds = mins * 60;
  isPlaying = true;

  cells.forEach((cell, idx) => {
    const isClue = Boolean(cell.value);
    givenMask[idx] = isClue;
    cell.readOnly = isClue;
    cell.classList.toggle("is-given", isClue);
    cell.classList.remove("is-solved", "is-active-step");
  });

  playButton.hidden = true;
  stopButton.hidden = false;
  timerMinutes.disabled = true;
  difficulty.disabled = true;
  generateButton.disabled = true;
  solveButton.disabled = true;
  timerTag.hidden = false;
  renderTimer();

  setStatus("Playing", "busy");
  setFeedback("Game started — fill the remaining cells before time runs out");
  playSound("start");

  timerInterval = setInterval(() => {
    remainingSeconds -= 1;
    renderTimer();
    if (remainingSeconds <= 0) {
      stopPlayMode();
      cells.forEach((cell) => { cell.readOnly = true; });
      setStatus("Time Up", "error");
      setFeedback("Time's up — click Clear or Solve to let the agent finish", "error");
      playSound("timeout");
    }
  }, 1000);
}

function stopPlayMode({ keepLocked = false } = {}) {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
  isPlaying = false;
  if (!keepLocked) {
    cells.forEach((cell) => { cell.readOnly = false; });
  }
  playButton.hidden = false;
  stopButton.hidden = true;
  timerMinutes.disabled = false;
  difficulty.disabled = false;
  generateButton.disabled = false;
  solveButton.disabled = false;
}

function finishPlayWin() {
  const usedSeconds = (Number.parseInt(timerMinutes.value, 10) || 10) * 60 - remainingSeconds;
  stopPlayMode();
  setStatus("Completed", "ready");
  setFeedback(`Puzzle completed in ${formatTimer(usedSeconds)}`);
  playSound("win");
}

function updateConflicts() {
  cells.forEach((cell) => cell.classList.remove("is-conflict"));
  let hasConflict = false;

  for (let i = 0; i < 81; i += 1) {
    const val = cells[i].value;
    if (!val) continue;
    const r = Math.floor(i / 9);
    const c = i % 9;
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;

    for (let k = 0; k < 9; k += 1) {
      const peers = [
        r * 9 + k,
        k * 9 + c,
        (br + Math.floor(k / 3)) * 9 + (bc + (k % 3)),
      ];
      for (const peer of peers) {
        if (peer !== i && cells[peer].value === val) {
          cells[i].classList.add("is-conflict");
          cells[peer].classList.add("is-conflict");
          hasConflict = true;
        }
      }
    }
  }

  if (hasConflict) {
    setStatus("Conflict", "error");
    setFeedback("Duplicate digit in a row, column, or 3×3 box", "error");
  } else if (statusPill.dataset.state === "error") {
    setStatus(isPlaying ? "Playing" : "Ready", isPlaying ? "busy" : "ready");
    setFeedback("Conflicts cleared — keep going");
  }
  return hasConflict;
}

function setBoard(board, { preserveGiven = false } = {}) {
  if (typeof board !== "string" || board.length !== 81) return;
  cells.forEach((cell, index) => {
    const ch = board[index] === "." ? "" : board[index];
    cell.value = ch;
    cell.readOnly = false;
    cell.classList.remove("is-active-step", "is-conflict");
    if (preserveGiven) {
      cell.classList.toggle("is-given", givenMask[index]);
      cell.classList.toggle("is-solved", Boolean(ch) && !givenMask[index]);
    } else {
      givenMask[index] = Boolean(ch);
      cell.classList.toggle("is-given", givenMask[index]);
      cell.classList.remove("is-solved");
    }
  });
}

function formatCoord(cellIdx) {
  return `R${Math.floor(cellIdx / 9) + 1}C${(cellIdx % 9) + 1}`;
}

function buildDomainStrip(domain, removed = [], singleton = null) {
  const strip = document.createElement("div");
  strip.className = "domain-strip";
  const inSet = new Set(domain);
  const removedSet = new Set(removed);
  for (let d = 1; d <= 9; d += 1) {
    const chip = document.createElement("span");
    chip.className = "domain-digit";
    chip.textContent = String(d);
    if (singleton === d) chip.classList.add("is-singleton");
    else if (removedSet.has(d)) chip.classList.add("is-removed");
    else if (inSet.has(d)) chip.classList.add("is-in");
    strip.append(chip);
  }
  return strip;
}

function createTraceElement(step) {
  const li = document.createElement("li");
  li.className = "trace-item";

  const badge = document.createElement("span");
  badge.className = "trace-badge";
  badge.dataset.phase = step.phase;

  const main = document.createElement("div");
  main.className = "trace-main";
  const coord = formatCoord(step.cell);

  if (step.phase === "ac3" && !step.revised) {
    badge.textContent = "No-op";
    badge.dataset.phase = "noop";
    const peer = formatCoord(step.peer);
    main.innerHTML = `<span class="trace-coord">${coord}</span> <span class="trace-reason">checked ${peer} (unchanged)</span>`;
    li.append(badge, main);
  } else if (step.phase === "ac3") {
    badge.textContent = "AC-3";
    const peer = formatCoord(step.peer);
    const removed = step.removed || [];

    const coordEl = document.createElement("span");
    coordEl.className = "trace-coord";
    coordEl.textContent = coord;
    main.append(coordEl);

    if (removed.length > 0) {
      const remEl = document.createElement("span");
      remEl.className = "trace-removed";
      remEl.textContent = removed.join(",");
      main.append(remEl);
    }

    if (step.value !== null) {
      const dedEl = document.createElement("span");
      dedEl.className = "trace-deduced";
      dedEl.textContent = `= ${step.value}`;
      main.append(dedEl);
    }

    const reasonEl = document.createElement("span");
    reasonEl.className = "trace-reason";
    reasonEl.textContent = `via ${peer}`;
    main.append(reasonEl);

    li.append(badge, main, buildDomainStrip(step.domain || [], removed, step.value));

    const enqueued = step.enqueued || [];
    if (enqueued.length > 0) {
      const details = document.createElement("details");
      details.className = "trace-enqueued";
      const summary = document.createElement("summary");
      summary.textContent = `+${enqueued.length} enqueued arcs`;
      const list = document.createElement("div");
      list.className = "trace-enqueued-list";
      list.textContent = enqueued.map(([a, b]) => `(${formatCoord(a)}, ${formatCoord(b)})`).join(", ");
      details.append(summary, list);
      li.append(details);
    }
  } else if (step.phase === "assign") {
    badge.textContent = "Try";
    main.innerHTML = `<span class="trace-coord">${coord}</span> <span class="trace-deduced">= ${step.value}</span> <span class="trace-reason">MRV / LCV</span>`;
    li.append(badge, main);
  } else {
    badge.textContent = "Undo";
    main.innerHTML = `<span class="trace-coord">${coord}</span> <span class="trace-reason">conflict — backtrack</span>`;
    li.append(badge, main);
  }

  li.addEventListener("mouseenter", () => {
    cells.forEach((c) => c.classList.remove("is-active-step"));
    cells[step.cell].classList.add("is-active-step");
    if (step.peer !== undefined) cells[step.peer].classList.add("is-peer");
  });
  li.addEventListener("mouseleave", () => {
    cells[step.cell].classList.remove("is-active-step");
    highlightPeersAndMatches(null);
  });

  return li;
}

function isStepVisible(step) {
  return noopToggle.checked || step.phase !== "ac3" || step.revised;
}

function updateTraceCount(steps = lastSteps) {
  const shown = steps.filter(isStepVisible).length;
  traceCount.textContent = noopToggle.checked ? `${steps.length} steps` : `${shown} / ${steps.length}`;
}

function appendTraceItem(step) {
  if (!isStepVisible(step)) return;
  if (traceLog.querySelector(".trace-empty")) traceLog.innerHTML = "";
  const prev = traceLog.querySelector(".trace-item.is-current");
  if (prev) prev.classList.remove("is-current");
  const li = createTraceElement(step);
  li.classList.add("is-current");
  traceLog.append(li);
  traceLog.scrollTop = traceLog.scrollHeight;
}

function renderAllTraceSteps() {
  traceLog.innerHTML = "";
  const visible = lastSteps.filter(isStepVisible);
  if (visible.length === 0) {
    resetTrace();
    return;
  }
  visible.forEach((step) => traceLog.append(createTraceElement(step)));
  updateTraceCount(lastSteps);
}

function resetTrace() {
  lastSteps = [];
  traceLog.innerHTML = '<li class="trace-empty">Run the solver to inspect AC-3 reductions and assignments</li>';
  traceCount.textContent = "0 steps";
}

noopToggle.addEventListener("change", () => {
  if (lastSteps.length > 0) renderAllTraceSteps();
});

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Something went wrong — try again");
  return data;
}

playButton.addEventListener("click", startPlayMode);

stopButton.addEventListener("click", () => {
  stopPlayMode();
  highlightPeersAndMatches(null);
  timerTag.hidden = true;
  setStatus("Ready", "ready");
  setFeedback("Play mode stopped — you can edit clues or run the solver");
});

generateButton.addEventListener("click", async () => {
  setBusy(true);
  setStatus("Generating…", "busy");
  setFeedback("Generating a solvable puzzle…", "busy");
  metricsTag.hidden = true;
  timerTag.hidden = true;
  resetTrace();
  try {
    const result = await postJson("/api/puzzles", { difficulty: difficulty.value });
    setBoard(result.board, { preserveGiven: false });
    highlightPeersAndMatches(null);
    difficultyTag.textContent = result.difficulty[0].toUpperCase() + result.difficulty.slice(1);
    setStatus("Ready", "ready");
    setFeedback("Puzzle ready — press Play to time yourself or Solve for the AI");
  } catch (error) {
    setStatus("Error", "error");
    setFeedback(error.message, "error");
  } finally {
    setBusy(false);
  }
});

skipButton.addEventListener("click", () => {
  skipAnimation = true;
});

solveButton.addEventListener("click", async () => {
  if (updateConflicts()) return;
  setBusy(true);
  skipAnimation = false;
  timerTag.hidden = true;
  setStatus("Solving…", "busy");
  setFeedback("Running AC-3 and Backtracking…", "busy");
  resetTrace();

  try {
    const result = await postJson("/api/solve", { board: boardString() });
    const steps = result.steps || [];
    lastSteps = steps;
    updateTraceCount(steps);

    const stepDelay = Number.parseInt(speedSelect.value, 10);
    if (stepDelay > 0 && steps.length > 0) {
      skipButton.hidden = false;
      for (let i = 0; i < steps.length; i += 1) {
        const currentDelay = Number.parseInt(speedSelect.value, 10);
        if (skipAnimation || currentDelay === 0) {
          for (let j = i; j < steps.length; j += 1) appendTraceItem(steps[j]);
          break;
        }
        const step = steps[i];
        appendTraceItem(step);
        if (step.phase === "ac3" && !step.revised) continue;

        if (step.value !== null && !givenMask[step.cell]) {
          cells[step.cell].value = String(step.value);
          cells[step.cell].classList.add("is-solved");
        } else if (step.phase === "backtrack" && !givenMask[step.cell]) {
          cells[step.cell].value = "";
          cells[step.cell].classList.remove("is-solved");
        }

        cells[step.cell].classList.add("is-active-step");
        await new Promise((resolve) => setTimeout(resolve, currentDelay));
        cells[step.cell].classList.remove("is-active-step");
      }
      skipButton.hidden = true;
    } else {
      steps.forEach(appendTraceItem);
    }

    setBoard(result.board, { preserveGiven: true });
    metricsTag.textContent = `${result.elapsed_ms} ms · ${result.ac3_pruned} AC-3 · ${result.backtracks} BT`;
    metricsTag.hidden = false;
    setStatus("Solved", "ready");
    setFeedback(`Solved in ${result.elapsed_ms} ms`);
    playSound("win");
  } catch (error) {
    skipButton.hidden = true;
    setStatus("Unsolvable", "error");
    setFeedback(error.message, "error");
    playSound("conflict");
  } finally {
    setBusy(false);
  }
});

clearButton.addEventListener("click", () => {
  stopPlayMode();
  givenMask = Array(81).fill(false);
  cells.forEach((cell) => {
    cell.value = "";
    cell.readOnly = false;
    cell.classList.remove("is-given", "is-solved", "is-conflict", "is-active-step", "is-peer", "is-same-value");
  });
  difficultyTag.textContent = "Custom";
  metricsTag.hidden = true;
  timerTag.hidden = true;
  resetTrace();
  setStatus("Ready", "ready");
  setFeedback("Board cleared — enter clues or generate a puzzle");
  cells[0].focus();
});
