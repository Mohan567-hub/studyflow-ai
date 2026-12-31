import type { AppState, Energy, Exam, Session, Subject, Topic } from '../types';
import {
  addDays,
  diffDays,
  durationLabel,
  formatDateShort,
  parseDate,
  sessionDateTime,
  startOfMonth,
  startOfWeek,
  timeToMinutes,
  todayStr,
} from './date';
import { sessionMinutes } from './scheduler';

export interface SubjectStat {
  subject: Subject;
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  weak: number;
  percent: number;
  quizAttempts: number;
  quizAverage: number | null;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  accent: 'violet' | 'blue' | 'pink' | 'green' | 'amber' | 'cyan';
  current: number;
  target: number;
  earned: boolean;
  earnedAt?: string;
  unit: string;
}

export function studySessions(state: AppState): Session[] {
  return state.sessions.filter((s) => s.type !== 'break' && s.completed);
}

export function totalStudyMinutes(state: AppState): number {
  const sessionMins = studySessions(state).reduce((sum, s) => sum + sessionMinutes(s.start, s.end), 0);
  const focusMins = state.focusSessions.reduce((sum, f) => sum + f.minutes, 0);
  return sessionMins + focusMins;
}

/** Completed study minutes keyed by date. Includes completed sessions and focus sessions. */
export function studyMinutesByDate(state: AppState): Record<string, number> {
  const map: Record<string, number> = {};
  for (const s of studySessions(state)) {
    map[s.date] = (map[s.date] ?? 0) + sessionMinutes(s.start, s.end);
  }
  for (const f of state.focusSessions) {
    map[f.date] = (map[f.date] ?? 0) + f.minutes;
  }
  return map;
}

export function todayStudyMinutes(state: AppState, date = todayStr()): number {
  return studyMinutesByDate(state)[date] ?? 0;
}

export function goalMetDays(state: AppState): string[] {
  const byDate = studyMinutesByDate(state);
  const goal = Math.max(1, state.profile.dailyGoalMinutes);
  return Object.keys(byDate)
    .filter((date) => byDate[date] >= goal)
    .sort();
}

export function streakInfo(state: AppState): { current: number; longest: number } {
  const days = Object.keys(studyMinutesByDate(state)).sort();
  if (days.length === 0) return { current: 0, longest: 0 };
  const set = new Set(days);
  const today = todayStr();
  let cursor = set.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    if (prev && diffDays(prev, d) === 1) run += 1;
    else run = 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  return { current, longest };
}

export function getSubjectStats(state: AppState): SubjectStat[] {
  return state.subjects.map((subject) => {
    const total = subject.topics.length;
    const completed = subject.topics.filter((t) => t.status === 'Completed').length;
    const inProgress = subject.topics.filter((t) => t.status === 'In Progress').length;
    const pending = subject.topics.filter((t) => t.status === 'Pending').length;
    const weak = subject.topics.filter((t) => t.weak && t.status !== 'Completed').length;
    const attempts = state.quizAttempts.filter((a) => a.subjectId === subject.id);
    const totalQuestions = attempts.reduce((sum, a) => sum + a.total, 0);
    const totalScore = attempts.reduce((sum, a) => sum + a.score, 0);
    return {
      subject,
      total,
      completed,
      inProgress,
      pending,
      weak,
      percent: total === 0 ? 0 : Math.round((completed / total) * 100),
      quizAttempts: attempts.length,
      quizAverage: totalQuestions === 0 ? null : Math.round((totalScore / totalQuestions) * 100),
    };
  });
}

export function overallSyllabusPercent(state: AppState): number {
  const topics = state.subjects.flatMap((s) => s.topics);
  if (topics.length === 0) return 0;
  return Math.round((topics.filter((t) => t.status === 'Completed').length / topics.length) * 100);
}

export function upcomingExams(state: AppState, limit?: number): Array<Exam & { daysLeft: number }> {
  const today = todayStr();
  const list = state.exams
    .filter((e) => e.date >= today)
    .map((e) => ({ ...e, daysLeft: diffDays(today, e.date) }))
    .sort((a, b) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title));
  return limit ? list.slice(0, limit) : list;
}

export function subjectById(state: AppState, id: string | null | undefined): Subject | undefined {
  return state.subjects.find((s) => s.id === id);
}

export function topicById(state: AppState, subjectId: string | null | undefined, topicId: string | null | undefined): Topic | undefined {
  return subjectById(state, subjectId)?.topics.find((t) => t.id === topicId);
}

export function sessionLabel(state: AppState, session: Session): { subject: Subject | undefined; topic: Topic | undefined; title: string } {
  const subject = subjectById(state, session.subjectId);
  const topic = topicById(state, session.subjectId, session.topicId);
  if (session.type === 'break') return { subject: undefined, topic: undefined, title: 'Break' };
  if (subject && topic) return { subject, topic, title: `${subject.name}: ${topic.title}` };
  if (subject) return { subject, topic: undefined, title: subject.name };
  return { subject: undefined, topic: undefined, title: 'General study' };
}

export interface PriorityItem {
  subject: Subject;
  topic: Topic;
  score: number;
  daysToExam: number | null;
  examTitle: string | null;
}

/** Rule-based priority list used by the planner sidebar and dashboard. */
export function priorityTopics(state: AppState, energy: Energy = state.profile.energy, limit = 5): PriorityItem[] {
  const today = todayStr();
  const items: PriorityItem[] = [];
  for (const subject of state.subjects) {
    const exams = state.exams
      .filter((e) => e.subjectId === subject.id && e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
    const nextExam = exams[0];
    const daysToExam = nextExam ? diffDays(today, nextExam.date) : null;
    for (const topic of subject.topics) {
      if (topic.status === 'Completed') continue;
      let score = 10;
      if (daysToExam !== null) {
        score += Math.max(5, 55 / (1 + daysToExam * 0.32));
        if (daysToExam <= 3) score += 26;
        else if (daysToExam <= 7) score += 12;
      }
      if (topic.weak) score += 30;
      if (topic.status === 'In Progress') score += 8;
      if (energy === 'High') score += topic.difficulty === 'Hard' ? 22 : topic.difficulty === 'Medium' ? 7 : 0;
      else if (energy === 'Medium') score += topic.difficulty === 'Hard' ? 9 : topic.difficulty === 'Medium' ? 5 : 1;
      else score += topic.difficulty === 'Easy' ? 8 : topic.difficulty === 'Hard' ? -40 : 3;
      items.push({
        subject,
        topic,
        score,
        daysToExam,
        examTitle: nextExam ? nextExam.title : null,
      });
    }
  }
  return items.sort((a, b) => b.score - a.score || a.topic.title.localeCompare(b.topic.title)).slice(0, limit);
}

/** Returns the next unfinished session for today, if any. */
export function nextSessionToday(state: AppState, now: Date = new Date()): Session | null {
  const today = todayStr();
  const current = now.getHours() * 60 + now.getMinutes();
  const list = state.sessions
    .filter((s) => s.date === today && s.type !== 'break' && !s.completed)
    .sort((a, b) => a.start.localeCompare(b.start));
  return list.find((s) => timeToMinutes(s.end) > current) ?? list[0] ?? null;
}

export function currentOrNextSession(state: AppState, now: Date = new Date()): { session: Session; live: boolean } | null {
  const today = todayStr();
  const current = now.getHours() * 60 + now.getMinutes();
  const list = state.sessions
    .filter((s) => s.date === today && s.type !== 'break' && !s.completed)
    .sort((a, b) => a.start.localeCompare(b.start));
  if (list.length === 0) return null;
  const live = list.find((s) => {
    const start = timeToMinutes(s.start);
    const end = timeToMinutes(s.end);
    return current >= start && current < end;
  });
  if (live) return { session: live, live: true };
  const upcoming = list.find((s) => timeToMinutes(s.start) > current);
  if (upcoming) return { session: upcoming, live: false };
  return null;
}

/** Completed minutes for a given day range, including focus sessions. */
export function minutesInRange(state: AppState, fromDate: string, toDate: string): number {
  const map = studyMinutesByDate(state);
  return Object.entries(map).reduce((sum, [date, mins]) => {
    if (date >= fromDate && date <= toDate) return sum + mins;
    return sum;
  }, 0);
}

export function weeklyStudySeries(state: AppState, weeks = 8): Array<{ key: string; label: string; value: number; current: boolean }> {
  const today = todayStr();
  const thisWeek = startOfWeek(today);
  const map = studyMinutesByDate(state);
  const series = [];
  for (let i = weeks - 1; i >= 0; i -= 1) {
    const start = addDays(thisWeek, -7 * i);
    const end = addDays(start, 6);
    const value = Object.entries(map).reduce((sum, [date, mins]) => (date >= start && date <= end ? sum + mins : sum), 0);
    series.push({ key: start, label: formatDateShort(start), value, current: i === 0 });
  }
  return series;
}

export function monthlyStudySeries(state: AppState, months = 6): Array<{ key: string; label: string; value: number; current: boolean }> {
  const today = todayStr();
  const map = studyMinutesByDate(state);
  const base = parseDate(today);
  const series = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = d.getMonth();
    const next = new Date(year, month + 1, 1);
    const startKey = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const endKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
    const value = Object.entries(map).reduce((sum, [date, mins]) => (date >= startKey && date < endKey ? sum + mins : sum), 0);
    series.push({
      key: startKey,
      label: `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month]} ${String(year).slice(2)}`,
      value,
      current: i === 0,
    });
  }
  return series;
}

export function currentWeekSeries(state: AppState): Array<{ key: string; label: string; value: number; current: boolean }> {
  const today = todayStr();
  const monday = startOfWeek(today);
  const map = studyMinutesByDate(state);
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return labels.map((label, index) => {
    const key = addDays(monday, index);
    return { key, label, value: map[key] ?? 0, current: key === today };
  });
}

/** Study minutes per subject from completed sessions and focus sessions. */
export function subjectTimeDistribution(state: AppState): Array<{ subject: Subject; minutes: number; percent: number }> {
  const totals: Record<string, number> = {};
  for (const s of studySessions(state)) {
    if (s.subjectId) totals[s.subjectId] = (totals[s.subjectId] ?? 0) + sessionMinutes(s.start, s.end);
  }
  for (const f of state.focusSessions) {
    if (f.subjectId) totals[f.subjectId] = (totals[f.subjectId] ?? 0) + f.minutes;
  }
  const grand = Object.values(totals).reduce((a, b) => a + b, 0);
  return state.subjects
    .map((subject) => {
      const minutes = totals[subject.id] ?? 0;
      return { subject, minutes, percent: grand === 0 ? 0 : (minutes / grand) * 100 };
    })
    .filter((item) => item.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

export function quizStats(state: AppState): {
  attempts: number;
  average: number | null;
  best: number | null;
  bySubject: Array<{ subject: Subject; attempts: number; average: number; best: number }>;
} {
  const attempts = state.quizAttempts;
  const totalQ = attempts.reduce((sum, a) => sum + a.total, 0);
  const totalScore = attempts.reduce((sum, a) => sum + a.score, 0);
  const percents = attempts.map((a) => (a.total === 0 ? 0 : (a.score / a.total) * 100));
  const bySubject = state.subjects
    .map((subject) => {
      const list = attempts.filter((a) => a.subjectId === subject.id);
      const q = list.reduce((sum, a) => sum + a.total, 0);
      const sc = list.reduce((sum, a) => sum + a.score, 0);
      const ps = list.map((a) => (a.total === 0 ? 0 : (a.score / a.total) * 100));
      return {
        subject,
        attempts: list.length,
        average: q === 0 ? 0 : Math.round((sc / q) * 100),
        best: ps.length === 0 ? 0 : Math.round(Math.max(...ps)),
      };
    })
    .filter((s) => s.attempts > 0)
    .sort((a, b) => b.average - a.average);
  return {
    attempts: attempts.length,
    average: totalQ === 0 ? null : Math.round((totalScore / totalQ) * 100),
    best: percents.length === 0 ? null : Math.round(Math.max(...percents)),
    bySubject,
  };
}

export function achievementsList(state: AppState): AchievementDef[] {
  const completedSessions = studySessions(state).length;
  const completedTopics = state.subjects.flatMap((s) => s.topics).filter((t) => t.status === 'Completed').length;
  const completedRevisions = state.revisions.filter((r) => r.completed).length;
  const focusCount = state.focusSessions.length;
  const perfect = state.quizAttempts.some((a) => a.total > 0 && a.score === a.total) ? 1 : 0;
  const streak = streakInfo(state).longest;
  const goalDays = goalMetDays(state).length;
  const attempts = state.quizAttempts.length;

  const raw = [
    {
      id: 'first-session',
      title: 'First Study Session',
      description: 'Complete your first study block on the timetable.',
      icon: 'Rocket',
      accent: 'violet' as const,
      current: completedSessions,
      target: 1,
      unit: 'sessions',
    },
    {
      id: 'streak-7',
      title: '7-Day Study Streak',
      description: 'Study on seven days in a row. Keep the chain alive.',
      icon: 'Flame',
      accent: 'amber' as const,
      current: streak,
      target: 7,
      unit: 'days',
    },
    {
      id: 'topics-10',
      title: '10 Topics Completed',
      description: 'Finish ten topics from your syllabus.',
      icon: 'BookCheck',
      accent: 'blue' as const,
      current: completedTopics,
      target: 10,
      unit: 'topics',
    },
    {
      id: 'revision-champion',
      title: 'Revision Champion',
      description: 'Complete five spaced revision sessions.',
      icon: 'RefreshCw',
      accent: 'green' as const,
      current: completedRevisions,
      target: 5,
      unit: 'revisions',
    },
    {
      id: 'quiz-rookie',
      title: 'Quiz Rookie',
      description: 'Submit your first daily quiz.',
      icon: 'ListChecks',
      accent: 'cyan' as const,
      current: attempts,
      target: 1,
      unit: 'quizzes',
    },
    {
      id: 'perfect-score',
      title: 'Perfect Score',
      description: 'Get every question right in a quiz.',
      icon: 'Target',
      accent: 'pink' as const,
      current: perfect,
      target: 1,
      unit: 'perfect quiz',
    },
    {
      id: 'focus-master',
      title: 'Focus Master',
      description: 'Finish ten Pomodoro or Focus Mode sessions.',
      icon: 'Timer',
      accent: 'blue' as const,
      current: focusCount,
      target: 10,
      unit: 'focus sessions',
    },
    {
      id: 'goal-crusher',
      title: 'Goal Crusher',
      description: 'Reach your daily study goal on three different days.',
      icon: 'Trophy',
      accent: 'violet' as const,
      current: goalDays,
      target: 3,
      unit: 'days',
    },
  ];

  return raw.map((a) => ({
    ...a,
    earned: Boolean(state.achievements?.[a.id]),
    earnedAt: state.achievements?.[a.id],
  }));
}

/** Adds any newly earned badges to state.achievements and returns what is new. */
export function syncAchievements(state: AppState): { state: AppState; newlyEarned: AchievementDef[] } {
  const defs = achievementsList(state);
  const newlyEarned = defs.filter((d) => !d.earned && d.current >= d.target);
  if (newlyEarned.length === 0) return { state, newlyEarned };
  const now = new Date().toISOString();
  const achievements = { ...(state.achievements ?? {}) };
  for (const d of newlyEarned) achievements[d.id] = now;
  return { state: { ...state, achievements }, newlyEarned };
}

export function formatMinutesSummary(minutes: number): string {
  return durationLabel(minutes);
}
