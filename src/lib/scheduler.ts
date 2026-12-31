import type {
  AppState,
  Energy,
  Exam,
  GenerateResult,
  RescheduleResult,
  RevisionItem,
  Session,
  Subject,
  Topic,
} from '../types';
import {
  addDays,
  diffDays,
  minutesToTime,
  nowMinutes,
  overlap,
  pad2,
  parseDate,
  roundUpToStep,
  sessionDateTime,
  timeToMinutes,
  todayStr,
  uid,
} from './date';

export interface GenerateOptions {
  fromDate: string;
  days: number;
  /** Remove uncompleted generated sessions and generated breaks in the range first. */
  replaceGenerated?: boolean;
  energy?: Energy;
  now?: Date;
}

/** Total minutes between two HH:MM times. */
export function sessionMinutes(start: string, end: string): number {
  return Math.max(0, timeToMinutes(end) - timeToMinutes(start));
}

export function isMissedSession(session: Session, now: Date = new Date()): boolean {
  if (session.type === 'break' || session.completed) return false;
  return sessionDateTime(session.date, session.end).getTime() < now.getTime();
}

/** Mark past, unfinished study sessions as missed. Returns the same object when nothing changes. */
export function refreshMissed(state: AppState, now: Date = new Date()): AppState {
  let changed = false;
  const sessions = state.sessions.map((session) => {
    if (session.type === 'break' || session.completed || session.missed) return session;
    if (isMissedSession(session, now)) {
      changed = true;
      return { ...session, missed: true };
    }
    return session;
  });
  return changed ? { ...state, sessions } : state;
}

export function buildRevisionItems(subjectId: string, topicId: string, completedAt: string): RevisionItem[] {
  return ([1, 3, 7] as const).map((day) => ({
    id: uid('rev'),
    subjectId,
    topicId,
    day,
    dueDate: addDays(completedAt, day),
    completed: false,
    sessionId: null,
    createdAt: new Date().toISOString(),
  }));
}

function examMapFor(subjectId: string, date: string, exams: Exam[]): number | null {
  const days = exams
    .filter((exam) => exam.subjectId === subjectId && exam.date >= date)
    .map((exam) => diffDays(date, exam.date));
  if (days.length === 0) return null;
  return Math.min(...days);
}

function urgencyScore(daysToExam: number | null): number {
  if (daysToExam === null) return 4;
  const base = Math.max(5, 55 / (1 + daysToExam * 0.32));
  return base + (daysToExam <= 3 ? 26 : daysToExam <= 7 ? 12 : 0);
}

function currentEnergy(state: AppState, override?: Energy): Energy {
  return override ?? state.profile.energy;
}

function pickTopic(
  state: AppState,
  date: string,
  energy: Energy,
  weeklyCounts: Record<string, number>,
  dayCounts: Record<string, number>,
): { subject: Subject; topic: Topic } | null {
  const options: Array<{ subject: Subject; topic: Topic; score: number }> = [];
  for (const subject of state.subjects) {
    for (const topic of subject.topics) {
      if (topic.status === 'Completed') continue;
      if (energy === 'Low' && topic.difficulty === 'Hard') continue;
      const daysToExam = examMapFor(subject.id, date, state.exams);
      let score = urgencyScore(daysToExam);
      if (topic.weak) score += 26;
      if (topic.status === 'In Progress') score += 7;
      if (energy === 'High') {
        score += topic.difficulty === 'Hard' ? 22 : topic.difficulty === 'Medium' ? 7 : 0;
      } else if (energy === 'Medium') {
        score += topic.difficulty === 'Hard' ? 9 : topic.difficulty === 'Medium' ? 5 : 1;
      } else {
        score += topic.difficulty === 'Easy' ? 8 : 3;
      }
      score -= (weeklyCounts[topic.id] ?? 0) * 19;
      score -= (dayCounts[topic.id] ?? 0) * 28;
      // Small deterministic nudge so priorities stay stable between renders.
      score += (topic.id.charCodeAt(topic.id.length - 1) % 5) * 0.3;
      options.push({ subject, topic, score });
    }
  }
  if (options.length === 0) return null;
  options.sort((a, b) => b.score - a.score || a.topic.title.localeCompare(b.topic.title));
  return { subject: options[0].subject, topic: options[0].topic };
}

function pickLightPractice(state: AppState): { subject: Subject; topic: Topic } | null {
  const options: Array<{ subject: Subject; topic: Topic; score: number }> = [];
  for (const subject of state.subjects) {
    for (const topic of subject.topics) {
      if (topic.status === 'Completed') continue;
      const daysToExam = examMapFor(subject.id, todayStr(), state.exams);
      let score = urgencyScore(daysToExam);
      if (topic.weak) score += 40;
      if (topic.difficulty === 'Easy') score += 6;
      options.push({ subject, topic, score });
    }
  }
  if (options.length === 0) return null;
  options.sort((a, b) => b.score - a.score);
  return { subject: options[0].subject, topic: options[0].topic };
}

function pickRevision(revisions: RevisionItem[], state: AppState, date: string): RevisionItem | null {
  const due = revisions
    .filter((rev) => !rev.completed && !rev.sessionId && rev.dueDate <= date)
    .map((rev) => {
      const topic = state.subjects.find((s) => s.id === rev.subjectId)?.topics.find((t) => t.id === rev.topicId);
      return { rev, topic };
    })
    .filter((entry) => entry.topic && entry.topic.status === 'Completed');
  if (due.length === 0) return null;
  due.sort((a, b) => {
    if (a.rev.dueDate !== b.rev.dueDate) return a.rev.dueDate < b.rev.dueDate ? -1 : 1;
    const weakA = a.topic?.weak ? 1 : 0;
    const weakB = b.topic?.weak ? 1 : 0;
    if (weakA !== weakB) return weakB - weakA;
    return a.rev.day - b.rev.day;
  });
  return due[0].rev;
}

function findFreeStart(
  cursor: number,
  duration: number,
  occupied: Array<{ start: number; end: number }>,
  windowEnd: number,
  margin = 0,
): number | null {
  let current = cursor;
  const sorted = [...occupied].sort((a, b) => a.start - b.start);
  for (const block of sorted) {
    const blockStart = block.start - margin;
    const blockEnd = block.end + margin;
    if (current + duration <= blockStart) break;
    if (current < blockEnd) current = blockEnd;
  }
  if (current + duration <= windowEnd) return current;
  return null;
}

function occupiedForDate(sessions: Session[], date: string, excludeId?: string) {
  return sessions
    .filter((s) => s.date === date && s.id !== excludeId)
    .map((s) => ({ start: timeToMinutes(s.start), end: timeToMinutes(s.end) }))
    .sort((a, b) => a.start - b.start);
}

function plannedStudyMinutes(sessions: Session[], date: string, excludeId?: string): number {
  return sessions
    .filter((s) => s.date === date && s.type !== 'break' && s.id !== excludeId)
    .reduce((sum, s) => sum + sessionMinutes(s.start, s.end), 0);
}

/**
 * Rule-based study planner.
 * Builds non-overlapping study, revision and break blocks from availability, goals,
 * exam urgency, topic difficulty, weak flags and the selected energy level.
 */
export function generateSchedule(state: AppState, options: GenerateOptions): GenerateResult {
  const now = options.now ?? new Date();
  const today = todayStr();
  const fromDate = options.fromDate;
  const rangeEnd = addDays(fromDate, options.days - 1);
  const energy = currentEnergy(state, options.energy);

  let removed = 0;
  let sessions = state.sessions.filter((s) => {
    const inRange = s.date >= fromDate && s.date <= rangeEnd;
    const removable = inRange && s.source === 'generated' && (s.type === 'break' || !s.completed);
    if (removable) removed += 1;
    return !removable;
  });

  const removedIds = new Set(
    state.sessions
      .filter((s) => !sessions.some((kept) => kept.id === s.id))
      .map((s) => s.id),
  );

  const revisions = state.revisions.map((rev) =>
    rev.sessionId && removedIds.has(rev.sessionId) ? { ...rev, sessionId: null } : rev,
  );

  const weeklyCounts: Record<string, number> = {};
  for (const s of sessions) {
    if (s.topicId && s.type !== 'break' && s.date >= fromDate && s.date <= rangeEnd) {
      weeklyCounts[s.topicId] = (weeklyCounts[s.topicId] ?? 0) + 1;
    }
  }

  const dayCounts: Record<string, number> = {};
  let added = 0;
  let revisionCount = 0;
  let daysCovered = 0;
  const goal = Math.max(15, state.profile.dailyGoalMinutes);
  const sessionLength = Math.max(15, Math.min(120, state.profile.sessionLength));
  const breakLength = Math.max(5, Math.min(60, state.profile.breakLength));
  const revisionLength = Math.max(15, Math.min(30, Math.round(sessionLength * 0.6)));
  const nowMin = now.getHours() * 60 + now.getMinutes();

  for (let offset = 0; offset < options.days; offset += 1) {
    const date = addDays(fromDate, offset);
    const avail = state.profile.availability.find((a) => a.day === parseDate(date).getDay());
    if (!avail || !avail.enabled || avail.hours <= 0) continue;

    const baseStart = timeToMinutes(avail.start);
    const windowEnd = Math.min(23 * 60 + 55, baseStart + Math.round(avail.hours * 60));
    const availMinutes = windowEnd - baseStart;
    if (availMinutes < Math.min(20, sessionLength)) continue;

    let cursor = baseStart;
    if (date === today) {
      cursor = Math.max(baseStart, roundUpToStep(nowMin + 10, 5));
    }
    if (cursor + Math.min(20, sessionLength) > windowEnd) continue;

    // Leave about 20% of the window free. This keeps room for rest and backlog recovery.
    const usable = Math.floor((availMinutes * 0.8) / 5) * 5;
    const target = Math.min(goal, usable);
    let planned = plannedStudyMinutes(sessions, date);
    let blocksAddedToday = 0;
    let lowEnergyQuizUsed = false;

    for (const key of Object.keys(dayCounts)) delete dayCounts[key];
    for (const s of sessions) {
      if (s.date === date && s.topicId && s.type !== 'break') {
        dayCounts[s.topicId] = (dayCounts[s.topicId] ?? 0) + 1;
      }
    }

    while (planned < target && blocksAddedToday < 5) {
      const dueRev = pickRevision(revisions, state, date);
      let chosenRev: RevisionItem | null = null;
      let chosenTopic: { subject: Subject; topic: Topic } | null = null;
      let duration = sessionLength;
      let quizOnly = false;

      if (dueRev && planned + revisionLength <= target) {
        chosenRev = dueRev;
        duration = revisionLength;
      } else {
        chosenTopic = pickTopic(state, date, energy, weeklyCounts, dayCounts);
        if (!chosenTopic) {
          if (energy === 'Low' && !lowEnergyQuizUsed) {
            const light = pickLightPractice(state);
            if (light) {
              chosenTopic = light;
              quizOnly = true;
            }
          }
          if (!chosenTopic) break;
        }
      }

      if (planned + duration > target) break;
      const occupied = occupiedForDate(sessions, date);
      const startMin = findFreeStart(cursor, duration, occupied, windowEnd);
      if (startMin === null) break;

      const session: Session = {
        id: uid('ses'),
        date,
        start: minutesToTime(startMin),
        end: minutesToTime(startMin + duration),
        subjectId: chosenRev ? chosenRev.subjectId : chosenTopic!.subject.id,
        topicId: chosenRev ? chosenRev.topicId : chosenTopic!.topic.id,
        type: chosenRev ? 'revision' : quizOnly ? 'quiz' : 'study',
        completed: false,
        source: 'generated',
        revisionId: chosenRev ? chosenRev.id : null,
      };
      sessions.push(session);
      added += 1;
      blocksAddedToday += 1;
      planned += duration;
      cursor = startMin + duration;

      if (chosenRev) {
        revisionCount += 1;
        const idx = revisions.findIndex((r) => r.id === chosenRev!.id);
        if (idx >= 0) revisions[idx] = { ...revisions[idx], sessionId: session.id };
      } else if (chosenTopic) {
        const { subject, topic } = chosenTopic;
        if (quizOnly) lowEnergyQuizUsed = true;
        weeklyCounts[topic.id] = (weeklyCounts[topic.id] ?? 0) + 1;
        dayCounts[topic.id] = (dayCounts[topic.id] ?? 0) + 1;
        // Progress a pending topic to "In Progress" once it is on the timetable.
        if (topic.status === 'Pending' && !quizOnly) {
          state = {
            ...state,
            subjects: state.subjects.map((sub) =>
              sub.id !== subject.id
                ? sub
                : {
                    ...sub,
                    topics: sub.topics.map((t) =>
                      t.id === topic.id ? { ...t, status: 'In Progress' as const } : t,
                    ),
                  },
            ),
          };
        }
      }

      // Add a break only if another block can still fit after it.
      const canFitMore =
        planned + 20 <= target &&
        cursor + breakLength + 20 <= windowEnd &&
        blocksAddedToday < 5;
      if (canFitMore) {
        const breakEnd = cursor + breakLength;
        const nextOccupied = occupiedForDate(sessions, date);
        const nextStart = findFreeStart(breakEnd, 20, nextOccupied, windowEnd);
        if (nextStart !== null) {
          sessions.push({
            id: uid('brk'),
            date,
            start: minutesToTime(cursor),
            end: minutesToTime(breakEnd),
            subjectId: null,
            topicId: null,
            type: 'break',
            completed: true,
            source: 'generated',
            revisionId: null,
          });
          cursor = breakEnd;
        }
      }
    }

    if (blocksAddedToday > 0) daysCovered += 1;
  }

  return {
    state: { ...state, sessions, revisions },
    added,
    revisionCount,
    daysCovered,
    removed,
  };
}

interface FoundSlot {
  date: string;
  startMin: number;
  end: number;
}

function findOpenSlot(
  state: AppState,
  duration: number,
  options: {
    fromDate?: string;
    excludeId?: string;
    maxDays?: number;
    margin?: number;
    capRatio?: number;
    now?: Date;
  } = {},
): FoundSlot | null {
  const now = options.now ?? new Date();
  const today = todayStr();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const startDate = options.fromDate && options.fromDate > today ? options.fromDate : today;
  const maxDays = options.maxDays ?? 14;
  const margin = options.margin ?? 0;
  const capRatio = options.capRatio ?? 0.8;

  for (let offset = 0; offset < maxDays; offset += 1) {
    const date = addDays(startDate, offset);
    const avail = state.profile.availability.find((a) => a.day === parseDate(date).getDay());
    if (!avail || !avail.enabled || avail.hours <= 0) continue;
    const baseStart = timeToMinutes(avail.start);
    const windowEnd = Math.min(23 * 60 + 55, baseStart + Math.round(avail.hours * 60));
    const availMinutes = windowEnd - baseStart;
    if (availMinutes < duration) continue;
    let cursor = baseStart;
    if (date === today) cursor = Math.max(baseStart, roundUpToStep(nowMin + 5, 5));
    if (cursor + duration > windowEnd) continue;

    const cap = Math.floor((availMinutes * capRatio) / 5) * 5;
    const planned = plannedStudyMinutes(state.sessions, date, options.excludeId);
    if (planned + duration > cap) continue;

    const occupied = occupiedForDate(state.sessions, date, options.excludeId);
    const startMin = findFreeStart(cursor, duration, occupied, windowEnd, margin);
    if (startMin !== null) {
      return { date, startMin, end: startMin + duration };
    }
  }
  return null;
}

function missedPriority(state: AppState, s: Session): number {
  let score = 0;
  const today = todayStr();
  if (s.subjectId) {
    const days = examMapFor(s.subjectId, today, state.exams);
    score += urgencyScore(days);
    const topic = state.subjects.find((sub) => sub.id === s.subjectId)?.topics.find((t) => t.id === s.topicId);
    if (topic?.weak) score += 30;
    if (topic?.difficulty === 'Hard') score += 8;
  }
  if (s.type === 'revision') score += 10;
  return score;
}

/**
 * Moves missed study sessions into open slots. It respects availability, keeps
 * breaks between blocks and never fills more than 80% of a day's study window.
 */
export function rescheduleBacklog(
  state: AppState,
  options: { ids?: string[]; now?: Date } = {},
): RescheduleResult {
  const now = options.now ?? new Date();
  let working = refreshMissed(state, now);
  const missed = working.sessions
    .filter((s) => s.type !== 'break' && !s.completed && isMissedSession(s, now))
    .filter((s) => !options.ids || options.ids.includes(s.id))
    .sort((a, b) => missedPriority(working, b) - missedPriority(working, a));

  let moved = 0;
  for (const session of missed) {
    const duration = sessionMinutes(session.start, session.end) || working.profile.sessionLength;
    const slot = findOpenSlot(working, duration, {
      excludeId: session.id,
      margin: 5,
      capRatio: 0.8,
      maxDays: 14,
      now,
    });
    if (!slot) continue;
    working = {
      ...working,
      sessions: working.sessions.map((s) =>
        s.id !== session.id
          ? s
          : {
              ...s,
              date: slot.date,
              start: minutesToTime(slot.startMin),
              end: minutesToTime(slot.end),
              missed: false,
              source: 'backlog',
              originalDate: s.originalDate ?? s.date,
            },
      ),
    };
    moved += 1;
  }
  return { state: working, moved, remaining: missed.length - moved };
}

/**
 * Adds one revision session to the timetable on its due date (or the next open day).
 */
export function scheduleRevisionSession(
  state: AppState,
  revisionId: string,
  now: Date = new Date(),
): { state: AppState; error?: string; session?: Session } {
  const rev = state.revisions.find((r) => r.id === revisionId);
  if (!rev) return { state, error: 'Revision item not found.' };
  if (rev.completed) return { state, error: 'This revision is already complete.' };
  if (rev.sessionId) return { state, error: 'This revision is already on the timetable.' };
  const topic = state.subjects.find((s) => s.id === rev.subjectId)?.topics.find((t) => t.id === rev.topicId);
  if (!topic) return { state, error: 'The topic for this revision no longer exists.' };

  const duration = Math.max(15, Math.min(30, Math.round(state.profile.sessionLength * 0.6)));
  const startDate = rev.dueDate < todayStr() ? todayStr() : rev.dueDate;
  const slot = findOpenSlot(state, duration, {
    fromDate: startDate,
    margin: 0,
    capRatio: 0.92,
    maxDays: 14,
    now,
  });
  if (!slot) {
    return { state, error: 'No open study slot in the next 14 days. Add availability in Settings.' };
  }

  const session: Session = {
    id: uid('ses'),
    date: slot.date,
    start: minutesToTime(slot.startMin),
    end: minutesToTime(slot.end),
    subjectId: rev.subjectId,
    topicId: rev.topicId,
    type: 'revision',
    completed: false,
    source: 'manual',
    revisionId: rev.id,
  };
  return {
    state: {
      ...state,
      sessions: [...state.sessions, session],
      revisions: state.revisions.map((r) => (r.id === rev.id ? { ...r, sessionId: session.id } : r)),
    },
    session,
  };
}

export function scheduleAllRevisionSessions(
  state: AppState,
  now: Date = new Date(),
): { state: AppState; scheduled: number; failed: number } {
  const limit = addDays(todayStr(), 13);
  const items = state.revisions
    .filter((r) => !r.completed && !r.sessionId && r.dueDate <= limit)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.day - b.day));
  let working = state;
  let scheduled = 0;
  let failed = 0;
  for (const item of items) {
    const result = scheduleRevisionSession(working, item.id, now);
    if (result.session) {
      working = result.state;
      scheduled += 1;
    } else {
      failed += 1;
    }
  }
  return { state: working, scheduled, failed };
}

export function unscheduleRevisionSession(state: AppState, revisionId: string): AppState {
  const rev = state.revisions.find((r) => r.id === revisionId);
  if (!rev || !rev.sessionId || rev.completed) return state;
  const linkedId = rev.sessionId;
  return {
    ...state,
    sessions: state.sessions.filter((s) => s.id !== linkedId || s.completed),
    revisions: state.revisions.map((r) => (r.id === revisionId ? { ...r, sessionId: null } : r)),
  };
}

export function formatClockRange(start: string, end: string): string {
  return `${start}–${end}`;
}

/** YYYY-MM-DD helper for nearby demo dates. */
export function shiftDate(dateStr: string, days: number): string {
  return addDays(dateStr, days);
}

export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}
