import { useMemo, useState } from 'react';
import { Bookmark, Calendar, Clock, MapPin, Search } from 'lucide-react';
import { getCourseShortName, getCourseTone } from '../lib/coursePalette';
import { CalendarPayload, SchedulePayload } from '../types/models';

interface AgendaScreenProps {
  schedule: SchedulePayload | null;
  calendar: CalendarPayload | null;
  year: number;
  channel: string;
  savedExamIds: string[];
  onChangeYear: (year: number) => void;
  onChangeChannel: (channel: string) => void;
  onToggleSavedExam: (examId: string) => void;
}

const DAYS = [
  { id: 1, label: 'Lun' },
  { id: 2, label: 'Mar' },
  { id: 3, label: 'Mer' },
  { id: 4, label: 'Gio' },
  { id: 5, label: 'Ven' },
];

export function AgendaScreen({
  schedule,
  calendar,
  year,
  channel,
  savedExamIds,
  onChangeYear,
  onChangeChannel,
  onToggleSavedExam,
}: AgendaScreenProps) {
  const [subTab, setSubTab] = useState<'schedule' | 'exams'>('schedule');
  const todayDow = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState(todayDow >= 1 && todayDow <= 5 ? todayDow : 1);
  const [examQuery, setExamQuery] = useState('');
  const [onlySaved, setOnlySaved] = useState(false);

  const savedSet = useMemo(() => new Set(savedExamIds), [savedExamIds]);

  const lessons = useMemo(() => {
    return (schedule?.entries ?? [])
      .filter((e) => e.year === year && e.channel === channel && e.dayOfWeek === selectedDay)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [schedule, year, channel, selectedDay]);

  const filteredExams = useMemo(() => {
    const q = examQuery.trim().toLowerCase();
    return (calendar?.entries ?? []).filter((e) => {
      if (onlySaved && !savedSet.has(e.id)) return false;
      if (!q) return true;
      return (
        e.course.toLowerCase().includes(q) ||
        e.prof.toLowerCase().includes(q) ||
        e.yearGroup.toLowerCase().includes(q)
      );
    });
  }, [calendar, examQuery, onlySaved, savedSet]);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row-between wrap">
        <div className="tabs">
          <button className={`tab-btn ${subTab === 'schedule' ? 'active' : ''}`} onClick={() => setSubTab('schedule')}>
            <Clock size={14} style={{ marginRight: 5, verticalAlign: -2 }} />
            Orario Lezioni
          </button>
          <button className={`tab-btn ${subTab === 'exams' ? 'active' : ''}`} onClick={() => setSubTab('exams')}>
            <Calendar size={14} style={{ marginRight: 5, verticalAlign: -2 }} />
            Calendario Esami
          </button>
        </div>
        {subTab === 'schedule' && schedule?.semesterLabel && (
          <span className="badge">{schedule.semesterLabel} · {schedule.academicYear}</span>
        )}
        {subTab === 'exams' && calendar?.sessionTitle && (
          <span className="badge">{calendar.sessionTitle}</span>
        )}
      </div>

      {subTab === 'schedule' ? (
        <div className="stack" style={{ gap: 14 }}>
          <div className="card stack">
            <div className="row wrap" style={{ gap: 8 }}>
              {[1, 2, 3].map((y) => (
                <button key={y} className={`chip ${year === y ? 'active' : ''}`} onClick={() => onChangeYear(y)}>
                  {y}° Anno
                </button>
              ))}
              <span className="muted">|</span>
              {['FG1', 'FG2', 'FG3'].map((ch) => (
                <button key={ch} className={`chip ${channel === ch ? 'active' : ''}`} onClick={() => onChangeChannel(ch)}>
                  {ch}
                </button>
              ))}
            </div>

            <div className="row wrap" style={{ gap: 8 }}>
              {DAYS.map((d) => (
                <button
                  key={d.id}
                  className={`chip ${selectedDay === d.id ? 'active' : ''}`}
                  onClick={() => setSelectedDay(d.id)}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {lessons.length === 0 ? (
            <div className="card muted">Nessuna lezione trovata per questo giorno/canale.</div>
          ) : (
            <div className="stack">
              {lessons.map((l, idx) => {
                const tone = getCourseTone(l.course);
                return (
                  <div key={idx} className="card" style={{ borderLeft: `4px solid ${tone.fill}` }}>
                    <div className="row-between wrap">
                      <div>
                        <div style={{ fontWeight: 760, fontSize: '1rem' }}>{l.course}</div>
                        <div className="muted" style={{ marginTop: 4 }}>
                          {l.professor && <span>{l.professor} · </span>}
                          <MapPin size={13} style={{ verticalAlign: -2 }} /> {l.roomId} ({l.campus})
                        </div>
                      </div>
                      <span className="badge" style={{ background: tone.fill, color: tone.onFill }}>
                        {l.startTime} – {l.endTime}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="stack" style={{ gap: 14 }}>
          <div className="card stack">
            <div className="search-box">
              <Search size={17} />
              <input
                className="input"
                placeholder="Cerca appello per corso o docente…"
                value={examQuery}
                onChange={(e) => setExamQuery(e.target.value)}
              />
            </div>
            <div className="row">
              <button className={`chip ${onlySaved ? 'active' : ''}`} onClick={() => setOnlySaved((v) => !v)}>
                <Bookmark size={14} fill={onlySaved ? 'currentColor' : 'none'} />
                Solo salvati ({savedExamIds.length})
              </button>
              <span className="muted">{filteredExams.length} insegnamenti</span>
            </div>
          </div>

          <div className="stack">
            {filteredExams.map((entry) => {
              const saved = savedSet.has(entry.id);
              const tone = getCourseTone(entry.course);
              return (
                <div key={entry.id} className="card" style={{ borderLeft: `4px solid ${tone.fill}` }}>
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 740 }}>{getCourseShortName(entry.course)}</div>
                      <div className="muted" style={{ fontSize: '0.82rem' }}>
                        {entry.prof} {entry.channel ? `· ${entry.channel}` : ''} · {entry.yearGroup}
                      </div>
                    </div>
                    <button className="btn btn-icon" onClick={() => onToggleSavedExam(entry.id)} title="Salva appelli">
                      <Bookmark
                        size={17}
                        fill={saved ? 'var(--primary)' : 'none'}
                        color={saved ? 'var(--primary)' : 'var(--ink-2)'}
                      />
                    </button>
                  </div>

                  <div className="row wrap" style={{ marginTop: 10, gap: 6 }}>
                    {entry.dates.map((d, i) => (
                      <span key={i} className={`badge ${d.isTentative ? 'badge-warn' : ''}`} title={d.warning || ''}>
                        {d.display} {d.isTentative ? '(provv.)' : ''}
                      </span>
                    ))}
                  </div>
                  {entry.note && <div className="muted" style={{ marginTop: 8, fontSize: '0.8rem' }}>{entry.note}</div>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
