/* ==================== POMODORO TIMER CONTROLLER ==================== */
import State from './state.js';
import Audio from './audio.js';

class PomodoroController {
  constructor() {
    this.timerId = null;
    this.mode = 'pomodoro'; // pomodoro, short, long
    this.isRunning = false;
    this.durationRemaining = 0;
    this.totalDuration = 0;
    this.activeTask = null;
    
    // SVG Progress ring circumference (2 * PI * r) -> r = 130 -> 816.8
    this.circ = 816.8;

    // Cache DOM Elements
    this.timeDisplay = document.getElementById('timer-time-display');
    this.statusLabel = document.getElementById('timer-status-label');
    this.progressCircle = document.getElementById('timer-progress-circle');
    
    this.toggleBtn = document.getElementById('timer-toggle-btn');
    this.resetBtn = document.getElementById('timer-reset-btn');
    this.skipBtn = document.getElementById('timer-skip-btn');
    
    this.playIcon = document.getElementById('play-icon');
    this.pauseIcon = document.getElementById('pause-icon');
    
    this.activeTaskCard = document.getElementById('timer-active-task-card');
    this.pomoSessionDots = document.getElementById('pomo-session-dots');
    this.pomoRoundText = document.getElementById('pomo-round-text');
    
    this.tickingToggle = document.getElementById('toggle-ticking');
    this.volumeSlider = document.getElementById('sound-volume');
    
    this.headerTicker = document.getElementById('active-pomo-ticker');
    this.headerTickerTime = document.getElementById('ticker-time');
  }

  init() {
    this.setupEventListeners();
    this.loadSettings();
    this.resetTimer();
    this.requestNotificationPermission();
  }

  setupEventListeners() {
    // Mode switcher tabs
    document.querySelectorAll('.mode-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        if (this.isRunning && !confirm('A session is currently active. Switch modes anyway?')) {
          return;
        }
        
        document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
        e.currentTarget.classList.add('active');
        
        this.mode = e.currentTarget.dataset.mode;
        this.stopTimer();
        this.resetTimer();
      });
    });

    // Control buttons
    this.toggleBtn.addEventListener('click', () => this.toggleTimer());
    this.resetBtn.addEventListener('click', () => this.resetTimer());
    this.skipBtn.addEventListener('click', () => this.skipSession());

    // Audio switches in Pomodoro side panel
    this.tickingToggle.addEventListener('change', (e) => {
      State.saveSettings({ metronomeTicking: e.target.checked });
    });

    this.volumeSlider.addEventListener('input', (e) => {
      State.saveSettings({ alarmVolume: parseInt(e.target.value) });
    });

    // Listen for Task linking events
    window.addEventListener('linkTaskToPomodoro', (e) => {
      const task = e.detail;
      this.linkTask(task);
    });

    // Listen for state changes (e.g. if settings change)
    window.addEventListener('stateChanged', () => {
      this.loadSettings();
      // Only refresh timer durations if it is not currently running
      if (!this.isRunning) {
        this.resetTimer(false); // reset duration without stopping/altering active task
      }
      this.renderStats();
    });
  }

  loadSettings() {
    const settings = State.getSettings();
    this.tickingToggle.checked = settings.metronomeTicking;
    this.volumeSlider.value = settings.alarmVolume;
  }

  requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  linkTask(task) {
    this.activeTask = task;
    this.renderActiveTask();
    
    // Navigate user to Pomodoro page by triggering SPA view switcher event
    window.dispatchEvent(new CustomEvent('navigateToView', { detail: 'pomodoro' }));
  }

  renderActiveTask() {
    if (!this.activeTask) {
      this.activeTaskCard.className = 'active-task-details-card empty';
      this.activeTaskCard.innerHTML = `<p class="empty-placeholder-text">No active task selected. Link a task from the planner to track progress!</p>`;
      return;
    }

    // Refresh activeTask reference in case it was edited/completed in task board
    const currentTasks = State.getTasks();
    const refreshedTask = currentTasks.find(t => t.id === this.activeTask.id);
    if (!refreshedTask) {
      this.activeTask = null;
      this.renderActiveTask();
      return;
    }
    this.activeTask = refreshedTask;

    this.activeTaskCard.className = 'active-task-details-card glass';
    this.activeTaskCard.innerHTML = `
      <div class="active-task-content">
        <div class="active-task-title-row">
          <h5>${this.escapeHTML(this.activeTask.title)}</h5>
          <span class="active-task-subject">${this.escapeHTML(this.activeTask.subject)}</span>
        </div>
        ${this.activeTask.desc ? `<p class="active-task-desc">${this.escapeHTML(this.activeTask.desc)}</p>` : ''}
        <div class="active-task-footer">
          <span class="active-task-pomo-count">Pomos: ${this.activeTask.actPomos} / ${this.activeTask.estPomos}</span>
          <div class="active-task-checkbox-row">
            <input type="checkbox" id="timer-task-done" class="dash-task-checkbox" ${this.activeTask.status === 'completed' ? 'checked' : ''}>
            <label for="timer-task-done">Mark Complete</label>
          </div>
        </div>
      </div>
    `;

    // Listen for quick status change checkbox
    const checkbox = this.activeTaskCard.querySelector('#timer-task-done');
    checkbox.addEventListener('change', (e) => {
      const isChecked = e.target.checked;
      State.updateTaskStatus(this.activeTask.id, isChecked ? 'completed' : 'inprogress');
      this.renderActiveTask();
    });
  }

  resetTimer(stop = true) {
    if (stop) this.stopTimer();

    const settings = State.getSettings();
    let mins = 25;
    
    if (this.mode === 'pomodoro') {
      mins = settings.pomoDuration;
      this.statusLabel.textContent = 'FOCUS';
      document.documentElement.style.setProperty('--timer-grad-start', '#ff8a00');
      document.documentElement.style.setProperty('--timer-grad-end', '#e52e71');
    } else if (this.mode === 'short') {
      mins = settings.shortBreakDuration;
      this.statusLabel.textContent = 'SHORT BREAK';
      document.documentElement.style.setProperty('--timer-grad-start', '#10b981');
      document.documentElement.style.setProperty('--timer-grad-end', '#059669');
    } else if (this.mode === 'long') {
      mins = settings.longBreakDuration;
      this.statusLabel.textContent = 'LONG BREAK';
      document.documentElement.style.setProperty('--timer-grad-start', '#2563eb');
      document.documentElement.style.setProperty('--timer-grad-end', '#4f46e5');
    }

    this.totalDuration = mins * 60;
    this.durationRemaining = this.totalDuration;
    
    this.updateDisplay();
    this.renderStats();
    this.renderActiveTask();
  }

  toggleTimer() {
    // Resume Web Audio context
    Audio.init();

    if (this.isRunning) {
      this.stopTimer();
    } else {
      this.startTimer();
    }
  }

  startTimer() {
    this.isRunning = true;
    
    // Toggle icon states
    this.playIcon.classList.add('hidden');
    this.pauseIcon.classList.remove('hidden');
    this.toggleBtn.classList.remove('btn-primary');
    this.toggleBtn.classList.add('btn-secondary');

    // Show floating header clock ticker
    this.headerTicker.classList.remove('hidden');

    this.timerId = setInterval(() => {
      this.durationRemaining--;

      const settings = State.getSettings();
      // Check metronome ticking
      if (settings.metronomeTicking) {
        Audio.playTick();
      }

      this.updateDisplay();

      if (this.durationRemaining <= 0) {
        this.sessionCompleted();
      }
    }, 1000);
  }

  stopTimer() {
    this.isRunning = false;
    clearInterval(this.timerId);
    this.timerId = null;

    // Toggle icon states
    this.playIcon.classList.remove('hidden');
    this.pauseIcon.classList.add('hidden');
    this.toggleBtn.classList.add('btn-primary');
    this.toggleBtn.classList.remove('btn-secondary');

    // Hide floating header clock ticker
    this.headerTicker.classList.add('hidden');
  }

  updateDisplay() {
    const mins = Math.floor(this.durationRemaining / 60);
    const secs = this.durationRemaining % 60;
    
    const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    
    // Update center display
    this.timeDisplay.textContent = formattedTime;
    
    // Update floating header ticker
    this.headerTickerTime.textContent = formattedTime;

    // Update circular progress SVG
    const percentage = this.durationRemaining / this.totalDuration;
    const strokeOffset = this.circ - (percentage * this.circ);
    this.progressCircle.style.strokeDashoffset = strokeOffset;
  }

  skipSession() {
    if (confirm('Skip the current study timer session?')) {
      this.stopTimer();
      this.skipToNextMode();
    }
  }

  skipToNextMode() {
    if (this.mode === 'pomodoro') {
      // Shift to Short Break by default, or Long Break if 4 sessions hit
      const stats = State.getStats();
      const finishedToday = stats.completedPomosToday;
      if (finishedToday > 0 && finishedToday % 4 === 0) {
        this.mode = 'long';
      } else {
        this.mode = 'short';
      }
    } else {
      this.mode = 'pomodoro';
    }

    // Update active tab visual
    document.querySelectorAll('.mode-tab').forEach(tab => {
      tab.classList.remove('active');
      if (tab.dataset.mode === this.mode) tab.classList.add('active');
    });

    this.resetTimer();
  }

  sessionCompleted() {
    this.stopTimer();
    
    // Synthesis complete alert chime
    Audio.playChime();

    // Browser Notification
    this.sendNotification();

    if (this.mode === 'pomodoro') {
      State.incrementPomos();
      
      // If task is active, increment its pomos count
      if (this.activeTask) {
        State.incrementTaskPomo(this.activeTask.id);
        this.renderActiveTask();
      }
    }

    // Auto prompt switch to next mode
    setTimeout(() => {
      this.skipToNextMode();
    }, 1500);
  }

  sendNotification() {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    
    let title = "Pomodoro Session Done!";
    let body = "Excellent work! Time for a short break.";
    
    if (this.mode === 'short' || this.mode === 'long') {
      title = "Break Over!";
      body = "Time to get back to focusing. You can do it!";
    }

    try {
      new Notification(title, {
        body: body,
        icon: 'favicon.ico'
      });
    } catch (e) {
      console.warn("Failed to fire browser Notification:", e);
    }
  }

  renderStats() {
    const stats = State.getStats();
    const settings = State.getSettings();
    
    const finishedToday = stats.completedPomosToday;
    const target = settings.dailyTarget;

    // Fill round info
    const roundNumber = (finishedToday % 4) + 1;
    this.pomoRoundText.textContent = `Session ${roundNumber} of 4`;

    // Render session indicator dots in Pomodoro sidebar
    this.pomoSessionDots.innerHTML = '';
    for (let i = 1; i <= 4; i++) {
      const dot = document.createElement('span');
      dot.className = `pomo-dot ${i < roundNumber ? 'filled' : ''}`;
      this.pomoSessionDots.appendChild(dot);
    }

    // Update App-wide Daily goals tracker in sidebar
    const dailyProgressPct = Math.min((finishedToday / target) * 100, 100);
    const sidebarProgressFill = document.getElementById('sidebar-daily-progress');
    const sidebarCompletedLabel = document.getElementById('sidebar-completed-pomo');
    const sidebarTargetLabel = document.getElementById('sidebar-target-pomo');

    if (sidebarProgressFill) sidebarProgressFill.style.width = `${dailyProgressPct}%`;
    if (sidebarCompletedLabel) sidebarCompletedLabel.textContent = finishedToday;
    if (sidebarTargetLabel) sidebarTargetLabel.textContent = target;
  }

  // Utilities
  escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }
}

export const Pomodoro = new PomodoroController();
export default Pomodoro;
