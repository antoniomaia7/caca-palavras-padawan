<<<<<<< HEAD
/* =========================================================
   CAÇA-PALAVRAS PADAWAN
   GAME LOGIC — V1
   =========================================================
   Lógica principal do jogo:
   - geração da grade
   - posicionamento das palavras
   - seleção por mouse/toque
   - validação
   - dicas
   - cronômetro
   - vitória
   - recompensas
   - loja
   - Premium
   - anúncios
   - ranking
========================================================= */


/* =========================================================
   GAME STATE
   Esta é a implementação legada V1. O HTML atual possui a V2
   integrada no próprio documento; por isso esta implementação é
   isolada para não redeclarar variáveis globais nem sobrescrever
   a V2 quando os arquivos são colocados na mesma pasta.
========================================================= */

(function () {

let grid = [];
let placedWords = [];
let foundWords = [];
let selectedCells = [];
let isSelecting = false;

let gameStartTime = 0;
let gameTimer = null;

let currentDifficulty = 'easy';
let currentTheme = 'classic';


/* =========================================================
   CONFIGURAÇÃO DAS DIFICULDADES
========================================================= */

const DIFFICULTIES = {

    easy: {
        name: 'Fácil',
        size: 8,
        words: 5,
        reward: 20,
        xp: 40
    },

    medium: {
        name: 'Médio',
        size: 10,
        words: 8,
        reward: 35,
        xp: 60
    },

    hard: {
        name: 'Difícil',
        size: 12,
        words: 10,
        reward: 50,
        xp: 90
    }

};


/* =========================================================
   BANCO DE PALAVRAS
========================================================= */

const WORD_BANK = [

    'PADAWAN',
    'JEDI',
    'FORCA',
    'SABRE',
    'MESTRE',
    'GALAXIA',
    'ESTRELA',
    'PLANETA',
    'ESPACO',
    'AVENTURA',
    'DESAFIO',
    'CONCENTRACAO',
    'INTELIGENCIA',
    'APRENDIZADO',
    'CONHECIMENTO',
    'EDUCACAO',
    'PALAVRA',
    'LEITURA',
    'ESTUDO',
    'ESCOLA',
    'ALUNO',
    'PROFESSOR',
    'TECNOLOGIA',
    'PROGRAMACAO',
    'LOGICA',
    'CRIATIVIDADE',
    'MEMORIA',
    'ATENCAO',
    'FOCO',
    'DISCIPLINA'

];


/* =========================================================
   DIREÇÕES
========================================================= */

const DIRECTIONS = [

    [0, 1],
    [0, -1],

    [1, 0],
    [-1, 0],

    [1, 1],
    [-1, -1],

    [1, -1],
    [-1, 1]

];


/* =========================================================
   UTILITÁRIOS
========================================================= */

function randomInt(min, max) {

    return Math.floor(
        Math.random() * (max - min + 1)
    ) + min;

}


function shuffle(array) {

    return [...array].sort(
        () => Math.random() - 0.5
    );

}


function normalizeWord(word) {

    return word
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9]/gi, '')
        .toUpperCase();

}


/* =========================================================
   GERAR GRADE VAZIA
========================================================= */

function createEmptyGrid(size) {

    grid = [];

    for (let row = 0; row < size; row++) {

        grid[row] = [];

        for (let col = 0; col < size; col++) {

            grid[row][col] = '';

        }

    }

}


/* =========================================================
   TENTAR COLOCAR PALAVRA
========================================================= */

function tryPlaceWord(word, size) {

    const directions = shuffle(DIRECTIONS);

    for (const direction of directions) {

        const [dr, dc] = direction;

        const row = randomInt(0, size - 1);
        const col = randomInt(0, size - 1);

        const endRow =
            row + dr * (word.length - 1);

        const endCol =
            col + dc * (word.length - 1);

        if (
            endRow < 0 ||
            endRow >= size ||
            endCol < 0 ||
            endCol >= size
        ) {

            continue;

        }

        let valid = true;

        for (let i = 0; i < word.length; i++) {

            const r = row + dr * i;
            const c = col + dc * i;

            if (
                grid[r][c] !== '' &&
                grid[r][c] !== word[i]
            ) {

                valid = false;
                break;

            }

        }

        if (!valid) continue;


        for (let i = 0; i < word.length; i++) {

            const r = row + dr * i;
            const c = col + dc * i;

            grid[r][c] = word[i];

        }

        placedWords.push({

            word,
            startRow: row,
            startCol: col,
            endRow,
            endCol

        });

        return true;

    }

    return false;

}


/* =========================================================
   PREENCHER ESPAÇOS VAZIOS
========================================================= */

function fillEmptyCells(size) {

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    for (let row = 0; row < size; row++) {

        for (let col = 0; col < size; col++) {

            if (grid[row][col] === '') {

                grid[row][col] =
                    letters[
                        randomInt(0, letters.length - 1)
                    ];

            }

        }

    }

}


/* =========================================================
   ESCOLHER PALAVRAS
========================================================= */

function selectWords(amount) {

    const words = shuffle(

        WORD_BANK
            .map(normalizeWord)
            .filter(word => word.length <= 12)

    );

    return words.slice(0, amount);

}


/* =========================================================
   GERAR NOVO JOGO
========================================================= */

function generateGame() {

    const config =
        DIFFICULTIES[currentDifficulty];

    createEmptyGrid(config.size);

    placedWords = [];
    foundWords = [];
    selectedCells = [];

    const words =
        selectWords(config.words);

    for (const word of words) {

        let placed = false;

        for (let attempt = 0; attempt < 100; attempt++) {

            if (
                tryPlaceWord(
                    word,
                    config.size
                )
            ) {

                placed = true;
                break;

            }

        }

    }

    fillEmptyCells(config.size);

    renderGrid();
    renderWordList();

    startTimer();

}


/* =========================================================
   RENDERIZAR GRADE
========================================================= */

function renderGrid() {

    const container =
        document.getElementById('gameGrid');

    if (!container) return;

    container.innerHTML = '';

    const size =
        DIFFICULTIES[currentDifficulty].size;

    container.style.gridTemplateColumns =
        `repeat(${size}, 1fr)`;


    for (let row = 0; row < size; row++) {

        for (let col = 0; col < size; col++) {

            const cell =
                document.createElement('div');

            cell.className = 'grid-cell';

            cell.dataset.row = row;
            cell.dataset.col = col;

            cell.textContent =
                grid[row][col];

            cell.addEventListener(
                'pointerdown',
                startSelection
            );

            cell.addEventListener(
                'pointerenter',
                continueSelection
            );

            cell.addEventListener(
                'pointerup',
                finishSelection
            );

            container.appendChild(cell);

        }

    }

}


/* =========================================================
   RENDERIZAR LISTA DE PALAVRAS
========================================================= */

function renderWordList() {

    const container =
        document.getElementById('wordList');

    if (!container) return;

    container.innerHTML = '';

    placedWords.forEach(item => {

        const element =
            document.createElement('div');

        element.className = 'word-item';

        element.dataset.word =
            item.word;

        element.textContent =
            item.word;

        container.appendChild(element);

    });

}


/* =========================================================
   SELEÇÃO
========================================================= */

function startSelection(event) {

    isSelecting = true;

    selectedCells = [];

    const cell =
        event.currentTarget;

    addSelectedCell(cell);

}


function continueSelection(event) {

    if (!isSelecting) return;

    const cell =
        event.currentTarget;

    addSelectedCell(cell);

}


function finishSelection() {

    if (!isSelecting) return;

    isSelecting = false;

    validateSelection();

}


document.addEventListener(
    'pointerup',
    () => {

        if (isSelecting) {

            isSelecting = false;

            validateSelection();

        }

    }
);


/* =========================================================
   ADICIONAR CÉLULA À SELEÇÃO
========================================================= */

function addSelectedCell(cell) {

    const row =
        Number(cell.dataset.row);

    const col =
        Number(cell.dataset.col);

    const exists =
        selectedCells.some(
            c =>
                c.row === row &&
                c.col === col
        );

    if (exists) return;

    selectedCells.push({
        row,
        col
    });

    cell.classList.add('selected');

}


/* =========================================================
   LIMPAR SELEÇÃO VISUAL
========================================================= */

function clearSelection() {

    document
        .querySelectorAll('.grid-cell.selected')
        .forEach(cell => {

            cell.classList.remove('selected');

        });

}


/* =========================================================
   OBTER PALAVRA SELECIONADA
========================================================= */

function getSelectedWord() {

    return selectedCells
        .map(cell =>
            grid[cell.row][cell.col]
        )
        .join('');

}


/* =========================================================
   PALAVRA INVERTIDA
========================================================= */

function reverseWord(word) {

    return word
        .split('')
        .reverse()
        .join('');

}


/* =========================================================
   VALIDAR SELEÇÃO
========================================================= */

function validateSelection() {

    const selected =
        normalizeWord(
            getSelectedWord()
        );

    const reversed =
        reverseWord(selected);


    const found =
        placedWords.find(item => {

            if (foundWords.includes(item.word)) {

                return false;

            }

            return (
                item.word === selected ||
                item.word === reversed
            );

        });


    if (found) {

        foundWords.push(found.word);

        markFoundWord(found);

        updateGameStats();

        playSfx(
            'sfxFound',
            0.70
        );

        showToast(
            `Encontrou: ${found.word}!`,
            'success'
        );

        checkVictory();

    } else {

        playSfx(
            'sfxError',
            0.55
        );

    }

    clearSelection();

    selectedCells = [];

}


/* =========================================================
   MARCAR PALAVRA ENCONTRADA
========================================================= */

function markFoundWord(item) {

    const rowStep =
        Math.sign(
            item.endRow -
            item.startRow
        );

    const colStep =
        Math.sign(
            item.endCol -
            item.startCol
        );

    const length =
        item.word.length;


    for (let i = 0; i < length; i++) {

        const row =
            item.startRow +
            rowStep * i;

        const col =
            item.startCol +
            colStep * i;

        const cell =
            document.querySelector(
                `.grid-cell[data-row="${row}"][data-col="${col}"]`
            );

        if (cell) {

            cell.classList.add('found');

        }

    }


    const wordElement =
        document.querySelector(
            `.word-item[data-word="${item.word}"]`
        );

    if (wordElement) {

        wordElement.classList.add('found');

    }

}


/* =========================================================
   CRONÔMETRO
========================================================= */

function startTimer() {

    clearInterval(gameTimer);

    gameStartTime =
        Date.now();

    gameTimer =
        setInterval(
            updateTimer,
            1000
        );

    updateTimer();

}


function updateTimer() {

    const elapsed =
        Math.floor(
            (Date.now() -
                gameStartTime) /
            1000
        );

    const minutes =
        Math.floor(elapsed / 60);

    const seconds =
        elapsed % 60;


    const text =
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;


    const timer =
        document.getElementById('timer');

    if (timer) {

        timer.textContent =
            text;

    }

}


function stopTimer() {

    clearInterval(gameTimer);

}


/* =========================================================
   VERIFICAR VITÓRIA
========================================================= */

function checkVictory() {

    if (
        foundWords.length !==
        placedWords.length
    ) {

        return;

    }

    stopTimer();

    showVictory();

}


/* =========================================================
   CALCULAR TEMPO FINAL
========================================================= */

function getFinalTime() {

    return Math.floor(
        (Date.now() -
            gameStartTime) /
        1000
    );

}


/* =========================================================
   OBTER USUÁRIO ATUAL
========================================================= */

function getUser() {

    if (
        typeof currentUser === 'undefined' ||
        !currentUser
    ) {

        return null;

    }


    const users =
        JSON.parse(
            localStorage.getItem(
                'cp_users'
            ) || '{}'
        );


    return users[currentUser] || null;

}


/* =========================================================
   SALVAR USUÁRIO
========================================================= */

function saveUser(user) {

    if (
        typeof currentUser === 'undefined' ||
        !currentUser
    ) {

        return;

    }


    const users =
        JSON.parse(
            localStorage.getItem(
                'cp_users'
            ) || '{}'
        );


    users[currentUser] =
        user;


    localStorage.setItem(
        'cp_users',
        JSON.stringify(users)
    );

}


/* =========================================================
   RECOMPENSA DA PARTIDA
========================================================= */

function calculateReward() {

    const config =
        DIFFICULTIES[currentDifficulty];

    let coins =
        config.reward;

    let xp =
        config.xp;


    const user =
        getUser();


    if (
        user &&
        user.premium
    ) {

        coins *= 2;

    }


    return {
        coins,
        xp
    };

}


/* =========================================================
   MOSTRAR VITÓRIA
========================================================= */

function showVictory() {

    playSfx(
        'sfxVictory',
        0.75
    );


    const user =
        getUser();


    const reward =
        calculateReward();


    const finalTime =
        getFinalTime();


    if (user) {

        user.games =
            (user.games || 0) + 1;


        user.wins =
            (user.wins || 0) + 1;


        user.words_found =
            (user.words_found || 0) +
            foundWords.length;


        user.coins =
            (user.coins || 0) +
            reward.coins;


        user.xp =
            (user.xp || 0) +
            reward.xp;


        user.streak =
            (user.streak || 0) + 1;


        if (
            !user.best_time ||
            finalTime < user.best_time
        ) {

            user.best_time =
                finalTime;

        }


        const oldLevel =
            user.level || 1;


        user.level =
            Math.floor(
                user.xp / 100
            ) + 1;


        if (
            user.level >
            oldLevel
        ) {

            playSfx(
                'sfxLevelUp',
                0.75
            );

            showToast(
                `🎉 Level Up! Nível ${user.level}`,
                'success'
            );

        }


        saveUser(user);

    }


    const rewardCoins =
        document.getElementById(
            'rewardCoins'
        );


    if (rewardCoins) {

        rewardCoins.textContent =
            '+' + reward.coins;

    }


    playSfx(
        'sfxCoin',
        0.65
    );


    const rewardXp =
        document.getElementById(
            'rewardXp'
        );


    if (rewardXp) {

        rewardXp.textContent =
            '+' + reward.xp;

    }


    const victory =
        document.getElementById(
            'victoryModal'
        );


    if (victory) {

        victory.style.display =
            'flex';

    }

}


/* =========================================================
   NOVA PARTIDA
========================================================= */

function newGame() {

    const user =
        getUser();


    if (
        user &&
        typeof user.energy === 'number' &&
        user.energy <= 0 &&
        !user.premium
    ) {

        showToast(
            'Sem energia! Recarregue para jogar.',
            'error'
        );

        return;

    }


    if (user && !user.premium) {

        user.energy =
            Math.max(
                0,
                (user.energy || 0) - 1
            );

        saveUser(user);

    }


    const modal =
        document.getElementById(
            'victoryModal'
        );


    if (modal) {

        modal.style.display =
            'none';

    }


    generateGame();

    updateGameStats();

}


/* =========================================================
   DICA
========================================================= */

function useHint() {

    const user =
        getUser();


    if (!user) return;


    if (
        user.premium
    ) {

        revealHint();

        return;

    }


    const hintCost =
        10;


    if (
        (user.coins || 0) <
        hintCost
    ) {

        playSfx(
            'sfxError',
            0.65
        );

        showToast(
            'Moedas insuficientes!',
            'error'
        );

        return;

    }


    user.coins -=
        hintCost;


    saveUser(user);


    revealHint();

}


function revealHint() {

    const remaining =
        placedWords.filter(
            item =>
                !foundWords.includes(
                    item.word
                )
        );


    if (!remaining.length) {

        return;

    }


    const item =
        remaining[
            randomInt(
                0,
                remaining.length - 1
            )
        ];


    const cell =
        document.querySelector(
            `.grid-cell[data-row="${item.startRow}"][data-col="${item.startCol}"]`
        );


    if (cell) {

        cell.classList.add(
            'hint'
        );


        setTimeout(
            () => {

                cell.classList.remove(
                    'hint'
                );

            },
            1200
        );

    }

}


/* =========================================================
   ATUALIZAR ESTATÍSTICAS DA INTERFACE
========================================================= */

function updateGameStats() {

    const user =
        getUser();


    if (!user) return;


    const coins =
        document.getElementById(
            'coins'
        );


    if (coins) {

        coins.textContent =
            user.coins || 0;

    }


    const xp =
        document.getElementById(
            'xp'
        );


    if (xp) {

        xp.textContent =
            user.xp || 0;

    }


    const level =
        document.getElementById(
            'level'
        );


    if (level) {

        level.textContent =
            user.level || 1;

    }


    const energy =
        document.getElementById(
            'energy'
        );


    if (energy) {

        energy.textContent =
            user.premium
                ? '∞'
                : `${user.energy || 0}/${user.max_energy || 5}`;

    }


    const wins =
        document.getElementById(
            'wins'
        );


    if (wins) {

        wins.textContent =
            user.wins || 0;

    }


    const streak =
        document.getElementById(
            'streak'
        );


    if (streak) {

        streak.textContent =
            user.streak || 0;

    }

}


/* =========================================================
   LOJA
========================================================= */

function buyItem(item) {

    const user =
        getUser();


    if (!user) return;


    if (
        (user.coins || 0) <
        item.price
    ) {

        playSfx(
            'sfxError',
            0.65
        );

        showToast(
            'Moedas insuficientes!',
            'error'
        );

        return;

    }


    user.coins -=
        item.price;


    if (!user.inventory) {

        user.inventory = [];

    }


    user.inventory.push(
        item.id
    );


    saveUser(user);


    playSfx(
        'sfxCoin',
        0.65
    );


    updateGameStats();


    showToast(
        `Comprado: ${item.name}!`,
        'success'
    );

}


/* =========================================================
   PREMIUM
========================================================= */

function activatePremium() {

    const user =
        getUser();


    if (!user) return;


    /*
       ATENÇÃO:
       Isto ainda é uma simulação.

       Posteriormente será substituído pelo
       pagamento real + webhook + Supabase.
    */

    user.premium =
        true;


    user.max_energy =
        999;


    user.energy =
        999;


    saveUser(user);


    updateGameStats();


    showToast(
        'Premium ativado!',
        'success'
    );

}


/* =========================================================
   ANÚNCIO RECOMPENSADO
========================================================= */

function watchAd() {

    /*
       SIMULAÇÃO TEMPORÁRIA.

       Posteriormente será substituída por
       Rewarded Ads real.
    */

    showToast(
        'Anúncio iniciado... (simulação)',
        'info'
    );


    setTimeout(
        () => {

            const user =
                getUser();


            if (!user) return;


            user.coins =
                (user.coins || 0) +
                20;


            saveUser(user);


            updateGameStats();


            playSfx(
                'sfxCoin',
                0.65
            );


            showToast(
                '+20 moedas!',
                'success'
            );

        },
        2000
    );

}


/* =========================================================
   RANKING LOCAL
========================================================= */

function loadRanking() {

    const container =
        document.getElementById(
            'rankingList'
        );


    if (!container) return;


    const users =
        JSON.parse(
            localStorage.getItem(
                'cp_users'
            ) || '{}'
        );


    const ranking =
        Object.values(users)
            .sort(
                (a, b) =>
                    (b.xp || 0) -
                    (a.xp || 0)
            )
            .slice(0, 10);


    container.innerHTML = '';


    ranking.forEach(
        (user, index) => {

            const row =
                document.createElement(
                    'div'
                );


            row.className =
                'ranking-item';


            row.innerHTML = `

                <span>
                    #${index + 1}
                </span>

                <strong>
                    ${user.username || 'Padawan'}
                </strong>

                <span>
                    ${user.xp || 0} XP
                </span>

            `;


            container.appendChild(
                row
            );

        }
    );

}


/* =========================================================
   TOAST
========================================================= */

function showToast(
    message,
    type = 'info'
) {

    /*
       Se o projeto original já possuir
       sua própria função showToast,
       ela poderá substituir esta implementação.
    */

    let container =
        document.getElementById(
            'toastContainer'
        );


    if (!container) {

        container =
            document.createElement(
                'div'
            );

        container.id =
            'toastContainer';

        container.style.position =
            'fixed';

        container.style.right =
            '20px';

        container.style.bottom =
            '80px';

        container.style.zIndex =
            '99999';

        document.body.appendChild(
            container
        );

    }


    const toast =
        document.createElement(
            'div'
        );


    toast.className =
        `toast ${type}`;


    toast.textContent =
        message;


    toast.style.padding =
        '12px 16px';

    toast.style.marginTop =
        '8px';

    toast.style.borderRadius =
        '10px';

    toast.style.background =
        'rgba(15,23,42,.95)';

    toast.style.color =
        '#fff';

    toast.style.boxShadow =
        '0 8px 25px rgba(0,0,0,.25)';


    container.appendChild(
        toast
    );


    setTimeout(
        () => {

            toast.remove();

        },
        2500
    );

}


/* =========================================================
   ÁUDIO
========================================================= */

function playSfx(
    id,
    volume = 0.7
) {

    /*
       Usa a função de áudio já integrada
       no HTML, quando disponível.
    */

    if (
        typeof window.playSfx ===
        'function' &&
        window.playSfx !== playSfx
    ) {

        window.playSfx(
            id,
            volume
        );

        return;

    }


    const audio =
        document.getElementById(
            id
        );


    if (!audio) return;


    audio.currentTime =
        0;

    audio.volume =
        volume;


    audio.play()
        .catch(
            () => {}
        );

}


/* =========================================================
   INICIALIZAÇÃO
========================================================= */

function initGameLogic() {

    /*
       Não iniciamos uma partida automaticamente
       se o sistema de login ainda não estiver pronto.
    */

    updateGameStats();

}


/* =========================================================
   EXPORTAÇÃO GLOBAL
========================================================= */

window.LegacyGameLogic = {
    generateGame,
    newGame,
    useHint,
    activatePremium,
    watchAd,
    loadRanking,
    buyItem,
    initGameLogic
};


/* =========================================================
   INIT
========================================================= */

document.addEventListener(
    'DOMContentLoaded',
    () => {

        initGameLogic();

    }
);

=======
/* =========================================================
   CAÇA-PALAVRAS PADAWAN
   GAME LOGIC — V1
   =========================================================
   Lógica principal do jogo:
   - geração da grade
   - posicionamento das palavras
   - seleção por mouse/toque
   - validação
   - dicas
   - cronômetro
   - vitória
   - recompensas
   - loja
   - Premium
   - anúncios
   - ranking
========================================================= */


/* =========================================================
   GAME STATE
   Esta é a implementação legada V1. O HTML atual possui a V2
   integrada no próprio documento; por isso esta implementação é
   isolada para não redeclarar variáveis globais nem sobrescrever
   a V2 quando os arquivos são colocados na mesma pasta.
========================================================= */

(function () {

let grid = [];
let placedWords = [];
let foundWords = [];
let selectedCells = [];
let isSelecting = false;

let gameStartTime = 0;
let gameTimer = null;

let currentDifficulty = 'easy';
let currentTheme = 'classic';


/* =========================================================
   CONFIGURAÇÃO DAS DIFICULDADES
========================================================= */

const DIFFICULTIES = {

    easy: {
        name: 'Fácil',
        size: 8,
        words: 5,
        reward: 20,
        xp: 40
    },

    medium: {
        name: 'Médio',
        size: 10,
        words: 8,
        reward: 35,
        xp: 60
    },

    hard: {
        name: 'Difícil',
        size: 12,
        words: 10,
        reward: 50,
        xp: 90
    }

};


/* =========================================================
   BANCO DE PALAVRAS
========================================================= */

const WORD_BANK = [

    'PADAWAN',
    'JEDI',
    'FORCA',
    'SABRE',
    'MESTRE',
    'GALAXIA',
    'ESTRELA',
    'PLANETA',
    'ESPACO',
    'AVENTURA',
    'DESAFIO',
    'CONCENTRACAO',
    'INTELIGENCIA',
    'APRENDIZADO',
    'CONHECIMENTO',
    'EDUCACAO',
    'PALAVRA',
    'LEITURA',
    'ESTUDO',
    'ESCOLA',
    'ALUNO',
    'PROFESSOR',
    'TECNOLOGIA',
    'PROGRAMACAO',
    'LOGICA',
    'CRIATIVIDADE',
    'MEMORIA',
    'ATENCAO',
    'FOCO',
    'DISCIPLINA'

];


/* =========================================================
   DIREÇÕES
========================================================= */

const DIRECTIONS = [

    [0, 1],
    [0, -1],

    [1, 0],
    [-1, 0],

    [1, 1],
    [-1, -1],

    [1, -1],
    [-1, 1]

];


/* =========================================================
   UTILITÁRIOS
========================================================= */

function randomInt(min, max) {

    return Math.floor(
        Math.random() * (max - min + 1)
    ) + min;

}


function shuffle(array) {

    return [...array].sort(
        () => Math.random() - 0.5
    );

}


function normalizeWord(word) {

    return word
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9]/gi, '')
        .toUpperCase();

}


/* =========================================================
   GERAR GRADE VAZIA
========================================================= */

function createEmptyGrid(size) {

    grid = [];

    for (let row = 0; row < size; row++) {

        grid[row] = [];

        for (let col = 0; col < size; col++) {

            grid[row][col] = '';

        }

    }

}


/* =========================================================
   TENTAR COLOCAR PALAVRA
========================================================= */

function tryPlaceWord(word, size) {

    const directions = shuffle(DIRECTIONS);

    for (const direction of directions) {

        const [dr, dc] = direction;

        const row = randomInt(0, size - 1);
        const col = randomInt(0, size - 1);

        const endRow =
            row + dr * (word.length - 1);

        const endCol =
            col + dc * (word.length - 1);

        if (
            endRow < 0 ||
            endRow >= size ||
            endCol < 0 ||
            endCol >= size
        ) {

            continue;

        }

        let valid = true;

        for (let i = 0; i < word.length; i++) {

            const r = row + dr * i;
            const c = col + dc * i;

            if (
                grid[r][c] !== '' &&
                grid[r][c] !== word[i]
            ) {

                valid = false;
                break;

            }

        }

        if (!valid) continue;


        for (let i = 0; i < word.length; i++) {

            const r = row + dr * i;
            const c = col + dc * i;

            grid[r][c] = word[i];

        }

        placedWords.push({

            word,
            startRow: row,
            startCol: col,
            endRow,
            endCol

        });

        return true;

    }

    return false;

}


/* =========================================================
   PREENCHER ESPAÇOS VAZIOS
========================================================= */

function fillEmptyCells(size) {

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

    for (let row = 0; row < size; row++) {

        for (let col = 0; col < size; col++) {

            if (grid[row][col] === '') {

                grid[row][col] =
                    letters[
                        randomInt(0, letters.length - 1)
                    ];

            }

        }

    }

}


/* =========================================================
   ESCOLHER PALAVRAS
========================================================= */

function selectWords(amount) {

    const words = shuffle(

        WORD_BANK
            .map(normalizeWord)
            .filter(word => word.length <= 12)

    );

    return words.slice(0, amount);

}


/* =========================================================
   GERAR NOVO JOGO
========================================================= */

function generateGame() {

    const config =
        DIFFICULTIES[currentDifficulty];

    createEmptyGrid(config.size);

    placedWords = [];
    foundWords = [];
    selectedCells = [];

    const words =
        selectWords(config.words);

    for (const word of words) {

        let placed = false;

        for (let attempt = 0; attempt < 100; attempt++) {

            if (
                tryPlaceWord(
                    word,
                    config.size
                )
            ) {

                placed = true;
                break;

            }

        }

    }

    fillEmptyCells(config.size);

    renderGrid();
    renderWordList();

    startTimer();

}


/* =========================================================
   RENDERIZAR GRADE
========================================================= */

function renderGrid() {

    const container =
        document.getElementById('gameGrid');

    if (!container) return;

    container.innerHTML = '';

    const size =
        DIFFICULTIES[currentDifficulty].size;

    container.style.gridTemplateColumns =
        `repeat(${size}, 1fr)`;


    for (let row = 0; row < size; row++) {

        for (let col = 0; col < size; col++) {

            const cell =
                document.createElement('div');

            cell.className = 'grid-cell';

            cell.dataset.row = row;
            cell.dataset.col = col;

            cell.textContent =
                grid[row][col];

            cell.addEventListener(
                'pointerdown',
                startSelection
            );

            cell.addEventListener(
                'pointerenter',
                continueSelection
            );

            cell.addEventListener(
                'pointerup',
                finishSelection
            );

            container.appendChild(cell);

        }

    }

}


/* =========================================================
   RENDERIZAR LISTA DE PALAVRAS
========================================================= */

function renderWordList() {

    const container =
        document.getElementById('wordList');

    if (!container) return;

    container.innerHTML = '';

    placedWords.forEach(item => {

        const element =
            document.createElement('div');

        element.className = 'word-item';

        element.dataset.word =
            item.word;

        element.textContent =
            item.word;

        container.appendChild(element);

    });

}


/* =========================================================
   SELEÇÃO
========================================================= */

function startSelection(event) {

    isSelecting = true;

    selectedCells = [];

    const cell =
        event.currentTarget;

    addSelectedCell(cell);

}


function continueSelection(event) {

    if (!isSelecting) return;

    const cell =
        event.currentTarget;

    addSelectedCell(cell);

}


function finishSelection() {

    if (!isSelecting) return;

    isSelecting = false;

    validateSelection();

}


document.addEventListener(
    'pointerup',
    () => {

        if (isSelecting) {

            isSelecting = false;

            validateSelection();

        }

    }
);


/* =========================================================
   ADICIONAR CÉLULA À SELEÇÃO
========================================================= */

function addSelectedCell(cell) {

    const row =
        Number(cell.dataset.row);

    const col =
        Number(cell.dataset.col);

    const exists =
        selectedCells.some(
            c =>
                c.row === row &&
                c.col === col
        );

    if (exists) return;

    selectedCells.push({
        row,
        col
    });

    cell.classList.add('selected');

}


/* =========================================================
   LIMPAR SELEÇÃO VISUAL
========================================================= */

function clearSelection() {

    document
        .querySelectorAll('.grid-cell.selected')
        .forEach(cell => {

            cell.classList.remove('selected');

        });

}


/* =========================================================
   OBTER PALAVRA SELECIONADA
========================================================= */

function getSelectedWord() {

    return selectedCells
        .map(cell =>
            grid[cell.row][cell.col]
        )
        .join('');

}


/* =========================================================
   PALAVRA INVERTIDA
========================================================= */

function reverseWord(word) {

    return word
        .split('')
        .reverse()
        .join('');

}


/* =========================================================
   VALIDAR SELEÇÃO
========================================================= */

function validateSelection() {

    const selected =
        normalizeWord(
            getSelectedWord()
        );

    const reversed =
        reverseWord(selected);


    const found =
        placedWords.find(item => {

            if (foundWords.includes(item.word)) {

                return false;

            }

            return (
                item.word === selected ||
                item.word === reversed
            );

        });


    if (found) {

        foundWords.push(found.word);

        markFoundWord(found);

        updateGameStats();

        playSfx(
            'sfxFound',
            0.70
        );

        showToast(
            `Encontrou: ${found.word}!`,
            'success'
        );

        checkVictory();

    } else {

        playSfx(
            'sfxError',
            0.55
        );

    }

    clearSelection();

    selectedCells = [];

}


/* =========================================================
   MARCAR PALAVRA ENCONTRADA
========================================================= */

function markFoundWord(item) {

    const rowStep =
        Math.sign(
            item.endRow -
            item.startRow
        );

    const colStep =
        Math.sign(
            item.endCol -
            item.startCol
        );

    const length =
        item.word.length;


    for (let i = 0; i < length; i++) {

        const row =
            item.startRow +
            rowStep * i;

        const col =
            item.startCol +
            colStep * i;

        const cell =
            document.querySelector(
                `.grid-cell[data-row="${row}"][data-col="${col}"]`
            );

        if (cell) {

            cell.classList.add('found');

        }

    }


    const wordElement =
        document.querySelector(
            `.word-item[data-word="${item.word}"]`
        );

    if (wordElement) {

        wordElement.classList.add('found');

    }

}


/* =========================================================
   CRONÔMETRO
========================================================= */

function startTimer() {

    clearInterval(gameTimer);

    gameStartTime =
        Date.now();

    gameTimer =
        setInterval(
            updateTimer,
            1000
        );

    updateTimer();

}


function updateTimer() {

    const elapsed =
        Math.floor(
            (Date.now() -
                gameStartTime) /
            1000
        );

    const minutes =
        Math.floor(elapsed / 60);

    const seconds =
        elapsed % 60;


    const text =
        `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;


    const timer =
        document.getElementById('timer');

    if (timer) {

        timer.textContent =
            text;

    }

}


function stopTimer() {

    clearInterval(gameTimer);

}


/* =========================================================
   VERIFICAR VITÓRIA
========================================================= */

function checkVictory() {

    if (
        foundWords.length !==
        placedWords.length
    ) {

        return;

    }

    stopTimer();

    showVictory();

}


/* =========================================================
   CALCULAR TEMPO FINAL
========================================================= */

function getFinalTime() {

    return Math.floor(
        (Date.now() -
            gameStartTime) /
        1000
    );

}


/* =========================================================
   OBTER USUÁRIO ATUAL
========================================================= */

function getUser() {

    if (
        typeof currentUser === 'undefined' ||
        !currentUser
    ) {

        return null;

    }


    const users =
        JSON.parse(
            localStorage.getItem(
                'cp_users'
            ) || '{}'
        );


    return users[currentUser] || null;

}


/* =========================================================
   SALVAR USUÁRIO
========================================================= */

function saveUser(user) {

    if (
        typeof currentUser === 'undefined' ||
        !currentUser
    ) {

        return;

    }


    const users =
        JSON.parse(
            localStorage.getItem(
                'cp_users'
            ) || '{}'
        );


    users[currentUser] =
        user;


    localStorage.setItem(
        'cp_users',
        JSON.stringify(users)
    );

}


/* =========================================================
   RECOMPENSA DA PARTIDA
========================================================= */

function calculateReward() {

    const config =
        DIFFICULTIES[currentDifficulty];

    let coins =
        config.reward;

    let xp =
        config.xp;


    const user =
        getUser();


    if (
        user &&
        user.premium
    ) {

        coins *= 2;

    }


    return {
        coins,
        xp
    };

}


/* =========================================================
   MOSTRAR VITÓRIA
========================================================= */

function showVictory() {

    playSfx(
        'sfxVictory',
        0.75
    );


    const user =
        getUser();


    const reward =
        calculateReward();


    const finalTime =
        getFinalTime();


    if (user) {

        user.games =
            (user.games || 0) + 1;


        user.wins =
            (user.wins || 0) + 1;


        user.words_found =
            (user.words_found || 0) +
            foundWords.length;


        user.coins =
            (user.coins || 0) +
            reward.coins;


        user.xp =
            (user.xp || 0) +
            reward.xp;


        user.streak =
            (user.streak || 0) + 1;


        if (
            !user.best_time ||
            finalTime < user.best_time
        ) {

            user.best_time =
                finalTime;

        }


        const oldLevel =
            user.level || 1;


        user.level =
            Math.floor(
                user.xp / 100
            ) + 1;


        if (
            user.level >
            oldLevel
        ) {

            playSfx(
                'sfxLevelUp',
                0.75
            );

            showToast(
                `🎉 Level Up! Nível ${user.level}`,
                'success'
            );

        }


        saveUser(user);

    }


    const rewardCoins =
        document.getElementById(
            'rewardCoins'
        );


    if (rewardCoins) {

        rewardCoins.textContent =
            '+' + reward.coins;

    }


    playSfx(
        'sfxCoin',
        0.65
    );


    const rewardXp =
        document.getElementById(
            'rewardXp'
        );


    if (rewardXp) {

        rewardXp.textContent =
            '+' + reward.xp;

    }


    const victory =
        document.getElementById(
            'victoryModal'
        );


    if (victory) {

        victory.style.display =
            'flex';

    }

}


/* =========================================================
   NOVA PARTIDA
========================================================= */

function newGame() {

    const user =
        getUser();


    if (
        user &&
        typeof user.energy === 'number' &&
        user.energy <= 0 &&
        !user.premium
    ) {

        showToast(
            'Sem energia! Recarregue para jogar.',
            'error'
        );

        return;

    }


    if (user && !user.premium) {

        user.energy =
            Math.max(
                0,
                (user.energy || 0) - 1
            );

        saveUser(user);

    }


    const modal =
        document.getElementById(
            'victoryModal'
        );


    if (modal) {

        modal.style.display =
            'none';

    }


    generateGame();

    updateGameStats();

}


/* =========================================================
   DICA
========================================================= */

function useHint() {

    const user =
        getUser();


    if (!user) return;


    if (
        user.premium
    ) {

        revealHint();

        return;

    }


    const hintCost =
        10;


    if (
        (user.coins || 0) <
        hintCost
    ) {

        playSfx(
            'sfxError',
            0.65
        );

        showToast(
            'Moedas insuficientes!',
            'error'
        );

        return;

    }


    user.coins -=
        hintCost;


    saveUser(user);


    revealHint();

}


function revealHint() {

    const remaining =
        placedWords.filter(
            item =>
                !foundWords.includes(
                    item.word
                )
        );


    if (!remaining.length) {

        return;

    }


    const item =
        remaining[
            randomInt(
                0,
                remaining.length - 1
            )
        ];


    const cell =
        document.querySelector(
            `.grid-cell[data-row="${item.startRow}"][data-col="${item.startCol}"]`
        );


    if (cell) {

        cell.classList.add(
            'hint'
        );


        setTimeout(
            () => {

                cell.classList.remove(
                    'hint'
                );

            },
            1200
        );

    }

}


/* =========================================================
   ATUALIZAR ESTATÍSTICAS DA INTERFACE
========================================================= */

function updateGameStats() {

    const user =
        getUser();


    if (!user) return;


    const coins =
        document.getElementById(
            'coins'
        );


    if (coins) {

        coins.textContent =
            user.coins || 0;

    }


    const xp =
        document.getElementById(
            'xp'
        );


    if (xp) {

        xp.textContent =
            user.xp || 0;

    }


    const level =
        document.getElementById(
            'level'
        );


    if (level) {

        level.textContent =
            user.level || 1;

    }


    const energy =
        document.getElementById(
            'energy'
        );


    if (energy) {

        energy.textContent =
            user.premium
                ? '∞'
                : `${user.energy || 0}/${user.max_energy || 5}`;

    }


    const wins =
        document.getElementById(
            'wins'
        );


    if (wins) {

        wins.textContent =
            user.wins || 0;

    }


    const streak =
        document.getElementById(
            'streak'
        );


    if (streak) {

        streak.textContent =
            user.streak || 0;

    }

}


/* =========================================================
   LOJA
========================================================= */

function buyItem(item) {

    const user =
        getUser();


    if (!user) return;


    if (
        (user.coins || 0) <
        item.price
    ) {

        playSfx(
            'sfxError',
            0.65
        );

        showToast(
            'Moedas insuficientes!',
            'error'
        );

        return;

    }


    user.coins -=
        item.price;


    if (!user.inventory) {

        user.inventory = [];

    }


    user.inventory.push(
        item.id
    );


    saveUser(user);


    playSfx(
        'sfxCoin',
        0.65
    );


    updateGameStats();


    showToast(
        `Comprado: ${item.name}!`,
        'success'
    );

}


/* =========================================================
   PREMIUM
========================================================= */

function activatePremium() {

    const user =
        getUser();


    if (!user) return;


    /*
       ATENÇÃO:
       Isto ainda é uma simulação.

       Posteriormente será substituído pelo
       pagamento real + webhook + Supabase.
    */

    user.premium =
        true;


    user.max_energy =
        999;


    user.energy =
        999;


    saveUser(user);


    updateGameStats();


    showToast(
        'Premium ativado!',
        'success'
    );

}


/* =========================================================
   ANÚNCIO RECOMPENSADO
========================================================= */

function watchAd() {

    /*
       SIMULAÇÃO TEMPORÁRIA.

       Posteriormente será substituída por
       Rewarded Ads real.
    */

    showToast(
        'Anúncio iniciado... (simulação)',
        'info'
    );


    setTimeout(
        () => {

            const user =
                getUser();


            if (!user) return;


            user.coins =
                (user.coins || 0) +
                20;


            saveUser(user);


            updateGameStats();


            playSfx(
                'sfxCoin',
                0.65
            );


            showToast(
                '+20 moedas!',
                'success'
            );

        },
        2000
    );

}


/* =========================================================
   RANKING LOCAL
========================================================= */

function loadRanking() {

    const container =
        document.getElementById(
            'rankingList'
        );


    if (!container) return;


    const users =
        JSON.parse(
            localStorage.getItem(
                'cp_users'
            ) || '{}'
        );


    const ranking =
        Object.values(users)
            .sort(
                (a, b) =>
                    (b.xp || 0) -
                    (a.xp || 0)
            )
            .slice(0, 10);


    container.innerHTML = '';


    ranking.forEach(
        (user, index) => {

            const row =
                document.createElement(
                    'div'
                );


            row.className =
                'ranking-item';


            row.innerHTML = `

                <span>
                    #${index + 1}
                </span>

                <strong>
                    ${user.username || 'Padawan'}
                </strong>

                <span>
                    ${user.xp || 0} XP
                </span>

            `;


            container.appendChild(
                row
            );

        }
    );

}


/* =========================================================
   TOAST
========================================================= */

function showToast(
    message,
    type = 'info'
) {

    /*
       Se o projeto original já possuir
       sua própria função showToast,
       ela poderá substituir esta implementação.
    */

    let container =
        document.getElementById(
            'toastContainer'
        );


    if (!container) {

        container =
            document.createElement(
                'div'
            );

        container.id =
            'toastContainer';

        container.style.position =
            'fixed';

        container.style.right =
            '20px';

        container.style.bottom =
            '80px';

        container.style.zIndex =
            '99999';

        document.body.appendChild(
            container
        );

    }


    const toast =
        document.createElement(
            'div'
        );


    toast.className =
        `toast ${type}`;


    toast.textContent =
        message;


    toast.style.padding =
        '12px 16px';

    toast.style.marginTop =
        '8px';

    toast.style.borderRadius =
        '10px';

    toast.style.background =
        'rgba(15,23,42,.95)';

    toast.style.color =
        '#fff';

    toast.style.boxShadow =
        '0 8px 25px rgba(0,0,0,.25)';


    container.appendChild(
        toast
    );


    setTimeout(
        () => {

            toast.remove();

        },
        2500
    );

}


/* =========================================================
   ÁUDIO
========================================================= */

function playSfx(
    id,
    volume = 0.7
) {

    /*
       Usa a função de áudio já integrada
       no HTML, quando disponível.
    */

    if (
        typeof window.playSfx ===
        'function' &&
        window.playSfx !== playSfx
    ) {

        window.playSfx(
            id,
            volume
        );

        return;

    }


    const audio =
        document.getElementById(
            id
        );


    if (!audio) return;


    audio.currentTime =
        0;

    audio.volume =
        volume;


    audio.play()
        .catch(
            () => {}
        );

}


/* =========================================================
   INICIALIZAÇÃO
========================================================= */

function initGameLogic() {

    /*
       Não iniciamos uma partida automaticamente
       se o sistema de login ainda não estiver pronto.
    */

    updateGameStats();

}


/* =========================================================
   EXPORTAÇÃO GLOBAL
========================================================= */

window.LegacyGameLogic = {
    generateGame,
    newGame,
    useHint,
    activatePremium,
    watchAd,
    loadRanking,
    buyItem,
    initGameLogic
};


/* =========================================================
   INIT
========================================================= */

document.addEventListener(
    'DOMContentLoaded',
    () => {

        initGameLogic();

    }
);

>>>>>>> 64e00fc08876932b6248e3645a78629ddbddc9f1
})();