const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'];
const VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUIT_SYMBOLS = { hearts: '♥', diamonds: '♦', clubs: '♣', spades: '♠' };
const COLORS = { hearts: 'red', diamonds: 'red', clubs: 'black', spades: 'black' };

let deck = [];
let piles = {
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []]
};

let timerInterval;
let seconds = 0;
let selectedCard = null; // { pileType, pileIndex, cardIndex }

// --- Initialization ---
function initGame() {
    clearInterval(timerInterval);
    seconds = 0;
    updateTimerDisplay();
    timerInterval = setInterval(() => {
        seconds++;
        updateTimerDisplay();
    }, 1000);

    selectedCard = null;
    createDeck();
    shuffleDeck();
    dealCards();
    renderBoard();
}

function updateTimerDisplay() {
    let m = Math.floor(seconds / 60).toString().padStart(2, '0');
    let s = (seconds % 60).toString().padStart(2, '0');
    document.getElementById('timer').innerText = `${m}:${s}`;
}

function createDeck() {
    deck = [];
    for (let suit of SUITS) {
        for (let i = 0; i < VALUES.length; i++) {
            deck.push({ suit: suit, value: VALUES[i], rank: i + 1, color: COLORS[suit], faceUp: false });
        }
    }
}

function shuffleDeck() {
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
}

function dealCards() {
    piles = { stock: [], waste: [], foundations: [[], [], [], []], tableau: [[], [], [], [], [], [], []] };
    let deckIndex = 0;

    for (let i = 0; i < 7; i++) {
        for (let j = i; j < 7; j++) {
            let card = deck[deckIndex++];
            if (i === j) card.faceUp = true;
            piles.tableau[j].push(card);
        }
    }
    while (deckIndex < deck.length) {
        piles.stock.push(deck[deckIndex++]);
    }
}

// --- Interaction Logic (Tap to Select / Move) ---
function handlePileClick(pileType, pileIndex, cardIndex) {
    // Handling Stock clicks
    if (pileType === 'stock') {
        if (piles.stock.length > 0) {
            let card = piles.stock.pop();
            card.faceUp = true;
            piles.waste.push(card);
        } else {
            // Recycle waste
            while (piles.waste.length > 0) {
                let card = piles.waste.pop();
                card.faceUp = false;
                piles.stock.push(card);
            }
        }
        selectedCard = null;
        renderBoard();
        return;
    }

    // Unselect if clicking the already selected card
    if (selectedCard && selectedCard.pileType === pileType && selectedCard.pileIndex === pileIndex && selectedCard.cardIndex === cardIndex) {
        selectedCard = null;
        renderBoard();
        return;
    }

    // Try to move
    if (selectedCard) {
        let success = attemptMove(selectedCard, { pileType, pileIndex });
        if (success) {
            // Flip top card of source tableau if needed
            if (selectedCard.pileType === 'tableau') {
                let sourcePile = piles.tableau[selectedCard.pileIndex];
                if (sourcePile.length > 0 && !sourcePile[sourcePile.length - 1].faceUp) {
                    sourcePile[sourcePile.length - 1].faceUp = true;
                }
            }
            selectedCard = null;
            renderBoard();
            checkWin();
            return;
        }
    }

    // Select a card
    let clickedPile = getPileArray(pileType, pileIndex);
    if (clickedPile.length > 0 && cardIndex !== undefined) {
        let card = clickedPile[cardIndex];
        if (card.faceUp) {
            selectedCard = { pileType, pileIndex, cardIndex };
            renderBoard();
        }
    }
}

function attemptMove(source, target) {
    let sourcePile = getPileArray(source.pileType, source.pileIndex);
    let targetPile = getPileArray(target.pileType, target.pileIndex);
    let cardsToMove = sourcePile.slice(source.cardIndex);
    let bottomCard = cardsToMove[0]; // The card the user actually tapped

    if (target.pileType === 'tableau') {
        if (targetPile.length === 0) {
            if (bottomCard.rank === 13) { // King on empty
                targetPile.push(...cardsToMove);
                sourcePile.splice(source.cardIndex);
                return true;
            }
        } else {
            let targetTopCard = targetPile[targetPile.length - 1];
            if (targetTopCard.color !== bottomCard.color && targetTopCard.rank === bottomCard.rank + 1) {
                targetPile.push(...cardsToMove);
                sourcePile.splice(source.cardIndex);
                return true;
            }
        }
    } else if (target.pileType === 'foundations') {
        if (cardsToMove.length > 1) return false; // Can only move one card to foundation
        
        if (targetPile.length === 0) {
            if (bottomCard.rank === 1) { // Ace on empty
                targetPile.push(...cardsToMove);
                sourcePile.splice(source.cardIndex);
                return true;
            }
        } else {
            let targetTopCard = targetPile[targetPile.length - 1];
            if (targetTopCard.suit === bottomCard.suit && targetTopCard.rank + 1 === bottomCard.rank) {
                targetPile.push(...cardsToMove);
                sourcePile.splice(source.cardIndex);
                return true;
            }
        }
    }
    return false;
}

function getPileArray(pileType, pileIndex) {
    if (pileType === 'stock') return piles.stock;
    if (pileType === 'waste') return piles.waste;
    if (pileType === 'foundations') return piles.foundations[pileIndex];
    if (pileType === 'tableau') return piles.tableau[pileIndex];
}

// --- Rendering ---
function renderBoard() {
    renderPile('stock', piles.stock, document.getElementById('stock'));
    renderPile('waste', piles.waste, document.getElementById('waste'));
    
    for (let i = 0; i < 4; i++) {
        renderPile('foundations', piles.foundations[i], document.getElementById(`foundation-${i}`), i);
    }
    for (let i = 0; i < 7; i++) {
        renderPile('tableau', piles.tableau[i], document.getElementById(`tableau-${i}`), i);
    }
}

function renderPile(pileType, pileData, domElement, pileIndex = 0) {
    domElement.innerHTML = '';
    
    // Make empty piles clickable targets
    domElement.onclick = (e) => {
        if (e.target === domElement) handlePileClick(pileType, pileIndex);
    };

    pileData.forEach((card, cardIndex) => {
        let cardEl = document.createElement('div');
        cardEl.className = `card ${card.faceUp ? 'face-up' : 'face-down'} ${card.faceUp ? card.color : ''}`;
        
        if (pileType === 'tableau') {
            cardEl.style.top = `${cardIndex * 18}px`; // Cascading effect
            cardEl.style.zIndex = cardIndex;
        }

        // Selection highlighting
        if (selectedCard && selectedCard.pileType === pileType && selectedCard.pileIndex === pileIndex && cardIndex >= selectedCard.cardIndex) {
            cardEl.classList.add('selected');
        }

        if (card.faceUp) {
            cardEl.innerHTML = `
                <div>${card.value}</div>
                <div class="suit">${SUIT_SYMBOLS[card.suit]}</div>
            `;
        }

        cardEl.onclick = (e) => {
            e.stopPropagation();
            handlePileClick(pileType, pileIndex, cardIndex);
        };
        
        domElement.appendChild(cardEl);
    });
}

function checkWin() {
    let win = piles.foundations.every(f => f.length === 13);
    if (win) {
        clearInterval(timerInterval);
        setTimeout(() => alert(`You win! Time: ${document.getElementById('timer').innerText}`), 300);
    }
}

document.getElementById('new-game-btn').addEventListener('click', initGame);

// --- PWA Installation Logic ---
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const installBtn = document.getElementById('install-btn');
    installBtn.style.display = 'block';

    installBtn.addEventListener('click', () => {
        installBtn.style.display = 'none';
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then((choiceResult) => {
            deferredPrompt = null;
        });
    });
});

// Start Game
initGame();