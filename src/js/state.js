/* ==================== STATE MANAGEMENT SYSTEM ==================== */

// Default/Initial App State structure
const DEFAULT_STATE = {
  tasks: [],
  decks: [],
  quizzes: [],
  settings: {
    pomoDuration: 25,     // in minutes
    shortBreakDuration: 5,// in minutes
    longBreakDuration: 15,// in minutes
    dailyTarget: 4,       // in pomodoros
    alarmVolume: 50,      // percentage
    metronomeTicking: false
  },
  stats: {
    completedPomosToday: 0,
    totalPomosFinished: 0,
    cardsReviewedCount: 0,
    quizScoreAccuracy: 0, // aggregate percentage
    quizAttempts: []
  },
  reminders: [] // Array of { id, quizId, quizTitle, triggerTime, duration }
};

class StateManager {
  constructor() {
    this.key = 'cintrack_study_state';
    this.state = this.loadState();
    
    // Set up ticking active reminders check interval
    this.startRemindersCron();
  }

  // Load from LocalStorage
  loadState() {
    try {
      const data = localStorage.getItem(this.key);
      if (data) {
        const parsed = JSON.parse(data);
        // Deep merge with DEFAULT_STATE to handle legacy versions without crashing
        return {
          ...DEFAULT_STATE,
          ...parsed,
          settings: { ...DEFAULT_STATE.settings, ...parsed.settings },
          stats: { ...DEFAULT_STATE.stats, ...parsed.stats },
          tasks: parsed.tasks || [],
          decks: parsed.decks || [],
          quizzes: parsed.quizzes || [],
          reminders: parsed.reminders || []
        };
      }
    } catch (e) {
      console.error("Failed to parse local storage state", e);
    }
    return JSON.parse(JSON.stringify(DEFAULT_STATE)); // deep copy
  }

  // Save to LocalStorage
  saveState() {
    localStorage.setItem(this.key, JSON.stringify(this.state));
    // Emit notification event for reactive UI updates
    window.dispatchEvent(new CustomEvent('stateChanged', { detail: this.state }));
  }

  // Reset entire state
  resetAll() {
    this.state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    this.saveState();
  }

  // Getters
  getTasks() { return this.state.tasks; }
  getDecks() { return this.state.decks; }
  getQuizzes() { return this.state.quizzes; }
  getSettings() { return this.state.settings; }
  getStats() { return this.state.stats; }
  getReminders() { return this.state.reminders; }

  /* ==================== TASKS CONTROLS ==================== */
  saveTask(taskData) {
    if (taskData.id) {
      // Edit mode
      const idx = this.state.tasks.findIndex(t => t.id === taskData.id);
      if (idx !== -1) {
        this.state.tasks[idx] = { ...this.state.tasks[idx], ...taskData };
      }
    } else {
      // Create mode
      const newTask = {
        id: 'task_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        title: taskData.title,
        desc: taskData.desc || '',
        subject: taskData.subject || 'General',
        priority: taskData.priority || 'medium',
        estPomos: parseInt(taskData.estPomos) || 2,
        actPomos: 0,
        dueDate: taskData.dueDate || new Date().toISOString().split('T')[0],
        status: 'todo', // todo, inprogress, completed
        createdAt: new Date().toISOString()
      };
      this.state.tasks.push(newTask);
    }
    this.saveState();
  }

  updateTaskStatus(taskId, newStatus) {
    const task = this.state.tasks.find(t => t.id === taskId);
    if (task) {
      task.status = newStatus;
      this.saveState();
    }
  }

  incrementTaskPomo(taskId) {
    const task = this.state.tasks.find(t => t.id === taskId);
    if (task) {
      task.actPomos += 1;
      this.saveState();
    }
  }

  deleteTask(taskId) {
    this.state.tasks = this.state.tasks.filter(t => t.id !== taskId);
    this.saveState();
  }

  /* ==================== FLASHCARD CONTROLS ==================== */
  saveDeck(title, desc) {
    const newDeck = {
      id: 'deck_' + Date.now(),
      title: title,
      desc: desc || '',
      cards: [],
      createdAt: new Date().toISOString()
    };
    this.state.decks.push(newDeck);
    this.saveState();
  }

  addCardToDeck(deckId, front, back) {
    const deck = this.state.decks.find(d => d.id === deckId);
    if (deck) {
      deck.cards.push({
        id: 'card_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
        front: front,
        back: back,
        reviewsCount: 0,
        easeLevel: 'new' // new, hard, medium, easy
      });
      this.saveState();
    }
  }

  deleteCardFromDeck(deckId, cardId) {
    const deck = this.state.decks.find(d => d.id === deckId);
    if (deck) {
      deck.cards = deck.cards.filter(c => c.id !== cardId);
      this.saveState();
    }
  }

  deleteDeck(deckId) {
    this.state.decks = this.state.decks.filter(d => d.id !== deckId);
    this.saveState();
  }

  recordCardReview(deckId, cardId, rating) {
    const deck = this.state.decks.find(d => d.id === deckId);
    if (deck) {
      const card = deck.cards.find(c => c.id === cardId);
      if (card) {
        card.reviewsCount += 1;
        card.easeLevel = rating;
        this.state.stats.cardsReviewedCount += 1;
        this.saveState();
      }
    }
  }

  /* ==================== QUIZ CONTROLS ==================== */
  saveQuiz(quizData) {
    const newQuiz = {
      id: 'quiz_' + Date.now(),
      title: quizData.title,
      desc: quizData.desc || '',
      questions: quizData.questions || [],
      createdAt: new Date().toISOString()
    };
    this.state.quizzes.push(newQuiz);
    this.saveState();
  }

  deleteQuiz(quizId) {
    this.state.quizzes = this.state.quizzes.filter(q => q.id !== quizId);
    // Delete any reminders tied to this quiz
    this.state.reminders = this.state.reminders.filter(r => r.quizId !== quizId);
    this.saveState();
  }

  recordQuizAttempt(quizId, score, totalQuestions) {
    const accuracy = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    const attempt = {
      quizId,
      score,
      totalQuestions,
      accuracy,
      timestamp: new Date().toISOString()
    };
    this.state.stats.quizAttempts.push(attempt);
    
    // Re-calculate aggregate accuracy
    const attempts = this.state.stats.quizAttempts;
    const sumAcc = attempts.reduce((acc, curr) => acc + curr.accuracy, 0);
    this.state.stats.quizScoreAccuracy = attempts.length > 0 ? Math.round(sumAcc / attempts.length) : 0;
    
    this.saveState();
  }

  /* ==================== REMINDERS / STUDY ALARMS CONTROLS ==================== */
  addReminder(quizId, durationSeconds) {
    const quiz = this.state.quizzes.find(q => q.id === quizId);
    if (!quiz) return;
    
    const triggerTime = Date.now() + (durationSeconds * 1000);
    const newReminder = {
      id: 'rem_' + Date.now(),
      quizId: quizId,
      quizTitle: quiz.title,
      quizDesc: `${quiz.questions.length} questions`,
      triggerTime: triggerTime,
      duration: durationSeconds
    };
    
    this.state.reminders.push(newReminder);
    this.saveState();
  }

  deleteReminder(reminderId) {
    this.state.reminders = this.state.reminders.filter(r => r.id !== reminderId);
    this.saveState();
  }

  // Periodic check for quiz triggers
  startRemindersCron() {
    setInterval(() => {
      const now = Date.now();
      const triggered = [];
      
      this.state.reminders = this.state.reminders.filter(rem => {
        if (now >= rem.triggerTime) {
          triggered.push(rem);
          return false; // remove from active reminders list
        }
        return true;
      });

      if (triggered.length > 0) {
        this.saveState();
        triggered.forEach(rem => {
          // Fire event
          window.dispatchEvent(new CustomEvent('quizReminderTriggered', { detail: rem }));
        });
      }
    }, 1000);
  }

  /* ==================== SETTINGS & POMODORO STATS ==================== */
  saveSettings(newSettings) {
    this.state.settings = { ...this.state.settings, ...newSettings };
    this.saveState();
  }

  incrementPomos() {
    this.state.stats.completedPomosToday += 1;
    this.state.stats.totalPomosFinished += 1;
    this.saveState();
  }

  /* ==================== LOAD SAMPLE DEMO DATA ==================== */
  loadDemoData() {
    this.resetAll();
    
    // Sample tasks
    this.state.tasks = [
      {
        id: 'task_demo_1',
        title: 'Review Biology Lecture 3 Notes',
        desc: 'Focus on mitochondria, Krebs cycle, and active transport mechanisms.',
        subject: 'Biology',
        priority: 'high',
        estPomos: 3,
        actPomos: 1,
        dueDate: new Date().toISOString().split('T')[0],
        status: 'todo',
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_demo_2',
        title: 'Solve Chemistry Exercises 1-10',
        desc: 'Stoichiometry equations, chemical equations balancing, and molar mass equations.',
        subject: 'Chemistry',
        priority: 'medium',
        estPomos: 2,
        actPomos: 2,
        dueDate: new Date().toISOString().split('T')[0],
        status: 'inprogress',
        createdAt: new Date().toISOString()
      },
      {
        id: 'task_demo_3',
        title: 'Read English Poetry Syllabus',
        desc: 'Read "The Road Not Taken" and list visual imagery patterns.',
        subject: 'English',
        priority: 'low',
        estPomos: 1,
        actPomos: 1,
        dueDate: new Date().toISOString().split('T')[0],
        status: 'completed',
        createdAt: new Date().toISOString()
      }
    ];

    // Sample decks
    this.state.decks = [
      {
        id: 'deck_demo_1',
        title: 'Biology Key Concepts',
        desc: 'Core terminology for high school and MCAT biology.',
        cards: [
          {
            id: 'card_demo_1a',
            front: 'What is the function of Mitochondria?',
            back: 'Acts as the powerhouse of the cell. Synthesizes ATP (adenosine triphosphate) via aerobic respiration.',
            reviewsCount: 4,
            easeLevel: 'easy'
          },
          {
            id: 'card_demo_1b',
            front: 'What is Photosynthesis?',
            back: 'The process used by plants, algae and certain bacteria to harness energy from sunlight and turn it into chemical energy (glucose).',
            reviewsCount: 2,
            easeLevel: 'medium'
          },
          {
            id: 'card_demo_1c',
            front: 'Explain active transport.',
            back: 'Movement of substances across a cell membrane against their concentration gradient (from low to high concentration), requiring cellular energy (ATP).',
            reviewsCount: 0,
            easeLevel: 'new'
          }
        ],
        createdAt: new Date().toISOString()
      },
      {
        id: 'deck_demo_2',
        title: 'Spanish Vocabulary',
        desc: 'Essential verbs and phrases for conversational Spanish.',
        cards: [
          {
            id: 'card_demo_2a',
            front: 'To speak / To talk',
            back: 'Hablar',
            reviewsCount: 3,
            easeLevel: 'easy'
          },
          {
            id: 'card_demo_2b',
            front: 'Thank you very much',
            back: 'Muchas gracias',
            reviewsCount: 1,
            easeLevel: 'easy'
          }
        ],
        createdAt: new Date().toISOString()
      }
    ];

    // Sample quizzes
    this.state.quizzes = [
      {
        id: 'quiz_demo_1',
        title: 'Biology 101 Quiz',
        desc: 'A simple self-testing quiz for cell biology topics.',
        questions: [
          {
            type: 'multiple',
            text: 'Which organelle is responsible for cellular protein synthesis?',
            options: ['Golgi Apparatus', 'Ribosome', 'Lysosome', 'Nucleus'],
            correct: 'B'
          },
          {
            type: 'boolean',
            text: 'Active transport does not require cellular energy (ATP).',
            options: ['True', 'False'],
            correct: 'False'
          },
          {
            type: 'multiple',
            text: 'What is the primary green pigment involved in photosynthesis?',
            options: ['Carotenoid', 'Chlorophyll', 'Xanthophyll', 'Anthocyanin'],
            correct: 'B'
          }
        ],
        createdAt: new Date().toISOString()
      }
    ];

    // Sample stats
    this.state.stats = {
      completedPomosToday: 2,
      totalPomosFinished: 12,
      cardsReviewedCount: 10,
      quizScoreAccuracy: 75,
      quizAttempts: [
        { quizId: 'quiz_demo_1', score: 2, totalQuestions: 3, accuracy: 67, timestamp: new Date().toISOString() },
        { quizId: 'quiz_demo_1', score: 3, totalQuestions: 3, accuracy: 100, timestamp: new Date().toISOString() }
      ]
    };

    this.saveState();
  }
}

export const State = new StateManager();
export default State;
