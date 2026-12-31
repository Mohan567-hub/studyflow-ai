# StudyFlow AI — Smart Student Study Planner

StudyFlow AI is a modern, responsive study planner for students. It acts like a personal study
assistant: it tells you **which subject and topic to study, and at what time**, based on your exam
dates, free hours, weak topics, syllabus progress and current energy level.

The project is a **college project** built as a fully working web app. It runs completely in the
browser, saves everything locally, and needs no backend or AI API key. The "smart" part is a
transparent, rule-based scheduling engine.

**Live demo:** https://studyflow-ai-ck8.pages.dev

> The app opens with a demo student (Aarav Sharma, Class 10) so you can explore every feature at
> once. You can clear the data or restore the sample data any time from **Settings**.

---

## Features

| # | Feature | What it does |
|---|---------|--------------|
| 1 | **Student profile** | Name, class, school, subjects, exam dates, free hours for each day, preferred study time, daily goal |
| 2 | **Smart study planner** | Builds daily and weekly timetables from your inputs. Prioritises close exams and hard topics, adds breaks, stops overlaps, and lets you edit every block |
| 3 | **Subject and syllabus manager** | Add, edit and delete subjects and topics. Set difficulty (Easy / Medium / Hard) and status (Pending / In Progress / Completed). Shows syllabus completion % |
| 4 | **Revision planner** | Completing a topic creates revisions for 1, 3 and 7 days later. Add them to the timetable and track completion |
| 5 | **Daily quiz** | 5 practice questions for each demo topic, with scores and an explanation for every answer. A score under 60% marks the topic as weak. You can add your own questions |
| 6 | **Pomodoro timer** | Start, pause, resume and reset. Default 25-minute study and 5-minute break, with custom lengths and presets. Finished blocks are recorded |
| 7 | **Focus Mode** | A distraction-free full-screen view that shows only the subject, topic and timer, then a completion message |
| 8 | **Exam countdown** | Days left for each exam. Exams within 3 and 7 days are highlighted and raise topic priority |
| 9 | **Weak topic tracker** | Flag topics you struggle with, or let quiz results flag them. Weak topics get extra study and revision time |
| 10 | **Energy-based planning** | Pick Low, Medium or High energy. High energy schedules hard topics first. Low energy plans lighter revision, easy topics and quiz practice |
| 11 | **Backlog and auto rescheduling** | Missed sessions are detected and moved to open slots, most urgent first. The planner never fills more than 80% of a day |
| 12 | **Progress dashboard** | Today's schedule, daily goal, study streak, total hours, upcoming exams, subject progress and weekly activity chart |
| 13 | **Rewards and achievements** | 8 badges, including First Study Session, 7-Day Study Streak, 10 Topics Completed, Revision Champion, Quiz Rookie, Perfect Score, Focus Master and Goal Crusher |
| 14 | **Study analytics** | Weekly and monthly study time, subject-wise time split, quiz performance, completed vs pending topics and progress by subject |
| 15 | **Local data storage** | Profile, subjects, schedules and progress are saved in `localStorage` and stay after a page refresh. Sample data and reset actions are included |

### Pages

| Page | Route | Purpose |
|------|-------|---------|
| Dashboard | `/` | Hero with the current or next session, energy check-in, daily goal, today's schedule, stats, exams, subject progress and weak topics |
| Study Planner | `/planner` | Day and week views, energy selector, plan generation, backlog rescheduling, add/edit/delete blocks, priority list and exam countdown |
| Subjects & Syllabus | `/subjects` | Subject cards with topics, difficulty, status, weak flags, syllabus % and the weak topic tracker |
| Revision | `/revision` | Revision items for 1, 3 and 7 days, add to timetable, mark done, filters and summary |
| Daily Quiz | `/quiz` | Topic picker, quiz taking, results with explanations, weak topics and the question bank |
| Focus Timer | `/focus` | Pomodoro timer, custom durations, Focus Mode overlay and focus history |
| Analytics | `/analytics` | Weekly and monthly charts, subject distribution donut, quiz performance and topic completion |
| Achievements | `/achievements` | Badge grid with progress for locked badges and unlock dates |
| Settings | `/settings` | Profile form, weekly availability, exam manager, light/dark mode, restore sample data and clear all data |

---

## How the planner works

The planner is rule-based. There is no external AI service. The rules are in
`src/lib/scheduler.ts` and are easy to read and explain.

1. **Where to study** — For each day, it reads your availability (enabled day, start time, free
   hours). It uses up to **80%** of that window. The rest stays free for rest and for backlog
   recovery.
2. **How long** — Study blocks use your session length (default 45 minutes). A break (default
   15 minutes) is added only when another block still fits after it.
3. **What to study** — Each unfinished topic gets a priority score from:
   - days to the next exam for that subject (closer exams score much higher),
   - weak flag (+26),
   - already in progress (+7),
   - difficulty against your energy level,
   - how often the topic was already planned this week and today.
4. **Revision first** — Due revision items (1, 3 and 7 days after a topic is completed) are
   placed before new study blocks.
5. **Energy** — On **High** energy, hard topics get a big boost. On **Low** energy, hard topics
   are skipped and the plan uses easy topics, revision and quiz practice. On **Medium**, the mix
   is balanced.
6. **No overlaps** — Every new block is placed in the first free gap. A block never overlaps a
   manual session, a break or another study block.
7. **Backlog** — A session that ends without being marked done is flagged as missed. **Reschedule
   missed** moves it into the first open slot (up to 14 days ahead) with a 5-minute safety gap and
   the same 80% day cap. Urgent topics move first.
8. **Manual edits** — Add, edit, move, resize, complete or delete any block. Forms check for
   overlaps, valid times, duration limits (5 to 180 minutes in steps of 5) and past times.

### Other rules

- Completing a topic creates revision items for day 1, day 3 and day 7.
- Submitting a quiz under 60% marks the topic as weak. 80% or more removes the weak flag.
- A completed focus or Pomodoro block counts toward today's study time and your daily goal.
- The study streak counts consecutive days with completed study time or a focus block.

---

## Tech stack

- **React 19** + **TypeScript** (strict mode)
- **Vite 6** for development and the production build
- **React Router 7** for the nine pages
- **lucide-react** for icons
- **Plain CSS** with CSS variables for the design system and light/dark themes
- **Custom SVG and conic-gradient charts** (no chart library)
- **localStorage** for saving data (no backend, no database)
- **Wrangler / Cloudflare Pages** for hosting

---

## Design

- Purple, blue and soft lavender palette
- Light mode and dark mode (the choice is saved)
- Rounded cards, soft shadows and short, smooth animations
- Sidebar navigation on desktop, slide-in menu and a bottom tab bar on mobile
- Layouts for desktop, tablet and mobile
- Clear focus outlines, labels and `aria` attributes for accessibility

---

## Getting started

You need **Node.js 18+** (or **Bun**). The steps below use Bun; `npm` works the same way.

```bash
# 1. Install dependencies
bun install

# 2. Start the development server (http://localhost:3001)
bun run dev

# 3. Build for production
bun run build

# 4. Preview the production build
bun run preview
```

With npm:

```bash
npm install
npm run dev
npm run build
npm run preview
```

The dev server runs on `http://localhost:3001`. The production build is written to `dist/`.

### Try the main flows

1. Open the **Dashboard**. Mark a session done with the round check button.
2. Open the **Subjects & Syllabus** page. Add a topic, set it to **Completed**. Open **Revision**
   and see the 1, 3 and 7 day items.
3. Open **Daily Quiz**, pick a topic and submit. Read the explanations on the result screen.
4. Open **Focus Timer** and run a short block (set study minutes to 5 for a quick test). Then try
   **Focus Mode**.
5. Open the **Settings** page and change your daily goal, availability or exams. Go back to the
   **Study Planner** and generate a new plan.

---

## Project structure

```text
.
├── index.html                  # HTML shell, fonts, theme bootstrap script
├── package.json
├── tsconfig.json
├── vite.config.ts
├── public/
│   └── _redirects              # SPA fallback for Cloudflare Pages
└── src/
    ├── main.tsx                # React entry point
    ├── App.tsx                 # Routes and scroll handling
    ├── index.css               # Design system, components, themes, responsive rules
    ├── types.ts                # All data types
    ├── context/
    │   └── AppContext.tsx      # State, actions, localStorage saving, toasts, achievements sync
    ├── lib/
    │   ├── date.ts             # Date, time and label helpers
    │   ├── scheduler.ts        # Rule-based planner, backlog, revision scheduling
    │   └── progress.ts         # Stats, streaks, charts series, achievements
    ├── data/
    │   └── demo.ts             # Demo student, subjects, 75 questions, sample history
    ├── components/
    │   ├── Layout.tsx          # Sidebar, top bar, mobile nav, toasts
    │   ├── ui.tsx              # Modal, confirm dialog, empty state, progress bar, avatar
    │   └── charts.tsx          # Bar chart, donut chart, progress ring
    └── pages/
        ├── Dashboard.tsx
        ├── Planner.tsx
        ├── Subjects.tsx
        ├── Revision.tsx
        ├── Quiz.tsx
        ├── Focus.tsx
        ├── Analytics.tsx
        ├── Achievements.tsx
        └── Settings.tsx
```

---

## Data storage

All data is stored in the browser under the `localStorage` key `studysync-ai-state-v1`. Nothing
is sent to a server. Data is saved after every change and loaded when the page opens.

- **Restore sample data** (Settings) brings back the demo student, subjects, exams, plan, quiz
  attempts, focus history and today's sessions.
- **Clear all data** (Settings) removes everything and starts with a blank profile and default
  availability.
- If the saved data is missing or broken, the app falls back to the demo data.

---

## Deployment (Cloudflare Pages)

The site is a static single-page app. `public/_redirects` sends every route to `index.html`, so
links like `/planner` work on refresh.

```bash
bun run build
bun x wrangler pages project create studyflow-ai --production-branch=main
bun x wrangler pages deploy dist --project-name=studyflow-ai --branch=main
```

Wrangler asks you to log in to Cloudflare the first time. After deploying, the site is available
at `https://<project-name>.pages.dev`.

You can also connect the GitHub repository in the Cloudflare dashboard (Workers & Pages → Create →
Pages → Connect to Git) with:

- Build command: `npm run build`
- Build output directory: `dist`

---

## Notes and limits

- The planner and quizzes use local rules and built-in demo questions. No AI API is called.
- Data lives in one browser only. Clearing the browser site data removes your StudyFlow AI data.
- Demo questions cover 15 topics across 5 subjects (5 questions each). Topics you add yourself
  start with no questions until you add them in the quiz question bank.

---

## Author

**Gokul GK**

- Live demo: https://studyflow-ai-ck8.pages.dev
- Repository: https://github.com/Mohan567-hub/studyflow-ai

College project, 2026.

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
