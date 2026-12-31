export type Difficulty = 'Easy' | 'Medium' | 'Hard';
export type TopicStatus = 'Pending' | 'In Progress' | 'Completed';
export type Energy = 'Low' | 'Medium' | 'High';
export type SessionType = 'study' | 'revision' | 'break' | 'quiz';
export type Theme = 'light' | 'dark';

export interface DayAvailability {
  /** 0 = Sunday ... 6 = Saturday */
  day: number;
  enabled: boolean;
  start: string;
  hours: number;
}

export interface Profile {
  name: string;
  grade: string;
  school: string;
  dailyGoalMinutes: number;
  sessionLength: number;
  breakLength: number;
  energy: Energy;
  preferredPeriod: 'Morning' | 'Afternoon' | 'Evening';
  availability: DayAvailability[];
}

export interface Question {
  id: string;
  text: string;
  options: string[];
  correct: number;
  explanation: string;
  custom?: boolean;
}

export interface Topic {
  id: string;
  title: string;
  difficulty: Difficulty;
  status: TopicStatus;
  weak: boolean;
  questions: Question[];
  completedAt?: string;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  topics: Topic[];
}

export interface Exam {
  id: string;
  subjectId: string;
  title: string;
  date: string;
  startTime?: string;
  room?: string;
}

export interface Session {
  id: string;
  date: string;
  start: string;
  end: string;
  subjectId: string | null;
  topicId: string | null;
  type: SessionType;
  completed: boolean;
  source: 'generated' | 'manual' | 'backlog';
  revisionId?: string | null;
  missed?: boolean;
  originalDate?: string;
}

export interface RevisionItem {
  id: string;
  subjectId: string;
  topicId: string;
  day: 1 | 3 | 7;
  dueDate: string;
  completed: boolean;
  completedAt?: string;
  sessionId?: string | null;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  date: string;
  minutes: number;
  subjectId: string | null;
  topicId: string | null;
  completedAt: string;
  mode: 'pomodoro' | 'focus';
}

export interface QuizAnswer {
  questionId: string;
  selected: number;
  correct: boolean;
}

export interface QuizAttempt {
  id: string;
  topicId: string;
  subjectId: string;
  score: number;
  total: number;
  date: string;
  answers: QuizAnswer[];
}

export interface AppState {
  profile: Profile;
  subjects: Subject[];
  exams: Exam[];
  sessions: Session[];
  revisions: RevisionItem[];
  focusSessions: FocusSession[];
  quizAttempts: QuizAttempt[];
  /** Badge id -> ISO date when it was first earned. Earned badges stay earned. */
  achievements: Record<string, string>;
  theme: Theme;
  version: number;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export interface GenerateResult {
  state: AppState;
  added: number;
  revisionCount: number;
  daysCovered: number;
  removed: number;
}

export interface RescheduleResult {
  state: AppState;
  moved: number;
  remaining: number;
}
