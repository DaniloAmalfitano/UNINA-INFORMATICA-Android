import { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Award,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  GraduationCap,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Timer,
  Trash2,
  Unlock,
  Upload,
  Wrench,
} from 'lucide-react';
import { AppRemoteData } from '../lib/api';
import {
  buildCareerSummaryText,
  buildPrerequisiteGraph,
  calculateCareer,
  formatGradeShort,
  MIN_EXAMS_FOR_PROJECTION,
  parseCfu,
  simulateWhatIf,
} from '../lib/careerCalculator';
import {
  downloadCloudBackup,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuth,
  uploadCloudBackup,
} from '../lib/firebaseSync';
import {
  ExamRecordBackup,
  GraduationTimeline,
  ThemeMode,
  UserBackupSnapshot,
} from '../types/models';

interface HubScreenProps {
  snapshot: UserBackupSnapshot;
  remote: AppRemoteData;
  onUpdateProfile: (patch: Partial<UserBackupSnapshot['profile']>) => void;
  onUpsertExam: (exam: ExamRecordBackup) => void;
  onDeleteExam: (courseName: string) => void;
  onAddStudySession: (courseName: string, minutes: number) => void;
  onReplaceSnapshot: (next: UserBackupSnapshot) => void;
}

type HubSection = 'career' | 'pomodoro' | 'campus' | 'community' | 'settings';

export function HubScreen({
  snapshot,
  remote,
  onUpdateProfile,
  onUpsertExam,
  onDeleteExam,
  onAddStudySession,
  onReplaceSnapshot,
}: HubScreenProps) {
  const [section, setSection] = useState<HubSection>('career');

  // Career state
  const [timeline, setTimeline] = useState<GraduationTimeline>('WITHIN_3_YEARS');
  const [commission, setCommission] = useState(4);
  const [newCourse, setNewCourse] = useState('');
  const [newCfu, setNewCfu] = useState(6);
  const [newGrade, setNewGrade] = useState(28);
  const [newElective, setNewElective] = useState(false);
  const [whatIfGrade, setWhatIfGrade] = useState(30);
  const [whatIfCfu, setWhatIfCfu] = useState(9);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [showPrereqs, setShowPrereqs] = useState(false);

  // Pomodoro state
  const [pomoPreset, setPomoPreset] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [pomoCourse, setPomoCourse] = useState('Studio Generale');

  // Campus search
  const [placeQuery, setPlaceQuery] = useState('');

  // Firebase Auth & Cloud Sync state
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [cloudMsg, setCloudMsg] = useState<string | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => subscribeAuth(setFbUser), []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          onAddStudySession(pomoCourse, pomoPreset);
          return pomoPreset * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, pomoCourse, pomoPreset, onAddStudySession]);

  const career = useMemo(
    () => calculateCareer(snapshot.exams, remote.graduationRules, timeline, commission),
    [snapshot.exams, remote.graduationRules, timeline, commission],
  );

  const whatIf = useMemo(
    () =>
      simulateWhatIf(
        snapshot.exams,
        { courseName: '__whatif__', cfu: whatIfCfu, grade: whatIfGrade, dateIso: '', isElective: false },
        remote.graduationRules,
        timeline,
        commission,
      ),
    [snapshot.exams, whatIfCfu, whatIfGrade, remote.graduationRules, timeline, commission],
  );

  const prereqNodes = useMemo(
    () =>
      buildPrerequisiteGraph(
        remote.catalog?.courses ?? [],
        new Set(snapshot.exams.map((e) => e.courseName)),
      ),
    [remote.catalog, snapshot.exams],
  );

  const handleAddExam = () => {
    const trimmed = newCourse.trim();
    if (!trimmed) return;
    onUpsertExam({
      courseName: trimmed,
      cfu: Math.max(1, Math.min(24, newCfu)),
      grade: Math.max(18, Math.min(31, newGrade)),
      dateIso: new Date().toISOString().slice(0, 10),
      isElective: newElective,
    });
    setNewCourse('');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify({ ...snapshot, exportedAtEpochMs: Date.now() }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neacode-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as UserBackupSnapshot;
        if (!parsed || typeof parsed !== 'object' || !parsed.profile) {
          throw new Error('Formato JSON non valido');
        }
        onReplaceSnapshot(parsed);
        setCloudMsg('Backup locale importato con successo!');
      } catch (err) {
        setCloudMsg(err instanceof Error ? err.message : 'Errore importazione JSON');
      }
    };
    reader.readAsText(file);
  };

  const handleCloudUpload = async () => {
    if (!fbUser) return;
    setCloudBusy(true);
    setCloudMsg(null);
    try {
      await uploadCloudBackup(fbUser.uid, snapshot);
      onUpdateProfile({ lastCloudSyncAtMs: Date.now() });
      setCloudMsg('Backup salvato su Firestore Cloud.');
    } catch (err) {
      setCloudMsg(err instanceof Error ? err.message : 'Errore upload cloud');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleCloudDownload = async () => {
    if (!fbUser) return;
    setCloudBusy(true);
    setCloudMsg(null);
    try {
      const data = await downloadCloudBackup(fbUser.uid);
      if (!data) {
        setCloudMsg('Nessun backup cloud trovato per questo account.');
      } else {
        onReplaceSnapshot(data);
        setCloudMsg('Backup ripristinato da Firestore Cloud!');
      }
    } catch (err) {
      setCloudMsg(err instanceof Error ? err.message : 'Errore download cloud');
    } finally {
      setCloudBusy(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const filteredPlaces = (remote.campusPlaces?.places ?? []).filter((p) => {
    const q = placeQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.building.toLowerCase().includes(q) ||
      p.campus.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <button className={`chip ${section === 'career' ? 'active' : ''}`} onClick={() => setSection('career')}>
          <GraduationCap size={14} /> Carriera & Laurea
        </button>
        <button className={`chip ${section === 'pomodoro' ? 'active' : ''}`} onClick={() => setSection('pomodoro')}>
          <Timer size={14} /> Pomodoro
        </button>
        <button className={`chip ${section === 'campus' ? 'active' : ''}`} onClick={() => setSection('campus')}>
          <MapPin size={14} /> Campus & Aule
        </button>
        <button className={`chip ${section === 'community' ? 'active' : ''}`} onClick={() => setSection('community')}>
          <Wrench size={14} /> Strumenti & Community
        </button>
        <button className={`chip ${section === 'settings' ? 'active' : ''}`} onClick={() => setSection('settings')}>
          <Settings size={14} /> Impostazioni & Backup
        </button>
      </div>

      {/* CAREER & GRADUATION */}
      {section === 'career' && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="grid-3">
            <div className="card">
              <div className="muted">Media Ponderata</div>
              <div className="kpi-num" style={{ color: 'var(--primary)', marginTop: 4 }}>
                {career.weightedAverage30 > 0 ? career.weightedAverage30.toFixed(2) : '—'}
                <span className="muted" style={{ fontSize: '0.9rem' }}> / 30</span>
              </div>
              <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                Aritmetica: {career.arithmeticAverage30 > 0 ? career.arithmeticAverage30.toFixed(2) : '—'} · Lodi: {career.laudeCount}
              </div>
            </div>

            <div className="card">
              <div className="muted">CFU Superati</div>
              <div className="kpi-num" style={{ marginTop: 4 }}>
                {career.totalPassedCfu}
                <span className="muted" style={{ fontSize: '0.9rem' }}> / {remote.graduationRules.totalCfuRequired}</span>
              </div>
              <div className="progress-bar" style={{ marginTop: 8 }}>
                <div
                  className="progress-fill"
                  style={{ width: `${Math.min(100, (career.totalPassedCfu / remote.graduationRules.totalCfuRequired) * 100)}%` }}
                />
              </div>
            </div>

            <div className="card">
              <div className="muted">Stima Voto Laurea</div>
              <div className="kpi-num" style={{ color: 'var(--ok)', marginTop: 4 }}>
                {career.passedExamsCount >= MIN_EXAMS_FOR_PROJECTION
                  ? `${career.projectedFinalScore}${career.lodeEligible ? 'L' : ''}`
                  : '—'}
                <span className="muted" style={{ fontSize: '0.9rem' }}> / 110</span>
              </div>
              <div className="muted" style={{ fontSize: '0.78rem', marginTop: 4 }}>
                {career.passedExamsCount >= MIN_EXAMS_FOR_PROJECTION
                  ? `Base ${career.base110.toFixed(1)} + vel. ${career.speedBonus} + med. ${career.averageBonus.toFixed(1)} + comm. ${career.commissionPoints}`
                  : `Inserisci almeno ${MIN_EXAMS_FOR_PROJECTION} esami`}
              </div>
            </div>
          </div>

          {/* Formula Controls & What-If */}
          <div className="grid-2">
            <div className="card stack">
              <h3 className="section-title row">
                <Award size={17} color="var(--primary)" /> Parametri Laurea Federico II
              </h3>
              <div className="row wrap">
                {(
                  [
                    ['WITHIN_3_YEARS', `In 3 anni (+${remote.graduationRules.speedBonus.within3Years})`],
                    ['WITHIN_4_YEARS', `In 4 anni (+${remote.graduationRules.speedBonus.within4Years})`],
                    ['BEYOND_4_YEARS', 'Oltre 4 anni (+0)'],
                  ] as const
                ).map(([val, label]) => (
                  <button key={val} className={`chip ${timeline === val ? 'active' : ''}`} onClick={() => setTimeline(val)}>
                    {label}
                  </button>
                ))}
              </div>
              <div>
                <div className="row-between">
                  <span className="muted">Punti commissione</span>
                  <strong>+{commission}</strong>
                </div>
                <input
                  type="range"
                  min={remote.graduationRules.commissionMinPoints}
                  max={remote.graduationRules.commissionMaxPoints}
                  value={commission}
                  onChange={(e) => setCommission(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
            </div>

            <div className="card stack">
              <h3 className="section-title">Simulatore "What-If"</h3>
              <div className="row">
                <div style={{ flex: 1 }}>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>Prossimo voto</div>
                  <select className="select" value={whatIfGrade} onChange={(e) => setWhatIfGrade(Number(e.target.value))}>
                    {Array.from({ length: 14 }, (_, i) => 18 + i).map((g) => (
                      <option key={g} value={g}>{formatGradeShort(g)}</option>
                    ))}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>CFU</div>
                  <select className="select" value={whatIfCfu} onChange={(e) => setWhatIfCfu(Number(e.target.value))}>
                    {[3, 6, 9, 12].map((c) => (
                      <option key={c} value={c}>{c} CFU</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="muted">
                Media: <strong>{whatIf.before.weightedAverage30.toFixed(2)}</strong> →{' '}
                <strong style={{ color: 'var(--primary)' }}>{whatIf.after.weightedAverage30.toFixed(2)}</strong>
                {' · '}Laurea: <strong>{whatIf.after.projectedFinalScore}/110</strong>
              </div>
            </div>
          </div>

          {/* Add Exam Form */}
          <div className="card stack">
            <div className="row-between wrap">
              <h3 className="section-title">Libretto Voti ({snapshot.exams.length})</h3>
              <div className="row">
                <button className="btn" onClick={() => setShowPrereqs((v) => !v)}>
                  {showPrereqs ? 'Nascondi propedeuticità' : 'Grafo propedeuticità'}
                </button>
                {snapshot.exams.length > 0 && (
                  <button
                    className="btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        buildCareerSummaryText(snapshot.exams, career, remote.graduationRules, timeline),
                      );
                      setCopiedSummary(true);
                      setTimeout(() => setCopiedSummary(false), 1800);
                    }}
                  >
                    <Copy size={14} /> {copiedSummary ? 'Copiato!' : 'Copia prospetto'}
                  </button>
                )}
              </div>
            </div>

            <div className="row wrap" style={{ gap: 8 }}>
              <input
                className="input"
                style={{ flex: '2 1 220px' }}
                list="unina-courses-list"
                placeholder="Nome esame (es. Analisi Matematica 1)…"
                value={newCourse}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewCourse(val);
                  const match = remote.catalog?.courses.find((c) => c.name.toLowerCase() === val.toLowerCase());
                  if (match) {
                    setNewCfu(parseCfu(match.cfu));
                    setNewElective(match.yearGroup === 'Esami a Scelta');
                  }
                }}
              />
              <datalist id="unina-courses-list">
                {(remote.catalog?.courses ?? []).map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
              <input
                type="number"
                className="input"
                style={{ width: 82 }}
                min={1}
                max={24}
                value={newCfu}
                onChange={(e) => setNewCfu(Number(e.target.value))}
                title="CFU"
              />
              <select className="select" style={{ width: 92 }} value={newGrade} onChange={(e) => setNewGrade(Number(e.target.value))}>
                {Array.from({ length: 14 }, (_, i) => 18 + i).map((g) => (
                  <option key={g} value={g}>{formatGradeShort(g)}</option>
                ))}
              </select>
              <label className="row" style={{ fontSize: '0.84rem', gap: 5 }}>
                <input type="checkbox" checked={newElective} onChange={(e) => setNewElective(e.target.checked)} />
                A scelta
              </label>
              <button className="btn btn-primary" onClick={handleAddExam}>
                <Plus size={15} /> Aggiungi
              </button>
            </div>

            {snapshot.exams.length === 0 ? (
              <div className="muted">Nessun esame nel libretto. Aggiungi i tuoi voti per calcolare media e proiezione laurea.</div>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {snapshot.exams.map((ex) => (
                  <div key={ex.courseName} className="list-item">
                    <div>
                      <div style={{ fontWeight: 700 }}>{ex.courseName}</div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {ex.cfu} CFU {ex.isElective ? '· A scelta' : ''} {ex.dateIso ? `· ${ex.dateIso}` : ''}
                      </div>
                    </div>
                    <div className="row">
                      <span className="badge badge-ok" style={{ fontSize: '0.86rem' }}>{formatGradeShort(ex.grade)}</span>
                      <button className="btn btn-icon btn-ghost" onClick={() => onDeleteExam(ex.courseName)} title="Elimina">
                        <Trash2 size={16} color="var(--err)" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {showPrereqs && prereqNodes.length > 0 && (
            <div className="card stack">
              <h3 className="section-title">Stato Propedeuticità (180 CFU)</h3>
              <div className="grid-2">
                {prereqNodes.map((n) => (
                  <div key={n.course.name} className="list-item">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 680, fontSize: '0.88rem' }}>{n.course.name}</div>
                      <div className="muted" style={{ fontSize: '0.76rem' }}>
                        {n.cfu} CFU · {n.course.yearGroup}
                        {n.missingPrerequisites.length > 0 ? ` · Manca: ${n.missingPrerequisites.join(', ')}` : ''}
                      </div>
                    </div>
                    {n.unlockState === 'PASSED' ? (
                      <CheckCircle2 size={18} color="var(--ok)" />
                    ) : n.unlockState === 'UNLOCKED' ? (
                      <Unlock size={18} color="var(--primary)" />
                    ) : (
                      <Lock size={18} color="var(--warn)" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* POMODORO */}
      {section === 'pomodoro' && (
        <div className="card stack" style={{ alignItems: 'center', textAlign: 'center', padding: 28 }}>
          <div className="row wrap" style={{ justifyContent: 'center' }}>
            {[25, 50, 5, 15].map((m) => (
              <button
                key={m}
                className={`chip ${pomoPreset === m ? 'active' : ''}`}
                onClick={() => {
                  setRunning(false);
                  setPomoPreset(m);
                  setSecondsLeft(m * 60);
                }}
              >
                {m} min
              </button>
            ))}
          </div>

          <div style={{ fontSize: '4.2rem', fontWeight: 800, fontStretch: '76%', letterSpacing: '-0.03em', margin: '12px 0' }}>
            {formatTimer(secondsLeft)}
          </div>

          <select
            className="select"
            style={{ maxWidth: 320 }}
            value={pomoCourse}
            onChange={(e) => setPomoCourse(e.target.value)}
          >
            <option value="Studio Generale">Studio Generale</option>
            {(remote.catalog?.courses ?? []).map((c) => (
              <option key={c.name} value={c.name}>{c.name}</option>
            ))}
          </select>

          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn btn-primary" onClick={() => setRunning((r) => !r)}>
              {running ? <Pause size={16} /> : <Play size={16} />}
              {running ? 'Pausa' : 'Avvia'}
            </button>
            <button
              className="btn"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(pomoPreset * 60);
              }}
            >
              <RotateCcw size={16} /> Reset
            </button>
          </div>

          {snapshot.studySessions.length > 0 && (
            <div style={{ width: '100%', maxWidth: 460, marginTop: 16, textAlign: 'left' }} className="stack">
              <div className="section-title">Sessioni completate ({snapshot.studySessions.length})</div>
              {snapshot.studySessions.slice(0, 5).map((s, idx) => (
                <div key={idx} className="list-item" style={{ padding: '8px 12px' }}>
                  <span>{s.courseName}</span>
                  <span className="badge">{s.durationMinutes} min</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CAMPUS & AULE */}
      {section === 'campus' && (
        <div className="stack" style={{ gap: 14 }}>
          <input
            className="input"
            placeholder="Cerca aula, edificio o sede (es. T2, MSA, Via Claudio)…"
            value={placeQuery}
            onChange={(e) => setPlaceQuery(e.target.value)}
          />
          <div className="grid-2">
            {filteredPlaces.map((p) => (
              <div key={p.id || p.name} className="card">
                <div className="row-between">
                  <div>
                    <div style={{ fontWeight: 740 }}>{p.name}</div>
                    <div className="muted" style={{ fontSize: '0.82rem' }}>
                      {p.campus} · {p.building} {p.floor ? `· Piano ${p.floor}` : ''}
                    </div>
                  </div>
                  {p.lat !== 0 && p.lng !== 0 && (
                    <a
                      className="btn btn-icon"
                      href={`https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Apri su Google Maps"
                    >
                      <MapPin size={16} />
                    </a>
                  )}
                </div>
                {p.notes && <div className="muted" style={{ marginTop: 6, fontSize: '0.8rem' }}>{p.notes}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOOLS & COMMUNITY */}
      {section === 'community' && (
        <div className="stack" style={{ gap: 16 }}>
          {(remote.tools?.tools ?? []).length > 0 && (
            <div className="card stack">
              <h3 className="section-title">Strumenti di Studio</h3>
              <div className="grid-2">
                {remote.tools!.tools.map((t) => (
                  <a
                    key={t.id}
                    href={t.webUrl || t.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="list-item"
                    style={{ color: 'inherit' }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{t.title}</div>
                      <div className="muted" style={{ fontSize: '0.8rem' }}>{t.subtitle || t.course}</div>
                    </div>
                    <ExternalLink size={16} color="var(--primary)" />
                  </a>
                ))}
              </div>
            </div>
          )}

          <div className="card stack">
            <div className="row-between">
              <h3 className="section-title row">
                <MessageSquare size={16} color="var(--primary)" /> Bacheca Richieste Community
              </h3>
              <a
                className="btn"
                href="https://github.com/Carloj005/UNINA-INFORMATICA/issues/new"
                target="_blank"
                rel="noreferrer"
              >
                Nuova richiesta
              </a>
            </div>
            {(remote.community?.issues ?? []).length === 0 ? (
              <div className="muted">Nessuna issue aperta al momento.</div>
            ) : (
              <div className="stack" style={{ gap: 8 }}>
                {remote.community!.issues.slice(0, 12).map((iss) => (
                  <a
                    key={iss.number}
                    href={iss.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="list-item"
                    style={{ color: 'inherit' }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 680 }}>#{iss.number} {iss.title}</div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        @{iss.author} · {iss.comments} commenti
                      </div>
                    </div>
                    <ExternalLink size={15} color="var(--ink-2)" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SETTINGS & BACKUP */}
      {section === 'settings' && (
        <div className="stack" style={{ gap: 14 }}>
          <div className="card stack">
            <h3 className="section-title">Aspetto</h3>
            <div className="row wrap">
              {(
                [
                  ['SYSTEM', 'Sistema'],
                  ['LIGHT', 'Chiaro'],
                  ['DARK', 'Scuro'],
                ] as [ThemeMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  className={`chip ${snapshot.profile.themeMode === mode ? 'active' : ''}`}
                  onClick={() => onUpdateProfile({ themeMode: mode })}
                >
                  {label}
                </button>
              ))}
              <label className="row" style={{ fontSize: '0.86rem', marginLeft: 6 }}>
                <input
                  type="checkbox"
                  checked={snapshot.profile.amoledDark}
                  onChange={(e) => onUpdateProfile({ amoledDark: e.target.checked })}
                />
                Nero AMOLED
              </label>
            </div>
          </div>

          <div className="card stack">
            <h3 className="section-title">Backup Locale JSON (compatibile con App Android)</h3>
            <p className="muted" style={{ margin: 0 }}>
              Esporta o importa il file <code>UserBackupSnapshot</code> per trasferire libretto, corsi fissati, preferiti e progressi tra l'app Android e la PWA.
            </p>
            <div className="row wrap">
              <button className="btn btn-primary" onClick={handleExportJson}>
                <Download size={15} /> Esporta JSON
              </button>
              <button className="btn" onClick={() => fileInputRef.current?.click()}>
                <Upload size={15} /> Importa JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportJson(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          <div className="card stack">
            <h3 className="section-title row">
              <Cloud size={17} color="var(--primary)" /> Sincronizzazione Cloud Firebase
            </h3>
            {!isFirebaseConfigured ? (
              <p className="muted" style={{ margin: 0 }}>
                Per abilitare Google Sign-In e Cloud Backup Firestore, compila <code>pwa/.env</code> partendo da{' '}
                <code>pwa/.env.example</code> con le chiavi Web del progetto Firebase <code>unina-informatica-c005</code>.
              </p>
            ) : fbUser ? (
              <div className="stack">
                <div className="row-between wrap">
                  <div>
                    <div style={{ fontWeight: 700 }}>{fbUser.displayName || fbUser.email}</div>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>{fbUser.email}</div>
                  </div>
                  <button className="btn" onClick={() => signOutGoogle()}>
                    <LogOut size={15} /> Esci
                  </button>
                </div>
                <div className="row wrap">
                  <button className="btn btn-primary" disabled={cloudBusy} onClick={handleCloudUpload}>
                    <CloudUpload size={15} /> Salva su Cloud
                  </button>
                  <button className="btn" disabled={cloudBusy} onClick={handleCloudDownload}>
                    <CloudDownload size={15} /> Ripristina da Cloud
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    try {
                      await signInWithGoogle();
                    } catch (err) {
                      setCloudMsg(err instanceof Error ? err.message : 'Login annullato');
                    }
                  }}
                >
                  <LogIn size={15} /> Accedi con Google
                </button>
              </div>
            )}
            {cloudMsg && <div className="badge">{cloudMsg}</div>}
          </div>
        </div>
      )}
    </div>
  );
}
