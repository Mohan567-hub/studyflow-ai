import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Energy, Session, SessionType } from '../types';
import { ConfirmModal, EmptyState, Modal, PageHeader } from '../components/ui';
import {
  DAY_SHORT,
  addDays,
  durationLabel,
  energyMeta,
  formatDateLong,
  formatDateMedium,
  formatDateShort,
  formatTime12,
  parseDate,
  startOfWeek,
  todayStr,
} from '../lib/date';
import { priorityTopics, sessionLabel, upcomingExams } from '../lib/progress';
import { sessionMinutes } from '../lib/scheduler';

const DURATIONS = [15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120];
const ENERGY_ORDER: Energy[] = ['Low', 'Medium', 'High'];
const TYPE_OPTIONS: Array<{ value: SessionType; label: string }> = [
  { value: 'study', label: 'Study block' },
  { value: 'revision', label: 'Revision' },
  { value: 'quiz', label: 'Quiz practice' },
  { value: 'break', label: 'Break' },
];

function SessionEditorModal({
  open,
  session,
  defaultDate,
  onClose,
}: {
  open: boolean;
  session: Session | null;
  defaultDate: string;
  onClose: () => void;
}) {
  const { state, addSession, updateSession } = useApp();
  const [date, setDate] = useState(defaultDate);
  const [start, setStart] = useState('16:00');
  const [duration, setDuration] = useState(45);
  const [type, setType] = useState<SessionType>('study');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (session) {
      setDate(session.date);
      setStart(session.start);
      setDuration(Math.max(5, Math.min(180, sessionMinutes(session.start, session.end) || 45)));
      setType(session.type);
      setSubjectId(session.subjectId ?? '');
      setTopicId(session.topicId ?? '');
      setCompleted(session.completed);
    } else {
      setDate(defaultDate);
      setStart('16:00');
      setDuration(state.profile.sessionLength || 45);
      setType('study');
      const firstSubject = state.subjects[0];
      const firstTopic =
        firstSubject?.topics.find((t) => t.status !== 'Completed') ?? firstSubject?.topics[0];
      setSubjectId(firstSubject?.id ?? '');
      setTopicId(firstTopic?.id ?? '');
      setCompleted(false);
    }
    // Only reset the form when the dialog opens or the session changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session, defaultDate]);

  const subject = state.subjects.find((s) => s.id === subjectId);
  const topics = subject?.topics ?? [];
  const linkedRevision = Boolean(session && session.type === 'revision' && session.revisionId);
  const durationOptions = DURATIONS.includes(duration)
    ? DURATIONS
    : [...DURATIONS, duration].sort((a, b) => a - b);

  const handleSubjectChange = (id: string) => {
    setSubjectId(id);
    const nextSubject = state.subjects.find((s) => s.id === id);
    const nextTopic =
      nextSubject?.topics.find((t) => t.status !== 'Completed') ?? nextSubject?.topics[0];
    setTopicId(nextTopic?.id ?? '');
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const input = {
      date,
      start,
      duration,
      type,
      subjectId: type === 'break' ? null : subjectId,
      topicId: type === 'break' ? null : topicId,
      completed,
    };
    const result = session ? updateSession(session.id, input) : addSession(input);
    if (!result.ok) {
      setError(result.error ?? 'Could not save this session.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      title={session ? 'Edit session' : 'Add session'}
      subtitle="Study blocks cannot overlap. Add a break between long blocks."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="session-form" className="btn btn-primary">
            {session ? 'Save changes' : 'Add session'}
          </button>
        </>
      }
    >
      <form id="session-form" className="form-grid" onSubmit={submit} noValidate>
        {error && (
          <div className="form-error full" role="alert">
            {error}
          </div>
        )}
        <div className="field">
          <label className="field-label" htmlFor="ses-type">
            Type
          </label>
          <select
            id="ses-type"
            className="select"
            value={type}
            disabled={linkedRevision}
            onChange={(e) => setType(e.target.value as SessionType)}
          >
            {TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {linkedRevision && (
            <span className="field-hint">This revision is linked to your revision plan.</span>
          )}
        </div>
        <div className="field">
          <label className="field-label" htmlFor="ses-date">
            Date
          </label>
          <input
            id="ses-date"
            type="date"
            className="input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="ses-start">
            Start time
          </label>
          <input
            id="ses-start"
            type="time"
            className="input"
            step={300}
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="ses-duration">
            Duration
          </label>
          <select
            id="ses-duration"
            className="select"
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
          >
            {durationOptions.map((mins) => (
              <option key={mins} value={mins}>
                {mins} minutes
              </option>
            ))}
          </select>
        </div>
        {type !== 'break' && (
          <>
            <div className="field">
              <label className="field-label" htmlFor="ses-subject">
                Subject
              </label>
              <select
                id="ses-subject"
                className="select"
                value={subjectId}
                disabled={linkedRevision || state.subjects.length === 0}
                onChange={(e) => handleSubjectChange(e.target.value)}
              >
                {state.subjects.length === 0 && <option value="">No subjects yet</option>}
                {state.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="ses-topic">
                Topic
              </label>
              <select
                id="ses-topic"
                className="select"
                value={topicId}
                disabled={linkedRevision || topics.length === 0}
                onChange={(e) => setTopicId(e.target.value)}
              >
                {topics.length === 0 && <option value="">No topics yet</option>}
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} · {t.status}
                  </option>
                ))}
              </select>
            </div>
            {state.subjects.length === 0 && (
              <div className="notice notice-info full">
                Add a subject and a topic first.
                <Link to="/subjects" className="btn btn-soft btn-sm" onClick={onClose}>
                  Open Subjects
                </Link>
              </div>
            )}
            {state.subjects.length > 0 && topics.length === 0 && (
              <div className="notice notice-info full">
                This subject has no topics yet. Add a topic in Subjects, or choose another subject.
              </div>
            )}
          </>
        )}
        <label className="check-row full">
          <input
            type="checkbox"
            checked={completed}
            onChange={(e) => setCompleted(e.target.checked)}
          />
          Mark as completed (use this to log a session in the past)
        </label>
      </form>
    </Modal>
  );
}

export default function Planner() {
  const { state, generateWeek, rescheduleBacklog, setEnergy, toggleSession, deleteSession } =
    useApp();
  const today = todayStr();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(today);
  const [view, setView] = useState<'day' | 'week'>('day');
  const [editor, setEditor] = useState<{ open: boolean; session: Session | null }>({
    open: false,
    session: null,
  });
  const [deleting, setDeleting] = useState<Session | null>(null);

  const weekStart = addDays(startOfWeek(today), weekOffset * 7);
  const weekEnd = addDays(weekStart, 6);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const daySessions = state.sessions
    .filter((s) => s.date === selectedDate)
    .sort((a, b) => a.start.localeCompare(b.start));
  const dayStudy = daySessions.filter((s) => s.type !== 'break');
  const dayMinutes = dayStudy.reduce((sum, s) => sum + sessionMinutes(s.start, s.end), 0);
  const dayMissed = dayStudy.filter((s) => !s.completed && s.missed);
  const missed = state.sessions.filter((s) => s.type !== 'break' && !s.completed && s.missed);
  const energy = energyMeta(state.profile.energy);
  const priorities = priorityTopics(state, state.profile.energy, 5);
  const exams = upcomingExams(state, 3);
  const weekStudy = state.sessions.filter(
    (s) => s.type !== 'break' && s.date >= weekStart && s.date <= weekEnd,
  );
  const weekMinutes = weekStudy.reduce((sum, s) => sum + sessionMinutes(s.start, s.end), 0);
  const weekDone = weekStudy.filter((s) => s.completed).length;

  const openAdd = () => setEditor({ open: true, session: null });
  const openEdit = (session: Session) => setEditor({ open: true, session });

  const goToday = () => {
    setWeekOffset(0);
    setSelectedDate(today);
  };

  const shiftWeek = (dir: number) => {
    const next = weekOffset + dir;
    setWeekOffset(next);
    const nextStart = addDays(startOfWeek(today), next * 7);
    const nextEnd = addDays(nextStart, 6);
    if (selectedDate < nextStart || selectedDate > nextEnd) {
      if (nextStart > today) setSelectedDate(nextStart);
      else if (nextEnd < today) setSelectedDate(nextEnd);
      else setSelectedDate(today);
    }
  };

  const generateFrom = (days: number) => {
    const base =
      view === 'week'
        ? weekStart < today
          ? today
          : weekStart
        : selectedDate < today
          ? today
          : selectedDate;
    generateWeek(base, days);
  };

  const deleteName = deleting ? sessionLabel(state, deleting).title : '';

  return (
    <>
      <PageHeader
        eyebrow="Smart study planner"
        title="Study Planner"
        subtitle="Your timetable is built from your free hours, exam dates, weak topics and energy. Edit any block, or rebuild the plan when your week changes."
        actions={
          <>
            <div className="segmented" role="tablist" aria-label="Planner view">
              <button
                type="button"
                role="tab"
                aria-selected={view === 'day'}
                className={view === 'day' ? 'active' : ''}
                onClick={() => setView('day')}
              >
                Day
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'week'}
                className={view === 'week' ? 'active' : ''}
                onClick={() => setView('week')}
              >
                Week
              </button>
            </div>
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              <Plus size={16} /> Add session
            </button>
          </>
        }
      />

      <div className="planner-grid">
        <div className="stack">
          {/* Plan toolbar */}
          <section className="card card-pad plan-toolbar" aria-label="Plan controls">
            <div className="plan-toolbar-row">
              <div className="energy-bar-title">
                <strong>Energy level</strong>
                <span>Sets how hard topics are picked.</span>
              </div>
              <div className="energy-options" role="group" aria-label="Energy level">
                {ENERGY_ORDER.map((level) => {
                  const meta = energyMeta(level);
                  return (
                    <button
                      key={level}
                      type="button"
                      className={`energy-option ${state.profile.energy === level ? 'active' : ''}`}
                      aria-pressed={state.profile.energy === level}
                      onClick={() => setEnergy(level)}
                    >
                      <span aria-hidden="true">{meta.emoji}</span>
                      {meta.label}
                    </button>
                  );
                })}
              </div>
              <p className="energy-hint">{energy.hint}</p>
            </div>
            <div className="plan-toolbar-row">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => generateFrom(1)}
                disabled={state.subjects.length === 0}
              >
                <Sparkles size={15} /> Plan {selectedDate === today ? 'today' : formatDateMedium(selectedDate)}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => generateFrom(7)}
                disabled={state.subjects.length === 0}
              >
                <Sparkles size={15} /> Plan 7 days from {view === 'week' && weekStart > today ? formatDateShort(weekStart) : selectedDate > today && view === 'day' ? formatDateShort(selectedDate) : 'today'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => rescheduleBacklog()}
                disabled={missed.length === 0}
              >
                <CalendarClock size={15} /> Reschedule missed
                {missed.length > 0 ? ` (${missed.length})` : ''}
              </button>
              <span className="energy-hint">
                Generating replaces uncompleted auto-generated blocks in that range and adds breaks.
                Manual sessions stay. Backlog uses only open slots and leaves 20% of each day free.
              </span>
            </div>
            {state.subjects.length === 0 && (
              <div className="notice notice-info">
                Add subjects and topics first. The planner needs them to build your timetable.
                <Link to="/subjects" className="btn btn-soft btn-sm">
                  Open Subjects
                </Link>
              </div>
            )}
          </section>

          {/* Week strip */}
          <section className="card card-pad" aria-label="Week overview">
            <div className="card-head" style={{ marginBottom: 12 }}>
              <div className="row">
                <button
                  type="button"
                  className="btn btn-icon btn-secondary btn-sm"
                  onClick={() => shiftWeek(-1)}
                  aria-label="Previous week"
                >
                  <ChevronLeft size={16} />
                </button>
                <div>
                  <div className="card-title">
                    {formatDateShort(weekStart)} – {formatDateShort(weekEnd)}
                  </div>
                  <div className="card-sub">
                    {weekStudy.length} block{weekStudy.length === 1 ? '' : 's'} ·{' '}
                    {durationLabel(weekMinutes)} planned · {weekDone} done
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-icon btn-secondary btn-sm"
                  onClick={() => shiftWeek(1)}
                  aria-label="Next week"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
              {(weekOffset !== 0 || selectedDate !== today) && (
                <button type="button" className="btn btn-soft btn-sm" onClick={goToday}>
                  Back to today
                </button>
              )}
            </div>
            <div className="week-strip">
              {weekDays.map((date) => {
                const d = parseDate(date);
                const list = state.sessions.filter((s) => s.date === date && s.type !== 'break');
                const dots = list.slice(0, 3).map((s) => {
                  const subject = state.subjects.find((sub) => sub.id === s.subjectId);
                  return subject?.color ?? 'var(--primary)';
                });
                return (
                  <button
                    key={date}
                    type="button"
                    className={`week-day ${date === selectedDate ? 'active' : ''} ${
                      date === today ? 'today' : ''
                    }`}
                    aria-label={formatDateLong(date)}
                    aria-pressed={date === selectedDate}
                    onClick={() => setSelectedDate(date)}
                  >
                    <span className="wd-name">{DAY_SHORT[d.getDay()]}</span>
                    <span className="wd-num">{d.getDate()}</span>
                    <span className="wd-dots" aria-hidden="true">
                      {dots.map((color, index) => (
                        <i key={index} style={{ background: color }} />
                      ))}
                    </span>
                    <span className="wd-count">
                      {list.length > 0 ? `${list.length} block${list.length === 1 ? '' : 's'}` : 'Free'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Day or week view */}
          {view === 'day' ? (
            <section className="card card-pad">
              <div className="day-head">
                <div>
                  <div className="day-head-title">
                    {formatDateLong(selectedDate)}
                    {selectedDate === today ? ' · Today' : ''}
                  </div>
                  <div className="day-head-sub">
                    {dayStudy.length} study block{dayStudy.length === 1 ? '' : 's'} ·{' '}
                    {durationLabel(dayMinutes)} planned ·{' '}
                    {dayStudy.filter((s) => s.completed).length} done
                  </div>
                </div>
                <button type="button" className="btn btn-soft btn-sm" onClick={openAdd}>
                  <Plus size={15} /> Add session
                </button>
              </div>

              {dayMissed.length > 0 && (
                <div className="notice notice-warn" style={{ marginBottom: 12 }}>
                  <CalendarClock size={16} />
                  <span>
                    {dayMissed.length} session{dayMissed.length === 1 ? '' : 's'} on this day{' '}
                    {dayMissed.length === 1 ? 'was' : 'were'} missed. Move{' '}
                    {dayMissed.length === 1 ? 'it' : 'them'} to an open slot, or mark done if you
                    finished.
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => rescheduleBacklog()}
                  >
                    Reschedule
                  </button>
                </div>
              )}

              {daySessions.length === 0 ? (
                <EmptyState
                  compact
                  icon={<CalendarDays size={22} />}
                  title={`No sessions on ${formatDateMedium(selectedDate)}`}
                  text={
                    state.subjects.length > 0
                      ? 'Generate a plan for this day, or add a session by hand.'
                      : 'Add subjects and topics first, then the planner can build this day for you.'
                  }
                  action={
                    state.subjects.length > 0 ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => generateFrom(1)}
                        >
                          <Sparkles size={15} /> Generate this day
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={openAdd}>
                          <Plus size={15} /> Add session
                        </button>
                      </>
                    ) : (
                      <Link to="/subjects" className="btn btn-primary btn-sm">
                        Open Subjects
                      </Link>
                    )
                  }
                />
              ) : (
                <div className="session-list">
                  {daySessions.map((s) => {
                    const label = sessionLabel(state, s);
                    const mins = sessionMinutes(s.start, s.end);
                    const isBreak = s.type === 'break';
                    const rev = s.revisionId
                      ? state.revisions.find((r) => r.id === s.revisionId)
                      : undefined;
                    return (
                      <div
                        key={s.id}
                        className={`session-row ${isBreak ? 'is-break' : ''} ${
                          s.completed && !isBreak ? 'is-done' : ''
                        } ${!s.completed && !isBreak && s.missed ? 'is-missed' : ''}`}
                      >
                        <div className="session-time">
                          <strong>{formatTime12(s.start)}</strong>
                          <span>{formatTime12(s.end)}</span>
                        </div>
                        <span
                          className="session-bar"
                          style={{ background: label.subject?.color ?? 'var(--border-strong)' }}
                        />
                        <div className="session-main">
                          <div className="session-title">{label.title}</div>
                          <div className="session-meta">
                            {isBreak ? (
                              <span>Recharge · {mins} min</span>
                            ) : (
                              <>
                                <span className="badge badge-violet">
                                  {s.type === 'study'
                                    ? 'Study'
                                    : s.type === 'revision'
                                      ? 'Revision'
                                      : 'Quiz practice'}
                                </span>
                                {rev && <span className="badge badge-green">Day {rev.day}</span>}
                                <span>{mins} min</span>
                                {label.topic?.weak && <span className="badge badge-amber">Weak</span>}
                                {!s.completed && s.missed && (
                                  <span className="badge badge-red">Missed</span>
                                )}
                                {s.completed && <span className="badge badge-green">Done</span>}
                                {s.source === 'generated' && !s.completed && (
                                  <span className="badge badge-gray">Auto</span>
                                )}
                                {s.source === 'backlog' && (
                                  <span className="badge badge-blue">Moved</span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                        <div className="session-actions">
                          {!isBreak && (
                            <button
                              type="button"
                              className={`check-btn ${s.completed ? 'done' : ''}`}
                              onClick={() => toggleSession(s.id)}
                              aria-label={
                                s.completed
                                  ? `Mark ${label.title} as not done`
                                  : `Mark ${label.title} as done`
                              }
                              title={s.completed ? 'Done. Click to undo.' : 'Mark as done'}
                            >
                              <Check size={16} strokeWidth={3} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => openEdit(s)}
                            aria-label={`Edit ${label.title}`}
                            title="Edit"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            onClick={() => setDeleting(s)}
                            aria-label={`Delete ${label.title}`}
                            title="Delete"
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
          ) : (
            <section className="card card-pad">
              <div className="card-head">
                <div>
                  <h2 className="card-title">
                    <CalendarDays size={18} /> Week at a glance
                  </h2>
                  <p className="card-sub">
                    Click a day name to open it, or click a block to edit it.
                  </p>
                </div>
                <span className="week-total">{durationLabel(weekMinutes)} planned</span>
              </div>
              <div className="week-grid">
                {weekDays.map((date) => {
                  const d = parseDate(date);
                  const list = state.sessions
                    .filter((s) => s.date === date)
                    .sort((a, b) => a.start.localeCompare(b.start));
                  return (
                    <div key={date} className={`week-col ${date === today ? 'is-today' : ''}`}>
                      <button
                        type="button"
                        className="week-col-head"
                        onClick={() => {
                          setSelectedDate(date);
                          setView('day');
                        }}
                      >
                        <strong>
                          {DAY_SHORT[d.getDay()]} {d.getDate()}
                          {date === today ? ' · Today' : ''}
                        </strong>
                        <span>
                          {list.filter((s) => s.type !== 'break').length} block
                          {list.filter((s) => s.type !== 'break').length === 1 ? '' : 's'}
                        </span>
                      </button>
                      {list.length === 0 && <span className="week-empty">Free day</span>}
                      {list.map((s) => {
                        const label = sessionLabel(state, s);
                        const isBreak = s.type === 'break';
                        return (
                          <button
                            key={s.id}
                            type="button"
                            className={`week-session ${isBreak ? 'is-break' : ''} ${
                              s.completed && !isBreak ? 'is-done' : ''
                            } ${!s.completed && !isBreak && s.missed ? 'is-missed' : ''}`}
                            style={{
                              borderLeftColor: isBreak
                                ? undefined
                                : label.subject?.color ?? 'var(--primary)',
                            }}
                            onClick={() => openEdit(s)}
                            title={`Edit ${label.title}`}
                          >
                            <strong>{formatTime12(s.start)}</strong>
                            <span>{isBreak ? 'Break' : label.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Side column */}
        <div className="dash-col split-side">
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <Target size={18} /> Priority focus
                </h2>
                <p className="card-sub">
                  Ranked by exam dates, weak flags, progress and your energy.
                </p>
              </div>
            </div>
            {priorities.length === 0 ? (
              <EmptyState
                compact
                icon={<Target size={20} />}
                title="Nothing to prioritise"
                text="Add topics in Subjects, or complete what is left. The planner ranks topics that are not complete."
                action={
                  <Link to="/subjects" className="btn btn-soft btn-sm">
                    Open Subjects
                  </Link>
                }
              />
            ) : (
              <div className="priority-list">
                {priorities.map((p, index) => (
                  <div className="priority-item" key={p.topic.id}>
                    <span className="priority-rank">{index + 1}</span>
                    <div className="item-main">
                      <strong>{p.topic.title}</strong>
                      <span>
                        <i className="dot" style={{ background: p.subject.color }} />
                        {p.subject.name}
                        {p.topic.weak && <span className="badge badge-amber">Weak</span>}
                        <span className="badge badge-gray">{p.topic.difficulty}</span>
                        {p.daysToExam !== null && (
                          <span className="badge badge-red">
                            {p.daysToExam === 0 ? 'Exam today' : `Exam in ${p.daysToExam}d`}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <CalendarClock size={18} /> Exam countdown
                </h2>
                <p className="card-sub">Closer exams raise topic priority.</p>
              </div>
              <Link to="/settings#exams" className="card-link">
                Manage
              </Link>
            </div>
            {exams.length === 0 ? (
              <EmptyState
                compact
                icon={<CalendarClock size={20} />}
                title="No exams on the calendar"
                text="Add exam dates to make the planner prioritise the right subjects."
                action={
                  <Link to="/settings#exams" className="btn btn-soft btn-sm">
                    Add exam dates
                  </Link>
                }
              />
            ) : (
              <div className="exam-list">
                {exams.map((exam) => {
                  const subject = state.subjects.find((s) => s.id === exam.subjectId);
                  return (
                    <div
                      key={exam.id}
                      className={`exam-item ${
                        exam.daysLeft <= 3 ? 'urgent' : exam.daysLeft <= 7 ? 'soon' : ''
                      }`}
                    >
                      <div className="exam-count">
                        <strong>{exam.daysLeft}</strong>
                        <small>{exam.daysLeft === 1 ? 'day' : 'days'}</small>
                      </div>
                      <div className="exam-info">
                        <strong>{exam.title}</strong>
                        <span>
                          <i
                            className="dot"
                            style={{ background: subject?.color ?? 'var(--primary)' }}
                          />
                          {subject?.name ?? 'Subject'} · {formatDateShort(exam.date)}
                          {exam.startTime ? ` · ${formatTime12(exam.startTime)}` : ''}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      <SessionEditorModal
        open={editor.open}
        session={editor.session}
        defaultDate={selectedDate}
        onClose={() => setEditor({ open: false, session: null })}
      />

      <ConfirmModal
        open={Boolean(deleting)}
        title="Remove this block?"
        message={`"${deleteName}" will be removed from the timetable. Linked revision items are kept.`}
        confirmLabel="Remove"
        onConfirm={() => {
          if (deleting) deleteSession(deleting.id);
        }}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
