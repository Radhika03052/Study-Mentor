/* ==================== QUIZ CONTROLLER ==================== */
import State from './state.js';
import Audio from './audio.js';

class QuizController {
  constructor() {
    this.activeQuiz = null;
    this.questionsBuilder = [];
    this.currentQuestionIndex = 0;
    this.score = 0;
    this.isAnswered = false;

    // Cache Subviews
    this.dashboardView = document.getElementById('quiz-dashboard-subview');
    this.playView = document.getElementById('quiz-play-view');
    this.resultsView = document.getElementById('quiz-results-view');
    this.creatorView = document.getElementById('quiz-creator-view');

    // Quizzes List Grid
    this.quizzesGrid = document.getElementById('quizzes-list-grid');

    // Play Elements
    this.playTitle = document.getElementById('quiz-play-title');
    this.playProgressFill = document.getElementById('quiz-play-progress-fill');
    this.questionCountLabel = document.getElementById('quiz-question-count');
    this.questionTextDisplay = document.getElementById('quiz-question-text');
    this.optionsContainer = document.getElementById('quiz-options-container');
    this.feedbackBar = document.getElementById('quiz-feedback-bar');
    this.feedbackText = document.getElementById('quiz-feedback-text');
    this.nextQuestionBtn = document.getElementById('quiz-next-question-btn');

    // Results Elements
    this.resultsSummaryText = document.getElementById('quiz-results-summary-text');
    this.resultsPercentScore = document.getElementById('quiz-percent-score');

    // Creator Elements
    this.quizTitleInput = document.getElementById('quiz-title-input');
    this.quizDescInput = document.getElementById('quiz-desc-input');
    this.qBuilderForm = document.getElementById('quiz-question-builder-form');
    this.qTypeSelect = document.getElementById('question-type-select');
    this.qTextInput = document.getElementById('question-text-input');
    this.optionsInputsContainer = document.getElementById('options-creator-inputs');
    this.booleanInputsContainer = document.getElementById('boolean-creator-inputs');
    
    // Multiple Choice Inputs
    this.optAInput = document.getElementById('opt-a');
    this.optBInput = document.getElementById('opt-b');
    this.optCInput = document.getElementById('opt-c');
    this.optDInput = document.getElementById('opt-d');
    this.correctOptSelect = document.getElementById('correct-option-select');
    
    // True/False Input
    this.booleanCorrectSelect = document.getElementById('boolean-correct-select');
    
    this.creatorQuestionsCountLabel = document.getElementById('creator-questions-count');
    this.creatorQuestionsPreviewList = document.getElementById('creator-questions-preview-list');

    // Alarms / Reminders modal elements
    this.reminderModal = document.getElementById('reminder-modal');
    this.reminderForm = document.getElementById('quiz-reminder-form');
    this.reminderQuizIdInput = document.getElementById('reminder-quiz-id');
    this.reminderIntervalSelect = document.getElementById('reminder-interval-select');
    this.activeRemindersList = document.getElementById('active-quiz-reminders-list');

    // Realtime alert overlay elements
    this.alertOverlay = document.getElementById('quiz-alert-overlay');
    this.alertQuizName = document.getElementById('alert-quiz-name');
    this.alertQuizDesc = document.getElementById('alert-quiz-desc');
    this.alertSnoozeBtn = document.getElementById('alert-snooze-btn');
    this.alertStartQuizBtn = document.getElementById('alert-start-quiz-btn');
    this.activeAlertReminder = null;
  }

  init() {
    this.setupEventListeners();
    this.renderQuizzes();
  }

  setupEventListeners() {
    // New Quiz trigger
    document.getElementById('new-quiz-btn').addEventListener('click', () => {
      this.openQuizCreator();
    });

    // Creator Back Button
    document.getElementById('quiz-creator-back-btn').addEventListener('click', () => this.showSubview('dashboard'));

    // Question type switch in builder
    this.qTypeSelect.addEventListener('change', (e) => {
      if (e.target.value === 'multiple') {
        this.optionsInputsContainer.classList.remove('hidden');
        this.booleanInputsContainer.classList.add('hidden');
        this.setMCQRequired(true);
      } else {
        this.optionsInputsContainer.classList.add('hidden');
        this.booleanInputsContainer.classList.remove('hidden');
        this.setMCQRequired(false);
      }
    });

    // Add Single Question Form Submit
    this.qBuilderForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const qType = this.qTypeSelect.value;
      const qText = this.qTextInput.value.trim();
      let questionObj = { type: qType, text: qText };

      if (qType === 'multiple') {
        questionObj.options = [
          this.optAInput.value.trim(),
          this.optBInput.value.trim(),
          this.optCInput.value.trim(),
          this.optDInput.value.trim()
        ];
        questionObj.correct = this.correctOptSelect.value;
      } else {
        questionObj.options = ['True', 'False'];
        questionObj.correct = this.booleanCorrectSelect.value;
      }

      this.questionsBuilder.push(questionObj);
      this.qTextInput.value = '';
      if (qType === 'multiple') {
        this.optAInput.value = '';
        this.optBInput.value = '';
        this.optCInput.value = '';
        this.optDInput.value = '';
      }
      this.qTextInput.focus();
      
      this.renderCreatorPreview();
    });

    // Save full quiz
    document.getElementById('save-full-quiz-btn').addEventListener('click', () => {
      const title = this.quizTitleInput.value.trim();
      const desc = this.quizDescInput.value.trim();

      if (!title) {
        alert('Please enter a Quiz Title!');
        this.quizTitleInput.focus();
        return;
      }

      if (this.questionsBuilder.length === 0) {
        alert('Please add at least one question to the quiz!');
        return;
      }

      State.saveQuiz({
        title,
        desc,
        questions: this.questionsBuilder
      });

      this.showSubview('dashboard');
    });

    // Quiz Play Buttons
    this.nextQuestionBtn.addEventListener('click', () => this.loadNextQuestion());
    document.getElementById('quiz-exit-btn').addEventListener('click', () => {
      if (confirm('Are you sure you want to exit the quiz? Progress will not be saved.')) {
        this.showSubview('dashboard');
      }
    });

    // Results Actions
    document.getElementById('quiz-results-retry-btn').addEventListener('click', () => {
      this.startQuiz(this.activeQuiz.id);
    });
    document.getElementById('quiz-results-finish-btn').addEventListener('click', () => {
      this.showSubview('dashboard');
    });

    // Reminder modal close actions
    document.getElementById('reminder-modal-close').addEventListener('click', () => this.closeReminderModal());
    this.reminderModal.addEventListener('click', (e) => {
      if (e.target === this.reminderModal) this.closeReminderModal();
    });

    // Add reminder form submit
    this.reminderForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const quizId = this.reminderQuizIdInput.value;
      const seconds = parseInt(this.reminderIntervalSelect.value);

      State.addReminder(quizId, seconds);
      this.renderReminderList(quizId);
    });

    // Active Reminder Alarm Alert Buttons
    this.alertSnoozeBtn.addEventListener('click', () => {
      this.alertOverlay.classList.remove('active');
      this.activeAlertReminder = null;
    });

    this.alertStartQuizBtn.addEventListener('click', () => {
      const rem = this.activeAlertReminder;
      this.alertOverlay.classList.remove('active');
      this.activeAlertReminder = null;

      // Navigate to Quiz Tab and launch quiz
      window.dispatchEvent(new CustomEvent('navigateToView', { detail: 'quiz' }));
      setTimeout(() => {
        this.startQuiz(rem.quizId);
      }, 100);
    });

    // Listen for alarms triggered
    window.addEventListener('quizReminderTriggered', (e) => {
      const reminder = e.detail;
      this.triggerReminderAlert(reminder);
    });

    // Listen for state changes
    window.addEventListener('stateChanged', () => {
      this.renderQuizzes();
    });
  }

  setMCQRequired(isRequired) {
    this.optAInput.required = isRequired;
    this.optBInput.required = isRequired;
    this.optCInput.required = isRequired;
    this.optDInput.required = isRequired;
  }

  showSubview(subviewName) {
    this.dashboardView.classList.remove('active-subview');
    this.playView.classList.remove('active-subview');
    this.resultsView.classList.remove('active-subview');
    this.creatorView.classList.remove('active-subview');

    if (subviewName === 'dashboard') {
      this.activeQuiz = null;
      this.dashboardView.classList.add('active-subview');
      this.renderQuizzes();
    } else if (subviewName === 'play') {
      this.playView.classList.add('active-subview');
    } else if (subviewName === 'results') {
      this.resultsView.classList.add('active-subview');
    } else if (subviewName === 'creator') {
      this.creatorView.classList.add('active-subview');
    }
  }

  /* ==================== QUIZ DASHBOARD VIEW ==================== */
  renderQuizzes() {
    const quizzes = State.getQuizzes();
    this.quizzesGrid.innerHTML = '';

    if (quizzes.length === 0) {
      this.quizzesGrid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          No quizzes built yet. Build your first custom study quiz to start self-assessment!
        </div>
      `;
      return;
    }

    quizzes.forEach(quiz => {
      const card = document.createElement('div');
      card.className = 'quiz-card glass';

      // Check if there are active reminders scheduled for this quiz
      const activeReminders = State.getReminders().filter(r => r.quizId === quiz.id);
      const reminderBadge = activeReminders.length > 0 
        ? `<span class="tag-priority priority-high" style="font-size:0.6rem; padding: 2px 6px;">Alarm Active</span>`
        : '';

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start;">
          <h4>${this.escapeHTML(quiz.title)}</h4>
          <button class="card-action-btn delete-quiz-btn" title="Delete Quiz" style="color: var(--text-muted); font-size: 1.2rem; line-height: 1;">
            &times;
          </button>
        </div>
        <p class="quiz-card-desc">${this.escapeHTML(quiz.desc) || '<span style="font-style:italic">No description</span>'}</p>
        
        <div class="quiz-card-footer">
          <span style="display: flex; gap: 8px; align-items: center;">
            <span>${quiz.questions.length} Questions</span>
            ${reminderBadge}
          </span>
          <div class="quiz-card-actions">
            <button class="btn btn-secondary manage-reminders-btn" style="padding: 6px 12px; font-size: 0.8rem;">Alarms</button>
            <button class="btn btn-primary start-quiz-btn" style="padding: 6px 12px; font-size: 0.8rem; background: var(--color-green);" ${quiz.questions.length === 0 ? 'disabled' : ''}>
              Take Quiz
            </button>
          </div>
        </div>
      `;

      // Event handlers
      card.querySelector('.delete-quiz-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(`Are you sure you want to delete quiz "${quiz.title}"?`)) {
          State.deleteQuiz(quiz.id);
        }
      });

      card.querySelector('.manage-reminders-btn').addEventListener('click', () => {
        this.openReminderModal(quiz.id);
      });

      card.querySelector('.start-quiz-btn').addEventListener('click', () => {
        this.startQuiz(quiz.id);
      });

      this.quizzesGrid.appendChild(card);
    });
  }

  /* ==================== QUIZ CREATOR ==================== */
  openQuizCreator() {
    this.quizTitleInput.value = '';
    this.quizDescInput.value = '';
    this.questionsBuilder = [];
    this.qBuilderForm.reset();
    this.qTypeSelect.value = 'multiple';
    this.optionsInputsContainer.classList.remove('hidden');
    this.booleanInputsContainer.classList.add('hidden');
    this.setMCQRequired(true);

    this.renderCreatorPreview();
    this.showSubview('creator');
    this.quizTitleInput.focus();
  }

  renderCreatorPreview() {
    this.creatorQuestionsCountLabel.textContent = this.questionsBuilder.length;
    this.creatorQuestionsPreviewList.innerHTML = '';

    if (this.questionsBuilder.length === 0) {
      this.creatorQuestionsPreviewList.innerHTML = `<li class="empty-state">No questions added yet.</li>`;
      return;
    }

    this.questionsBuilder.forEach((q, idx) => {
      const li = document.createElement('li');
      li.className = 'creator-q-preview-item';
      li.innerHTML = `
        <span class="creator-q-preview-text">${idx + 1}. ${this.escapeHTML(q.text)}</span>
        <button class="card-action-btn delete-q-btn" style="color: var(--color-danger)">&times;</button>
      `;

      li.querySelector('.delete-q-btn').addEventListener('click', () => {
        this.questionsBuilder.splice(idx, 1);
        this.renderCreatorPreview();
      });

      this.creatorQuestionsPreviewList.appendChild(li);
    });
  }

  /* ==================== QUIZ PLAY GAME ==================== */
  startQuiz(quizId) {
    const quiz = State.getQuizzes().find(q => q.id === quizId);
    if (!quiz || quiz.questions.length === 0) return;

    // Trigger audio resume
    Audio.init();

    this.activeQuiz = quiz;
    this.playTitle.textContent = quiz.title;
    this.currentQuestionIndex = 0;
    this.score = 0;
    
    this.showSubview('play');
    this.loadQuestion();
  }

  loadQuestion() {
    this.isAnswered = false;
    this.feedbackBar.classList.add('hidden');

    const total = this.activeQuiz.questions.length;
    const current = this.currentQuestionIndex;

    this.playProgressFill.style.width = `${(current / total) * 100}%`;
    this.questionCountLabel.textContent = `Question ${current + 1} of ${total}`;

    const q = this.activeQuiz.questions[current];
    this.questionTextDisplay.textContent = q.text;

    this.optionsContainer.innerHTML = '';

    // Render options
    q.options.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.className = 'option-btn';
      
      const optionLabel = q.type === 'multiple' ? String.fromCharCode(65 + idx) : (idx === 0 ? 'True' : 'False'); // A, B, C, D
      
      btn.innerHTML = `
        <span><strong style="margin-right:8px; color:var(--text-secondary);">${optionLabel}:</strong> ${this.escapeHTML(optText)}</span>
      `;
      btn.dataset.val = optionLabel;

      btn.addEventListener('click', (e) => this.selectOption(e.currentTarget, q));
      this.optionsContainer.appendChild(btn);
    });
  }

  selectOption(selectedBtn, question) {
    if (this.isAnswered) return;
    this.isAnswered = true;

    const chosenVal = selectedBtn.dataset.val;
    const isCorrect = chosenVal === question.correct;

    // Show feedback
    this.feedbackBar.classList.remove('hidden');

    // Disable all options
    document.querySelectorAll('.option-btn').forEach(btn => {
      btn.disabled = true;
      if (btn.dataset.val === question.correct) {
        btn.classList.add('correct');
      }
    });

    if (isCorrect) {
      this.score++;
      selectedBtn.classList.add('correct');
      this.feedbackText.textContent = 'Correct Answer! Well done.';
      this.feedbackText.className = 'correct';
      Audio.playCorrect();
    } else {
      selectedBtn.classList.add('incorrect');
      this.feedbackText.textContent = `Incorrect. Correct answer was Option ${question.correct}.`;
      this.feedbackText.className = 'incorrect';
      Audio.playIncorrect();
    }
  }

  loadNextQuestion() {
    this.currentQuestionIndex++;
    if (this.currentQuestionIndex < this.activeQuiz.questions.length) {
      this.loadQuestion();
    } else {
      this.showResults();
    }
  }

  showResults() {
    const total = this.activeQuiz.questions.length;
    const scoreVal = this.score;
    const pct = total > 0 ? Math.round((scoreVal / total) * 100) : 0;

    State.recordQuizAttempt(this.activeQuiz.id, scoreVal, total);

    this.resultsSummaryText.textContent = `You scored ${scoreVal} out of ${total} correct answers.`;
    this.resultsPercentScore.textContent = `${pct}%`;

    // Highlight score badge color
    if (pct >= 80) {
      this.resultsPercentScore.style.color = 'var(--color-green)';
      this.resultsPercentScore.style.borderColor = 'rgba(16, 185, 129, 0.2)';
    } else if (pct >= 50) {
      this.resultsPercentScore.style.color = 'var(--color-amber)';
      this.resultsPercentScore.style.borderColor = 'rgba(245, 158, 11, 0.2)';
    } else {
      this.resultsPercentScore.style.color = 'var(--color-danger)';
      this.resultsPercentScore.style.borderColor = 'rgba(239, 68, 68, 0.2)';
    }

    this.showSubview('results');
  }

  /* ==================== REMINDERS / COUNTER ALARMS ==================== */
  openReminderModal(quizId) {
    this.reminderQuizIdInput.value = quizId;
    this.reminderForm.reset();
    this.renderReminderList(quizId);
    this.reminderModal.classList.add('active');
  }

  closeReminderModal() {
    this.reminderModal.classList.remove('active');
  }

  renderReminderList(quizId) {
    const reminders = State.getReminders().filter(r => r.quizId === quizId);
    this.activeRemindersList.innerHTML = '';

    if (reminders.length === 0) {
      this.activeRemindersList.innerHTML = `<li class="empty-state">No countdown alarms scheduled.</li>`;
      return;
    }

    reminders.forEach(rem => {
      const li = document.createElement('li');
      li.className = 'reminder-list-item';
      
      // Calculate remaining seconds
      const secondsLeft = Math.max(0, Math.round((rem.triggerTime - Date.now()) / 1000));

      li.innerHTML = `
        <span>Alarm details: In <span class="reminder-timer-text" data-trigger="${rem.triggerTime}">${secondsLeft}s</span></span>
        <button class="card-action-btn delete-rem-btn" style="color: var(--color-danger)">&times;</button>
      `;

      li.querySelector('.delete-rem-btn').addEventListener('click', () => {
        State.deleteReminder(rem.id);
        this.renderReminderList(quizId);
      });

      this.activeRemindersList.appendChild(li);
    });

    // Start an interval on the modal list to show ticking countdowns
    if (!this.modalIntervalId) {
      this.modalIntervalId = setInterval(() => {
        if (!this.reminderModal.classList.contains('active')) {
          clearInterval(this.modalIntervalId);
          this.modalIntervalId = null;
          return;
        }

        document.querySelectorAll('.reminder-timer-text').forEach(span => {
          const trigger = parseInt(span.dataset.trigger);
          const left = Math.max(0, Math.round((trigger - Date.now()) / 1000));
          span.textContent = `${left}s`;
          if (left <= 0) {
            // Re-render list
            const qId = this.reminderQuizIdInput.value;
            this.renderReminderList(qId);
          }
        });
      }, 1000);
    }
  }

  /* ==================== ALERTS OR OVERLAYS ==================== */
  triggerReminderAlert(reminder) {
    this.activeAlertReminder = reminder;
    this.alertQuizName.textContent = reminder.quizTitle;
    this.alertQuizDesc.textContent = reminder.quizDesc;

    // Trigger audio resume
    Audio.init();
    
    // Play synthesis buzzer loop
    Audio.playAlarm();

    // Open Alert modal Overlay
    this.alertOverlay.classList.add('active');
  }

  // Utilities
  escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }
}

export const Quiz = new QuizController();
export default Quiz;
