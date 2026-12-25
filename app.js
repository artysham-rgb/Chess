
'use strict';

/* =========================================
   CHESS ACADEMY — APP.JS
   Version 2.0
   ========================================= */

(() => {
    const $ = (selector) => document.querySelector(selector);
    const $$ = (selector) => [...document.querySelectorAll(selector)];

    const STORAGE_KEY = 'chess_academy_save_v2';

    const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const PIECE_NAMES = {
        k: 'Король',
        q: 'Ферзь',
        r: 'Ладья',
        b: 'Слон',
        n: 'Конь',
        p: 'Пешка'
    };

    const LEVELS = Array.from({ length: 50 }, (_, i) => ({
        id: i + 1,
        name: [
            'Первые шаги', 'Разминка', 'Новичок', 'Тактик',
            'Начинающий', 'Ученик', 'Комбинации', 'Защитник',
            'Атакующий', 'Стратег'
        ][i % 10] + (i >= 10 ? ` ${Math.floor(i / 10) + 1}` : ''),
        elo: 600 + i * 45
    }));

    const OPPONENTS = [
        'Alex', 'Mikhail', 'Daniel', 'Oliver', 'Victor',
        'Sophia', 'Max', 'Ethan', 'Robert', 'Leo',
        'Arthur', 'David', 'Lucas', 'William', 'Anna'
    ];

    const DEFAULT_SAVE = {
        unlockedLevel: 1,
        completedLevels: [],
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        history: [],
        bestStreak: 0,
        currentStreak: 0
    };

    let save = loadSave();
    let chess = null;
    let mode = 'career';
    let currentLevel = 1;
    let selectedSquare = null;
    let legalMoves = [];
    let lastMove = null;
    let hintMove = null;
    let botThinking = false;
    let gameFinished = false;
    let moveHistory = [];
    let boardFlipped = false;
    let botTimer = null;

    /* =========================================
       SVG CHESS PIECES
       ========================================= */

    function pieceSVG(type, color) {
        const white = color === 'w';

        const fill = white ? '#fffdf3' : '#343a45';
        const stroke = white ? '#777d83' : '#141820';
        const accent = white ? '#d6d2c7' : '#68717e';
        const shadow = white ? '#c8c4b8' : '#202630';

        const common = `
            fill="${fill}"
            stroke="${stroke}"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
        `;

        const base = `
            <path d="M24 82 Q50 77 76 82 L80 89 Q50 94 20 89 Z" ${common}/>
            <path d="M28 77 Q50 73 72 77 L76 82 Q50 86 24 82 Z" fill="${accent}" stroke="${stroke}" stroke-width="1.8"/>
        `;

        const shapes = {
            p: `
                <circle cx="50" cy="31" r="12" ${common}/>
                <path d="M43 43 Q44 51 38 59 L33 76 H67 L62 59 Q56 51 57 43 Z" ${common}/>
                ${base}
            `,
            r: `
                <path d="M29 19 H39 V29 H45 V19 H55 V29 H61 V19 H71 V39 H64 L68 76 H32 L36 39 H29 Z" ${common}/>
                <path d="M39 39 H61" fill="none" stroke="${accent}" stroke-width="3"/>
                ${base}
            `,
            n: `
                <path d="M29 76 Q31 63 39 54 L33 42 Q29 34 36 27 L47 20 L44 34 L55 30 Q65 32 68 42 L64 54 Q70 64 72 76 Z" ${common}/>
                <path d="M39 42 Q50 34 63 43" fill="none" stroke="${accent}" stroke-width="3"/>
                <circle cx="54" cy="37" r="2.5" fill="${stroke}"/>
                <path d="M37 54 Q48 59 64 54" fill="none" stroke="${accent}" stroke-width="2"/>
                ${base}
            `,
            b: `
                <path d="M50 12 C39 25 37 34 44 44 L35 57 L32 76 H68 L65 57 L56 44 C63 34 61 25 50 12 Z" ${common}/>
                <path d="M43 37 L57 23" stroke="${accent}" stroke-width="3"/>
                <circle cx="50" cy="28" r="3" fill="${accent}"/>
                ${base}
            `,
            q: `
                <path d="M27 28 L37 43 L50 24 L63 43 L73 28 L67 76 H33 Z" ${common}/>
                <circle cx="27" cy="24" r="5" ${common}/>
                <circle cx="50" cy="18" r="5" ${common}/>
                <circle cx="73" cy="24" r="5" ${common}/>
                <path d="M36 55 H64" stroke="${accent}" stroke-width="3"/>
                ${base}
            `,
            k: `
                <path d="M45 13 H55 V27 H68 V36 H56 L61 48 Q66 55 66 76 H34 Q34 55 39 48 L44 36 H32 V27 H45 Z" ${common}/>
                <path d="M50 4 V20 M42 12 H58" stroke="${accent}" stroke-width="4"/>
                <path d="M39 58 H61" stroke="${accent}" stroke-width="3"/>
                ${base}
            `
        };

        return `
            <svg class="piece-svg" viewBox="0 0 100 100"
                 xmlns="http://www.w3.org/2000/svg"
                 aria-label="${white ? 'Белая' : 'Чёрная'} ${PIECE_NAMES[type]}">
                <defs>
                    <linearGradient id="piece-${type}-${color}" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stop-color="${fill}"/>
                        <stop offset="100%" stop-color="${shadow}"/>
                    </linearGradient>
                </defs>
                <g filter="drop-shadow(0 2px 1px #0003)">
                    ${shapes[type]}
                </g>
            </svg>
        `;
    }

    /* =========================================
       STORAGE
       ========================================= */

    function loadSave() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return structuredClone(DEFAULT_SAVE);

            const parsed = JSON.parse(raw);

            return {
                ...structuredClone(DEFAULT_SAVE),
                ...parsed,
                completedLevels: Array.isArray(parsed.completedLevels)
                    ? parsed.completedLevels : [],
                history: Array.isArray(parsed.history)
                    ? parsed.history : []
            };
        } catch {
            return structuredClone(DEFAULT_SAVE);
        }
    }

    function saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
        } catch (error) {
            console.warn('Не удалось сохранить прогресс:', error);
        }
    }

    /* =========================================
       DOM HELPERS
       ========================================= */

    function findElement(...selectors) {
        for (const selector of selectors) {
            const element = $(selector);
            if (element) return element;
        }
        return null;
    }

    function showToast(message) {
        let toast = findElement('#toast', '.toast');

        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'toast';
            toast.className = 'toast';
            document.body.appendChild(toast);
        }

        toast.textContent = message;
        toast.classList.add('show');

        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => {
            toast.classList.remove('show');
        }, 2500);
    }

    function showView(name) {
        const views = {
            home: ['#homeView', '#home-view', '[data-view="home"]'],
            game: ['#gameView', '#game-view', '[data-view="game"]'],
            stats: ['#statsView', '#stats-view', '[data-view="stats"]']
        };

        Object.values(views).flat().forEach(selector => {
            const element = $(selector);
            if (element) element.classList.remove('active');
        });

        const target = findElement(...(views[name] || []));
        if (target) target.classList.add('active');

        $$('.nav-item').forEach(item => {
            item.classList.toggle(
                'active',
                item.dataset.view === name
            );
        });
    }

    /* =========================================
       CAREER
       ========================================= */

    function renderLevels() {
        const container = findElement(
            '#levelGrid',
            '#levelsGrid',
            '#levels',
            '.level-grid'
        );

        if (!container) return;

        container.innerHTML = '';

        LEVELS.forEach(level => {
            const unlocked = level.id <= save.unlockedLevel;
            const completed = save.completedLevels.includes(level.id);

            const card = document.createElement('button');
            card.className = 'level-card';
            if (completed) card.classList.add('done');
            card.disabled = !unlocked;

            card.innerHTML = `
                <div class="level-num">
                    УРОВЕНЬ ${String(level.id).padStart(2, '0')}
                    ${completed ? ' ✓' : ''}
                </div>
                <strong>${level.name}</strong>
                <div class="level-rating">
                    ${level.elo} ELO
                    ${!unlocked ? ' · 🔒' : ''}
                </div>
            `;

            card.addEventListener('click', () => {
                if (unlocked) startGame('career', level.id);
            });

            container.appendChild(card);
        });

        const progress = Math.round(
            (save.completedLevels.length / LEVELS.length) * 100
        );

        const progressBar = findElement(
            '#progressBar',
            '.progress-track div'
        );

        if (progressBar) {
            progressBar.style.width = `${progress}%`;
        }

        const progressText = findElement(
            '#progressText',
            '.progress-percent'
        );

        if (progressText) {
            progressText.textContent = `${progress}%`;
        }

        updateHeaderStats();
    }

    function updateHeaderStats() {
        const level = findElement('#currentLevel', '.current-level');
        if (level) level.textContent = save.unlockedLevel;

        const wins = findElement('#headerWins', '.header-wins');
        if (wins) wins.textContent = save.wins;

        const played = findElement('#headerGames', '.header-games');
        if (played) played.textContent = save.gamesPlayed;
    }

    /* =========================================
       GAME START
       ========================================= */

    function startGame(gameMode = 'career', level = 1) {
        if (typeof Chess === 'undefined') {
            showToast('Ошибка: библиотека chess.js не загружена');
            return;
        }

        clearTimeout(botTimer);

        mode = gameMode;
        currentLevel = level;

        chess = new Chess();
        selectedSquare = null;
        legalMoves = [];
        lastMove = null;
        hintMove = null;
        botThinking = false;
        gameFinished = false;
        moveHistory = [];
        boardFlipped = false;

        const opponent = OPPONENTS[(level - 1) % OPPONENTS.length];

        const title = findElement(
            '#gameTitle',
            '#gameName',
            '.game-header h2'
        );

        if (title) {
            title.textContent = mode === 'career'
                ? `Уровень ${level}`
                : 'Тренировочная партия';
        }

        const opponentName = findElement(
            '#opponentName',
            '#botName',
            '.opponent-name'
        );

        if (opponentName) {
            opponentName.textContent = mode === 'career'
                ? opponent
                : 'Chess Academy Bot';
        }

        const elo = findElement('#opponentElo', '.opponent-elo');
        if (elo) {
            elo.textContent = mode === 'career'
                ? `${LEVELS[level - 1].elo} ELO`
                : 'Тренировка';
        }

        const careerNote = findElement(
            '#careerNote',
            '.career-note'
        );

        if (careerNote) {
            careerNote.classList.toggle('hidden', mode !== 'career');
        }

        updateControlAvailability();
        renderBoard();
        renderMoveList();
        updateGameStatus();
        showView('game');
    }

    /* =========================================
       BOARD RENDERING
       ========================================= */

    function renderBoard() {
        const board = findElement(
            '#chessBoard',
            '#board',
            '.board'
        );

        if (!board || !chess) return;

        board.innerHTML = '';

        const position = chess.board();

        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const rank = boardFlipped ? row + 1 : 8 - row;
                const file = boardFlipped ? FILES[7 - col] : FILES[col];
                const squareName = file + rank;

                const actualRow = 8 - rank;
                const actualCol = FILES.indexOf(file);
                const piece = position[actualRow][actualCol];

                const square = document.createElement('button');
                square.type = 'button';
                square.className = 'square';
                square.dataset.square = squareName;

                const isLight = (actualRow + actualCol) % 2 === 0;
                square.classList.add(isLight ? 'light' : 'dark');

                if (selectedSquare === squareName) {
                    square.classList.add('selected');
                }

                if (
                    lastMove &&
                    (lastMove.from === squareName ||
                     lastMove.to === squareName)
                ) {
                    square.classList.add('last');
                }

                if (
                    hintMove &&
                    (hintMove.from === squareName ||
                     hintMove.to === squareName)
                ) {
                    square.classList.add('hint-from');
                }

                const move = legalMoves.find(m => m.to === squareName);

                if (move) {
                    square.classList.add(
                        move.captured ? 'capture' : 'legal'
                    );
                }

                if (piece) {
                    square.innerHTML += pieceSVG(piece.type, piece.color);

                    if (
                        piece.color === 'w' &&
                        mode === 'career' ||
                        piece.color === 'w' &&
                        mode === 'practice'
                    ) {
                        square.draggable = true;
                    }
                }

                if (col === 0) {
                    const rankLabel = document.createElement('span');
                    rankLabel.className = 'board-coordinate coordinate-rank';
                    rankLabel.textContent = rank;
                    square.appendChild(rankLabel);
                }

                if (row === 7) {
                    const fileLabel = document.createElement('span');
                    fileLabel.className = 'board-coordinate coordinate-file';
                    fileLabel.textContent = file;
                    square.appendChild(fileLabel);
                }

                square.addEventListener('click', () => {
                    handleSquareClick(squareName);
                });

                square.addEventListener('dragstart', event => {
                    if (
                        !piece ||
                        piece.color !== 'w' ||
                        chess.turn() !== 'w' ||
                        gameFinished ||
                        botThinking
                    ) {
                        event.preventDefault();
                        return;
                    }

                    selectedSquare = squareName;
                    legalMoves = chess.moves({
                        square: squareName,
                        verbose: true
                    });

                    event.dataTransfer.setData('text/plain', squareName);
                    event.dataTransfer.effectAllowed = 'move';

                    setTimeout(renderBoard, 0);
                });

                square.addEventListener('dragover', event => {
                    event.preventDefault();
                    square.classList.add('drag-over');
                });

                square.addEventListener('dragleave', () => {
                    square.classList.remove('drag-over');
                });

                square.addEventListener('drop', event => {
                    event.preventDefault();
                    square.classList.remove('drag-over');

                    const from = event.dataTransfer.getData('text/plain');
                    if (from) makePlayerMove(from, squareName);
                });

                board.appendChild(square);
            }
        }
    }

    /* =========================================
       PLAYER INPUT
       ========================================= */

    function handleSquareClick(squareName) {
        if (
            !chess ||
            gameFinished ||
            botThinking ||
            chess.turn() !== 'w'
        ) return;

        const piece = chess.get(squareName);

        if (selectedSquare) {
            if (selectedSquare === squareName) {
                selectedSquare = null;
                legalMoves = [];
                renderBoard();
                return;
            }

            const legal = legalMoves.some(m => m.to === squareName);

            if (legal) {
                makePlayerMove(selectedSquare, squareName);
                return;
            }
        }

        if (piece && piece.color === 'w') {
            selectedSquare = squareName;
            legalMoves = chess.moves({
                square: squareName,
                verbose: true
            });
            hintMove = null;
            renderBoard();
            return;
        }

        selectedSquare = null;
        legalMoves = [];
        renderBoard();
    }

    function makePlayerMove(from, to) {
        if (!chess || gameFinished || botThinking) return;

        const move = chess.move({
            from,
            to,
            promotion: 'q'
        });

        if (!move) {
            selectedSquare = null;
            legalMoves = [];
            renderBoard();
            return;
        }

        lastMove = {
            from: move.from,
            to: move.to
        };

        selectedSquare = null;
        legalMoves = [];
        hintMove = null;

        moveHistory.push(move);
        afterMove();

        if (!gameFinished) {
            botThinking = true;
            updateControlAvailability();
            updateGameStatus();

            renderBoard();

            botTimer = setTimeout(() => {
                makeBotMove();
            }, 450);
        }
    }

    /* =========================================
       BOT
       ========================================= */

    const PIECE_VALUES = {
        p: 100,
        n: 320,
        b: 335,
        r: 500,
        q: 900,
        k: 20000
    };

    function evaluateBoard() {
        let score = 0;
        const board = chess.board();

        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const piece = board[row][col];
                if (!piece) continue;

                let value = PIECE_VALUES[piece.type];

                const centerDistance =
                    Math.abs(3.5 - col) +
                    Math.abs(3.5 - row);

                if (piece.type === 'p') {
                    const advancement = piece.color === 'b'
                        ? row
                        : 7 - row;

                    value += advancement * 8;
                }

                if (['n', 'b'].includes(piece.type)) {
                    value += (7 - centerDistance) * 5;
                }

                score += piece.color === 'b' ? value : -value;
            }
        }

        return score;
    }

    function minimax(depth, alpha, beta, maximizing) {
        if (depth === 0 || chess.game_over()) {
            return evaluateBoard();
        }

        const moves = chess.moves({ verbose: true });

        moves.sort((a, b) => {
            const aValue = a.captured
                ? PIECE_VALUES[a.captured] : 0;
            const bValue = b.captured
                ? PIECE_VALUES[b.captured] : 0;
            return bValue - aValue;
        });

        if (maximizing) {
            let best = -Infinity;

            for (const move of moves) {
                chess.move(move);
                const score = minimax(depth - 1, alpha, beta, false);
                chess.undo();

                best = Math.max(best, score);
                alpha = Math.max(alpha, best);

                if (beta <= alpha) break;
            }

            return best;
        } else {
            let best = Infinity;

            for (const move of moves) {
                chess.move(move);
                const score = minimax(depth - 1, alpha, beta, true);
                chess.undo();

                best = Math.min(best, score);
                beta = Math.min(beta, best);

                if (beta <= alpha) break;
            }

            return best;
        }
    }

    function chooseBotMove() {
        const moves = chess.moves({ verbose: true });
        if (!moves.length) return null;

        const depth = currentLevel >= 15 ? 3 : 2;

        let bestMove = null;
        let bestScore = Infinity;

        for (const move of moves) {
            chess.move(move);

            const score = minimax(
                depth - 1,
                -Infinity,
                Infinity,
                true
            );

            chess.undo();

            const variation = Math.random() * Math.max(
                0,
                9 - currentLevel * 0.12
            );

            if (score + variation < bestScore) {
                bestScore = score + variation;
                bestMove = move;
            }
        }

        return bestMove || moves[
            Math.floor(Math.random() * moves.length)
        ];
    }

    function makeBotMove() {
        if (!chess || gameFinished) return;

        if (chess.turn() !== 'b') {
            botThinking = false;
            return;
        }

        const move = chooseBotMove();

        if (!move) {
            botThinking = false;
            checkGameEnd();
            return;
        }

        const result = chess.move(move);

        if (result) {
            lastMove = {
                from: result.from,
                to: result.to
            };

            moveHistory.push(result);
        }

        botThinking = false;

        afterMove();
        updateControlAvailability();
    }

    /* =========================================
       MOVE PROCESSING
       ========================================= */

    function afterMove() {
        renderBoard();
        renderMoveList();
        updateGameStatus();
        checkGameEnd();
    }

    function renderMoveList() {
        const container = findElement(
            '#moveList',
            '.move-list',
            '#moves'
        );

        if (!container) return;

        container.innerHTML = '';

        for (let i = 0; i < moveHistory.length; i += 2) {
            const number = document.createElement('div');
            number.className = 'move-num';
            number.textContent = `${Math.floor(i / 2) + 1}.`;

            const white = document.createElement('div');
            white.className = 'move-cell';
            white.textContent = moveHistory[i]?.san || '';

            const black = document.createElement('div');
            black.className = 'move-cell';
            black.textContent = moveHistory[i + 1]?.san || '';

            container.append(number, white, black);
        }

        container.scrollTop = container.scrollHeight;
    }

    function updateGameStatus() {
        const status = findElement(
            '#gameStatus',
            '.game-status',
            '#statusText'
        );

        if (!status || !chess) return;

        if (gameFinished) return;

        if (botThinking) {
            status.textContent = 'Соперник обдумывает ход...';
        } else if (chess.in_check()) {
            status.textContent = 'Шах!';
        } else if (chess.turn() === 'w') {
            status.textContent = 'Ваш ход';
        } else {
            status.textContent = 'Ход соперника';
        }

        const userDot = findElement('#userTurn', '.user-turn-dot');
        const botDot = findElement('#botTurn', '.bot-turn-dot');

        if (userDot) {
            userDot.classList.toggle(
                'active',
                chess.turn() === 'w' && !botThinking
            );
        }

        if (botDot) {
            botDot.classList.toggle(
                'active',
                chess.turn() === 'b' || botThinking
            );
        }
    }

    /* =========================================
       GAME END
       ========================================= */

    function checkGameEnd() {
        if (!chess || !chess.game_over() || gameFinished) return;

        gameFinished = true;
        botThinking = false;

        let result;
        let message;

        if (chess.in_checkmate()) {
            if (chess.turn() === 'b') {
                result = 'win';
                message = 'Победа! Отличная партия.';
            } else {
                result = 'loss';
                message = 'Мат. В этот раз победил соперник.';
            }
        } else {
            result = 'draw';
            message = 'Ничья.';
        }

        save.gamesPlayed++;

        if (result === 'win') {
            save.wins++;
            save.currentStreak++;
            save.bestStreak = Math.max(
                save.bestStreak,
                save.currentStreak
            );

            if (mode === 'career') {
                if (!save.completedLevels.includes(currentLevel)) {
                    save.completedLevels.push(currentLevel);
                }

                save.unlockedLevel = Math.max(
                    save.unlockedLevel,
                    Math.min(50, currentLevel + 1)
                );
            }
        } else if (result === 'loss') {
            save.losses++;
            save.currentStreak = 0;
        } else {
            save.draws++;
        }

        save.history.unshift({
            date: new Date().toLocaleDateString('ru-RU'),
            mode,
            level: currentLevel,
            result
        });

        save.history = save.history.slice(0, 30);

        saveData();
        renderLevels();
        renderStats();
        updateControlAvailability();

        const status = findElement(
            '#gameStatus',
            '.game-status',
            '#statusText'
        );

        if (status) status.textContent = message;

        showToast(message);

        if (mode === 'career' && result === 'win') {
            setTimeout(() => {
                showToast(
                    currentLevel < 50
                        ? `Уровень ${currentLevel} пройден! Следующий открыт.`
                        : 'Ты прошёл всю карьеру!'
                );
            }, 1300);
        }
    }

    /* =========================================
       PRACTICE TOOLS
       ========================================= */

    function undoMove() {
        if (!chess || gameFinished || mode !== 'practice') {
            return;
        }

        clearTimeout(botTimer);

        if (chess.history().length === 0) return;

        chess.undo();

        if (chess.turn() === 'b' && chess.history().length > 0) {
            chess.undo();
        }

        moveHistory = chess.history({ verbose: true });

        selectedSquare = null;
        legalMoves = [];
        hintMove = null;
        botThinking = false;

        lastMove = moveHistory.length
            ? {
                from: moveHistory[moveHistory.length - 1].from,
                to: moveHistory[moveHistory.length - 1].to
            }
            : null;

        renderBoard();
        renderMoveList();
        updateGameStatus();
        updateControlAvailability();
    }

    function showHint() {
        if (
            !chess ||
            mode !== 'practice' ||
            gameFinished ||
            chess.turn() !== 'w'
        ) return;

        const move = chooseHint();

        if (!move) return;

        hintMove = {
            from: move.from,
            to: move.to
        };

        selectedSquare = move.from;
        legalMoves = chess.moves({
            square: move.from,
            verbose: true
        });

        renderBoard();
        showToast(`Попробуй ход ${move.from} → ${move.to}`);
    }

    function chooseHint() {
        const moves = chess.moves({ verbose: true });
        if (!moves.length) return null;

        let best = null;
        let bestScore = -Infinity;

        for (const move of moves) {
            let score = 0;

            if (move.captured) {
                score += PIECE_VALUES[move.captured] * 0.8;
            }

            if (move.san.includes('+')) score += 70;
            if (move.san.includes('#')) score += 10000;

            const center = ['d4', 'e4', 'd5', 'e5'];
            if (center.includes(move.to)) score += 20;

            if (score > bestScore) {
                bestScore = score;
                best = move;
            }
        }

        return best;
    }

    function restartGame() {
        startGame(mode, currentLevel);
    }

    function updateControlAvailability() {
        const practice = mode === 'practice';

        const undo = findElement('#undoBtn', '[data-action="undo"]');
        const hint = findElement('#hintBtn', '[data-action="hint"]');

        if (undo) {
            undo.disabled = !practice || gameFinished ||
                chess?.history().length === 0;
        }

        if (hint) {
            hint.disabled = !practice || gameFinished ||
                chess?.turn() !== 'w';
        }
    }

    /* =========================================
       STATISTICS
       ========================================= */

    function renderStats() {
        const values = {
            games: save.gamesPlayed,
            wins: save.wins,
            losses: save.losses,
            draws: save.draws,
            streak: save.bestStreak,
            levels: save.completedLevels.length
        };

        const mapping = {
            games: ['#statGames', '[data-stat="games"]'],
            wins: ['#statWins', '[data-stat="wins"]'],
            losses: ['#statLosses', '[data-stat="losses"]'],
            draws: ['#statDraws', '[data-stat="draws"]'],
            streak: ['#statStreak', '[data-stat="streak"]'],
            levels: ['#statLevels', '[data-stat="levels"]']
        };

        Object.entries(mapping).forEach(([key, selectors]) => {
            const element = findElement(...selectors);
            if (element) element.textContent = values[key];
        });

        const winRate = save.gamesPlayed
            ? Math.round(save.wins / save.gamesPlayed * 100)
            : 0;

        const rate = findElement('#winRate', '[data-stat="winrate"]');
        if (rate) rate.textContent = `${winRate}%`;

        renderHistory();
    }

    function renderHistory() {
        const container = findElement(
            '#historyList',
            '.history-list',
            '#gameHistory'
        );

        if (!container) return;

        container.innerHTML = '';

        if (!save.history.length) {
            container.innerHTML = `
                <p class="muted">Здесь появятся твои сыгранные партии.</p>
            `;
            return;
        }

        save.history.forEach(item => {
            const row = document.createElement('div');
            row.className = 'history-row';

            const label = item.mode === 'career'
                ? `Уровень ${item.level}`
                : 'Тренировка';

            const resultText = {
                win: 'Победа',
                loss: 'Поражение',
                draw: 'Ничья'
            }[item.result];

            row.innerHTML = `
                <span>${label}</span>
                <span>${item.date}</span>
                <strong class="result-${item.result}">
                    ${resultText}
                </strong>
            `;

            container.appendChild(row);
        });
    }

    /* =========================================
       SETTINGS
       ========================================= */

    function openSettings() {
        const modal = findElement(
            '#settingsModal',
            '.modal-backdrop'
        );

        if (modal) modal.classList.remove('hidden');
    }

    function closeSettings() {
        const modal = findElement(
            '#settingsModal',
            '.modal-backdrop'
        );

        if (modal) modal.classList.add('hidden');
    }

    function resetProgress() {
        const confirmed = confirm(
            'Ты действительно хочешь удалить весь прогресс Chess Academy?'
        );

        if (!confirmed) return;

        save = structuredClone(DEFAULT_SAVE);
        saveData();

        renderLevels();
        renderStats();
        closeSettings();

        showView('home');
        showToast('Прогресс сброшен');
    }

    /* =========================================
       EVENT LISTENERS
       ========================================= */

    function bindEvents() {
        const practiceButtons = $$(
            '#practiceBtn, [data-action="practice"]'
        );

        practiceButtons.forEach(button => {
            button.addEventListener('click', () => {
                startGame('practice', 1);
            });
        });

        const homeButtons = $$(
            '#homeBtn, [data-action="home"]'
        );

        homeButtons.forEach(button => {
            button.addEventListener('click', () => {
                clearTimeout(botTimer);
                showView('home');
            });
        });

        const statsButtons = $$(
            '#statsBtn, [data-action="stats"]'
        );

        statsButtons.forEach(button => {
            button.addEventListener('click', () => {
                renderStats();
                showView('stats');
            });
        });

        const restartButtons = $$(
            '#restartBtn, [data-action="restart"]'
        );

        restartButtons.forEach(button => {
            button.addEventListener('click', restartGame);
        });

        const undoButtons = $$(
            '#undoBtn, [data-action="undo"]'
        );

        undoButtons.forEach(button => {
            button.addEventListener('click', undoMove);
        });

        const hintButtons = $$(
            '#hintBtn, [data-action="hint"]'
        );

        hintButtons.forEach(button => {
            button.addEventListener('click', showHint);
        });

        const settingsButtons = $$(
            '#settingsBtn, [data-action="settings"]'
        );

        settingsButtons.forEach(button => {
            button.addEventListener('click', openSettings);
        });

        const closeButtons = $$(
            '#closeSettings, [data-action="close-settings"]'
        );

        closeButtons.forEach(button => {
            button.addEventListener('click', closeSettings);
        });

        const resetButtons = $$(
            '#resetProgress, [data-action="reset-progress"]'
        );

        resetButtons.forEach(button => {
            button.addEventListener('click', resetProgress);
        });

        const flipButtons = $$(
            '#flipBoard, [data-action="flip"]'
        );

        flipButtons.forEach(button => {
            button.addEventListener('click', () => {
                boardFlipped = !boardFlipped;
                renderBoard();
            });
        });

        $$('.nav-item').forEach(item => {
            item.addEventListener('click', () => {
                const view = item.dataset.view;
                if (['home', 'game', 'stats'].includes(view)) {
                    if (view === 'stats') renderStats();
                    showView(view);
                }
            });
        });

        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') closeSettings();
        });
    }

    /* =========================================
       INITIALIZATION
       ========================================= */

    function init() {
        if (typeof Chess === 'undefined') {
            console.error(
                'Chess Academy: chess.js не загружена. ' +
                'Проверь подключение библиотеки в index.html.'
            );
            showToast('Не удалось загрузить шахматный движок');
            return;
        }

        bindEvents();
        renderLevels();
        renderStats();
        updateHeaderStats();

        showView('home');

        console.log('Chess Academy успешно запущена.');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
