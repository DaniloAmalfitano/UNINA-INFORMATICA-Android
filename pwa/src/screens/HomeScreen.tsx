import {
  Activity,
  BookOpen,
  Calendar,
  Clock,
  FileText,
  Pin,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { AppRemoteData } from '../lib/api';
import { getCourseShortName, getCourseTone } from '../lib/coursePalette';
import { CatalogFile, UserBackupSnapshot } from '../types/models';

interface HomeScreenProps {
  snapshot: UserBackupSnapshot;
  remote: AppRemoteData;
  syncing: boolean;
  onSync: () => void;
  onUpdateProfile: (patch: Partial<UserBackupSnapshot['profile']>) => void;
  onOpenFile: (file: CatalogFile, initialPage?: number) => void;
  onNavigateCourse: (courseName: string) => void;
  onNavigateTab: (tab: 'home' | 'archive' | 'courses' | 'agenda' | 'hub') => void;
}

const DAY_NAMES = ['', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];

function daysUntil(iso: string): number | null {
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function HomeScreen({
  snapshot,
  remote,
  syncing,
  onSync,
  onUpdateProfile,
  onOpenFile,
  onNavigateCourse,
  onNavigateTab,
}: HomeScreenProps) {
  const { year, channel, pinnedCourses, savedExamIds } = snapshot.profile;
  const jsDay = new Date().getDay(); // 0 Sun..6 Sat
  const todayDow = jsDay === 0 ? 7 : jsDay;
  const displayDow = todayDow >= 1 && todayDow <= 5 ? todayDow : 1;

  const todayLessons = (remote.schedule?.entries ?? [])
    .filter((e) => e.year === year && e.channel === channel && e.dayOfWeek === displayDow)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const upcomingSavedExams = (remote.calendar?.entries ?? [])
    .filter((e) => savedExamIds.includes(e.id))
    .flatMap((entry) =>
      entry.dates
        .map((d) => ({ entry, date: d, delta: daysUntil(d.iso) }))
        .filter((x): x is { entry: typeof entry; date: typeof x.date; delta: number } => x.delta !== null && x.delta >= 0),
    )
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 4);

  const lastRead = snapshot.readingProgress[0];
  const lastReadFile = lastRead ? remote.files.find((f) => f.urlPath === lastRead.urlPath) : undefined;

  const dieti = remote.dietiStatus;
  const dietiBadgeClass =
    dieti?.status === 'online' || dieti?.status === 'up'
      ? 'badge-ok'
      : dieti?.status === 'degraded'
        ? 'badge-warn'
        : dieti?.status === 'down'
          ? 'badge-err'
          : '';

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* Hero Banner */}
      <div className="card card-hero">
        <div className="row-between wrap">
          <div>
            <div style={{ fontSize: '0.82rem', opacity: 0.85, fontWeight: 600 }}>
              UNINA Informatica · Federico II
            </div>
            <h2 style={{ margin: '4px 0 6px', fontSize: '1.45rem', fontWeight: 800 }}>
              Bentornato su NeaCode
            </h2>
            <div className="muted" style={{ fontSize: '0.85rem' }}>
              {remote.meta?.stats
                ? `${remote.meta.stats.totalFiles} file · ${remote.meta.stats.totalCourses} corsi · ${remote.meta.stats.totalExamDates} appelli`
                : 'Sincronizzazione feed statico api/v1/…'}
            </div>
          </div>
          <button
            className="btn"
            style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', borderColor: 'rgba(255,255,255,0.25)' }}
            onClick={onSync}
            disabled={syncing}
          >
            <RefreshCw size={15} className={syncing ? 'spin' : ''} />
            {syncing ? 'Aggiorno…' : 'Sincronizza'}
          </button>
        </div>

        <div className="row wrap" style={{ marginTop: 14, gap: 8 }}>
          {[1, 2, 3].map((y) => (
            <button
              key={y}
              className="chip"
              style={
                year === y
                  ? { background: '#fff', color: '#0F2C59', borderColor: '#fff' }
                  : { background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'transparent' }
              }
              onClick={() => onUpdateProfile({ year: y })}
            >
              {y}° Anno
            </button>
          ))}
          <span style={{ opacity: 0.4 }}>|</span>
          {['FG1', 'FG2', 'FG3'].map((ch) => (
            <button
              key={ch}
              className="chip"
              style={
                channel === ch
                  ? { background: '#fff', color: '#0F2C59', borderColor: '#fff' }
                  : { background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'transparent' }
              }
              onClick={() => onUpdateProfile({ channel: ch })}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {/* Continue Reading */}
      {lastRead && lastReadFile && (
        <div className="card">
          <div className="row-between wrap">
            <div className="row" style={{ minWidth: 0 }}>
              <BookOpen size={20} color="var(--primary)" />
              <div style={{ minWidth: 0 }}>
                <div className="muted" style={{ fontSize: '0.76rem' }}>Continua a leggere</div>
                <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lastRead.fileName}
                </div>
                <div className="muted" style={{ fontSize: '0.78rem' }}>
                  {lastRead.course} · Pagina {lastRead.lastPage} di {lastRead.totalPages}
                </div>
              </div>
            </div>
            <button className="btn btn-primary" onClick={() => onOpenFile(lastReadFile, lastRead.lastPage)}>
              Riprendi
            </button>
          </div>
        </div>
      )}

      {/* Grid: Lessons + Saved Exams */}
      <div className="grid-2">
        <div className="card">
          <div className="section-header">
            <h3 className="section-title row">
              <Clock size={17} color="var(--primary)" />
              Lezioni {todayDow <= 5 ? 'di Oggi' : 'di Lunedì'} ({DAY_NAMES[displayDow]})
            </h3>
            <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => onNavigateTab('agenda')}>
              Orario
            </button>
          </div>
          {todayLessons.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              Nessuna lezione in programma per {year}° Anno · {channel}.
            </p>
          ) : (
            <div className="stack">
              {todayLessons.map((l, idx) => {
                const tone = getCourseTone(l.course);
                return (
                  <div key={idx} className="list-item" style={{ padding: '10px 12px' }}>
                    <div className="row" style={{ minWidth: 0 }}>
                      <span className="course-dot" style={{ background: tone.fill }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{getCourseShortName(l.course)}</div>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {l.roomId} · {l.campus} {l.professor ? `· ${l.professor}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="badge" style={{ flexShrink: 0 }}>
                      {l.startTime}–{l.endTime}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card">
          <div className="section-header">
            <h3 className="section-title row">
              <Calendar size={17} color="var(--primary)" />
              Prossimi Esami Salvati
            </h3>
            <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => onNavigateTab('agenda')}>
              Calendario
            </button>
          </div>
          {upcomingSavedExams.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              Nessun appello salvato. Vai su <strong>Agenda → Esami</strong> per aggiungere i tuoi prossimi esami.
            </p>
          ) : (
            <div className="stack">
              {upcomingSavedExams.map(({ entry, date, delta }, idx) => (
                <div key={`${entry.id}-${idx}`} className="list-item" style={{ padding: '10px 12px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{getCourseShortName(entry.course)}</div>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      {date.display} · {entry.prof}
                    </div>
                  </div>
                  <span className={`badge ${delta <= 7 ? 'badge-warn' : 'badge-ok'}`}>
                    {delta === 0 ? 'Oggi' : `-${delta}g`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pinned Courses */}
      {pinnedCourses.length > 0 && (
        <div className="card">
          <div className="section-header">
            <h3 className="section-title row">
              <Pin size={16} color="var(--primary)" />
              Corsi Fissati
            </h3>
          </div>
          <div className="row wrap">
            {pinnedCourses.map((name) => {
              const tone = getCourseTone(name);
              return (
                <button
                  key={name}
                  className="chip"
                  style={{ background: tone.fill, color: tone.onFill, borderColor: 'transparent' }}
                  onClick={() => onNavigateCourse(name)}
                >
                  {getCourseShortName(name)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* DIETI Status + Recent Updates */}
      <div className="grid-2">
        <div className="card">
          <div className="section-header">
            <h3 className="section-title row">
              <Activity size={17} color="var(--primary)" />
              Stato Servizi UNINA / DIETI
            </h3>
            {dieti && <span className={`badge ${dietiBadgeClass}`}>{dieti.label || dieti.status}</span>}
          </div>
          {dieti ? (
            <div className="stack" style={{ gap: 6 }}>
              <div className="muted">{dieti.summary || 'Monitoraggio automatico servizi dipartimento.'}</div>
              <div className="row wrap">
                {(dieti.services ?? []).slice(0, 4).map((s) => (
                  <span
                    key={s.id || s.name}
                    className={`badge ${s.status === 'online' || s.status === 'up' ? 'badge-ok' : 'badge-warn'}`}
                  >
                    {s.name} {s.latencyMs ? `(${s.latencyMs}ms)` : ''}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted" style={{ margin: 0 }}>Stato servizi non ancora disponibile.</p>
          )}
        </div>

        <div className="card">
          <div className="section-header">
            <h3 className="section-title row">
              <Sparkles size={17} color="var(--primary)" />
              Ultimi Aggiornamenti Archivio
            </h3>
            <button className="btn btn-ghost" style={{ padding: '4px 8px', fontSize: '0.8rem' }} onClick={() => onNavigateTab('archive')}>
              Tutti
            </button>
          </div>
          <div className="stack" style={{ gap: 8 }}>
            {(remote.catalog?.recentUpdates ?? []).slice(0, 4).map((u, idx) => (
              <div key={idx} className="row-between" style={{ gap: 8 }}>
                <div className="row" style={{ minWidth: 0 }}>
                  <FileText size={15} color="var(--ink-2)" style={{ flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.86rem', fontWeight: 650, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {u.label || u.subpath || u.course}
                    </div>
                    <div className="muted" style={{ fontSize: '0.75rem' }}>
                      {u.course} {u.cat ? `· ${u.cat}` : ''}
                    </div>
                  </div>
                </div>
                <span className="muted" style={{ fontSize: '0.74rem', flexShrink: 0 }}>{u.date}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
