# Study Mentor — Premium Study Planner

A modern, highly polished, dark-themed Single Page Application (SPA) designed to help students and professionals optimize their study workflows. Study Mentor integrates a **Kanban-style Study Planner**, a **Pomodoro Focus Timer** (with programmatically synthesized metronome ticks and notifications), a **3D Flipping Flashcard Review System**, and a **Quiz Maker** complete with scheduled countdown study alarms.

---

## 🚀 Key Features

1. **Dashboard Overview**:
   - Time-of-day greetings ("Good morning, Focus!", etc.) and randomized motivational study quotes.
   - Aggregate statistics panel showing finished Pomodoros, completed tasks, cards reviewed, and quiz accuracy.
   - Quick checklists showing high-priority pending items.

2. **Kanban Study Planner (Todo List)**:
   - Dynamic board columns: *To Do*, *In Progress*, and *Completed*.
   - Filter board tasks by priority levels: *High*, *Medium*, and *Low*.
   - Move tasks across columns instantly or delete them with one-click controls.
   - **Focus in Pomodoro** shortcut to bind any pending task as the active focus target.

3. **Pomodoro Focus Timer**:
   - Smooth animated circular SVG ring displaying seconds remaining.
   - Distinct timer modes: *Focus* (25m), *Short Break* (5m), and *Long Break* (15m).
   - Metronome ticking simulator (toggleable) and sound chimes synthesized programmatically.
   - Integration with browser-native desktop notifications.

4. **Flashcard Decks**:
   - Multi-deck grid with mastery progress bars.
   - 3D rotating cards: Hover/Click to execute 180° rotation flips.
   - Active recall grading: Rate card reviews as *Easy*, *Medium*, or *Hard* to track mastery.

5. **Quiz Maker & Countdown Alarms**:
   - Custom quiz constructor (MCQs or True/False options).
   - Interactive quiz taking with visual feedbacks (green for correct, red for incorrect) and audio tones.
   - Study Alarms: Schedule countdown reminders (10s to 3h) that trigger alarms and overlay alerts.

---

## 🛠️ Technology Stack

- **Structure**: Semantic HTML5 markup
- **Styling**: Modern CSS3 using HSL color variables, CSS Grid/Flexbox layouts, glassmorphism overlays, 3D transform animations, and responsive styling.
- **Logic**: Vanilla JavaScript (ES Modules, LocalStorage persistence, custom event emitters).
- **Sound Alert Engine**: Native HTML5 Web Audio API (synthesizes sound waves programmatically with no external dependencies).

---

## 🏛️ Application Architecture

Study Mentor is structured as a client-side SPA with a modular architecture:

```
c:/Users/Asus/Documents/cintrack/
├── index.html                  # Main SPA HTML structure and modal shells
├── package.json                # Local static server launch script
├── README.md                   # Project documentation
└── src/
    ├── css/
    │   ├── main.css            # Base layouts, variables, sidebar, and overrides
    │   └── components.css      # Kanban cards, timer progress, 3D flip-cards, modals
    └── js/
        ├── app.js              # SPA router, view logic, and dashboard stats controller
        ├── state.js            # LocalStorage state management and Event Hub
        ├── audio.js            # Web Audio synthesizer (ticks, alerts, chimes)
        ├── tasks.js            # Todo lists and Kanban column controller
        ├── pomodoro.js         # Countdown timer and target task binder
        ├── flashcards.js       # Decks creator and 3D card flips coordinator
        └── quiz.js             # MCQ/TF solver, score analyzer, and countdown alarms
```

### Module Flow Diagram

```mermaid
graph TD
    A[index.html Shell] --> B[app.js Orchestrator]
    B --> C[state.js Central Storage]
    B --> D[audio.js Synthesizer]
    
    C -->|LocalStorage Sync| Storage[(Browser Cache)]
    C -->|Event Hub Dispatch| B
    
    B --> E[tasks.js Controller]
    B --> F[pomodoro.js Controller]
    B --> G[flashcards.js Controller]
    B --> H[quiz.js Controller]
    
    F -->|Plays sound| D
    H -->|Plays sound| D
    E -->|Links Active Task| F
    H -->|Fires Alarms| B
```

- **`state.js` (The Data Hub)**: Acts as the single source of truth. Any CRUD operation on tasks, flashcards, or quizzes is committed here and synced to LocalStorage. It then emits a `'stateChanged'` event to inform other controllers to redraw their views.
- **`audio.js` (Programmatic Audio)**: Uses the browser's Web Audio API to create a `GainNode` and `OscillatorNode`. It generates frequencies programmatically (e.g. 523.25Hz [C5] -> 659.25Hz [E5] -> 783.99Hz [G5] for success chimes, low-passed sawtooths for incorrect answers) to play sound effects without loading asset files.
- **`app.js` (The Router & Dashboard)**: Handles layout routing (displaying sections based on clicks) and aggregates numbers from all modules to feed the Dashboard metrics.

---

## ⚙️ Running Locally

Since the project uses ES Modules (`import`/`export`), opening `index.html` directly from a local folder (`file:///`) will trigger CORS blocking in modern browsers. It must be run through a local static server:

### Option A: Using NPM (Recommended)
1. Navigate to the project folder.
2. Install server dependency (or run directly using npx):
   ```bash
   npm start
   ```
3. Open your browser to `http://localhost:3000`.

### Option B: Using Python
If you don't have Node/NPM installed, run:
```bash
python -m http.server 3000
```
Then navigate to `http://localhost:3000` in your web browser.
