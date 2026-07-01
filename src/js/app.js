/* ==================== MAIN APPLICATION MANAGER ==================== */
import State from './state.js';
import Audio from './audio.js';
import Tasks from './tasks.js';
import Pomodoro from './pomodoro.js';
import Flashcards from './flashcards.js';
import Quiz from './quiz.js';

class App {
  constructor() {
    this.currentView = 'dashboard';
    
    // Quotes list
    this.quotes = [
      "The secret of getting ahead is getting started. — Mark Twain",
      "It always seems impossible until it's done. — Nelson Mandela",
      "Strive for progress, not perfection. — Unknown",
      "Believe you can and you're halfway there. — Theodore Roosevelt",
      "Your talent determines what you can do. Your motivation determines how much you are willing to do. — Lou Holtz",
      "Success is the sum of small efforts, repeated day in and day out. — Robert Collier",
      "There are no shortcuts to any place worth going. — Beverly Sills",
      "Focus on being productive instead of busy. — Tim Ferriss"
    ];
  }

  init() {
    // Register views
    this.setupViewRouter();
    this.setupDashboard();
    this.setupSettingsBindings();
    this.setupDateDisplay();

    // Initialize sub-controllers
    Tasks.init();
    Pomodoro.init();
    Flashcards.init();
    Quiz.init();

    // Load initial stats
    this.renderDashboardStats();

    // Global listener for navigation events (e.g. from Pomodoro task linking)
    window.addEventListener('navigateToView', (e) => {
      this.switchView(e.detail);
    });

    // Global listener for state updates to refresh dashboard data
    window.addEventListener('stateChanged', () => {
      this.renderDashboardStats();
    });

    // If state is completely empty, populate demo data to make it look stunning instantly
    if (State.getTasks().length === 0 && State.getDecks().length === 0 && State.getQuizzes().length === 0) {
      State.loadDemoData();
    }
  }

  // SPA View Router switching logic
  setupViewRouter() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        // Resume AudioContext on first navigation gesture
        Audio.init();

        const targetView = e.currentTarget.dataset.view;
        this.switchView(targetView);
      });
    });
  }

  switchView(viewName) {
    this.currentView = viewName;

    // Toggle nav active buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
      if (btn.dataset.view === viewName) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    // Toggle view sections
    document.querySelectorAll('.view-panel').forEach(panel => {
      if (panel.id === `${viewName}-view`) {
        panel.classList.add('active');
      } else {
        panel.classList.remove('active');
      }
    });

    // Update Header Text
    const titleMap = {
      dashboard: 'Dashboard Overview',
      tasks: 'Study Planner & Kanban',
      pomodoro: 'Pomodoro Focus Timer',
      flashcards: 'Flashcard Study Decks',
      quiz: 'Self-Testing Quiz Maker',
      settings: 'App & Custom Settings'
    };
    
    const titleHeader = document.getElementById('header-view-title');
    if (titleHeader) {
      titleHeader.textContent = titleMap[viewName] || 'CinTrack Study';
    }

    // Special subview resets on nav click
    if (viewName === 'flashcards') {
      Flashcards.showSubview('decks');
    } else if (viewName === 'quiz') {
      Quiz.showSubview('dashboard');
    }

    // Refresh dashboard stats if switching to dashboard
    if (viewName === 'dashboard') {
      this.renderDashboardStats();
    }
  }

  // Dashboard logic
  setupDashboard() {
    // Welcome Quote Selector
    const welcomeQuote = document.getElementById('welcome-quote');
    const randomQuote = this.quotes[Math.floor(Math.random() * this.quotes.length)];
    if (welcomeQuote) welcomeQuote.textContent = randomQuote;

    // Greeting message based on hours
    const welcomeGreeting = document.getElementById('welcome-greeting');
    if (welcomeGreeting) {
      const hr = new Date().getHours();
      let greeting = 'Hello, Student!';
      if (hr < 12) greeting = 'Good morning, Focus!';
      else if (hr < 17) greeting = 'Good afternoon, Study!';
      else greeting = 'Good evening, Scholar!';
      welcomeGreeting.textContent = greeting;
    }

    // Quick Start Pomodoro button on Dashboard
    document.getElementById('quick-start-pomo-btn').addEventListener('click', () => {
      this.switchView('pomodoro');
    });

    // Dashboard navigation links
    document.getElementById('dash-view-all-tasks').addEventListener('click', () => {
      this.switchView('tasks');
    });

    document.getElementById('dash-study-deck-btn').addEventListener('click', () => {
      this.switchView('flashcards');
    });
  }

  renderDashboardStats() {
    const stats = State.getStats();
    const tasks = State.getTasks();
    const decks = State.getDecks();

    // 1. Render Stats values
    const statsPomos = document.getElementById('stats-pomos');
    const statsTasks = document.getElementById('stats-tasks');
    const statsCards = document.getElementById('stats-cards');
    const statsQuizzes = document.getElementById('stats-quizzes');

    // Count completed tasks
    const completedTasks = tasks.filter(t => t.status === 'completed').length;

    if (statsPomos) statsPomos.textContent = stats.totalPomosFinished;
    if (statsTasks) statsTasks.textContent = completedTasks;
    if (statsCards) statsCards.textContent = stats.cardsReviewedCount;
    if (statsQuizzes) statsQuizzes.textContent = `${stats.quizScoreAccuracy}%`;

    // 2. Focus Checklist priorities (To Do + In Progress, sorted by priority)
    const dashChecklist = document.getElementById('dash-tasks-list');
    dashChecklist.innerHTML = '';

    const pendingTasks = tasks.filter(t => t.status !== 'completed');
    
    // Sort: High priority first, then medium, then low
    const sortedPending = [...pendingTasks].sort((a, b) => {
      const w = { high: 3, medium: 2, low: 1 };
      return w[b.priority] - w[a.priority];
    });

    // Take top 5 items
    const topPending = sortedPending.slice(0, 5);

    if (topPending.length === 0) {
      dashChecklist.innerHTML = `<li class="empty-state">No pending tasks for today. Hurrah!</li>`;
    } else {
      topPending.forEach(task => {
        const li = document.createElement('li');
        li.className = 'dash-task-item';
        li.innerHTML = `
          <div class="dash-task-item-left">
            <input type="checkbox" class="dash-task-checkbox" data-id="${task.id}" id="dash-chk-${task.id}">
            <label for="dash-chk-${task.id}" class="dash-task-title">${this.escapeHTML(task.title)}</label>
          </div>
          <span class="dash-task-tag priority-${task.priority}">${task.priority}</span>
        `;

        li.querySelector('.dash-task-checkbox').addEventListener('change', (e) => {
          setTimeout(() => {
            State.updateTaskStatus(task.id, 'completed');
          }, 300);
        });

        dashChecklist.appendChild(li);
      });
    }

    // 3. Active Decks Preview on Dashboard
    const cardPreview = document.getElementById('dash-flashcard-preview');
    cardPreview.innerHTML = '';

    if (decks.length === 0) {
      cardPreview.innerHTML = `<div class="empty-state">No decks created yet. Add one in Decks view!</div>`;
    } else {
      // Find deck with most cards or first deck
      const activeDeck = [...decks].sort((a, b) => b.cards.length - a.cards.length)[0];
      
      const totalCards = activeDeck.cards.length;
      const cardSuffix = totalCards === 1 ? 'Card' : 'Cards';

      cardPreview.innerHTML = `
        <div style="display: flex; flex-direction: column; gap: 8px;">
          <h4 style="font-size:1.05rem; font-weight:700;">${this.escapeHTML(activeDeck.title)}</h4>
          <p style="font-size:0.8rem; color:var(--text-secondary); line-height:1.4;">${this.escapeHTML(activeDeck.desc) || 'No description'}</p>
          <div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px;">
            Contains <strong>${totalCards}</strong> ${cardSuffix}
          </div>
          <button id="dash-quick-review-btn" class="btn btn-secondary" style="margin-top:12px; width:100%; font-size:0.8rem; border-color:var(--color-purple); color:var(--text-primary);" ${totalCards === 0 ? 'disabled' : ''}>
            Study Deck Now
          </button>
        </div>
      `;

      const reviewBtn = cardPreview.querySelector('#dash-quick-review-btn');
      if (reviewBtn) {
        reviewBtn.addEventListener('click', () => {
          this.switchView('flashcards');
          setTimeout(() => {
            Flashcards.startStudySession(activeDeck.id);
          }, 100);
        });
      }
    }
  }

  // Settings view inputs and save bindings
  setupSettingsBindings() {
    const settings = State.getSettings();

    // Set initial configuration field inputs
    const durationPomo = document.getElementById('settings-pomo-duration');
    const durationShort = document.getElementById('settings-short-duration');
    const durationLong = document.getElementById('settings-long-duration');
    const targetDaily = document.getElementById('settings-daily-target');

    if (durationPomo) durationPomo.value = settings.pomoDuration;
    if (durationShort) durationShort.value = settings.shortBreakDuration;
    if (durationLong) durationLong.value = settings.longBreakDuration;
    if (targetDaily) targetDaily.value = settings.dailyTarget;

    // Save configuration settings button click
    document.getElementById('save-timer-settings-btn').addEventListener('click', () => {
      const pomo = parseInt(durationPomo.value) || 25;
      const sBreak = parseInt(durationShort.value) || 5;
      const lBreak = parseInt(durationLong.value) || 15;
      const target = parseInt(targetDaily.value) || 4;

      State.saveSettings({
        pomoDuration: pomo,
        shortBreakDuration: sBreak,
        longBreakDuration: lBreak,
        dailyTarget: target
      });

      alert('Timer settings saved successfully!');
    });

    // Reset Data Action Button
    document.getElementById('settings-reset-all-btn').addEventListener('click', () => {
      if (confirm('CRITICAL WARNING: This will permanently delete all your study planner tasks, flashcard decks, quizzes, alarms, and progress analytics. Are you sure you want to proceed?')) {
        State.resetAll();
        alert('All study records have been deleted.');
        window.location.reload();
      }
    });

    // Load Demo Data Button
    document.getElementById('settings-load-demo-btn').addEventListener('click', () => {
      if (confirm('This will load demo sample data into the app. Are you sure?')) {
        State.loadDemoData();
        alert('Demo data loaded successfully!');
        window.location.reload();
      }
    });
  }

  // Set local date in top header bar
  setupDateDisplay() {
    const dateText = document.getElementById('current-date-text');
    if (dateText) {
      const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
      dateText.textContent = new Date().toLocaleDateString(undefined, options);
    }
  }

  // Utilities
  escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }
}

// Instantiate and start app on page load
window.addEventListener('DOMContentLoaded', () => {
  const application = new App();
  application.init();
});
