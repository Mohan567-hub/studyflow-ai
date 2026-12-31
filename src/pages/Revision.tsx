import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Check, RefreshCw, RotateCcw, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { RevisionItem, Subject, Topic } from '../types';
import { EmptyState, PageHeader, ProgressBar } from '../components/ui';
import {
  formatDateMedium,
  formatDateShort,
  formatTime12,
  relativeDueLabel,
  todayStr,
} from '../lib/date';

type Filter = 'pending' | 'due' | 'completed' | 'all';

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: 'pending', label: 'Pending' },
  { key: 'due', label: 'Due now' },
  { key: 'completed', label: 'Completed' },
  { key: 'all', label: 'All' },
];

interface RevisionGroup {
  subject: Subject;
  topic: Topic;
  items: RevisionItem[];
}

export default function Revision() {
  const {
    state,
    scheduleRevision,
    scheduleAllRevisions,
    unscheduleRevision,
    completeRevision,
  } = useApp();
  const today = todayStr();
  const [filter, setFilter] = useState<Filter>('pending');

  const groups = useMemo<RevisionGroup[]>(() => {
    const map = new Map<string, RevisionGroup>();
    for (const rev of state.revisions) {
      const subject = state.subjects.find((s) => s.id === rev.subjectId);
      const topic = subject?.topics.find((t) => t.id === rev.topicId);
      if (!subject || !topic) continue;
      const group = map.get(topic.id) ?? { subject, topic, items: [] };
      group.items.push(rev);
      map.set(topic.id, group);
    }
    return Array.from(map.values()).map((group) => ({
      ...group,
      items: [...group.items].sort((a, b) => a.day - b.day),
    }));
  }, [state.revisions, state.subjects]);

  const all = state.revisions;
  const total = all.length;
  const completedCount = all.filter((r) => r.completed).length;
  const dueNow = all.filter((r) => !r.completed && r.dueDate <= today);
  const overdue = all.filter((r) => !r.completed && r.dueDate < today);
  const onTimetable = all.filter((r) => !r.completed && r.sessionId);
  const readyToAdd = all.filter((r) => !r.completed && !r.sessionId);
  const percent = total === 0 ? 0 : Math.round((completedCount / total) * 100);

  const visibleGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (filter === 'pending') return !item.completed;
        if (filter === 'due') return !item.completed && item.dueDate <= today;
        if (filter === 'completed') return item.completed;
        return true;
      }),
    }))
    .filter((group) => group.items.length > 0);

  const countFor = (key: Filter) => {
    if (key === 'pending') return all.filter((r) => !r.completed).length;
    if (key === 'due') return dueNow.length;
    if (key === 'completed') return completedCount;
    return total;
  };

  return (
    <>
      <PageHeader
        eyebrow="Revision planner"
        title="Revision"
        subtitle="Spaced revision helps you remember more. When a topic is completed, StudyFlow AI plans revision sessions for 1, 3 and 7 days later."
        actions={
          <>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => scheduleAllRevisions()}
              disabled={readyToAdd.length === 0}
            >
              <CalendarPlus size={16} /> Add all to timetable
              {readyToAdd.length > 0 ? ` (${readyToAdd.length})` : ''}
            </button>
          </>
        }
      />

      <section className="stat-grid" aria-label="Revision summary">
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-violet">
              <RefreshCw size={19} />
            </span>
            <span className="badge badge-violet">{percent}% done</span>
          </div>
          <div className="stat-value">
            {completedCount}
            <small>/ {total}</small>
          </div>
          <div className="stat-label">Revisions completed</div>
          <ProgressBar value={percent} label="Revision completion" />
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-red">
              <CalendarPlus size={19} />
            </span>
          </div>
          <div className="stat-value">{dueNow.length}</div>
          <div className="stat-label">Due now</div>
          <div className="stat-sub">
            {overdue.length > 0
              ? `${overdue.length} overdue. Do these first.`
              : 'Nothing overdue. Good work.'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span className="stat-icon tone-green">
              <Check size={19} />
            </span>
          </div>
          <div className="stat-value">{onTimetable.length}</div>
          <div className="stat-label">On the timetable</div>
          <div className="stat-sub">{readyToAdd.length} still need a slot</div>
        </div>
      </section>

      {total === 0 ? (
        <section className="card">
          <EmptyState
            icon={<RefreshCw size={24} />}
            title="No revisions scheduled yet"
            text="Mark a topic as Completed in Subjects. StudyFlow AI then creates revision sessions for 1, 3 and 7 days later. Add them to your timetable when they are due."
            action={
              <Link to="/subjects" className="btn btn-primary">
                Go to Subjects
              </Link>
            }
          />
        </section>
      ) : (
        <div className="split">
          <div className="stack">
            <div className="row-between wrap">
              <div className="segmented" role="tablist" aria-label="Filter revisions">
                {FILTERS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === item.key}
                    className={filter === item.key ? 'active' : ''}
                    onClick={() => setFilter(item.key)}
                  >
                    {item.label} ({countFor(item.key)})
                  </button>
                ))}
              </div>
            </div>

            {visibleGroups.length === 0 ? (
              <section className="card">
                <EmptyState
                  compact
                  icon={<Check size={22} />}
                  title={
                    filter === 'completed'
                      ? 'No completed revisions yet'
                      : filter === 'due'
                        ? 'Nothing due right now'
                        : filter === 'pending'
                          ? 'No pending revisions'
                          : 'No revisions to show'
                  }
                  text={
                    filter === 'completed'
                      ? 'Mark a revision as done and it will show here.'
                      : filter === 'due'
                        ? 'Your next revision is on a later day. Check the Pending tab or open your timetable.'
                        : 'Complete a topic in Subjects to create new revision sessions.'
                  }
                />
              </section>
            ) : (
              <div className="rev-grid">
                {visibleGroups.map((group) => (
                  <article className="card rev-card" key={group.topic.id}>
                    <div className="rev-card-head">
                      <i
                        className="dot"
                        style={{ background: group.subject.color, marginTop: 6 }}
                      />
                      <div className="item-main">
                        <strong>{group.topic.title}</strong>
                        <span>
                          {group.subject.name}
                          {group.topic.weak && (
                            <span className="badge badge-amber">Weak · extra focus</span>
                          )}
                        </span>
                      </div>
                      <Link
                        to={`/quiz?topic=${encodeURIComponent(group.topic.id)}`}
                        className="btn btn-ghost btn-sm"
                      >
                        Quiz
                      </Link>
                    </div>
                    <div className="rev-rows">
                      {group.items.map((rev) => {
                        const isOverdue = !rev.completed && rev.dueDate < today;
                        const session = rev.sessionId
                          ? state.sessions.find((s) => s.id === rev.sessionId)
                          : undefined;
                        return (
                          <div
                            key={rev.id}
                            className={`rev-row ${rev.completed ? 'is-done' : ''} ${
                              isOverdue ? 'is-overdue' : ''
                            }`}
                          >
                            <span className="rev-day">
                              <strong>{rev.day}</strong>
                              <small>day{rev.day === 1 ? '' : 's'}</small>
                            </span>
                            <div className="rev-info">
                              <strong>
                                {rev.day}-day revision · {relativeDueLabel(rev.dueDate)}
                              </strong>
                              <span>
                                Due {formatDateMedium(rev.dueDate)}
                                {rev.completed && rev.completedAt
                                  ? ` · Done ${formatDateShort(rev.completedAt.slice(0, 10))}`
                                  : session
                                    ? ` · On timetable: ${formatDateMedium(session.date)}, ${formatTime12(
                                        session.start,
                                      )}`
                                    : !rev.completed && rev.dueDate <= today
                                      ? ' · Needs a study slot'
                                      : ' · Not on timetable yet'}
                              </span>
                            </div>
                            <div className="rev-actions">
                              {rev.completed ? (
                                <span className="badge badge-green">
                                  <Check size={12} /> Completed
                                </span>
                              ) : (
                                <>
                                  {rev.sessionId ? (
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      onClick={() => unscheduleRevision(rev.id)}
                                      title="Remove this revision block from the timetable"
                                    >
                                      <X size={14} /> Remove
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="btn btn-soft btn-sm"
                                      onClick={() => scheduleRevision(rev.id)}
                                    >
                                      <CalendarPlus size={14} /> Add to timetable
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => completeRevision(rev.id)}
                                  >
                                    <RotateCcw size={14} /> Mark done
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <aside className="split-side">
            <section className="card card-pad">
              <div className="card-head">
                <div>
                  <h2 className="card-title">
                    <RefreshCw size={18} /> How revision works
                  </h2>
                  <p className="card-sub">Spaced repetition in three steps.</p>
                </div>
              </div>
              <div className="how-list">
                <div className="how-step">
                  <span className="how-num">1</span>
                  <div>
                    <strong>Complete a topic</strong>
                    <span>
                      Set its status to Completed in Subjects. Three revision items are created.
                    </span>
                  </div>
                </div>
                <div className="how-step">
                  <span className="how-num">3</span>
                  <div>
                    <strong>Revise on day 1, 3 and 7</strong>
                    <span>
                      Each item is due 1, 3 and 7 days after completion. Due items go into your
                      next plan first.
                    </span>
                  </div>
                </div>
                <div className="how-step">
                  <span className="how-num">7</span>
                  <div>
                    <strong>Add to timetable and finish</strong>
                    <span>
                      Add a due revision to an open study slot, then mark it done. It appears on
                      your timetable with a Day badge.
                    </span>
                  </div>
                </div>
              </div>
            </section>

            <section className="card card-pad">
              <div className="card-head">
                <div>
                  <h2 className="card-title">Next up</h2>
                  <p className="card-sub">Earliest incomplete revisions.</p>
                </div>
              </div>
              {all.filter((r) => !r.completed).length === 0 ? (
                <p className="small muted">No pending revisions. Everything is done.</p>
              ) : (
                <div className="priority-list">
                  {all
                    .filter((r) => !r.completed)
                    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.day - b.day)
                    .slice(0, 4)
                    .map((rev) => {
                      const subject = state.subjects.find((s) => s.id === rev.subjectId);
                      const topic = subject?.topics.find((t) => t.id === rev.topicId);
                      return (
                        <div className="priority-item" key={rev.id}>
                          <span className="rev-day" style={{ width: 36, height: 36 }}>
                            <strong>{rev.day}</strong>
                            <small>day</small>
                          </span>
                          <div className="item-main">
                            <strong>{topic?.title ?? 'Topic'}</strong>
                            <span>
                              {subject?.name ?? 'Subject'} · {relativeDueLabel(rev.dueDate)}
                              {rev.sessionId ? ' · On timetable' : ''}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}
    </>
  );
}
