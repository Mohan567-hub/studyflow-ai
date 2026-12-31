import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  ActionResult,
  AppState,
  Difficulty,
  Energy,
  Exam,
  FocusSession,
  GenerateResult,
  Profile,
  Question,
  QuizAttempt,
  RescheduleResult,
  RevisionItem,
  Session,
  SessionType,
  Theme,
  Topic,
  TopicStatus,
} from '../types';
import { createDemoState, createEmptyState } from '../data/demo';
import {
  addDays,
  formatDateMedium,
  formatTime12,
  minutesToTime,
  overlap,
  sessionDateTime,
  timeToMinutes,
  todayStr,
  uid,
} from '../lib/date';
import {
  buildRevisionItems,
  generateSchedule,
  isMissedSession,
  refreshMissed,
  rescheduleBacklog as runReschedule,
  scheduleAllRevisionSessions,
  scheduleRevisionSession,
  unscheduleRevisionSession,
} from '../lib/scheduler';
import { syncAchievements } from '../lib/progress';

const STORAGE_KEY = 'studysync-ai-state-v1';

export interface Toast {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
}

export interface SessionInput {
  date: string;
  start: string;
  duration: number;
  type: SessionType;
  subjectId: string | null;
  topicId: string | null;
  completed?: boolean;
}

interface AppContextValue {
  state: AppState;
  toasts: Toast[];
  notify: (message: string, tone?: Toast['tone']) => void;
  dismissToast: (id: string) => void;
  addSubject: (name: string, color: string) => ActionResult;
  updateSubject: (id: string, patch: { name?: string; color?: string }) => ActionResult;
  deleteSubject: (id: string) => void;
  addTopic: (subjectId: string, title: string, difficulty: Difficulty) => ActionResult;
  updateTopic: (
    subjectId: string,
    topicId: string,
    patch: Partial<Pick<Topic, 'title' | 'difficulty' | 'status' | 'weak'>>,
  ) => ActionResult;
  deleteTopic: (subjectId: string, topicId: string) => void;
  toggleWeak: (subjectId: string, topicId: string) => void;
  addExam: (exam: Omit<Exam, 'id'>) => ActionResult;
  updateExam: (id: string, patch: Partial<Omit<Exam, 'id'>>) => ActionResult;
  deleteExam: (id: string) => void;
  addQuestion: (
    subjectId: string,
    topicId: string,
    question: Omit<Question, 'id' | 'custom'>,
  ) => ActionResult;
  deleteQuestion: (subjectId: string, topicId: string, questionId: string) => void;
  saveProfile: (profile: Profile) => void;
  setEnergy: (energy: Energy) => void;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  addSession: (input: SessionInput) => ActionResult;
  updateSession: (id: string, input: SessionInput) => ActionResult;
  deleteSession: (id: string) => void;
  toggleSession: (id: string) => void;
  generateWeek: (
    fromDate: string,
    days: number,
    options?: { energy?: Energy; replaceGenerated?: boolean },
  ) => GenerateResult;
  rescheduleBacklog: (ids?: string[]) => RescheduleResult;
  scheduleRevision: (revisionId: string) => ActionResult;
  scheduleAllRevisions: () => { scheduled: number; failed: number };
  unscheduleRevision: (revisionId: string) => void;
  completeRevision: (revisionId: string) => ActionResult;
  addFocusSession: (
    minutes: number,
    subjectId: string | null,
    topicId: string | null,
    mode: FocusSession['mode'],
  ) => void;
  submitQuiz: (
    subjectId: string,
    topicId: string,
    answers: Record<string, number>,
  ) => QuizAttempt | null;
  resetDemo: () => void;
  clearAll: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (
        parsed &&
        parsed.profile &&
        Array.isArray(parsed.subjects) &&
        Array.isArray(parsed.sessions) &&
        Array.isArray(parsed.revisions) &&
        Array.isArray(parsed.exams) &&
        Array.isArray(parsed.focusSessions) &&
        Array.isArray(parsed.quizAttempts)
      ) {
        const normalized: AppState = {
          ...parsed,
          achievements: parsed.achievements ?? {},
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          profile: {
            ...parsed.profile,
            availability: Array.isArray(parsed.profile.availability) ? parsed.profile.availability : [],
          },
        };
        return syncAchievements(normalized).state;
      }
    }
  } catch (error) {
    console.warn('StudyFlow AI: could not read saved data.', error);
  }
  return syncAchievements(createDemoState()).state;
}

function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(new Date(`${date}T00:00:00`).getTime());
}

function isValidTime(time: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(time)) return false;
  const [h, m] = time.split(':').map(Number);
  return h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

function sessionName(state: AppState, session: Session): string {
  if (session.type === 'break') return 'Break';
  const subject = state.subjects.find((s) => s.id === session.subjectId);
  const topic = subject?.topics.find((t) => t.id === session.topicId);
  if (subject && topic) return `${subject.name}: ${topic.title}`;
  return subject?.name ?? 'Session';
}

function validateSession(
  state: AppState,
  input: SessionInput,
  excludeId?: string,
): string | null {
  if (!isValidDate(input.date)) return 'Choose a valid date.';
  if (!isValidTime(input.start)) return 'Choose a valid start time.';
  if (!Number.isFinite(input.duration) || input.duration < 5 || input.duration > 180) {
    return 'Duration must be between 5 and 180 minutes.';
  }
  if (input.duration % 5 !== 0) return 'Duration must be in steps of 5 minutes.';
  const startMin = timeToMinutes(input.start);
  const endMin = startMin + input.duration;
  if (endMin > 23 * 60 + 55) return 'This session must end before midnight.';

  if (input.type !== 'break') {
    const subject = state.subjects.find((s) => s.id === input.subjectId);
    if (!subject) return 'Choose a subject for this session.';
    if (!subject.topics.some((t) => t.id === input.topicId)) {
      return 'Choose a topic for this subject.';
    }
  }

  if (!input.completed) {
    const end = sessionDateTime(input.date, minutesToTime(endMin));
    if (end.getTime() <= Date.now()) {
      return 'Choose a future time, or mark the session as completed to log it in the past.';
    }
  }

  const daySessions = state.sessions.filter((s) => s.date === input.date && s.id !== excludeId);
  for (const other of daySessions) {
    const oStart = timeToMinutes(other.start);
    const oEnd = timeToMinutes(other.end);
    if (overlap(startMin, endMin, oStart, oEnd)) {
      return `This overlaps with "${sessionName(state, other)}" (${formatTime12(other.start)}–${formatTime12(other.end)}).`;
    }
  }
  return null;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const stateRef = useRef(state);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: Toast['tone'] = 'success') => {
      const id = uid('toast');
      setToasts((list) => [...list.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast],
  );

  const commit = useCallback(
    (updater: (prev: AppState) => AppState, options: { silent?: boolean } = {}): AppState => {
      const prev = stateRef.current;
      let next = updater(prev);
      if (next === prev) return prev;
      const synced = syncAchievements(next);
      next = synced.state;
      stateRef.current = next;
      setState(next);
      if (!options.silent) {
        for (const badge of synced.newlyEarned) {
          notify(`Achievement unlocked: ${badge.title}`, 'success');
        }
      }
      return next;
    },
    [notify],
  );

  // Persist data locally after every change.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn('StudyFlow AI: could not save data.', error);
    }
  }, [state]);

  // Apply the selected theme.
  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#0f0d1d' : '#6d4df6');
  }, [state.theme]);

  // Mark overdue sessions as missed at load and every 30 seconds.
  useEffect(() => {
    commit((prev) => refreshMissed(prev), { silent: true });
    const timer = window.setInterval(() => {
      commit((prev) => refreshMissed(prev), { silent: true });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [commit]);

  const toggleTheme = useCallback(() => {
    commit((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, [commit]);

  const setTheme = useCallback(
    (theme: Theme) => {
      commit((prev) => (prev.theme === theme ? prev : { ...prev, theme }));
    },
    [commit],
  );

  // ---------- Subjects, topics and exams ----------
  const addSubject = useCallback(
    (name: string, color: string): ActionResult => {
      const clean = name.trim();
      if (!clean) return { ok: false, error: 'Enter a subject name.' };
      const prev = stateRef.current;
      if (prev.subjects.some((s) => s.name.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: 'A subject with this name already exists.' };
      }
      commit((current) => ({
        ...current,
        subjects: [...current.subjects, { id: uid('sub'), name: clean, color, topics: [] }],
      }));
      notify(`${clean} added. Now add topics to build your syllabus.`);
      return { ok: true };
    },
    [commit, notify],
  );

  const updateSubject = useCallback(
    (id: string, patch: { name?: string; color?: string }): ActionResult => {
      const prev = stateRef.current;
      const existing = prev.subjects.find((s) => s.id === id);
      if (!existing) return { ok: false, error: 'Subject not found.' };
      const cleanName = patch.name !== undefined ? patch.name.trim() : existing.name;
      if (!cleanName) return { ok: false, error: 'Enter a subject name.' };
      if (prev.subjects.some((s) => s.id !== id && s.name.toLowerCase() === cleanName.toLowerCase())) {
        return { ok: false, error: 'A subject with this name already exists.' };
      }
      commit((current) => ({
        ...current,
        subjects: current.subjects.map((s) =>
          s.id === id ? { ...s, name: cleanName, color: patch.color ?? s.color } : s,
        ),
      }));
      notify('Subject updated.');
      return { ok: true };
    },
    [commit, notify],
  );

  const deleteSubject = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const subject = prev.subjects.find((s) => s.id === id);
      if (!subject) return;
      commit((current) => ({
        ...current,
        subjects: current.subjects.filter((s) => s.id !== id),
        exams: current.exams.filter((e) => e.subjectId !== id),
        sessions: current.sessions.filter((s) => s.subjectId !== id),
        revisions: current.revisions.filter((r) => r.subjectId !== id),
        focusSessions: current.focusSessions.filter((f) => f.subjectId !== id),
        quizAttempts: current.quizAttempts.filter((a) => a.subjectId !== id),
      }));
      notify(`${subject.name} and its topics, exams and sessions were deleted.`, 'info');
    },
    [commit, notify],
  );

  const addTopic = useCallback(
    (subjectId: string, title: string, difficulty: Difficulty): ActionResult => {
      const clean = title.trim();
      if (!clean) return { ok: false, error: 'Enter a topic name.' };
      const prev = stateRef.current;
      const subject = prev.subjects.find((s) => s.id === subjectId);
      if (!subject) return { ok: false, error: 'Subject not found.' };
      if (subject.topics.some((t) => t.title.toLowerCase() === clean.toLowerCase())) {
        return { ok: false, error: 'This topic already exists in the subject.' };
      }
      commit((current) => ({
        ...current,
        subjects: current.subjects.map((s) =>
          s.id !== subjectId
            ? s
            : {
                ...s,
                topics: [
                  ...s.topics,
                  { id: uid('top'), title: clean, difficulty, status: 'Pending', weak: false, questions: [] },
                ],
              },
        ),
      }));
      notify(`${clean} added to ${subject.name}.`);
      return { ok: true };
    },
    [commit, notify],
  );

  const updateTopic = useCallback(
    (
      subjectId: string,
      topicId: string,
      patch: Partial<Pick<Topic, 'title' | 'difficulty' | 'status' | 'weak'>>,
    ): ActionResult => {
      const prev = stateRef.current;
      const subject = prev.subjects.find((s) => s.id === subjectId);
      const topic = subject?.topics.find((t) => t.id === topicId);
      if (!subject || !topic) return { ok: false, error: 'Topic not found.' };

      if (patch.title !== undefined) {
        const clean = patch.title.trim();
        if (!clean) return { ok: false, error: 'Enter a topic name.' };
        if (
          subject.topics.some((t) => t.id !== topicId && t.title.toLowerCase() === clean.toLowerCase())
        ) {
          return { ok: false, error: 'This topic already exists in the subject.' };
        }
      }

      const newStatus: TopicStatus = patch.status ?? topic.status;
      const becameCompleted = newStatus === 'Completed' && topic.status !== 'Completed';
      const leftCompleted = newStatus !== 'Completed' && topic.status === 'Completed';
      const today = todayStr();

      commit((current) => {
        let revisions: RevisionItem[] = current.revisions;
        let sessions = current.sessions;
        if (becameCompleted) {
          const existingDays = new Set(
            current.revisions.filter((r) => r.topicId === topicId).map((r) => r.day),
          );
          const newItems = buildRevisionItems(subjectId, topicId, today).filter(
            (item) => !existingDays.has(item.day),
          );
          revisions = [...current.revisions, ...newItems];
        }
        if (leftCompleted) {
          const toRemove = current.revisions.filter(
            (r) => r.topicId === topicId && !r.completed,
          );
          const removeIds = new Set(toRemove.map((r) => r.id));
          const linkedSessionIds = new Set(
            toRemove.map((r) => r.sessionId).filter((id): id is string => Boolean(id)),
          );
          revisions = current.revisions.filter((r) => !removeIds.has(r.id));
          sessions = current.sessions.filter(
            (s) => !(s.revisionId && linkedSessionIds.has(s.id) && !s.completed),
          );
        }
        return {
          ...current,
          revisions,
          sessions,
          subjects: current.subjects.map((s) =>
            s.id !== subjectId
              ? s
              : {
                  ...s,
                  topics: s.topics.map((t) => {
                    if (t.id !== topicId) return t;
                    return {
                      ...t,
                      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
                      ...(patch.difficulty !== undefined ? { difficulty: patch.difficulty } : {}),
                      ...(patch.weak !== undefined ? { weak: patch.weak } : {}),
                      status: newStatus,
                      ...(becameCompleted ? { completedAt: today } : {}),
                      ...(leftCompleted ? { completedAt: undefined } : {}),
                    };
                  }),
                },
          ),
        };
      });

      if (becameCompleted) {
        notify(`${topic.title} completed. Revisions are set for 1, 3 and 7 days.`);
      }
      return { ok: true };
    },
    [commit, notify],
  );

  const deleteTopic = useCallback(
    (subjectId: string, topicId: string) => {
      const prev = stateRef.current;
      const topic = prev.subjects.find((s) => s.id === subjectId)?.topics.find((t) => t.id === topicId);
      if (!topic) return;
      commit((current) => ({
        ...current,
        subjects: current.subjects.map((s) =>
          s.id === subjectId ? { ...s, topics: s.topics.filter((t) => t.id !== topicId) } : s,
        ),
        sessions: current.sessions.filter((s) => !(s.subjectId === subjectId && s.topicId === topicId)),
        revisions: current.revisions.filter((r) => r.topicId !== topicId),
        quizAttempts: current.quizAttempts.filter((a) => a.topicId !== topicId),
      }));
      notify(`${topic.title} deleted.`, 'info');
    },
    [commit, notify],
  );

  const toggleWeak = useCallback(
    (subjectId: string, topicId: string) => {
      const prev = stateRef.current;
      const topic = prev.subjects.find((s) => s.id === subjectId)?.topics.find((t) => t.id === topicId);
      if (!topic) return;
      const nextWeak = !topic.weak;
      commit((current) => ({
        ...current,
        subjects: current.subjects.map((s) =>
          s.id !== subjectId
            ? s
            : {
                ...s,
                topics: s.topics.map((t) => (t.id === topicId ? { ...t, weak: nextWeak } : t)),
              },
        ),
      }));
      notify(
        nextWeak
          ? `${topic.title} marked as weak. The planner will give it extra time.`
          : `${topic.title} is no longer marked as weak.`,
        'info',
      );
    },
    [commit, notify],
  );

  const addExam = useCallback(
    (exam: Omit<Exam, 'id'>): ActionResult => {
      const prev = stateRef.current;
      if (!prev.subjects.some((s) => s.id === exam.subjectId)) {
        return { ok: false, error: 'Choose a subject for the exam.' };
      }
      const title = exam.title.trim();
      if (!title) return { ok: false, error: 'Enter an exam title.' };
      if (!isValidDate(exam.date)) return { ok: false, error: 'Choose a valid exam date.' };
      const tomorrow = addDays(todayStr(), 1);
      if (exam.date < tomorrow) return { ok: false, error: 'Exam date must be tomorrow or later.' };
      commit((current) => ({
        ...current,
        exams: [...current.exams, { ...exam, title, id: uid('exam') }],
      }));
      notify(`Exam added: ${title}.`);
      return { ok: true };
    },
    [commit, notify],
  );

  const updateExam = useCallback(
    (id: string, patch: Partial<Omit<Exam, 'id'>>): ActionResult => {
      const prev = stateRef.current;
      const existing = prev.exams.find((e) => e.id === id);
      if (!existing) return { ok: false, error: 'Exam not found.' };
      const merged = { ...existing, ...patch };
      if (!prev.subjects.some((s) => s.id === merged.subjectId)) {
        return { ok: false, error: 'Choose a subject for the exam.' };
      }
      if (!merged.title.trim()) return { ok: false, error: 'Enter an exam title.' };
      if (!isValidDate(merged.date)) return { ok: false, error: 'Choose a valid exam date.' };
      if (merged.date < addDays(todayStr(), 1)) {
        return { ok: false, error: 'Exam date must be tomorrow or later.' };
      }
      commit((current) => ({
        ...current,
        exams: current.exams.map((e) => (e.id === id ? { ...merged, title: merged.title.trim() } : e)),
      }));
      notify('Exam updated.');
      return { ok: true };
    },
    [commit, notify],
  );

  const deleteExam = useCallback(
    (id: string) => {
      commit((current) => ({ ...current, exams: current.exams.filter((e) => e.id !== id) }));
      notify('Exam removed.', 'info');
    },
    [commit, notify],
  );

  // ---------- Quiz ----------
  const addQuestion = useCallback(
    (
      subjectId: string,
      topicId: string,
      question: Omit<Question, 'id' | 'custom'>,
    ): ActionResult => {
      const prev = stateRef.current;
      const topic = prev.subjects.find((s) => s.id === subjectId)?.topics.find((t) => t.id === topicId);
      if (!topic) return { ok: false, error: 'Topic not found.' };
      const text = question.text.trim();
      const options = question.options.map((o) => o.trim());
      const explanation = question.explanation.trim();
      if (text.length < 5) return { ok: false, error: 'Write a clear question.' };
      if (options.length !== 4) return { ok: false, error: 'Add exactly four options.' };
      if (options.some((o) => !o)) return { ok: false, error: 'Fill in all four options.' };
      if (new Set(options.map((o) => o.toLowerCase())).size !== 4) {
        return { ok: false, error: 'All four options must be different.' };
      }
      if (question.correct < 0 || question.correct > 3) return { ok: false, error: 'Choose the correct option.' };
      if (explanation.length < 5) return { ok: false, error: 'Add an explanation for the correct answer.' };
      if (topic.questions.some((q) => q.text.trim().toLowerCase() === text.toLowerCase())) {
        return { ok: false, error: 'This question is already in the bank.' };
      }
      const newQuestion: Question = {
        id: uid('q'),
        text,
        options: [...options],
        correct: question.correct,
        explanation,
        custom: true,
      };
      commit((current) => ({
        ...current,
        subjects: current.subjects.map((s) =>
          s.id !== subjectId
            ? s
            : {
                ...s,
                topics: s.topics.map((t) =>
                  t.id === topicId ? { ...t, questions: [...t.questions, newQuestion] } : t,
                ),
              },
        ),
      }));
      notify('Custom question added to the quiz bank.');
      return { ok: true };
    },
    [commit, notify],
  );

  const deleteQuestion = useCallback(
    (subjectId: string, topicId: string, questionId: string) => {
      commit((current) => ({
        ...current,
        subjects: current.subjects.map((s) =>
          s.id !== subjectId
            ? s
            : {
                ...s,
                topics: s.topics.map((t) =>
                  t.id === topicId
                    ? { ...t, questions: t.questions.filter((q) => q.id !== questionId) }
                    : t,
                ),
              },
        ),
      }));
      notify('Custom question removed.', 'info');
    },
    [commit, notify],
  );

  const submitQuiz = useCallback(
    (subjectId: string, topicId: string, answers: Record<string, number>): QuizAttempt | null => {
      const prev = stateRef.current;
      const topic = prev.subjects.find((s) => s.id === subjectId)?.topics.find((t) => t.id === topicId);
      if (!topic || topic.questions.length === 0) return null;
      const graded = topic.questions.map((q) => {
        const selected = answers[q.id] ?? -1;
        return { questionId: q.id, selected, correct: selected === q.correct };
      });
      const score = graded.filter((a) => a.correct).length;
      const total = topic.questions.length;
      const percent = total === 0 ? 0 : (score / total) * 100;
      const attempt: QuizAttempt = {
        id: uid('att'),
        topicId,
        subjectId,
        score,
        total,
        date: todayStr(),
        answers: graded,
      };
      commit((current) => ({
        ...current,
        quizAttempts: [...current.quizAttempts, attempt],
        subjects: current.subjects.map((s) =>
          s.id !== subjectId
            ? s
            : {
                ...s,
                topics: s.topics.map((t) => {
                  if (t.id !== topicId) return t;
                  return {
                    ...t,
                    weak: percent < 60 ? true : percent >= 80 ? false : t.weak,
                    status: t.status === 'Pending' ? 'In Progress' : t.status,
                  };
                }),
              },
        ),
      }));
      if (percent < 60) {
        notify(`${topic.title} needs practice. It is now marked as a weak topic.`, 'info');
      } else if (percent >= 80) {
        notify(`Strong quiz result. ${topic.title} is not marked weak any more.`);
      }
      return attempt;
    },
    [commit, notify],
  );

  // ---------- Profile and sessions ----------
  const saveProfile = useCallback(
    (profile: Profile) => {
      commit((current) => ({ ...current, profile }));
      notify('Profile and study preferences saved.');
    },
    [commit, notify],
  );

  const setEnergy = useCallback(
    (energy: Energy) => {
      commit((current) => ({ ...current, profile: { ...current.profile, energy } }));
    },
    [commit],
  );

  const addSession = useCallback(
    (input: SessionInput): ActionResult => {
      const prev = stateRef.current;
      const error = validateSession(prev, input);
      if (error) return { ok: false, error };
      const end = minutesToTime(timeToMinutes(input.start) + input.duration);
      const session: Session = {
        id: uid('ses'),
        date: input.date,
        start: input.start,
        end,
        subjectId: input.type === 'break' ? null : input.subjectId,
        topicId: input.type === 'break' ? null : input.topicId,
        type: input.type,
        completed: Boolean(input.completed),
        source: 'manual',
        revisionId: null,
        missed: false,
      };
      commit((current) => ({ ...current, sessions: [...current.sessions, session] }));
      notify(input.type === 'break' ? 'Break added to the timetable.' : 'Session added to the timetable.');
      return { ok: true };
    },
    [commit, notify],
  );

  const updateSession = useCallback(
    (id: string, input: SessionInput): ActionResult => {
      const prev = stateRef.current;
      const existing = prev.sessions.find((s) => s.id === id);
      if (!existing) return { ok: false, error: 'Session not found.' };
      // A revision that is linked to the revision plan keeps its subject and topic.
      // Students can still move it, change its length and mark it complete.
      const linkedRevision = existing.type === 'revision' && Boolean(existing.revisionId);
      const effective: SessionInput = {
        ...input,
        type: linkedRevision ? 'revision' : input.type,
        subjectId: linkedRevision ? existing.subjectId : input.subjectId,
        topicId: linkedRevision ? existing.topicId : input.topicId,
        completed: input.completed ?? existing.completed,
      };
      const error = validateSession(prev, effective, id);
      if (error) return { ok: false, error };
      const end = minutesToTime(timeToMinutes(effective.start) + effective.duration);
      const completed = Boolean(effective.completed);
      const nextSession: Session = {
        ...existing,
        date: effective.date,
        start: effective.start,
        end,
        type: effective.type,
        subjectId: effective.type === 'break' ? null : effective.subjectId,
        topicId: effective.type === 'break' ? null : effective.topicId,
        completed,
        missed: false,
      };
      commit((current) => ({
        ...current,
        sessions: current.sessions.map((s) => (s.id === id ? nextSession : s)),
        revisions:
          existing.revisionId && existing.completed !== completed
            ? current.revisions.map((r) =>
                r.id === existing.revisionId
                  ? { ...r, completed, completedAt: completed ? new Date().toISOString() : undefined }
                  : r,
              )
            : current.revisions,
      }));
      notify('Session updated.');
      return { ok: true };
    },
    [commit, notify],
  );

  const toggleSession = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const existing = prev.sessions.find((s) => s.id === id);
      if (!existing) return;
      const completed = !existing.completed;
      const now = new Date();
      const missed = !completed && isMissedSession({ ...existing, completed: false }, now);
      const updated: Session = { ...existing, completed, missed };
      commit((current) => ({
        ...current,
        sessions: current.sessions.map((s) => (s.id === id ? updated : s)),
        revisions:
          existing.revisionId
            ? current.revisions.map((r) =>
                r.id === existing.revisionId
                  ? {
                      ...r,
                      completed,
                      completedAt: completed ? new Date().toISOString() : undefined,
                    }
                  : r,
              )
            : current.revisions,
      }));
      if (completed) {
        notify(
          existing.type === 'revision'
            ? `Revision done: ${sessionName(prev, existing)}.`
            : `Session complete: ${sessionName(prev, existing)}.`,
        );
      } else {
        notify(`${sessionName(prev, existing)} marked as not done.`, 'info');
      }
    },
    [commit, notify],
  );

  const deleteSession = useCallback(
    (id: string) => {
      const prev = stateRef.current;
      const existing = prev.sessions.find((s) => s.id === id);
      if (!existing) return;
      commit((current) => ({
        ...current,
        sessions: current.sessions.filter((s) => s.id !== id),
        revisions: existing.revisionId
          ? current.revisions.map((r) =>
              r.id === existing.revisionId ? { ...r, sessionId: null } : r,
            )
          : current.revisions,
      }));
      if (existing.type === 'break') notify('Break removed.', 'info');
      else notify(`${sessionName(prev, existing)} removed from the timetable.`, 'info');
    },
    [commit, notify],
  );

  const generateWeek = useCallback(
    (
      fromDate: string,
      days: number,
      options: { energy?: Energy; replaceGenerated?: boolean } = {},
    ): GenerateResult => {
      const today = todayStr();
      const startDate = fromDate < today ? today : fromDate;
      let summary: GenerateResult | null = null;
      commit((current) => {
        summary = generateSchedule(current, {
          fromDate: startDate,
          days,
          energy: options.energy,
          replaceGenerated: options.replaceGenerated ?? true,
        });
        return summary.state;
      });
      const result = summary ?? {
        state: stateRef.current,
        added: 0,
        revisionCount: 0,
        daysCovered: 0,
        removed: 0,
      };
      if (result.added > 0) {
        notify(
          `Plan ready: ${result.added} session${result.added === 1 ? '' : 's'} across ${result.daysCovered} day${result.daysCovered === 1 ? '' : 's'}${
            result.revisionCount > 0 ? `, including ${result.revisionCount} revision${result.revisionCount === 1 ? '' : 's'}` : ''
          }.`,
        );
      } else {
        notify(
          'No new sessions could be added. Check that your availability is on and your topics are not all complete.',
          'info',
        );
      }
      return result;
    },
    [commit, notify],
  );

  const rescheduleBacklog = useCallback(
    (ids?: string[]): RescheduleResult => {
      let summary: RescheduleResult | null = null;
      commit((current) => {
        summary = runReschedule(current, { ids });
        return summary.state;
      });
      const result = summary ?? { state: stateRef.current, moved: 0, remaining: 0 };
      if (result.moved > 0) {
        notify(
          `Moved ${result.moved} session${result.moved === 1 ? '' : 's'} to open study slots${
            result.remaining > 0 ? `. ${result.remaining} still need a slot.` : '.'
          }`,
        );
      } else {
        notify(
          'No open study slot was found. Turn on more availability or free a slot in the planner.',
          'info',
        );
      }
      return result;
    },
    [commit, notify],
  );

  // ---------- Revisions ----------
  const scheduleRevision = useCallback(
    (revisionId: string): ActionResult => {
      let error: string | undefined;
      let scheduled: Session | undefined;
      commit((current) => {
        const result = scheduleRevisionSession(current, revisionId);
        error = result.error;
        scheduled = result.session;
        return result.state;
      });
      if (error || !scheduled) {
        notify(error ?? 'Could not schedule this revision.', 'error');
        return { ok: false, error: error ?? 'Could not schedule this revision.' };
      }
      notify(`Revision added to the timetable on ${formatDateMedium(scheduled.date)} at ${formatTime12(scheduled.start)}.`);
      return { ok: true };
    },
    [commit, notify],
  );

  const scheduleAllRevisions = useCallback((): { scheduled: number; failed: number } => {
    let result = { state: stateRef.current, scheduled: 0, failed: 0 };
    commit((current) => {
      result = scheduleAllRevisionSessions(current);
      return result.state;
    });
    if (result.scheduled > 0) {
      notify(
        `${result.scheduled} revision${result.scheduled === 1 ? '' : 's'} added to the timetable${
          result.failed > 0 ? `. ${result.failed} could not fit in the next 14 days.` : '.'
        }`,
      );
    } else {
      notify(
        result.failed > 0
          ? 'No open slots for the next revisions. Add availability or free a slot first.'
          : 'All upcoming revisions are already on the timetable.',
        'info',
      );
    }
    return { scheduled: result.scheduled, failed: result.failed };
  }, [commit, notify]);

  const unscheduleRevision = useCallback(
    (revisionId: string) => {
      commit((current) => unscheduleRevisionSession(current, revisionId));
      notify('Revision removed from the timetable. You can add it again any time.', 'info');
    },
    [commit, notify],
  );

  const completeRevision = useCallback(
    (revisionId: string): ActionResult => {
      const prev = stateRef.current;
      const rev = prev.revisions.find((r) => r.id === revisionId);
      if (!rev) return { ok: false, error: 'Revision not found.' };
      if (rev.completed) return { ok: false, error: 'This revision is already complete.' };
      let message = 'Revision marked as complete.';
      commit((current) => {
        const linked = rev.sessionId;
        const target = current.sessions.find((s) => s.id === linked);
        if (target) {
          const subject = current.subjects.find((s) => s.id === rev.subjectId);
          const topic = subject?.topics.find((t) => t.id === rev.topicId);
          message = `Revision done: ${subject?.name ?? 'Topic'}${topic ? `: ${topic.title}` : ''}.`;
        }
        return {
          ...current,
          revisions: current.revisions.map((r) =>
            r.id === revisionId
              ? { ...r, completed: true, completedAt: new Date().toISOString() }
              : r,
          ),
          sessions: current.sessions.map((s) =>
            s.id === linked ? { ...s, completed: true, missed: false } : s,
          ),
        };
      });
      notify(message);
      return { ok: true };
    },
    [commit, notify],
  );

  // ---------- Focus ----------
  const addFocusSession = useCallback(
    (minutes: number, subjectId: string | null, topicId: string | null, mode: FocusSession['mode']) => {
      if (!Number.isFinite(minutes) || minutes <= 0) return;
      const now = new Date();
      const focus: FocusSession = {
        id: uid('foc'),
        date: todayStr(),
        minutes: Math.round(minutes),
        subjectId,
        topicId,
        completedAt: now.toISOString(),
        mode,
      };
      commit((current) => ({ ...current, focusSessions: [...current.focusSessions, focus] }));
    },
    [commit],
  );

  // ---------- Data management ----------
  const resetDemo = useCallback(() => {
    commit((prev) => ({ ...createDemoState(), theme: prev.theme }), { silent: true });
    notify('Sample data restored. Explore the planner with the demo student.');
  }, [commit, notify]);

  const clearAll = useCallback(() => {
    commit((prev) => createEmptyState(prev.theme), { silent: true });
    notify('All data cleared. Start fresh from Settings or Subjects.', 'info');
  }, [commit, notify]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      toasts,
      notify,
      dismissToast,
      addSubject,
      updateSubject,
      deleteSubject,
      addTopic,
      updateTopic,
      deleteTopic,
      toggleWeak,
      addExam,
      updateExam,
      deleteExam,
      addQuestion,
      deleteQuestion,
      saveProfile,
      setEnergy,
      toggleTheme,
      setTheme,
      addSession,
      updateSession,
      deleteSession,
      toggleSession,
      generateWeek,
      rescheduleBacklog,
      scheduleRevision,
      scheduleAllRevisions,
      unscheduleRevision,
      completeRevision,
      addFocusSession,
      submitQuiz,
      resetDemo,
      clearAll,
    }),
    [
      state,
      toasts,
      notify,
      dismissToast,
      addSubject,
      updateSubject,
      deleteSubject,
      addTopic,
      updateTopic,
      deleteTopic,
      toggleWeak,
      addExam,
      updateExam,
      deleteExam,
      addQuestion,
      deleteQuestion,
      saveProfile,
      setEnergy,
      toggleTheme,
      setTheme,
      addSession,
      updateSession,
      deleteSession,
      toggleSession,
      generateWeek,
      rescheduleBacklog,
      scheduleRevision,
      scheduleAllRevisions,
      unscheduleRevision,
      completeRevision,
      addFocusSession,
      submitQuiz,
      resetDemo,
      clearAll,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
