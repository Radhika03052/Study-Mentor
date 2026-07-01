/* ==================== TASKS / PLANNER CONTROLLER ==================== */
import State from './state.js';

class TasksController {
  constructor() {
    this.currentFilter = 'all';
    
    // Cache DOM Elements
    this.todoContainer = document.getElementById('tasks-todo');
    this.inprogressContainer = document.getElementById('tasks-inprogress');
    this.completedContainer = document.getElementById('tasks-completed');
    
    this.countTodo = document.getElementById('count-todo');
    this.countInprogress = document.getElementById('count-inprogress');
    this.countCompleted = document.getElementById('count-completed');
    
    this.taskModal = document.getElementById('task-modal');
    this.taskForm = document.getElementById('task-form');
    this.modalTitle = document.getElementById('task-modal-title');
    
    this.taskIdInput = document.getElementById('task-id-input');
    this.taskTitleInput = document.getElementById('task-title-input');
    this.taskDescInput = document.getElementById('task-desc-input');
    this.taskSubjectInput = document.getElementById('task-subject-input');
    this.taskPrioritySelect = document.getElementById('task-priority-select');
    this.taskPomoEstInput = document.getElementById('task-pomo-est');
    this.taskDueInput = document.getElementById('task-due-input');
  }

  init() {
    this.setupEventListeners();
    this.render();
  }

  setupEventListeners() {
    // Priority filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.currentFilter = e.currentTarget.dataset.filter;
        this.render();
      });
    });

    // Add Task Button
    document.getElementById('add-task-btn').addEventListener('click', () => {
      this.openModal();
    });

    // Close Modal actions
    document.getElementById('task-modal-close').addEventListener('click', () => this.closeModal());
    document.getElementById('task-modal-cancel').addEventListener('click', () => this.closeModal());
    
    // Close modal on click outside content
    this.taskModal.addEventListener('click', (e) => {
      if (e.target === this.taskModal) this.closeModal();
    });

    // Save Task Form Submission
    this.taskForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const taskData = {
        title: this.taskTitleInput.value.trim(),
        desc: this.taskDescInput.value.trim(),
        subject: this.taskSubjectInput.value.trim() || 'General',
        priority: this.taskPrioritySelect.value,
        estPomos: parseInt(this.taskPomoEstInput.value) || 2,
        dueDate: this.taskDueInput.value
      };

      if (this.taskIdInput.value) {
        taskData.id = this.taskIdInput.value;
      }

      State.saveTask(taskData);
      this.closeModal();
    });

    // Listen for state changes
    window.addEventListener('stateChanged', () => {
      this.render();
    });
  }

  openModal(task = null) {
    if (task) {
      // Edit Mode
      this.modalTitle.textContent = 'Edit Study Task';
      this.taskIdInput.value = task.id;
      this.taskTitleInput.value = task.title;
      this.taskDescInput.value = task.desc;
      this.taskSubjectInput.value = task.subject;
      this.taskPrioritySelect.value = task.priority;
      this.taskPomoEstInput.value = task.estPomos;
      this.taskDueInput.value = task.dueDate;
    } else {
      // Create Mode
      this.modalTitle.textContent = 'Create Study Task';
      this.taskForm.reset();
      this.taskIdInput.value = '';
      this.taskPomoEstInput.value = '2';
      // Default to today's date
      this.taskDueInput.value = new Date().toISOString().split('T')[0];
    }
    
    this.taskModal.classList.add('active');
    this.taskTitleInput.focus();
  }

  closeModal() {
    this.taskModal.classList.remove('active');
    this.taskForm.reset();
  }

  // Render Kanban Columns
  render() {
    const allTasks = State.getTasks();
    
    // Clear lists
    this.todoContainer.innerHTML = '';
    this.inprogressContainer.innerHTML = '';
    this.completedContainer.innerHTML = '';

    // Track counts
    let counts = { todo: 0, inprogress: 0, completed: 0 };
    
    // Sort tasks: high priority first
    const sortedTasks = [...allTasks].sort((a, b) => {
      const priorityWeight = { high: 3, medium: 2, low: 1 };
      return priorityWeight[b.priority] - priorityWeight[a.priority];
    });

    // Populate columns
    sortedTasks.forEach(task => {
      // Apply filter
      if (this.currentFilter !== 'all' && task.priority !== this.currentFilter) {
        return;
      }
      
      counts[task.status]++;
      
      const card = this.createTaskCard(task);
      
      if (task.status === 'todo') {
        this.todoContainer.appendChild(card);
      } else if (task.status === 'inprogress') {
        this.inprogressContainer.appendChild(card);
      } else if (task.status === 'completed') {
        this.completedContainer.appendChild(card);
      }
    });

    // Render count badges
    this.countTodo.textContent = counts.todo;
    this.countInprogress.textContent = counts.inprogress;
    this.countCompleted.textContent = counts.completed;

    // If columns empty, render empty placeholder
    ['todo', 'inprogress', 'completed'].forEach(col => {
      const container = this[`${col}Container`];
      if (container.children.length === 0) {
        container.innerHTML = `<div class="empty-state">No tasks here</div>`;
      }
    });
  }

  // Generate Task Card Element
  createTaskCard(task) {
    const card = document.createElement('div');
    card.className = `task-card ${task.status === 'completed' ? 'completed' : ''}`;
    card.dataset.id = task.id;
    
    // Generate circular tomato icons for estimates vs actuals
    let pomoDotsHTML = '';
    const totalDots = Math.max(task.estPomos, task.actPomos);
    for (let i = 0; i < totalDots; i++) {
      let dotClass = 'pomo-dot';
      if (i < task.actPomos) dotClass += ' filled';
      else if (i < task.estPomos) dotClass += ' est';
      pomoDotsHTML += `<span class="${dotClass}" style="width: 7px; height: 7px; margin-right: 3px;"></span>`;
    }

    card.innerHTML = `
      <div class="task-card-header">
        <span class="task-card-title">${this.escapeHTML(task.title)}</span>
        <div class="task-card-actions">
          <button class="card-action-btn edit-task" title="Edit Task">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="card-action-btn delete-task" title="Delete Task">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            </svg>
          </button>
        </div>
      </div>
      ${task.desc ? `<p class="task-card-desc">${this.escapeHTML(task.desc)}</p>` : ''}
      <div class="task-card-tags">
        <span class="tag-priority priority-${task.priority}">${task.priority}</span>
        <span class="tag-subject">${this.escapeHTML(task.subject)}</span>
      </div>
      <div class="task-card-footer">
        <span class="task-card-due">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          ${task.dueDate ? this.formatDate(task.dueDate) : 'No Date'}
        </span>
        <div class="pomo-indicators" style="display: flex; align-items: center;" title="Pomos completed: ${task.actPomos}/${task.estPomos}">
          ${pomoDotsHTML}
        </div>
      </div>
      
      <!-- Quick Column Move actions -->
      <div style="display: flex; gap: 8px; justify-content: flex-end; margin-top: 8px; border-top: 1px solid var(--border-color); padding-top: 8px;">
        ${task.status !== 'todo' ? `
          <button class="btn btn-secondary btn-icon-text move-status" data-status="todo" style="padding: 2px 6px; font-size: 0.7rem; border-radius: 4px;">
            ← Todo
          </button>
        ` : ''}
        ${task.status !== 'inprogress' ? `
          <button class="btn btn-secondary btn-icon-text move-status" data-status="inprogress" style="padding: 2px 6px; font-size: 0.7rem; border-radius: 4px;">
            ${task.status === 'todo' ? 'Start →' : '← In Progress'}
          </button>
        ` : ''}
        ${task.status !== 'completed' ? `
          <button class="btn btn-secondary btn-icon-text move-status" data-status="completed" style="padding: 2px 6px; font-size: 0.7rem; border-radius: 4px; color: var(--color-green);">
            Done ✓
          </button>
        ` : ''}
      </div>

      ${task.status !== 'completed' ? `
        <button class="task-card-pomo-link load-to-pomo-btn" style="width: 100%; margin-top: 8px; justify-content: center;">
          <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"/>
            <polyline points="12 6 12 12 16 14"/>
          </svg>
          Focus in Pomodoro
        </button>
      ` : ''}
    `;

    // Edit button click
    card.querySelector('.edit-task').addEventListener('click', (e) => {
      e.stopPropagation();
      this.openModal(task);
    });

    // Delete button click
    card.querySelector('.delete-task').addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('Are you sure you want to delete this task?')) {
        State.deleteTask(task.id);
      }
    });

    // Move column buttons click
    card.querySelectorAll('.move-status').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetStatus = e.currentTarget.dataset.status;
        State.updateTaskStatus(task.id, targetStatus);
      });
    });

    // Load to Pomodoro button click
    const loadPomoBtn = card.querySelector('.load-to-pomo-btn');
    if (loadPomoBtn) {
      loadPomoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Dispatch custom global event to link active task to pomodoro
        window.dispatchEvent(new CustomEvent('linkTaskToPomodoro', { detail: task }));
      });
    }

    return card;
  }

  // Utilities
  escapeHTML(str) {
    if (!str) return '';
    return str.replace(/[&<>'"]/g, 
      tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
    );
  }

  formatDate(dateString) {
    if (!dateString) return '';
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
}

export const Tasks = new TasksController();
export default Tasks;
