import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  Flame,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Energy } from '../types';
import { EmptyState, PageHeader, ProgressBar } from '../components/ui';
import { BarChart, ProgressRing } from '../components/charts';
import {
  durationLabel,
  energyMeta,
  formatDateLong,
  formatDateShort,
  formatTime12,
  greeting,
  todayStr,
} from '../lib/date';
import {
  currentOrNextSession,
  currentWeekSeries,
  getSubjectStats,
  overallSyllabusPercent,
  sessionLabel,
  streakInfo,
  todayStudyMinutes,
  totalStudyMinutes,
  upcomingExams,
} from '../lib/progress';
import { sessionMinutes } from '../lib/scheduler';
import type { SessionType } from '../types';

const TYPE_TONE: Record<SessionType, string> = {
  study: 'violet',
  revision: 'green',
  quiz: 'blue',
  break: 'gray',
};

const TYPE_LABEL: Record<SessionType, string> = {
  study: 'Study',
  revision: 'Revision',
  quiz: 'Quiz practice',
  break: 'Break',
};

const ENERGY_ORDER: Energy[] = ['Low', 'Medium', 'High'];

export default function Dashboard() {
  const { state, toggleSession, setEnergy, generateWeek, rescheduleBacklog, resetDemo } = useApp();
  const today = todayStr();
  const profile = state.profile;
  const displayName = profile.name.trim();
  const firstName = displayName ? displayName.split(/\s+/)[0] : 'there';

  const todaySessions = state.sessions
    .filter((s) => s.date === today)
    .sort((a, b) => a.start.localeCompare(b.start));
  const studyToday = todaySessions.filter((s) => s.type !== 'break');
  const doneToday = studyToday.filter((s) => s.completed);
  const plannedTodayMin = studyToday.reduce((sum, s) => sum + sessionMinutes(s.start, s.end), 0);
  const todayMins = todayStudyMinutes(state);
  const goal = Math.max(1, profile.dailyGoalMinutes);
  const goalPct = Math.round((todayMins / goal) * 100);
  const streak = streakInfo(state);
  const totalMins = totalStudyMinutes(state);
  const syllabus = overallSyllabusPercent(state);
  const subjectStats = getSubjectStats(state)
    .filter((s) => s.total > 0)
    .sort((a, b) => b.percent - a.percent);
  const allTopics = state.subjects.flatMap((s) => s.topics);
  const completedTopics = allTopics.filter((t) => t.status === 'Completed').length;
  const exams = upcomingExams(state, 4);
  const week = currentWeekSeries(state);
  const weekTotal = week.reduce((sum, d) => sum + d.value, 0);
  const current = currentOrNextSession(state);
  const energy = energyMeta(profile.energy);
  const weakTopics = state.subjects.flatMap((subject) =>
    subject.topics.filter((t) => t.weak && t.status !== 'Completed').map((topic) => ({ subject, topic })),
  );
  const missedAll = state.sessions.filter((s) => s.type !== 'break' && !s.completed && s.missed);
  const nextExam = exams[0];
  const examLine = nextExam
    ? nextExam.daysLeft === 0
      ? `Your next exam, ${nextExam.title}, is today.`
      : `Your next exam is ${nextExam.title} in ${nextExam.daysLeft} day${nextExam.daysLeft === 1 ? '' : 's'}.`
    : 'Add exam dates in Settings to make your plan sharper.';

  return (
    <>
      <PageHeader
        eyebrow={formatDateLong(today)}
        title="Dashboard"
        subtitle="Your day at a glance. See what to study now, what is next, and how close you are to your goals."
        actions={
          <>
            <Link to="/planner" className="btn btn-secondary btn-sm">
              <CalendarDays size={15} /> Open planner
            </Link>
            <Link to="/focus" className="btn btn-primary btn-sm">
              <Timer size={15} /> Start focus
            </Link>
          </>
        }
      />

      {/* Hero */}
      <section className="hero">
        <div className="hero-main">
          <div className="eyebrow">StudyFlow AI</div>
          <h1 className="hero-title">
            {greeting()}, {firstName} 👋
          </h1>
          <p className="hero-sub">
            {examLine} Your plan uses your exams, weak topics, free hours and energy level to pick
            each study block.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-light btn-sm"
              onClick={() => generateWeek(today, 1)}
            >
              <Sparkles size={15} /> Plan the rest of today
            </button>
            {missedAll.length > 0 && (
              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                onClick={() => rescheduleBacklog()}
              >
                Move {missedAll.length} missed session{missedAll.length === 1 ? '' : 's'}
              </button>
            )}
          </div>
        </div>
        <div className="hero-side">
          {current ? (
            <div className="hero-now">
              <span className="hero-now-label">
                {current.live ? <span className="live-dot" /> : <CalendarClock size={14} />}
                {current.live ? 'Study now' : 'Up next today'}
              </span>
              <strong className="hero-now-title">{sessionLabel(state, current.session).title}</strong>
              <span className="hero-now-time">
                {formatTime12(current.session.start)} – {formatTime12(current.session.end)} ·{' '}
                {sessionMinutes(current.session.start, current.session.end)} min
              </span>
              <div className="hero-now-actions">
                <Link to="/focus" className="btn btn-light btn-sm">
                  <Timer size={15} /> Start focus
                </Link>
                <button
                  type="button"
                  className="btn btn-outline-light btn-sm"
                  onClick={() => toggleSession(current.session.id)}
                >
                  <Check size={15} /> Mark done
                </button>
              </div>
            </div>
          ) : (
            <div className="hero-now">
              <span className="hero-now-label">
                <Sparkles size={14} /> Today
              </span>
              <strong className="hero-now-title">Nothing left on today&apos;s plan</strong>
              <span className="hero-now-time">
                Build a fresh plan for the rest of today, or review a weak topic with a quiz.
              </span>
              <div className="hero-now-actions">
                <button
                  type="button"
                  className="btn btn-light btn-sm"
                  onClick={() => generateWeek(today, 1)}
                >
                  <Sparkles size={15} /> Plan my day
                </button>
                <Link to="/planner" className="btn btn-outline-light btn-sm">
                  Open planner
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Energy check-in */}
      <section className="card energy-bar" aria-label="Energy check-in">
        <div className="energy-bar-title">
          <strong>How is your energy now?</strong>
          <span>The planner adapts to it.</span>
        </div>
        <div className="energy-options" role="group" aria-label="Choose energy level">
          {ENERGY_ORDER.map((level) => {
            const meta = energyMeta(level);
            return (
              <button
                key={level}
                type="button"
                className={`energy-option ${profile.energy === level ? 'active' : ''}`}
                aria-pressed={profile.energy === level}
                onClick={() => setEnergy(level)}
              >
                <span aria-hidden="true">{meta.emoji}</span>
                {meta.label}
              </button>
            );
          })}
        </div>
        <p className="energy-hint">{energy.hint}</p>
      </section>

      {/* Stats */}
      <section className="stat-grid" aria-label="Study summary">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-violet">
              <Timer size={19} />
            </span>
            <span className="badge badge-violet">{goalPct}% of goal</span>
          </div>
          <div className="stat-value">{durationLabel(todayMins)}</div>
          <div className="stat-label">Studied today</div>
          <div className="stat-sub">Daily goal: {durationLabel(goal)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-amber">
              <Flame size={19} />
            </span>
            <span className="badge badge-amber">Best {streak.longest} days</span>
          </div>
          <div className="stat-value">
            {streak.current}
            <small>day{streak.current === 1 ? '' : 's'}</small>
          </div>
          <div className="stat-label">Study streak</div>
          <div className="stat-sub">
            {streak.current > 0 ? 'Keep the chain alive today.' : 'Finish a session to start a streak.'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-blue">
              <BarChart3 size={19} />
            </span>
          </div>
          <div className="stat-value">{durationLabel(totalMins)}</div>
          <div className="stat-label">Total study time</div>
          <div className="stat-sub">All completed sessions and focus timers</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-green">
              <BookOpen size={19} />
            </span>
          </div>
          <div className="stat-value">{syllabus}%</div>
          <div className="stat-label">Syllabus complete</div>
          <div className="stat-sub">
            {completedTopics} of {allTopics.length} topic{allTopics.length === 1 ? '' : 's'} done
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-pink">
              <CalendarClock size={19} />
            </span>
          </div>
          <div className="stat-value">
            {exams.length}
            <small>exam{exams.length === 1 ? '' : 's'}</small>
          </div>
          <div className="stat-label">Upcoming exams</div>
          <div className="stat-sub">
            {nextExam
              ? nextExam.daysLeft === 0
                ? `${nextExam.title} is today`
                : `${nextExam.title} in ${nextExam.daysLeft} day${nextExam.daysLeft === 1 ? '' : 's'}`
              : 'No exam dates yet'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-red">
              <Target size={19} />
            </span>
          </div>
          <div className="stat-value">{weakTopics.length}</div>
          <div className="stat-label">Weak topics</div>
          <div className="stat-sub">These get extra study and revision time</div>
        </div>
      </section>

      {/* Main grid */}
      <div className="dash-grid">
        <div className="dash-col">
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <CalendarDays size={18} /> Today&apos;s schedule
                </h2>
                <p className="card-sub">
                  {studyToday.length} session{studyToday.length === 1 ? '' : 's'} ·{' '}
                  {durationLabel(plannedTodayMin)} planned · {doneToday.length} done
                </p>
              </div>
              <Link to="/planner" className="card-link">
                Open planner <ArrowRight size={14} />
              </Link>
            </div>

            {missedAll.length > 0 && (
              <div className="notice notice-warn" style={{ marginBottom: 12 }}>
                <CalendarClock size={16} />
                <span>
                  {missedAll.length} missed session{missedAll.length === 1 ? '' : 's'} need a new
                  slot. Backlog moves them without filling every free minute.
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

            {todaySessions.length === 0 ? (
              <EmptyState
                compact
                icon={<CalendarDays size={22} />}
                title="No sessions planned for today"
                text={
                  state.subjects.length > 0
                    ? 'Generate a plan from your availability, exams and weak topics. You can edit every block later.'
                    : 'Add your subjects and topics first. The planner needs them to build your timetable.'
                }
                action={
                  state.subjects.length > 0 ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => generateWeek(today, 1)}
                      >
                        <Sparkles size={15} /> Plan my day
                      </button>
                      <Link to="/planner" className="btn btn-secondary btn-sm">
                        Add a session
                      </Link>
                    </>
                  ) : (
                    <>
                      <Link to="/subjects" className="btn btn-primary btn-sm">
                        Add subjects
                      </Link>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={resetDemo}>
                        Load sample data
                      </button>
                    </>
                  )
                }
              />
            ) : (
              <div className="session-list">
                {todaySessions.map((s) => {
                  const label = sessionLabel(state, s);
                  const mins = sessionMinutes(s.start, s.end);
                  const isBreak = s.type === 'break';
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
                              <span className={`badge badge-${TYPE_TONE[s.type]}`}>
                                {TYPE_LABEL[s.type]}
                              </span>
                              <span>{mins} min</span>
                              {label.topic?.weak && <span className="badge badge-amber">Weak</span>}
                              {!s.completed && s.missed && (
                                <span className="badge badge-red">Missed</span>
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
                <h2 className="card-title">
                  <BarChart3 size={18} /> This week
                </h2>
                <p className="card-sub">
                  {weekTotal > 0
                    ? `${durationLabel(weekTotal)} of study logged since Monday.`
                    : 'No study time logged this week yet. Finish a session or a focus timer to fill the chart.'}
                </p>
              </div>
              <Link to="/analytics" className="card-link">
                Analytics <ArrowRight size={14} />
              </Link>
            </div>
            <BarChart
              data={week.map((d) => ({ label: d.label, value: d.value, current: d.current }))}
              height={130}
              ariaLabel="Study minutes for each day this week"
            />
          </section>
        </div>

        <div className="dash-col dash-col-side">
          {/* Daily goal */}
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <Target size={18} /> Daily goal
                </h2>
                <p className="card-sub">
                  {goalPct >= 100
                    ? 'Goal reached. Great work!'
                    : `${durationLabel(Math.max(0, goal - todayMins))} left to reach today's goal.`}
                </p>
              </div>
            </div>
            <div className="goal-body">
              <ProgressRing percent={goalPct} size={128} stroke={12}>
                <strong className="ring-value">{goalPct}%</strong>
                <span className="ring-label">
                  {durationLabel(todayMins)} / {durationLabel(goal)}
                </span>
              </ProgressRing>
              <div className="goal-facts">
                <div className="goal-fact">
                  <span>Sessions done</span>
                  <strong>
                    {doneToday.length} / {studyToday.length}
                  </strong>
                </div>
                <div className="goal-fact">
                  <span>Current streak</span>
                  <strong>
                    {streak.current} day{streak.current === 1 ? '' : 's'}
                  </strong>
                </div>
                <div className="goal-fact">
                  <span>Best streak</span>
                  <strong>{streak.longest} days</strong>
                </div>
              </div>
            </div>
          </section>

          {/* Upcoming exams */}
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <CalendarClock size={18} /> Upcoming exams
                </h2>
                <p className="card-sub">The planner gives more time to closer exams.</p>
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
                text="Add exam dates so the planner knows what is urgent."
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

          {/* Subject progress */}
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <BookOpen size={18} /> Subject progress
                </h2>
                <p className="card-sub">Syllabus completion for each subject.</p>
              </div>
              <Link to="/subjects" className="card-link">
                All subjects
              </Link>
            </div>
            {subjectStats.length === 0 ? (
              <EmptyState
                compact
                icon={<BookOpen size={20} />}
                title="No subjects yet"
                text="Add subjects and topics to track your syllabus."
                action={
                  <Link to="/subjects" className="btn btn-soft btn-sm">
                    Add subjects
                  </Link>
                }
              />
            ) : (
              <div className="subject-progress">
                {subjectStats.slice(0, 5).map((stat) => (
                  <div className="sp-row" key={stat.subject.id}>
                    <div className="sp-top">
                      <span className="row" style={{ gap: 7, minWidth: 0 }}>
                        <i className="dot" style={{ background: stat.subject.color }} />
                        <span
                          style={{
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {stat.subject.name}
                        </span>
                      </span>
                      <span>{stat.percent}%</span>
                    </div>
                    <ProgressBar
                      value={stat.percent}
                      color={stat.subject.color}
                      label={`${stat.subject.name} syllabus progress`}
                    />
                    <div className="sp-meta">
                      {stat.completed} of {stat.total} topics done
                      {stat.weak > 0 ? ` · ${stat.weak} weak` : ''}
                      {stat.inProgress > 0 ? ` · ${stat.inProgress} in progress` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Weak topics */}
          <section className="card card-pad">
            <div className="card-head">
              <div>
                <h2 className="card-title">
                  <Target size={18} /> Weak topic tracker
                </h2>
                <p className="card-sub">Extra time goes to these topics first.</p>
              </div>
              <Link to="/quiz" className="card-link">
                Practice
              </Link>
            </div>
            {weakTopics.length === 0 ? (
              <EmptyState
                compact
                icon={<Target size={20} />}
                title="No weak topics right now"
                text="Flag a topic in Subjects, or score under 60% on a quiz. The planner then gives it extra time."
              />
            ) : (
              <div className="weak-list">
                {weakTopics.slice(0, 4).map(({ subject, topic }) => (
                  <div className="weak-item" key={topic.id}>
                    <i className="dot" style={{ background: subject.color }} />
                    <div className="item-main">
                      <strong>{topic.title}</strong>
                      <span>
                        {subject.name} · {topic.difficulty}
                      </span>
                    </div>
                    <Link
                      to={`/quiz?topic=${encodeURIComponent(topic.id)}`}
                      className="btn btn-soft btn-sm"
                    >
                      Practice
                    </Link>
                  </div>
                ))}
                {weakTopics.length > 4 && (
                  <Link to="/subjects#weak" className="card-link">
                    View all {weakTopics.length} weak topics <ArrowRight size={14} />
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
