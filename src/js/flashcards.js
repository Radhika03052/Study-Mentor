/* ==================== FLASHCARDS CONTROLLER ==================== */
import State from './state.js';

class FlashcardsController {
  constructor() {
    this.activeDeckId = null;
    this.activeCardsList = [];
    this.currentCardIndex = 0;
    this.isCardFlipped = false;

    // Cache Subviews
    this.decksView = document.getElementById('decks-container-view');
    this.studyView = document.getElementById('deck-study-view');
    this.manageView = document.getElementById('deck-manage-view');

    // Decks List Grid
    this.decksGrid = document.getElementById('decks-list-grid');

    // Study Elements
    this.studyDeckTitle = document.getElementById('study-deck-title');
    this.studyProgressFill = document.getElementById('study-progress-fill');
    this.studyProgressRatio = document.getElementById('study-progress-ratio');
    this.studyCardElement = document.getElementById('study-flashcard');
    this.cardFrontText = document.getElementById('card-front-text');
    this.cardBackText = document.getElementById('card-back-text');
    this.gradingBar = document.getElementById('study-grading-bar');

    // Manage Cards Elements
    this.manageDeckTitle = document.getElementById('manage-deck-title');
    this.addCardForm = document.getElementById('add-card-form');
    this.cardFrontInput = document.getElementById('card-front-input');
    this.cardBackInput = document.getElementById('card-back-input');
    this.cardsEditList = document.getElementById('deck-cards-edit-list');

    // Create Deck Modal Elements
    this.deckModal = document.getElementById('deck-modal');
    this.deckForm = document.getElementById('deck-form');
    this.deckTitleInput = document.getElementById('deck-title-input');
    this.deckDescInput = document.getElementById('deck-desc-input');
  }

  init() {
    this.setupEventListeners();
    this.renderDecks();
  }

  setupEventListeners() {
    // New Deck Trigger
    document.getElementById('new-deck-btn').addEventListener('click', () => {
      this.openDeckModal();
    });

    // Close Deck Modal
    document.getElementById('deck-modal-close').addEventListener('click', () => this.closeDeckModal());
    document.getElementById('deck-modal-cancel').addEventListener('click', () => this.closeDeckModal());
    this.deckModal.addEventListener('click', (e) => {
      if (e.target === this.deckModal) this.closeDeckModal();
    });

    // Submit Deck Form
    this.deckForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const title = this.deckTitleInput.value.trim();
      const desc = this.deckDescInput.value.trim();
      
      State.saveDeck(title, desc);
      this.closeDeckModal();
    });

    // Back buttons
    document.getElementById('study-back-btn').addEventListener('click', () => this.showSubview('decks'));
    document.getElementById('manage-back-btn').addEventListener('click', () => this.showSubview('decks'));

    // Flip Card Click Action
    this.studyCardElement.addEventListener('click', () => this.flipCard());

    // Active Recall Grading buttons
    document.querySelectorAll('.btn-grade').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const grade = e.currentTarget.dataset.grade;
        this.submitCardGrade(grade);
      });
    });

    // Submit New Card Form
    this.addCardForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const front = this.cardFrontInput.value.trim();
      const back = this.cardBackInput.value.trim();

      State.addCardToDeck(this.activeDeckId, front, back);
      
      this.cardFrontInput.value = '';
      this.cardBackInput.value = '';
      this.cardFrontInput.focus();
      
      this.renderManageCards();
    });

    // Listen to state changes
    window.addEventListener('stateChanged', () => {
      this.renderDecks();
      if (this.activeDeckId && this.manageView.classList.contains('active-subview')) {
        this.renderManageCards();
      }
    });
  }

  openDeckModal() {
    this.deckForm.reset();
    this.deckModal.classList.add('active');
    this.deckTitleInput.focus();
  }

  closeDeckModal() {
    this.deckModal.classList.remove('active');
    this.deckForm.reset();
  }

  showSubview(subviewName) {
    // Hide all subviews
    this.decksView.classList.remove('active-subview');
    this.studyView.classList.remove('active-subview');
    this.manageView.classList.remove('active-subview');

    if (subviewName === 'decks') {
      this.activeDeckId = null;
      this.decksView.classList.add('active-subview');
      this.renderDecks();
    } else if (subviewName === 'study') {
      this.studyView.classList.add('active-subview');
    } else if (subviewName === 'manage') {
      this.manageView.classList.add('active-subview');
    }
  }

  /* ==================== DECKS VIEW GRID ==================== */
  renderDecks() {
    const decks = State.getDecks();
    this.decksGrid.innerHTML = '';

    if (decks.length === 0) {
      this.decksGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          No decks created yet. Add your first study deck to get started!
        </div>
      `;
      return;
    }

    decks.forEach(deck => {
      const card = document.createElement('div');
      card.className = 'deck-card glass';
      
      // Calculate review status ratio
      const totalCards = deck.cards.length;
      const easyReviewed = deck.cards.filter(c => c.easeLevel === 'easy').length;
      const progressPercent = totalCards > 0 ? Math.round((easyReviewed / totalCards) * 100) : 0;

      card.innerHTML = `
        <div class="deck-title-row">
          <h4>${this.escapeHTML(deck.title)}</h4>
          <button class="card-action-btn delete-deck-btn" title="Delete Deck" style="color: var(--text-muted); hover: color: var(--color-danger)">
            &times;
          </button>
        </div>
        <p class="deck-desc">${this.escapeHTML(deck.desc) || '<span style="font-style:italic">No description</span>'}</p>
        
        <div style="display: flex; flex-direction: column; gap: 4px;">
          <div class="progress-bar-bg" style="height: 4px;">
            <div class="progress-bar-fill" style="width: ${progressPercent}%; background: var(--color-purple);"></div>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--text-muted);">
            <span>Mastery: ${progressPercent}%</span>
            <span>${totalCards} Cards</span>
          </div>
        </div>

        <div class="deck-actions">
          <button class="btn btn-secondary manage-deck-btn" style="padding: 6px 12px; font-size: 0.8rem;">Edit Cards</button>
          <button class="btn btn-primary study-deck-btn" style="padding: 6px 12px; font-size: 0.8rem; background: var(--color-purple);" ${totalCards === 0 ? 'disabled title="Add cards first!"' : ''}>
            Study Now
          </button>
        </div>
      `;

      // Attach button events
      card.querySelector('.delete-deck-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Are you sure you want to delete deck "${deck.title}"?`)) {
          State.deleteDeck(deck.id);
        }
      });

      card.querySelector('.manage-deck-btn').addEventListener('click', () => {
        this.openManageCards(deck.id);
      });

      const studyBtn = card.querySelector('.study-deck-btn');
      if (studyBtn) {
        studyBtn.addEventListener('click', () => {
          this.startStudySession(deck.id);
        });
      }

      this.decksGrid.appendChild(card);
    });
  }

  /* ==================== STUDY DECK SESSION ==================== */
  startStudySession(deckId) {
    const deck = State.getDecks().find(d => d.id === deckId);
    if (!deck || deck.cards.length === 0) return;

    this.activeDeckId = deckId;
    this.studyDeckTitle.textContent = `Deck: ${deck.title}`;
    
    // Sort so cards that are "new" or "hard" show up first, or keep standard order
    this.activeCardsList = [...deck.cards];
    this.currentCardIndex = 0;
    
    this.showSubview('study');
    this.loadCard();
  }

  loadCard() {
    this.isCardFlipped = false;
    this.studyCardElement.classList.remove('flipped');
    this.gradingBar.classList.add('hidden');

    const total = this.activeCardsList.length;
    const current = this.currentCardIndex;

    if (current >= total) {
      // Completed State
      this.studyProgressFill.style.width = '100%';
      this.studyProgressRatio.textContent = `Finished!`;
      this.cardFrontText.innerHTML = `<span style="font-weight: 700; color: var(--color-green);">Deck Completed!</span><br><span style="font-size:0.9rem; font-weight:normal; color:var(--text-secondary)">You have reviewed all cards in this deck.</span>`;
      this.cardBackText.textContent = '';
      this.studyCardElement.style.pointerEvents = 'none'; // disable flips
      return;
    }

    this.studyCardElement.style.pointerEvents = 'auto';
    const card = this.activeCardsList[current];
    
    this.cardFrontText.textContent = card.front;
    this.cardBackText.textContent = card.back;

    // Progress percentage
    const pct = (current / total) * 100;
    this.studyProgressFill.style.width = `${pct}%`;
    this.studyProgressRatio.textContent = `Card ${current + 1} of ${total}`;
  }

  flipCard() {
    if (this.currentCardIndex >= this.activeCardsList.length) return;
    
    this.isCardFlipped = !this.isCardFlipped;
    if (this.isCardFlipped) {
      this.studyCardElement.classList.add('flipped');
      this.gradingBar.classList.remove('hidden');
    } else {
      this.studyCardElement.classList.remove('flipped');
      this.gradingBar.classList.add('hidden');
    }
  }

  submitCardGrade(rating) {
    const card = this.activeCardsList[this.currentCardIndex];
    State.recordCardReview(this.activeDeckId, card.id, rating);
    
    // Switch to next card
    this.currentCardIndex++;
    
    // Animate transition smoothly
    this.studyCardElement.classList.remove('flipped');
    this.gradingBar.classList.add('hidden');
    
    setTimeout(() => {
      this.loadCard();
    }, 200);
  }

  /* ==================== MANAGE CARDS VIEW ==================== */
  openManageCards(deckId) {
    const deck = State.getDecks().find(d => d.id === deckId);
    if (!deck) return;

    this.activeDeckId = deckId;
    this.manageDeckTitle.textContent = `Edit Deck: ${deck.title}`;
    
    this.cardFrontInput.value = '';
    this.cardBackInput.value = '';

    this.showSubview('manage');
    this.renderManageCards();
  }

  renderManageCards() {
    const deck = State.getDecks().find(d => d.id === this.activeDeckId);
    if (!deck) return;

    this.cardsEditList.innerHTML = '';

    if (deck.cards.length === 0) {
      this.cardsEditList.innerHTML = `<li class="empty-state">No cards in this deck. Add your first card above!</li>`;
      return;
    }

    // Sort cards descending by creation time (reverse of order added)
    const reversedCards = [...deck.cards].reverse();

    reversedCards.forEach(card => {
      const li = document.createElement('li');
      li.className = 'card-edit-item';
      
      let easeTagHTML = '';
      if (card.easeLevel !== 'new') {
        easeTagHTML = `<span class="tag-priority priority-${card.easeLevel === 'easy' ? 'low' : card.easeLevel === 'medium' ? 'medium' : 'high'}" style="font-size:0.6rem; padding: 1px 4px; margin-left: 6px;">${card.easeLevel}</span>`;
      }

      li.innerHTML = `
        <div class="card-edit-texts">
          <div class="card-edit-front">
            ${this.escapeHTML(card.front)}
            ${easeTagHTML}
          </div>
          <div class="card-edit-back">${this.escapeHTML(card.back)}</div>
        </div>
        <button class="card-action-btn delete-card-btn" title="Delete Card" style="color: var(--color-danger)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
          </svg>
        </button>
      `;

      li.querySelector('.delete-card-btn').addEventListener('click', () => {
        if (confirm('Delete this flashcard?')) {
          State.deleteCardFromDeck(this.activeDeckId, card.id);
          this.renderManageCards();
        }
      });

      this.cardsEditList.appendChild(li);
    });
  }

  // Utilities
  escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }
}

export const Flashcards = new FlashcardsController();
export default Flashcards;
