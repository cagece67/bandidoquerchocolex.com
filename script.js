const boardEl = document.getElementById("board");
const numpadEl = document.getElementById("numpad");
const difficultyEl = document.getElementById("difficulty");
const timerEl = document.getElementById("timer");
const btnNew = document.getElementById("btn-new");
const btnUndo = document.getElementById("btn-undo");
const btnErase = document.getElementById("btn-erase");
const btnNotes = document.getElementById("btn-notes");
const btnHint = document.getElementById("btn-hint");
const winModal = document.getElementById("win-modal");
const finalTimeEl = document.getElementById("final-time");
const btnPlayAgain = document.getElementById("btn-play-again");

let solution = [];
let initialBoard = [];
let currentBoard = [];
let notes = [];
let history = [];
let selected = { r: 0, c: 0 };
let notesMode = false;
let seconds = 0;
let timerInterval = null;
let isWon = false;

const CLUES_BY_DIFFICULTY = {
  easy: 42,
  medium: 34,
  hard: 27,
};

function createEmptyGrid(fillValue = 0) {
  return Array.from({ length: 9 }, () => Array(9).fill(fillValue));
}

function createEmptyNotes() {
  return Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => new Set())
  );
}

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isSafe(grid, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === num || grid[i][col] === num) return false;
  }
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      if (grid[startRow + r][startCol + c] === num) return false;
    }
  }
  return true;
}

function fillBoard(grid) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const num of nums) {
          if (isSafe(grid, r, c, num)) {
            grid[r][c] = num;
            if (fillBoard(grid)) return true;
            grid[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

function countSolutions(grid, limit = 2) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (grid[r][c] === 0) {
        let count = 0;
        for (let num = 1; num <= 9; num++) {
          if (isSafe(grid, r, c, num)) {
            grid[r][c] = num;
            count += countSolutions(grid, limit);
            grid[r][c] = 0;
            if (count >= limit) return count;
          }
        }
        return count;
      }
    }
  }
  return 1;
}

function generatePuzzle(difficulty) {
  const solved = createEmptyGrid(0);
  fillBoard(solved);
  const puzzle = solved.map((row) => [...row]);
  const targetClues = CLUES_BY_DIFFICULTY[difficulty] || 34;

  const positions = shuffle(
    Array.from({ length: 81 }, (_, idx) => [Math.floor(idx / 9), idx % 9])
  );

  let clues = 81;
  for (const [r, c] of positions) {
    if (clues <= targetClues) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    const copy = puzzle.map((row) => [...row]);
    if (countSolutions(copy, 2) !== 1) {
      puzzle[r][c] = backup;
    } else {
      clues--;
    }
  }

  return { solved, puzzle };
}

function findConflictCells() {
  const conflicts = new Set();

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const val = currentBoard[r][c];
      if (val === 0) continue;

      for (let i = 0; i < 9; i++) {
        if (i !== c && currentBoard[r][i] === val) {
          conflicts.add(`${r},${c}`);
          conflicts.add(`${r},${i}`);
        }
        if (i !== r && currentBoard[i][c] === val) {
          conflicts.add(`${r},${c}`);
          conflicts.add(`${i},${c}`);
        }
      }

      const startRow = Math.floor(r / 3) * 3;
      const startCol = Math.floor(c / 3) * 3;
      for (let br = startRow; br < startRow + 3; br++) {
        for (let bc = startCol; bc < startCol + 3; bc++) {
          if ((br !== r || bc !== c) && currentBoard[br][bc] === val) {
            conflicts.add(`${r},${c}`);
            conflicts.add(`${br},${bc}`);
          }
        }
      }
    }
  }

  return conflicts;
}

function saveStateForUndo() {
  history.push({
    board: currentBoard.map((row) => [...row]),
    notes: notes.map((row) => row.map((set) => new Set(set))),
  });
  if (history.length > 50) history.shift();
}

function undo() {
  if (history.length === 0 || isWon) return;
  const prev = history.pop();
  currentBoard = prev.board;
  notes = prev.notes;
  render();
}

function clearPeerNotes(row, col, num) {
  for (let i = 0; i < 9; i++) {
    notes[row][i].delete(num);
    notes[i][col].delete(num);
  }
  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      notes[startRow + r][startCol + c].delete(num);
    }
  }
}

function handleNumberInput(num) {
  if (isWon) return;
  const { r, c } = selected;
  if (initialBoard[r][c] !== 0) return;

  saveStateForUndo();

  if (notesMode) {
    if (currentBoard[r][c] !== 0) {
      currentBoard[r][c] = 0;
    }
    if (notes[r][c].has(num)) {
      notes[r][c].delete(num);
    } else {
      notes[r][c].add(num);
    }
  } else {
    if (currentBoard[r][c] === num) {
      currentBoard[r][c] = 0;
    } else {
      currentBoard[r][c] = num;
      notes[r][c].clear();
      clearPeerNotes(r, c, num);
    }
  }

  render();
  checkWin();
}

function eraseCell() {
  if (isWon) return;
  const { r, c } = selected;
  if (initialBoard[r][c] !== 0) return;
  if (currentBoard[r][c] === 0 && notes[r][c].size === 0) return;

  saveStateForUndo();
  currentBoard[r][c] = 0;
  notes[r][c].clear();
  render();
}

function giveHint() {
  if (isWon) return;
  const emptyOrWrong = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (currentBoard[r][c] !== solution[r][c]) {
        emptyOrWrong.push([r, c]);
      }
    }
  }
  if (emptyOrWrong.length === 0) return;

  const [r, c] =
    emptyOrWrong.find(([er, ec]) => er === selected.r && ec === selected.c) ||
    emptyOrWrong[Math.floor(Math.random() * emptyOrWrong.length)];

  saveStateForUndo();
  selected = { r, c };
  const val = solution[r][c];
  currentBoard[r][c] = val;
  notes[r][c].clear();
  clearPeerNotes(r, c, val);
  render();
  checkWin();
}

function checkWin() {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (currentBoard[r][c] === 0) return;
    }
  }
  if (findConflictCells().size === 0) {
    isWon = true;
    clearInterval(timerInterval);
    finalTimeEl.textContent = formatTime(seconds);
    winModal.classList.remove("hidden");
  }
}

function formatTime(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function startTimer() {
  clearInterval(timerInterval);
  seconds = 0;
  timerEl.textContent = "00:00";
  timerInterval = setInterval(() => {
    seconds++;
    timerEl.textContent = formatTime(seconds);
  }, 1000);
}

function renderBoard() {
  boardEl.innerHTML = "";
  const conflicts = findConflictCells();
  const selectedVal = currentBoard[selected.r][selected.c];
  const selBoxR = Math.floor(selected.r / 3);
  const selBoxC = Math.floor(selected.c / 3);

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.setAttribute("role", "gridcell");

      if (c === 2 || c === 5) cell.classList.add("box-right");
      if (r === 2 || r === 5) cell.classList.add("box-bottom");

      const val = currentBoard[r][c];
      const isGiven = initialBoard[r][c] !== 0;
      cell.classList.add(isGiven ? "given" : "user");

      const inSameBox =
        Math.floor(r / 3) === selBoxR && Math.floor(c / 3) === selBoxC;
      if (r === selected.r && c === selected.c) {
        cell.classList.add("selected");
      } else if (r === selected.r || c === selected.c || inSameBox) {
        cell.classList.add("peer");
      }

      if (val !== 0 && val === selectedVal && !(r === selected.r && c === selected.c)) {
        cell.classList.add("same-number");
      }

      if (conflicts.has(`${r},${c}`)) {
        cell.classList.add("conflict");
      }

      if (val !== 0) {
        cell.textContent = val;
      } else if (notes[r][c].size > 0) {
        const notesGrid = document.createElement("div");
        notesGrid.className = "notes-grid";
        for (let n = 1; n <= 9; n++) {
          const noteItem = document.createElement("span");
          noteItem.className = "note-item";
          noteItem.textContent = notes[r][c].has(n) ? n : "";
          notesGrid.appendChild(noteItem);
        }
        cell.appendChild(notesGrid);
      }

      cell.addEventListener("click", () => {
        selected = { r, c };
        render();
      });

      boardEl.appendChild(cell);
    }
  }
}

function renderNumpad() {
  numpadEl.innerHTML = "";
  const counts = Array(10).fill(0);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = currentBoard[r][c];
      if (v >= 1 && v <= 9) counts[v]++;
    }
  }

  for (let n = 1; n <= 9; n++) {
    const remaining = Math.max(0, 9 - counts[n]);
    const btn = document.createElement("button");
    btn.className = "num-btn";
    if (remaining === 0) btn.classList.add("completed");

    btn.innerHTML = `
      <span class="num-main">${n}</span>
      <span class="num-count">${remaining}</span>
    `;
    btn.addEventListener("click", () => handleNumberInput(n));
    numpadEl.appendChild(btn);
  }
}

function render() {
  renderBoard();
  renderNumpad();
}

function startNewGame() {
  isWon = false;
  winModal.classList.add("hidden");
  const { solved, puzzle } = generatePuzzle(difficultyEl.value);
  solution = solved;
  initialBoard = puzzle.map((row) => [...row]);
  currentBoard = puzzle.map((row) => [...row]);
  notes = createEmptyNotes();
  history = [];
  selected = { r: 0, c: 0 };
  startTimer();
  render();
}

btnNew.addEventListener("click", startNewGame);
btnPlayAgain.addEventListener("click", startNewGame);
difficultyEl.addEventListener("change", startNewGame);
btnUndo.addEventListener("click", undo);
btnErase.addEventListener("click", eraseCell);
btnHint.addEventListener("click", giveHint);

btnNotes.addEventListener("click", () => {
  notesMode = !notesMode;
  btnNotes.textContent = `Notas: ${notesMode ? "ON" : "OFF"}`;
  btnNotes.setAttribute("aria-pressed", String(notesMode));
  btnNotes.classList.toggle("active-toggle", notesMode);
});

document.addEventListener("keydown", (e) => {
  if (isWon) return;

  if (e.key >= "1" && e.key <= "9") {
    e.preventDefault();
    handleNumberInput(Number(e.key));
  } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
    e.preventDefault();
    eraseCell();
  } else if (e.key.toLowerCase() === "n") {
    e.preventDefault();
    btnNotes.click();
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    undo();
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    selected.r = (selected.r + 8) % 9;
    render();
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    selected.r = (selected.r + 1) % 9;
    render();
  } else if (e.key === "ArrowLeft") {
    e.preventDefault();
    selected.c = (selected.c + 8) % 9;
    render();
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    selected.c = (selected.c + 1) % 9;
    render();
  }
});

startNewGame();
