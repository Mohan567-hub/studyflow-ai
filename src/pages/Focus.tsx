import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Maximize2, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EmptyState, PageHeader } from '../components/ui';
import { ProgressRing } from '../components/charts';
import { formatDateShort, pad2, todayStr } from '../lib/date';

const PRESETS = [
  { label: '25 / 5', study: 25, brk: 5 },
  { label: '50 / 10', study: 50, brk: 10 },
  { label: '15 / 3', study: 15, brk: 3 },
];

export default function Focus() {
  const { state, addFocusSession, notify } = useApp();
  const [subjectId, setSubjectId] = useState(state.subjects[0]?.id ?? '');
  const [topicId, setTopicId] = useState(() => {
    const first = state.subjects[0];
    return (first?.topics.find((t) => t.status !== 'Completed') ?? first?.topics[0])?.id ?? '';
  });
  const [studyMin, setStudyMin] = useState(25);
  const [breakMin, setBreakMin] = useState(5);
  const [phase, setPhase] = useState<'study' | 'break'>('study');
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [focusOpen, setFocusOpen] = useState(false);
  const [completed, setCompleted] = useState<{ minutes: number; title: string } | null>(null);
  const [error, setError] = useState('');

  const subject = state.subjects.find((s) => s.id === subjectId);
  const topics = subject?.topics ?? [];
  const topic = topics.find((t) => t.id === topicId);

  // Tick once per second while the timer runs.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemaining((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Record the session when a phase reaches zero.
  useEffect(() => {
    if (!running || remaining > 0) return;
    setRunning(false);
    if (phase === 'study') {
      const title = subject && topic ? `${subject.name}: ${topic.title}` : 'General study';
      addFocusSession(studyMin, subjectId || null, topicId || null, focusOpen ? 'focus' : 'pomodoro');
      setCompleted({ minutes: studyMin, title });
      if (!focusOpen) {
        setPhase('break');
        setRemaining(breakMin * 60);
        notify(
          `Focus session complete. ${studyMin} minutes logged. Time for a ${breakMin}-minute break.`,
        );
      }
    } else {
      setPhase('study');
      setRemaining(studyMin * 60);
      setCompleted(null);
      notify('Break over. Start the next study block when you are ready.', 'info');
    }
    // Completion is handled once per tick from the latest render values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, running]);

  const totalSeconds = (phase === 'study' ? studyMin : breakMin) * 60;
  const progress =
    totalSeconds > 0
      ? Math.round(Math.min(100, Math.max(0, ((totalSeconds - remaining) / totalSeconds) * 100)))
      : 0;
  const display = `${pad2(Math.floor(remaining / 60))}:${pad2(remaining % 60)}`;

  const start = () => {
    setCompleted(null);
    if (remaining <= 0) {
      setRemaining((phase === 'study' ? studyMin : breakMin) * 60);
    }
    setError('');
    setRunning(true);
  };

  const reset = () => {
    setRunning(false);
    setPhase('study');
    setRemaining(studyMin * 60);
    setCompleted(null);
    setError('');
  };

  const changeSubject = (id: string) => {
    setSubjectId(id);
    const next = state.subjects.find((s) => s.id === id);
    const nextTopic = next?.topics.find((t) => t.status !== 'Completed') ?? next?.topics[0];
    setTopicId(nextTopic?.id ?? '');
  };

  const setStudy = (raw: number) => {
    if (!Number.isFinite(raw)) return;
    setStudyMin(Math.max(1, Math.min(240, Math.round(raw))));
  };

  const setBreak = (raw: number) => {
    if (!Number.isFinite(raw)) return;
    setBreakMin(Math.max(1, Math.min(120, Math.round(raw))));
  };

  const normalizeStudy = () => {
    const safe = Math.max(5, Math.min(120, studyMin || 25));
    setStudyMin(safe);
    if (!running && phase === 'study' && !completed) setRemaining(safe * 60);
  };

  const normalizeBreak = () => {
    const safe = Math.max(1, Math.min(60, breakMin || 5));
    setBreakMin(safe);
    if (!running && phase === 'break' && !completed) setRemaining(safe * 60);
  };

  const applyPreset = (preset: { study: number; brk: number }) => {
    setRunning(false);
    setStudyMin(preset.study);
    setBreakMin(preset.brk);
    setPhase('study');
    setCompleted(null);
    setRemaining(preset.study * 60);
  };

  const openFocus = () => {
    if (!subject || !topic) {
      setError('Choose a subject and a topic before you start Focus Mode.');
      return;
    }
    setError('');
    setRunning(false);
    setPhase('study');
    setCompleted(null);
    setRemaining(studyMin * 60);
    setFocusOpen(true);
  };

  const closeFocus = () => {
    setFocusOpen(false);
    setRunning(false);
    setPhase('study');
    setCompleted(null);
    setRemaining(studyMin * 60);
  };

  const history = [...state.focusSessions]
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
    .slice(0, 8);
  const today = todayStr();
  const todayFocus = state.focusSessions
    .filter((f) => f.date === today)
    .reduce((sum, f) => sum + f.minutes, 0);
  const totalFocus = state.focusSessions.reduce((sum, f) => sum + f.minutes, 0);
  const focusMode = focusOpen;

  const primaryLabel = running
    ? 'Pause'
    : remaining < totalSeconds
      ? 'Resume'
      : phase === 'break'
        ? 'Start break'
        : 'Start';

  return (
    <>
      <PageHeader
        eyebrow="Pomodoro & focus mode"
        title="Focus Timer"
        subtitle="Work in focused blocks with short breaks. Each finished block is saved to your study log and counts toward your daily goal."
        actions={
          <>
            <Link to="/planner" className="btn btn-secondary btn-sm">
              Open planner
            </Link>
          </>
        }
      />

      <div className="split">
        <section className="card timer-card">
          <div className="timer-subject">
            {subject && topic ? (
              <>
                <i className="dot" style={{ background: subject.color }} />
                {subject.name}: {topic.title}
              </>
            ) : (
              'Choose a subject and topic to label your session'
            )}
          </div>
          <div className="timer-ring-wrap">
            <ProgressRing percent={progress} size={232} stroke={14}>
              <span className="timer-phase">
                {phase === 'study' ? 'Study time' : 'Break time'}
              </span>
              <div className="timer-display" aria-live="off">
                {display}
              </div>
              <span className="ring-label">
                {phase === 'study' ? `${studyMin} min block` : `${breakMin} min break`}
              </span>
            </ProgressRing>
          </div>

          {completed && !focusMode && (
            <div
              className="notice notice-info"
              style={{ margin: '12px auto 0', maxWidth: 480, justifyContent: 'center' }}
            >
              <CheckCircle2 size={16} />
              <span>
                Session complete! {completed.minutes} minutes logged. Start your break.
              </span>
            </div>
          )}
          {error && (
            <div
              className="form-error"
              style={{ margin: '12px auto 0', maxWidth: 480 }}
              role="alert"
            >
              {error}
            </div>
          )}

          <div className="timer-controls">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={running ? () => setRunning(false) : start}
            >
              {running ? <Pause size={18} /> : <Play size={18} />} {primaryLabel}
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={reset}>
              <RotateCcw size={17} /> Reset
            </button>
            <button type="button" className="btn btn-soft btn-lg" onClick={openFocus}>
              <Maximize2 size={17} /> Focus Mode
            </button>
          </div>

          <div className="timer-settings">
            <div className="field">
              <label className="field-label" htmlFor="study-min">
                Study minutes
              </label>
              <input
                id="study-min"
                className="input"
                type="number"
                min={5}
                max={120}
                step={1}
                value={studyMin}
                disabled={running}
                onChange={(e) => setStudy(e.target.valueAsNumber)}
                onBlur={normalizeStudy}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="break-min">
                Break minutes
              </label>
              <input
                id="break-min"
                className="input"
                type="number"
                min={1}
                max={60}
                step={1}
                value={breakMin}
                disabled={running}
                onChange={(e) => setBreak(e.target.valueAsNumber)}
                onBlur={normalizeBreak}
              />
            </div>
          </div>
          <div className="row wrap" style={{ justifyContent: 'center', marginTop: 12 }}>
            <span className="tiny muted strong">Presets</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={running}
                onClick={() => applyPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="form-grid" style={{ marginTop: 14, textAlign: 'left' }}>
            <div className="field">
              <label className="field-label" htmlFor="focus-subject">
                Subject
              </label>
              <select
                id="focus-subject"
                className="select"
                value={subject?.id ?? ''}
                disabled={running}
                onChange={(e) => changeSubject(e.target.value)}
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
              <label className="field-label" htmlFor="focus-topic">
                Topic
              </label>
              <select
                id="focus-topic"
                className="select"
                value={topic?.id ?? ''}
                disabled={running || topics.length === 0}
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
          </div>
          <p className="timer-note">
            Default is 25 minutes of study and a 5-minute break. Focus Mode hides everything except
            your subject, topic and timer. Finished blocks count toward your daily goal.
          </p>
        </section>

        <aside className="split-side">
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">Focus history</h2>
                <p className="card-sub">
                  {todayFocus > 0 ? `${todayFocus} min today · ` : ''}
                  {totalFocus} min in total
                </p>
              </div>
            </div>
            {history.length === 0 ? (
              <EmptyState
                compact
                icon={<Play size={20} />}
                title="No focus sessions yet"
                text="Start the timer and finish one study block. It will show here."
              />
            ) : (
              <div className="focus-history">
                {history.map((f) => {
                  const s = state.subjects.find((sub) => sub.id === f.subjectId);
                  const t = s?.topics.find((top) => top.id === f.topicId);
                  return (
                    <div className="focus-hist-row" key={f.id}>
                      <span className="badge badge-violet">{f.minutes} min</span>
                      <div className="item-main">
                        <strong>
                          {s && t ? `${s.name}: ${t.title}` : 'General study'}
                        </strong>
                        <span>
                          {f.date === today ? 'Today' : formatDateShort(f.date)} ·{' '}
                          {f.mode === 'focus' ? 'Focus Mode' : 'Pomodoro'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">How Pomodoro works</h2>
              </div>
            </div>
            <div className="how-list">
              <div className="how-step">
                <span className="how-num">1</span>
                <div>
                  <strong>Pick one topic</strong>
                  <span>Choose the subject and topic you will work on. Keep one tab on the task.</span>
                </div>
              </div>
              <div className="how-step">
                <span className="how-num">2</span>
                <div>
                  <strong>Start and stay with it</strong>
                  <span>
                    Press Start. Pause if you need a moment. Reset starts the block again.
                  </span>
                </div>
              </div>
              <div className="how-step">
                <span className="how-num">3</span>
                <div>
                  <strong>Take the break</strong>
                  <span>
                    When the timer ends, the block is saved and a short break starts to keep you
                    fresh.
                  </span>
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* Focus Mode overlay: only subject, topic and timer */}
      {focusOpen && (
        <div className="focus-overlay" role="dialog" aria-modal="true" aria-label="Focus Mode">
          {completed ? (
            <>
              <div className="focus-complete-icon">
                <CheckCircle2 size={44} />
              </div>
              <h2 className="focus-complete-title">Session complete!</h2>
              <p className="focus-complete-text">
                Great focus. {completed.minutes} minutes on {completed.title} are now in your
                study log.
              </p>
              <div className="focus-complete-stats">
                <div className="focus-stat">
                  <strong>{completed.minutes} min</strong>
                  <span>Focus time</span>
                </div>
                <div className="focus-stat">
                  <strong>+{completed.minutes}</strong>
                  <span>Minutes toward today&apos;s goal</span>
                </div>
              </div>
              <div className="timer-controls">
                <button type="button" className="btn btn-light btn-lg" onClick={closeFocus}>
                  Done
                </button>
                <button
                  type="button"
                  className="btn btn-outline-light btn-lg"
                  onClick={() => {
                    setCompleted(null);
                    setPhase('study');
                    setRemaining(studyMin * 60);
                    setRunning(true);
                  }}
                >
                  <RotateCcw size={17} /> Focus again
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-icon btn-ghost focus-exit"
                onClick={closeFocus}
                aria-label="Exit Focus Mode"
              >
                <X size={22} />
              </button>
              <div className="focus-subject">{subject?.name ?? 'Focus'}</div>
              <div className="focus-topic">{topic?.title ?? 'Choose a topic'}</div>
              <div className="timer-ring-wrap">
                <ProgressRing percent={progress} size={280} stroke={10}>
                  <span className="timer-phase">{running ? 'Focus time' : 'Ready'}</span>
                  <div className="timer-display">{display}</div>
                </ProgressRing>
              </div>
              <div className="timer-controls">
                <button
                  type="button"
                  className="btn btn-light btn-lg"
                  onClick={running ? () => setRunning(false) : start}
                >
                  {running ? <Pause size={18} /> : <Play size={18} />}{' '}
                  {running ? 'Pause' : remaining < studyMin * 60 ? 'Resume' : 'Start'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline-light btn-lg"
                  onClick={() => {
                    setRunning(false);
                    setRemaining(studyMin * 60);
                  }}
                >
                  <RotateCcw size={17} /> Reset
                </button>
              </div>
              <p className="tiny" style={{ color: '#a99ee6', marginTop: 10 }}>
                {studyMin}-minute focus block · only your subject, topic and timer are shown
              </p>
            </>
          )}
        </div>
      )}
    </>
  );
}
