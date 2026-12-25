
"use strict";

/* =========================================
   CHESS ACADEMY
   Main application script
========================================= */


/* ---------- CONFIGURATION ---------- */

const TOTAL_LEVELS = 50;

const STORAGE_KEY = "chessAcademySave_v1";

const PIECES = {
    w: {
        k: "♔",
        q: "♕",
        r: "♖",
        b: "♗",
        n: "♘",
        p: "♙"
    },
    b: {
        k: "♚",
        q: "♛",
        r: "♜",
        b: "♝",
        n: "♞",
        p: "♟"
    }
};

const PIECE_VALUES = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000
};

const OPPONENTS = [
    "Новичок",
    "Ученик",
    "Любитель",
    "Тактик",
    "Стратег",
    "Аналитик",
    "Комбинационный игрок",
    "Защитник",
    "Атакующий",
    "Опытный игрок",
    "Шахматист",
    "Тактический мастер",
    "Позиционный игрок",
    "Контратакующий",
    "Комбинист",
    "Кандидат",
    "Мастер",
    "Сильный мастер",
    "Эксперт",
    "Гроссмейстер",
    "Молодой талант",
    "Профессионал",
    "Чемпион клуба",
    "Мастер атаки",
    "Мастер защиты",
    "Сильный тактик",
    "Позиционный мастер",
    "Международный мастер",
    "Сильный международный мастер",
    "Гроссмейстер II",
    "Гроссмейстер III",
    "Элитный игрок",
    "Мастер комбинаций",
    "Чемпион страны",
    "Сильнейший соперник",
    "Супергроссмейстер",
    "Элитный гроссмейстер",
    "Мастер мирового уровня",
    "Претендент",
    "Чемпион мира",
    "Легенда шахмат",
    "Абсолютный чемпион",
    "Великий мастер",
    "Непобедимый",
    "Король тактики",
    "Король стратегии",
    "Легендарный чемпион",
    "Вершина шахмат",
    "Финальный босс",
    "Chess Academy Champion"
];

const ELO_LEVELS = Array.from(
    { length: TOTAL_LEVELS },
    (_, index) => 600 + index * 45
);


/* ---------- GAME STATE ---------- */

let chess = null;

let currentMode = "career";

let currentLevel = 1;

let selectedSquare = null;

let legalTargets = [];

let gameLocked = false;

let botThinking = false;

let gameFinished = false;

let lastMove = null;

let hintMove = null;

let toastTimeout = null;


/* ---------- SAVE DATA ---------- */

const defaultSave = {
    unlockedLevel: 1,
    completedLevels: [],
    wins: 0,
    losses: 0,
    draws: 0,
    games: 0,
    history: []
};

let saveData = loadSave();


function loadSave() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);

        if (!raw) {
            return structuredClone(defaultSave);
        }

        const parsed = JSON.parse(raw);

        return {
            ...structuredClone(defaultSave),
            ...parsed,
            completedLevels: Array.isArray(parsed.completedLevels)
                ? parsed.completedLevels
                : [],
            history: Array.isArray(parsed.history)
                ? parsed.history
                : []
        };

    } catch (error) {
        console.error("Ошибка загрузки сохранения:", error);
        return structuredClone(defaultSave);
    }
}


function saveProgress() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(saveData)
        );
    } catch (error) {
        console.error("Не удалось сохранить прогресс:", error);
        showToast("Не удалось сохранить прогресс");
    }
}


/* ---------- DOM ELEMENTS ---------- */

const $ = (id) => document.getElementById(id);

const boardElement = $("board");

const gameStatus = $("gameStatus");

const moveList = $("moveList");

const levelGrid = $("levelGrid");


/* ---------- INITIALIZATION ---------- */

document.addEventListener("DOMContentLoaded", initialize);


function initialize() {

    if (typeof Chess === "undefined") {
        showToast("Не удалось загрузить шахматную библиотеку");
        return;
    }

    chess = new Chess();

    createLevelCards();

    updateAllStats();

    bindEvents();

    renderBoard();

    showView("homeView");

}


/* ---------- EVENTS ---------- */

function bindEvents() {

    $("continueBtn").addEventListener("click", () => {
        startCareer(saveData.unlockedLevel);
    });

    $("practiceBtn").addEventListener("click", () => {
        startPractice();
    });

    $("backBtn").addEventListener("click", leaveGame);

    $("statsBack").addEventListener("click", () => {
        showView("homeView");
    });

    $("hintBtn").addEventListener("click", showHint);

    $("undoBtn").addEventListener("click", undoMove);

    $("restartBtn").addEventListener("click", restartGame);

    $("settingsBtn").addEventListener("click", openSettings);

    $("modalClose").addEventListener("click", closeSettings);

    $("modal").addEventListener("click", (event) => {
        if (event.target === $("modal")) {
            closeSettings();
        }
    });

    $("resetProgress").addEventListener("click", resetProgress);

    document.querySelectorAll(".nav-item").forEach((button) => {

        button.addEventListener("click", () => {

            const view = button.dataset.view;

            if (view === "statsView") {
                updateAllStats();
            }

            showView(view);

        });

    });

}


/* ---------- VIEW NAVIGATION ---------- */

function showView(viewId) {

    document.querySelectorAll(".view").forEach((view) => {
        view.classList.remove("active");
    });

    const target = $(viewId);

    if (target) {
        target.classList.add("active");
    }

    document.querySelectorAll(".nav-item").forEach((button) => {

        button.classList.toggle(
            "active",
            button.dataset.view === viewId
        );

    });

}


/* ---------- CAREER LEVELS ---------- */

function createLevelCards() {

    levelGrid.innerHTML = "";

    for (let i = 1; i <= TOTAL_LEVELS; i++) {

        const completed = saveData.completedLevels.includes(i);

        const unlocked = i <= saveData.unlockedLevel;

        const card = document.createElement("button");

        card.className = "level-card";

        if (completed) {
            card.classList.add("done");
        }

        card.disabled = !unlocked;

        const levelNumber = String(i).padStart(2, "0");

        const name = OPPONENTS[i - 1];

        const rating = ELO_LEVELS[i - 1];

        card.innerHTML = `
            <div class="level-num">
                ${completed ? "✓ ПРОЙДЕН" : "УРОВЕНЬ " + levelNumber}
            </div>

            <strong>${name}</strong>

            <div class="level-rating">
                ${rating} ELO
            </div>
        `;

        card.addEventListener("click", () => {

            if (unlocked) {
                startCareer(i);
            }

        });

        levelGrid.appendChild(card);

    }

    updateCareerProgress();

}


function updateCareerProgress() {

    const completed = saveData.completedLevels.length;

    const percentage = (completed / TOTAL_LEVELS) * 100;

    $("progressText").textContent =
        `${completed} / ${TOTAL_LEVELS} пройдено`;

    $("progressFill").style.width = percentage + "%";

    $("topLevel").textContent =
        String(saveData.unlockedLevel).padStart(2, "0");

    $("topWins").textContent = saveData.wins;

}


/* ---------- START GAME ---------- */

function startCareer(level) {

    if (level > saveData.unlockedLevel) {
        showToast("Сначала пройди предыдущий уровень");
        return;
    }

    currentMode = "career";

    currentLevel = level;

    startNewGame();

}


function startPractice() {

    currentMode = "practice";

    currentLevel = saveData.unlockedLevel;

    startNewGame();

}


function startNewGame() {

    chess = new Chess();

    selectedSquare = null;

    legalTargets = [];

    gameLocked = false;

    botThinking = false;

    gameFinished = false;

    lastMove = null;

    hintMove = null;

    const opponent = OPPONENTS[currentLevel - 1];

    const rating = ELO_LEVELS[currentLevel - 1];

    $("gameModeLabel").textContent =
        currentMode === "career"
            ? "КАРЬЕРА"
            : "ТРЕНИРОВКА";

    $("opponentName").textContent =
        currentMode === "career"
            ? opponent
            : "Тренировочный соперник";

    $("botName").textContent =
        currentMode === "career"
            ? opponent
            : "Компьютер";

    $("botStatus").textContent = "Компьютер";

    $("opponentElo").textContent = rating + " ELO";

    $("modeNote").textContent =
        currentMode === "career"
            ? "В карьере подсказки и отмена ходов отключены."
            : "В тренировке доступны подсказки и отмена ходов.";

    updateControlButtons();

    updateGameStatus("Твой ход. Сделай первый ход.");

    updateMoveList();

    renderBoard();

    showView("gameView");

}


/* ---------- BOARD RENDERING ---------- */

function renderBoard() {

    if (!chess || !boardElement) return;

    boardElement.innerHTML = "";

    const board = chess.board();

    for (let row = 0; row < 8; row++) {

        for (let col = 0; col < 8; col++) {

            const square = board[row][col];

            const file = "abcdefgh"[col];

            const rank = 8 - row;

            const squareName = file + rank;

            const button = document.createElement("button");

            button.className = "square";

            const isLight = (row + col) % 2 === 0;

            button.classList.add(
                isLight ? "light" : "dark"
            );

            if (selectedSquare === squareName) {
                button.classList.add("selected");
            }

            if (
                lastMove &&
                (lastMove.from === squareName ||
                lastMove.to === squareName)
            ) {
                button.classList.add("last");
            }

            if (legalTargets.includes(squareName)) {

                const isCapture = Boolean(square);

                button.classList.add(
                    isCapture ? "capture" : "legal"
                );

            }

            if (square) {

                button.textContent =
                    PIECES[square.color][square.type];

                button.classList.add(
                    square.color === "w"
                        ? "piece-white"
                        : "piece-black"
                );

            }

            button.dataset.square = squareName;

            button.addEventListener("click", () => {
                handleSquareClick(squareName);
            });

            boardElement.appendChild(button);

        }

    }

    updateTurnIndicators();

}


/* ---------- PLAYER INPUT ---------- */

function handleSquareClick(squareName) {

    if (gameLocked || botThinking || gameFinished) {
        return;
    }

    if (chess.turn() !== "w") {
        return;
    }

    const piece = chess.get(squareName);

    if (!selectedSquare) {

        if (piece && piece.color === "w") {
            selectSquare(squareName);
        }

        return;

    }

    if (selectedSquare === squareName) {

        clearSelection();

        return;

    }

    if (piece && piece.color === "w") {

        selectSquare(squareName);

        return;

    }

    const move = chess.move({
        from: selectedSquare,
        to: squareName,
        promotion: "q"
    });

    if (!move) {

        showToast("Недопустимый ход");

        clearSelection();

        return;

    }

    lastMove = {
        from: move.from,
        to: move.to
    };

    hintMove = null;

    clearSelection();

    renderBoard();

    updateMoveList();

    if (checkGameEnd()) {
        return;
    }

    updateGameStatus("Компьютер думает...");

    botThinking = true;

    updateControlButtons();

    setTimeout(makeBotMove, 450);

}


function selectSquare(squareName) {

    selectedSquare = squareName;

    const moves = chess.moves({
        square: squareName,
        verbose: true
    });

    legalTargets = moves.map((move) => move.to);

    renderBoard();

}


function clearSelection() {

    selectedSquare = null;

    legalTargets = [];

    renderBoard();

}


/* ---------- COMPUTER MOVE ---------- */

/*
   В этой первой версии используется встроенный
   поисковый алгоритм на основе оценки позиции.

   Это рабочий базовый бот, но пока не Stockfish.
   Подключение полноценного Stockfish будет отдельным
   следующим этапом.
*/

function makeBotMove() {

    if (gameFinished || !chess || chess.turn() !== "b") {

        botThinking = false;

        updateControlButtons();

        return;

    }

    const bestMove = findBestMove(chess, 2);

    if (!bestMove) {

        botThinking = false;

        checkGameEnd();

        return;

    }

    const move = chess.move({
        from: bestMove.from,
        to: bestMove.to,
        promotion: bestMove.promotion || "q"
    });

    botThinking = false;

    if (!move) {
        updateControlButtons();
        return;
    }

    lastMove = {
        from: move.from,
        to: move.to
    };

    renderBoard();

    updateMoveList();

    if (!checkGameEnd()) {

        updateGameStatus(
            chess.in_check()
                ? "Шах! Твой ход."
                : "Твой ход."
        );

    }

    updateControlButtons();

}


/* ---------- SIMPLE SEARCH ENGINE ---------- */

function findBestMove(position, depth) {

    const moves = position.moves({
        verbose: true
    });

    if (!moves.length) return null;

    let bestScore = -Infinity;

    let bestMoves = [];

    for (const move of moves) {

        const next = new Chess(position.fen());

        next.move({
            from: move.from,
            to: move.to,
            promotion: move.promotion || "q"
        });

        const score = -negamax(
            next,
            depth - 1,
            -Infinity,
            Infinity
        );

        if (score > bestScore) {

            bestScore = score;

            bestMoves = [move];

        } else if (score === bestScore) {

            bestMoves.push(move);

        }

    }

    if (!bestMoves.length) return null;

    return bestMoves[
        Math.floor(Math.random() * bestMoves.length)
    ];

}


function negamax(position, depth, alpha, beta) {

    if (position.in_checkmate()) {
        return -100000 - depth;
    }

    if (position.in_draw()) {
        return 0;
    }

    if (depth <= 0) {
        return evaluatePosition(position);
    }

    const moves = position.moves({
        verbose: true
    });

    if (!moves.length) {
        return position.in_check() ? -100000 : 0;
    }

    let bestScore = -Infinity;

    for (const move of moves) {

        const next = new Chess(position.fen());

        next.move({
            from: move.from,
            to: move.to,
            promotion: move.promotion || "q"
        });

        const score = -negamax(
            next,
            depth - 1,
            -beta,
            -alpha
        );

        bestScore = Math.max(bestScore, score);

        alpha = Math.max(alpha, score);

        if (alpha >= beta) {
            break;
        }

    }

    return bestScore;

}


function evaluatePosition(position) {

    const board = position.board();

    let score = 0;

    for (let row = 0; row < 8; row++) {

        for (let col = 0; col < 8; col++) {

            const piece = board[row][col];

            if (!piece) continue;

            let value = PIECE_VALUES[piece.type];

            const centerDistance =
                Math.abs(3.5 - col) +
                Math.abs(3.5 - row);

            if (piece.type === "n" || piece.type === "b") {
                value += Math.max(0, 20 - centerDistance * 4);
            }

            if (piece.type === "p") {

                const advancement =
                    piece.color === "w"
                        ? 6 - row
                        : row - 1;

                value += advancement * 5;

            }

            score += piece.color === "w"
                ? value
                : -value;

        }

    }

    return position.turn() === "w"
        ? score
        : -score;

}


/* ---------- HINT SYSTEM ---------- */

function showHint() {

    if (currentMode !== "practice") {
        showToast("Подсказки доступны только в тренировке");
        return;
    }

    if (gameFinished || botThinking || chess.turn() !== "w") {
        showToast("Сейчас нельзя использовать подсказку");
        return;
    }

    const bestMove = findBestMove(chess, 2);

    if (!bestMove) {
        showToast("Подходящего хода нет");
        return;
    }

    hintMove = {
        from: bestMove.from,
        to: bestMove.to
    };

    selectedSquare = bestMove.from;

    legalTargets = [bestMove.to];

    renderBoard();

    updateGameStatus(
        `Попробуй ход ${bestMove.from} → ${bestMove.to}`
    );

}


/* ---------- UNDO ---------- */

function undoMove() {

    if (currentMode !== "practice") {
        showToast("Отмена ходов отключена в карьере");
        return;
    }

    if (botThinking || gameFinished) {
        return;
    }

    if (chess.history().length === 0) {
        showToast("Пока нечего отменять");
        return;
    }

    chess.undo();

    if (chess.turn() === "b" && chess.history().length > 0) {
        chess.undo();
    }

    selectedSquare = null;

    legalTargets = [];

    lastMove = null;

    hintMove = null;

    gameFinished = false;

    renderBoard();

    updateMoveList();

    updateGameStatus("Ход отменён. Продолжай тренировку.");

    updateControlButtons();

}


/* ---------- RESTART ---------- */

function restartGame() {

    if (botThinking) {
        showToast("Подожди, компьютер делает ход");
        return;
    }

    startNewGame();

    showToast("Новая партия началась");

}


/* ---------- GAME END ---------- */

function checkGameEnd() {

    if (!chess.game_over()) {
        return false;
    }

    if (gameFinished) {
        return true;
    }

    gameFinished = true;

    botThinking = false;

    let result;

    let message;

    if (chess.in_checkmate()) {

        if (chess.turn() === "b") {

            result = "win";

            message = "Победа! Ты выиграл партию.";

        } else {

            result = "loss";

            message = "Компьютер победил. Попробуй ещё раз.";

        }

    } else {

        result = "draw";

        message = "Ничья! Хорошая партия.";

    }

    registerResult(result);

    updateGameStatus(message);

    updateControlButtons();

    if (result === "win" && currentMode === "career") {
        setTimeout(showCareerVictory, 500);
    }

    return true;

}


/* ---------- SAVE RESULT ---------- */

function registerResult(result) {

    saveData.games++;

    if (result === "win") {
        saveData.wins++;
    }

    if (result === "loss") {
        saveData.losses++;
    }

    if (result === "draw") {
        saveData.draws++;
    }

    if (
        result === "win" &&
        currentMode === "career"
    ) {

        if (!saveData.completedLevels.includes(currentLevel)) {

            saveData.completedLevels.push(currentLevel);

        }

        if (currentLevel === saveData.unlockedLevel) {

            saveData.unlockedLevel = Math.min(
                TOTAL_LEVELS,
                saveData.unlockedLevel + 1
            );

        }

    }

    const historyItem = {

        date: new Date().toLocaleString("ru-RU"),

        mode: currentMode,

        level: currentLevel,

        opponent: currentMode === "career"
            ? OPPONENTS[currentLevel - 1]
            : "Тренировка",

        result: result,

        moves: Math.floor(chess.history().length / 2)

    };

    saveData.history.unshift(historyItem);

    saveData.history = saveData.history.slice(0, 30);

    saveProgress();

    updateAllStats();

    createLevelCards();

}


/* ---------- VICTORY ---------- */

function showCareerVictory() {

    if (currentMode !== "career") return;

    if (!gameFinished) return;

    const completed = saveData.completedLevels.includes(currentLevel);

    if (!completed) return;

    if (currentLevel === TOTAL_LEVELS) {

        showToast("НЕВЕРОЯТНО! Ты прошёл всю академию!");

        return;

    }

    showToast(
        `Победа! Уровень ${currentLevel} пройден. Открыт следующий!`
    );

}


/* ---------- MOVE HISTORY ---------- */

function updateMoveList() {

    const history = chess.history();

    moveList.innerHTML = "";

    if (!history.length) {

        const empty = document.createElement("span");

        empty.className = "muted";

        empty.textContent = "Ходы появятся здесь";

        moveList.appendChild(empty);

        return;

    }

    for (let i = 0; i < history.length; i += 2) {

        const number = document.createElement("span");

        number.className = "move-num";

        number.textContent = Math.floor(i / 2) + 1 + ".";

        const white = document.createElement("span");

        white.className = "move-cell";

        white.textContent = history[i];

        const black = document.createElement("span");

        black.className = "move-cell";

        black.textContent = history[i + 1] || "—";

        moveList.append(number, white, black);

    }

    moveList.scrollTop = moveList.scrollHeight;

}


/* ---------- STATUS ---------- */

function updateGameStatus(message) {

    gameStatus.textContent = message;

}


function updateTurnIndicators() {

    const whiteTurn = chess.turn() === "w";

    $("userTurn").classList.toggle(
        "active",
        whiteTurn && !gameFinished
    );

    $("botTurn").classList.toggle(
        "active",
        !whiteTurn && !gameFinished
    );

}


/* ---------- CONTROL BUTTONS ---------- */

function updateControlButtons() {

    const isPractice = currentMode === "practice";

    $("hintBtn").disabled =
        !isPractice ||
        gameLocked ||
        botThinking ||
        gameFinished ||
        chess.turn() !== "w";

    $("undoBtn").disabled =
        !isPractice ||
        botThinking ||
        chess.history().length === 0;

    $("restartBtn").disabled = botThinking;

    updateTurnIndicators();

}


/* ---------- STATISTICS ---------- */

function updateAllStats() {

    $("topWins").textContent = saveData.wins;

    $("topLevel").textContent =
        String(saveData.unlockedLevel).padStart(2, "0");

    $("statWins").textContent = saveData.wins;

    $("statLosses").textContent = saveData.losses;

    $("statGames").textContent = saveData.games;

    $("statLevel").textContent =
        `${saveData.completedLevels.length} / ${TOTAL_LEVELS}`;

    updateCareerProgress();

    renderHistory();

}


function renderHistory() {

    const historyList = $("historyList");

    historyList.innerHTML = "";

    if (!saveData.history.length) {

        historyList.textContent =
            "Пока нет сыгранных партий.";

        return;

    }

    saveData.history.forEach((item) => {

        const row = document.createElement("div");

        row.className = "history-row";

        const left = document.createElement("span");

        left.textContent =
            `${item.opponent} · ${item.date}`;

        const right = document.createElement("strong");

        if (item.result === "win") {

            right.textContent = "ПОБЕДА";

            right.className = "result-win";

        } else if (item.result === "loss") {

            right.textContent = "ПОРАЖЕНИЕ";

            right.className = "result-loss";

        } else {

            right.textContent = "НИЧЬЯ";

        }

        row.append(left, right);

        historyList.appendChild(row);

    });

}


/* ---------- SETTINGS ---------- */

function openSettings() {

    $("modal").classList.remove("hidden");

}


function closeSettings() {

    $("modal").classList.add("hidden");

}


function resetProgress() {

    const confirmed = confirm(
        "Ты действительно хочешь удалить весь прогресс? Это действие нельзя отменить."
    );

    if (!confirmed) return;

    saveData = structuredClone(defaultSave);

    saveProgress();

    createLevelCards();

    updateAllStats();

    closeSettings();

    showToast("Прогресс сброшен");

}


/* ---------- NAVIGATION ---------- */

function leaveGame() {

    if (botThinking) {
        showToast("Подожди, компьютер делает ход");
        return;
    }

    selectedSquare = null;

    legalTargets = [];

    showView("homeView");

    createLevelCards();

    updateAllStats();

}


/* ---------- NOTIFICATIONS ---------- */

function showToast(message) {

    const toast = $("toast");

    if (!toast) return;

    toast.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {

        toast.classList.remove("show");

    }, 2600);

}


/* ---------- KEYBOARD ---------- */

document.addEventListener("keydown", (event) => {

    if (event.key === "Escape") {

        closeSettings();

    }

});
