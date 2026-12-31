import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  Database,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Energy, Exam, Profile } from '../types';
import { Avatar, ConfirmModal, EmptyState, Modal, PageHeader } from '../components/ui';
import {
  DAY_NAMES,
  DAY_SHORT,
  addDays,
  diffDays,
  formatDateLong,
  formatDateShort,
  formatTime12,
  timeToMinutes,
  todayStr,
} from '../lib/date';
import { achievementsList } from '../lib/progress';

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const ENERGY_ORDER: Energy[] = ['Low', 'Medium', 'High'];
const PERIODS: Array<Profile['preferredPeriod']> = ['Morning', 'Afternoon', 'Evening'];

function normalizeProfile(profile: Profile): Profile {
  return {
    ...profile,
    availability: DAY_ORDER.map(
      (day) => profile.availability.find((a) => a.day === day) ?? { day, enabled: false, start: '16:00', hours: 0 },
    ),
  };
}

export default function Settings() {
  const {
    state,
    saveProfile,
    addExam,
    updateExam,
    deleteExam,
    setTheme,
    resetDemo,
    clearAll,
  } = useApp();
  const today = todayStr();

  const [form, setForm] = useState<Profile>(() => normalizeProfile(state.profile));
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setForm(normalizeProfile(state.profile));
  }, [state.profile]);

  const [examModal, setExamModal] = useState<{ open: boolean; id: string | null }>({
    open: false,
    id: null,
  });
  const [exSubject, setExSubject] = useState('');
  const [exTitle, setExTitle] = useState('');
  const [exDate, setExDate] = useState(addDays(todayStr(), 7));
  const [exStart, setExStart] = useState('');
  const [exRoom, setExRoom] = useState('');
  const [exError, setExError] = useState('');
  const [pendingExamDelete, setPendingExamDelete] = useState<Exam | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const patch = (value: Partial<Profile>) => setForm((prev) => ({ ...prev, ...value }));
  const patchDay = (day: number, value: Partial<Profile['availability'][number]>) =>
    setForm((prev) => ({
      ...prev,
      availability: prev.availability.map((a) => (a.day === day ? { ...a, ...value } : a)),
    }));

  const weeklyHours = form.availability
    .filter((a) => a.enabled)
    .reduce((sum, a) => sum + (Number.isFinite(a.hours) ? a.hours : 0), 0);

  const submitProfile = (event: FormEvent) => {
    event.preventDefault();
    let error = '';
    if (!form.name.trim()) error = 'Enter your name.';
    else if (form.name.trim().length > 60) error = 'Name must be 60 characters or less.';
    else if (!Number.isFinite(form.dailyGoalMinutes) || form.dailyGoalMinutes < 15 || form.dailyGoalMinutes > 600) {
      error = 'Daily goal must be between 15 and 600 minutes.';
    } else if (!Number.isFinite(form.sessionLength) || form.sessionLength < 15 || form.sessionLength > 120) {
      error = 'Session length must be between 15 and 120 minutes.';
    } else if (!Number.isFinite(form.breakLength) || form.breakLength < 5 || form.breakLength > 60) {
      error = 'Break length must be between 5 and 60 minutes.';
    } else {
      for (const day of DAY_ORDER) {
        const a = form.availability.find((d) => d.day === day);
        if (!a || !a.enabled) continue;
        if (!/^\d{2}:\d{2}$/.test(a.start)) {
          error = `Set a start time for ${DAY_NAMES[day]}.`;
          break;
        }
        if (!Number.isFinite(a.hours) || a.hours < 0.5 || a.hours > 16) {
          error = `Study hours for ${DAY_NAMES[day]} must be between 0.5 and 16.`;
          break;
        }
        if (timeToMinutes(a.start) + a.hours * 60 > 23 * 60 + 55) {
          error = `The ${DAY_NAMES[day]} study window must end before midnight.`;
          break;
        }
      }
    }
    if (error) {
      setFormError(error);
      return;
    }
    setFormError('');
    saveProfile({
      ...form,
      name: form.name.trim(),
      grade: form.grade.trim(),
      school: form.school.trim(),
    });
  };

  const openAddExam = () => {
    setExSubject(state.subjects[0]?.id ?? '');
    setExTitle('');
    setExDate(addDays(todayStr(), 7));
    setExStart('');
    setExRoom('');
    setExError('');
    setExamModal({ open: true, id: null });
  };

  const openEditExam = (exam: Exam) => {
    setExSubject(exam.subjectId);
    setExTitle(exam.title);
    setExDate(exam.date);
    setExStart(exam.startTime ?? '');
    setExRoom(exam.room ?? '');
    setExError('');
    setExamModal({ open: true, id: exam.id });
  };

  const submitExam = (event: FormEvent) => {
    event.preventDefault();
    if (!exSubject) {
      setExError('Choose a subject for the exam. Add a subject first if the list is empty.');
      return;
    }
    const payload = {
      subjectId: exSubject,
      title: exTitle,
      date: exDate,
      startTime: exStart || undefined,
      room: exRoom.trim() || undefined,
    };
    const result = examModal.id ? updateExam(examModal.id, payload) : addExam(payload);
    if (!result.ok) {
      setExError(result.error ?? 'Could not save this exam.');
      return;
    }
    setExamModal({ open: false, id: null });
  };

  const exams = [...state.exams].sort((a, b) => a.date.localeCompare(b.date));
  const modalSubjectName = state.subjects.find((s) => s.id === exSubject)?.name;
  const displayName = state.profile.name.trim() || 'Student';
  const badges = achievementsList(state);
  const earnedCount = badges.filter((b) => b.earned).length;
  const topicCount = state.subjects.reduce((sum, s) => sum + s.topics.length, 0);

  return (
    <>
      <PageHeader
        eyebrow="Profile & preferences"
        title="Settings"
        subtitle="Your profile, free study hours, exam dates, appearance and saved data. The planner uses all of it to build your timetable."
      />

      <div className="split">
        <div className="stack">
          {/* Profile */}
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <User size={18} /> Student profile
                </h2>
                <p className="card-sub">Used on your dashboard and in the planner.</p>
              </div>
            </div>
            <form className="settings-form" onSubmit={submitProfile} noValidate>
              {formError && (
                <div className="form-error" role="alert">
                  {formError}
                </div>
              )}
              <div className="form-grid">
                <div className="field">
                  <label className="field-label" htmlFor="pf-name">
                    Student name
                  </label>
                  <input
                    id="pf-name"
                    className="input"
                    value={form.name}
                    onChange={(e) => patch({ name: e.target.value })}
                    placeholder="e.g. Aarav Sharma"
                    maxLength={60}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pf-grade">
                    Class / grade
                  </label>
                  <input
                    id="pf-grade"
                    className="input"
                    value={form.grade}
                    onChange={(e) => patch({ grade: e.target.value })}
                    placeholder="e.g. Class 10"
                    maxLength={40}
                  />
                </div>
                <div className="field full">
                  <label className="field-label" htmlFor="pf-school">
                    School (optional)
                  </label>
                  <input
                    id="pf-school"
                    className="input"
                    value={form.school}
                    onChange={(e) => patch({ school: e.target.value })}
                    placeholder="e.g. Green Valley High School"
                    maxLength={60}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pf-goal">
                    Daily study goal (minutes)
                  </label>
                  <input
                    id="pf-goal"
                    className="input"
                    type="number"
                    min={15}
                    max={600}
                    step={5}
                    value={form.dailyGoalMinutes}
                    onChange={(e) =>
                      patch({
                        dailyGoalMinutes: Number.isFinite(e.target.valueAsNumber)
                          ? Math.round(e.target.valueAsNumber)
                          : 0,
                      })
                    }
                  />
                  <span className="field-hint">15 to 600 minutes. The planner plans up to this much each day.</span>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pf-period">
                    Preferred study time
                  </label>
                  <select
                    id="pf-period"
                    className="select"
                    value={form.preferredPeriod}
                    onChange={(e) =>
                      patch({ preferredPeriod: e.target.value as Profile['preferredPeriod'] })
                    }
                  >
                    {PERIODS.map((period) => (
                      <option key={period} value={period}>
                        {period}
                      </option>
                    ))}
                  </select>
                  <span className="field-hint">A hint for you. Start times come from your daily availability below.</span>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pf-session">
                    Study block length (minutes)
                  </label>
                  <input
                    id="pf-session"
                    className="input"
                    type="number"
                    min={15}
                    max={120}
                    step={5}
                    value={form.sessionLength}
                    onChange={(e) =>
                      patch({
                        sessionLength: Number.isFinite(e.target.valueAsNumber)
                          ? Math.round(e.target.valueAsNumber)
                          : 0,
                      })
                    }
                  />
                  <span className="field-hint">15 to 120 minutes. Default is 45.</span>
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="pf-break">
                    Break length (minutes)
                  </label>
                  <input
                    id="pf-break"
                    className="input"
                    type="number"
                    min={5}
                    max={60}
                    step={5}
                    value={form.breakLength}
                    onChange={(e) =>
                      patch({
                        breakLength: Number.isFinite(e.target.valueAsNumber)
                          ? Math.round(e.target.valueAsNumber)
                          : 0,
                      })
                    }
                  />
                  <span className="field-hint">5 to 60 minutes between study blocks.</span>
                </div>
                <div className="field full">
                  <span className="field-label">Energy level</span>
                  <div className="segmented" role="group" aria-label="Energy level">
                    {ENERGY_ORDER.map((level) => (
                      <button
                        key={level}
                        type="button"
                        className={form.energy === level ? 'active' : ''}
                        aria-pressed={form.energy === level}
                        onClick={() => patch({ energy: level })}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                  <span className="field-hint">
                    High energy plans hard topics first. Low energy plans lighter revision and quiz
                    practice.
                  </span>
                </div>
              </div>
              <div className="row wrap">
                <button type="submit" className="btn btn-primary">
                  <Save size={16} /> Save profile
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setForm(normalizeProfile(state.profile));
                    setFormError('');
                  }}
                >
                  Undo changes
                </button>
              </div>
            </form>
          </section>

          {/* Availability */}
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <CalendarClock size={18} /> Available study hours
                </h2>
                <p className="card-sub">
                  Turn on each day you can study, then set the start time and free hours. Total:{' '}
                  {weeklyHours.toFixed(1)} hours a week.
                </p>
              </div>
            </div>
            <div className="avail-list">
              {DAY_ORDER.map((day) => {
                const a = form.availability.find((d) => d.day === day);
                if (!a) return null;
                return (
                  <div key={day} className={`avail-row ${a.enabled ? '' : 'is-off'}`}>
                    <span className="avail-day">
                      {DAY_SHORT[day]}
                      <span className="muted" style={{ fontWeight: 500, fontSize: '0.72rem', display: 'block' }}>
                        {DAY_NAMES[day]}
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={a.enabled}
                      aria-label={`${DAY_NAMES[day]} study time`}
                      className={`switch ${a.enabled ? 'on' : ''}`}
                      onClick={() => patchDay(day, { enabled: !a.enabled })}
                    />
                    <div className="avail-time">
                      <label className="avail-cap" htmlFor={`av-start-${day}`}>
                        Start time
                      </label>
                      <input
                        id={`av-start-${day}`}
                        className="input"
                        type="time"
                        step={300}
                        value={a.start}
                        disabled={!a.enabled}
                        onChange={(e) => patchDay(day, { start: e.target.value })}
                      />
                    </div>
                    <div className="avail-time">
                      <label className="avail-cap" htmlFor={`av-hours-${day}`}>
                        Hours free
                      </label>
                      <input
                        id={`av-hours-${day}`}
                        className="input"
                        type="number"
                        min={0.5}
                        max={16}
                        step={0.5}
                        value={a.hours}
                        disabled={!a.enabled}
                        onChange={(e) =>
                          patchDay(day, {
                            hours: Number.isFinite(e.target.valueAsNumber) ? e.target.valueAsNumber : 0,
                          })
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="field-hint" style={{ marginTop: 12 }}>
              The planner uses up to 80% of each window and leaves the rest free for rest, backlog
              recovery and life. Save profile to apply changes.
            </p>
          </section>

          {/* Exams */}
          <section className="card card-pad" id="exams">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <CalendarClock size={18} /> Exam dates & countdown
                </h2>
                <p className="card-sub">
                  Closer exams raise topic priority. Add all upcoming exams so the planner knows
                  what is urgent.
                </p>
              </div>
              <button type="button" className="btn btn-primary btn-sm" onClick={openAddExam}>
                <Plus size={15} /> Add exam
              </button>
            </div>
            {exams.length === 0 ? (
              <EmptyState
                compact
                icon={<CalendarClock size={22} />}
                title="No exams added"
                text={
                  state.subjects.length === 0
                    ? 'Add a subject first, then add exam dates here.'
                    : 'Add your next exam date. The planner gives that subject more study time as the exam gets closer.'
                }
                action={
                  state.subjects.length === 0 ? (
                    <Link to="/subjects" className="btn btn-soft btn-sm">
                      Open Subjects
                    </Link>
                  ) : (
                    <button type="button" className="btn btn-primary btn-sm" onClick={openAddExam}>
                      <Plus size={15} /> Add exam
                    </button>
                  )
                }
              />
            ) : (
              <div className="exam-list">
                {exams.map((exam) => {
                  const subject = state.subjects.find((s) => s.id === exam.subjectId);
                  const daysLeft = diffDays(today, exam.date);
                  const past = daysLeft < 0;
                  return (
                    <div
                      key={exam.id}
                      className={`exam-item ${past ? '' : daysLeft <= 3 ? 'urgent' : daysLeft <= 7 ? 'soon' : ''}`}
                    >
                      <div className="exam-count" style={past ? { background: 'var(--surface-3)', color: 'var(--text-3)' } : undefined}>
                        <strong>{past ? '–' : daysLeft === 0 ? '0' : daysLeft}</strong>
                        <small>{past ? 'past' : daysLeft <= 1 ? 'day' : 'days'}</small>
                      </div>
                      <div className="exam-info">
                        <strong>{exam.title}</strong>
                        <span>
                          <i className="dot" style={{ background: subject?.color ?? 'var(--primary)' }} />
                          {subject?.name ?? 'Subject'} · {formatDateLong(exam.date)}
                          {exam.startTime ? ` · ${formatTime12(exam.startTime)}` : ''}
                          {exam.room ? ` · ${exam.room}` : ''}
                        </span>
                      </div>
                      <div className="session-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => openEditExam(exam)}
                          aria-label={`Edit ${exam.title}`}
                          title="Edit exam"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => setPendingExamDelete(exam)}
                          aria-label={`Delete ${exam.title}`}
                          title="Delete exam"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Side column */}
        <aside className="split-side">
          <section className="card card-pad">
            <div className="row" style={{ gap: 12 }}>
              <Avatar name={displayName} size={52} />
              <div className="item-main">
                <strong style={{ fontFamily: 'var(--font-head)', fontSize: '1rem' }}>
                  {displayName}
                </strong>
                <span>
                  {form.grade.trim() || 'Study planner'}
                  {state.profile.school ? ` · ${state.profile.school}` : ''}
                </span>
              </div>
            </div>
            <div className="goal-facts" style={{ marginTop: 16 }}>
              <div className="goal-fact">
                <span>Subjects / topics</span>
                <strong>
                  {state.subjects.length} / {topicCount}
                </strong>
              </div>
              <div className="goal-fact">
                <span>Study sessions</span>
                <strong>{state.sessions.filter((s) => s.type !== 'break').length}</strong>
              </div>
              <div className="goal-fact">
                <span>Focus sessions</span>
                <strong>{state.focusSessions.length}</strong>
              </div>
              <div className="goal-fact">
                <span>Badges earned</span>
                <strong>
                  {earnedCount} / {badges.length}
                </strong>
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">Appearance</h2>
                <p className="card-sub">Choose light or dark mode.</p>
              </div>
            </div>
            <div className="theme-cards">
              <button
                type="button"
                className={`theme-card ${state.theme === 'light' ? 'active' : ''}`}
                aria-pressed={state.theme === 'light'}
                onClick={() => setTheme('light')}
              >
                <span className="theme-preview light" aria-hidden="true" />
                <span>
                  <strong>Light</strong>
                  <span>Soft lavender</span>
                </span>
              </button>
              <button
                type="button"
                className={`theme-card ${state.theme === 'dark' ? 'active' : ''}`}
                aria-pressed={state.theme === 'dark'}
                onClick={() => setTheme('dark')}
              >
                <span className="theme-preview dark" aria-hidden="true" />
                <span>
                  <strong>Dark</strong>
                  <span>Deep indigo</span>
                </span>
              </button>
            </div>
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <Database size={18} /> Saved data
                </h2>
                <p className="card-sub">
                  Your profile, subjects, timetable and progress are saved in this browser. They
                  stay after a refresh.
                </p>
              </div>
            </div>
            <div className="danger-zone">
              <div className="danger-row">
                <div>
                  <strong>Restore sample data</strong>
                  <span>Load the demo student, subjects, exams, plan and history.</span>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmReset(true)}>
                  <RotateCcw size={15} /> Restore
                </button>
              </div>
              <div className="danger-row">
                <div>
                  <strong>Clear all data</strong>
                  <span>Remove everything and start with a blank profile.</span>
                </div>
                <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmClear(true)}>
                  <Trash2 size={15} /> Clear all
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Exam modal */}
      <Modal
        open={examModal.open}
        title={examModal.id ? 'Edit exam' : 'Add exam'}
        subtitle="The planner gives more time to subjects with exams that are close."
        onClose={() => setExamModal({ open: false, id: null })}
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setExamModal({ open: false, id: null })}
            >
              Cancel
            </button>
            <button type="submit" form="exam-form" className="btn btn-primary">
              {examModal.id ? 'Save changes' : 'Add exam'}
            </button>
          </>
        }
      >
        <form id="exam-form" className="form-grid" onSubmit={submitExam} noValidate>
          {exError && (
            <div className="form-error full" role="alert">
              {exError}
            </div>
          )}
          {state.subjects.length === 0 ? (
            <div className="notice notice-info full">
              Add a subject first, then add exams for it.
              <Link
                to="/subjects"
                className="btn btn-soft btn-sm"
                onClick={() => setExamModal({ open: false, id: null })}
              >
                Open Subjects
              </Link>
            </div>
          ) : (
            <>
              <div className="field">
                <label className="field-label" htmlFor="ex-subject">
                  Subject
                </label>
                <select
                  id="ex-subject"
                  className="select"
                  value={exSubject}
                  onChange={(e) => setExSubject(e.target.value)}
                >
                  {state.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                {modalSubjectName && (
                  <span className="field-hint">Exam for {modalSubjectName}.</span>
                )}
              </div>
              <div className="field">
                <label className="field-label" htmlFor="ex-title">
                  Exam title
                </label>
                <input
                  id="ex-title"
                  className="input"
                  value={exTitle}
                  onChange={(e) => setExTitle(e.target.value)}
                  placeholder="e.g. Mathematics Final Exam"
                  maxLength={60}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="ex-date">
                  Exam date
                </label>
                <input
                  id="ex-date"
                  type="date"
                  className="input"
                  value={exDate}
                  min={addDays(todayStr(), 1)}
                  onChange={(e) => setExDate(e.target.value)}
                />
                <span className="field-hint">Must be tomorrow or later.</span>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="ex-start">
                  Start time (optional)
                </label>
                <input
                  id="ex-start"
                  type="time"
                  className="input"
                  step={300}
                  value={exStart}
                  onChange={(e) => setExStart(e.target.value)}
                />
              </div>
              <div className="field full">
                <label className="field-label" htmlFor="ex-room">
                  Room or note (optional)
                </label>
                <input
                  id="ex-room"
                  className="input"
                  value={exRoom}
                  onChange={(e) => setExRoom(e.target.value)}
                  placeholder="e.g. Hall B, seat 24"
                  maxLength={60}
                />
              </div>
            </>
          )}
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(pendingExamDelete)}
        title="Delete this exam?"
        message={
          pendingExamDelete
            ? `"${pendingExamDelete.title}" on ${formatDateShort(pendingExamDelete.date)} will be removed. The planner will stop giving it extra priority.`
            : ''
        }
        confirmLabel="Delete exam"
        onConfirm={() => {
          if (pendingExamDelete) deleteExam(pendingExamDelete.id);
        }}
        onClose={() => setPendingExamDelete(null)}
      />

      <ConfirmModal
        open={confirmReset}
        title="Restore sample data?"
        message="This replaces your current profile, subjects, timetable, exams, quiz attempts and history with the demo student. Your theme is kept."
        confirmLabel="Restore sample data"
        tone="primary"
        onConfirm={() => {
          resetDemo();
          setFormError('');
        }}
        onClose={() => setConfirmReset(false)}
      />

      <ConfirmModal
        open={confirmClear}
        title="Clear all data?"
        message="This removes your profile, subjects, topics, timetable, exams, revisions, quiz attempts, focus history and badges from this browser. This cannot be undone."
        confirmLabel="Clear everything"
        onConfirm={() => {
          clearAll();
          setFormError('');
        }}
        onClose={() => setConfirmClear(false)}
      />
    </>
  );
}
