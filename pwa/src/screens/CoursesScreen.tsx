import { useMemo, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, FolderOpen, Pin, Search, X } from 'lucide-react';
import { getCourseShortName, getCourseTone } from '../lib/coursePalette';
import { CatalogFile, CourseDto } from '../types/models';

interface CoursesScreenProps {
  courses: CourseDto[];
  files: CatalogFile[];
  pinnedCourses: string[];
  completedChecklistPaths: string[];
  onTogglePin: (courseName: string) => void;
  onToggleChecklist: (urlPath: string) => void;
  onOpenCourseArchive: (courseName: string) => void;
  onOpenFile: (file: CatalogFile) => void;
}

const YEAR_ORDER = ['Primo Anno', 'Secondo Anno', 'Terzo Anno', 'Esami a Scelta'];

export function CoursesScreen({
  courses,
  files,
  pinnedCourses,
  completedChecklistPaths,
  onTogglePin,
  onToggleChecklist,
  onOpenCourseArchive,
  onOpenFile,
}: CoursesScreenProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CourseDto | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const pinnedSet = useMemo(() => new Set(pinnedCourses), [pinnedCourses]);
  const doneSet = useMemo(() => new Set(completedChecklistPaths), [completedChecklistPaths]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.aliases.toLowerCase().includes(q) ||
        c.profs.some((p) => p.display.toLowerCase().includes(q)),
    );
  }, [courses, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, CourseDto[]>();
    for (const y of YEAR_ORDER) map.set(y, []);
    for (const c of filtered) {
      const key = YEAR_ORDER.includes(c.yearGroup) ? c.yearGroup : 'Altri';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(c);
    }
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, [filtered]);

  const selectedFiles = useMemo(() => {
    if (!selected) return [];
    return files.filter((f) => f.course === selected.name).slice(0, 40);
  }, [selected, files]);

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedCode(text);
    setTimeout(() => setCopiedCode(null), 1600);
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="search-box">
        <Search size={17} />
        <input
          className="input"
          placeholder="Cerca corso, docente o sigla…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {grouped.map(([yearLabel, list]) => (
        <div key={yearLabel} className="stack" style={{ gap: 10 }}>
          <h3 className="section-title">{yearLabel}</h3>
          <div className="grid-2">
            {list.map((c) => {
              const tone = getCourseTone(c.name);
              const isPinned = pinnedSet.has(c.name);
              return (
                <div
                  key={c.name}
                  className="card"
                  style={{ cursor: 'pointer', borderLeft: `4px solid ${tone.fill}` }}
                  onClick={() => setSelected(c)}
                >
                  <div className="row-between" style={{ alignItems: 'flex-start' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 740, fontSize: '0.98rem' }}>{c.name}</div>
                      <div className="muted" style={{ fontSize: '0.8rem', marginTop: 2 }}>
                        {c.cfu} CFU · {c.semester || 'Annuale'} {c.ssd ? `· ${c.ssd}` : ''}
                      </div>
                    </div>
                    <button
                      className="btn btn-icon btn-ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        onTogglePin(c.name);
                      }}
                      title={isPinned ? 'Rimuovi dai fissati' : 'Fissa in Home'}
                    >
                      <Pin
                        size={16}
                        fill={isPinned ? tone.fill : 'none'}
                        color={isPinned ? tone.fill : 'var(--ink-2)'}
                      />
                    </button>
                  </div>

                  <div className="row wrap" style={{ marginTop: 10, gap: 6 }}>
                    <span className="badge">{c.fileCount} file</span>
                    {c.profs.slice(0, 2).map((p) => (
                      <span key={p.folder} className="badge">
                        {p.display}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* Course Detail Modal */}
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ fontWeight: 760, fontSize: '1.05rem' }}>{selected.name}</div>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  {selected.yearGroup} · {selected.cfu} CFU · {selected.semester} {selected.ssd ? `· ${selected.ssd}` : ''}
                </div>
              </div>
              <button className="btn btn-icon" onClick={() => setSelected(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body stack" style={{ gap: 14 }}>
              <div className="row wrap">
                <button className="btn btn-primary" onClick={() => { onOpenCourseArchive(selected.name); setSelected(null); }}>
                  <FolderOpen size={16} /> Apri materiali ({selected.fileCount})
                </button>
                <button className="btn" onClick={() => onTogglePin(selected.name)}>
                  <Pin size={16} />
                  {pinnedSet.has(selected.name) ? 'Rimuovi dai fissati' : 'Fissa corso'}
                </button>
              </div>

              {selected.propedeuticita && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Propedeuticità</div>
                  <div className="muted">{selected.propedeuticita}</div>
                </div>
              )}

              {selected.modalita && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Modalità d'esame</div>
                  <div className="muted">{selected.modalita}</div>
                </div>
              )}

              {selected.obiettivi && (
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.86rem' }}>Obiettivi formativi</div>
                  <div className="muted">{selected.obiettivi}</div>
                </div>
              )}

              {selected.profs.length > 0 && (
                <div className="stack" style={{ gap: 8 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>Docenti & Codici Teams</div>
                  {selected.profs.map((p) => (
                    <div key={p.folder} className="list-item">
                      <div>
                        <div style={{ fontWeight: 680 }}>{p.display}</div>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>
                          {p.fileCount} file {p.teamsCode ? `· Teams: ${p.teamsCode}` : ''}
                        </div>
                      </div>
                      <div className="row">
                        {p.teamsCode && (
                          <button className="btn" onClick={() => copyText(p.teamsCode)}>
                            <Copy size={14} />
                            {copiedCode === p.teamsCode ? 'Copiato!' : p.teamsCode}
                          </button>
                        )}
                        {p.teamsUrl && (
                          <a className="btn btn-icon" href={p.teamsUrl} target="_blank" rel="noreferrer" title="Apri Teams">
                            <ExternalLink size={15} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selectedFiles.length > 0 && (
                <div className="stack" style={{ gap: 8 }}>
                  <div className="row-between">
                    <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                      Checklist Studio ({getCourseShortName(selected.name)})
                    </div>
                    <span className="muted">
                      {selectedFiles.filter((f) => doneSet.has(f.urlPath)).length}/{selectedFiles.length} completati
                    </span>
                  </div>
                  {selectedFiles.slice(0, 15).map((f) => {
                    const checked = doneSet.has(f.urlPath);
                    return (
                      <div key={f.urlPath} className="list-item" style={{ padding: '8px 12px' }}>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: 0, textAlign: 'left', flex: 1, justifyContent: 'flex-start' }}
                          onClick={() => onToggleChecklist(f.urlPath)}
                        >
                          <CheckCircle2
                            size={18}
                            color={checked ? 'var(--ok)' : 'var(--ink-2)'}
                            fill={checked ? 'color-mix(in srgb, var(--ok) 15%, transparent)' : 'none'}
                          />
                          <span style={{ textDecoration: checked ? 'line-through' : 'none', opacity: checked ? 0.65 : 1 }}>
                            {f.name}
                          </span>
                        </button>
                        <button className="btn" style={{ padding: '4px 10px', fontSize: '0.78rem' }} onClick={() => onOpenFile(f)}>
                          Apri
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
