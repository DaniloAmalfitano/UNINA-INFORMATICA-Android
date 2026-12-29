import { useEffect, useMemo, useState } from 'react';
import { FileCode, FileText, FolderArchive, Image, Search, Star } from 'lucide-react';
import { formatBytes } from '../lib/api';
import { getCourseShortName, getCourseTone } from '../lib/coursePalette';
import { CatalogFile } from '../types/models';

interface ArchiveScreenProps {
  files: CatalogFile[];
  favoritePaths: string[];
  initialCourseFilter?: string;
  onClearInitialCourse?: () => void;
  onOpenFile: (file: CatalogFile) => void;
  onToggleFavorite: (urlPath: string) => void;
}

const PAGE_SIZE = 60;

export function ArchiveScreen({
  files,
  favoritePaths,
  initialCourseFilter,
  onClearInitialCourse,
  onOpenFile,
  onToggleFavorite,
}: ArchiveScreenProps) {
  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState(initialCourseFilter || 'ALL');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    if (initialCourseFilter) {
      setCourseFilter(initialCourseFilter);
      onClearInitialCourse?.();
    }
  }, [initialCourseFilter, onClearInitialCourse]);

  const years = useMemo(() => {
    const s = new Set(files.map((f) => f.yearGroup).filter(Boolean));
    return ['Primo Anno', 'Secondo Anno', 'Terzo Anno', 'Esami a Scelta'].filter((y) => s.has(y));
  }, [files]);

  const courses = useMemo(() => {
    const s = new Set(
      files
        .filter((f) => yearFilter === 'ALL' || f.yearGroup === yearFilter)
        .map((f) => f.course)
        .filter(Boolean),
    );
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'it'));
  }, [files, yearFilter]);

  const favSet = useMemo(() => new Set(favoritePaths), [favoritePaths]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      if (onlyFavorites && !favSet.has(f.urlPath)) return false;
      if (yearFilter !== 'ALL' && f.yearGroup !== yearFilter) return false;
      if (courseFilter !== 'ALL' && f.course !== courseFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.course.toLowerCase().includes(q) ||
        f.prof.toLowerCase().includes(q) ||
        f.cat.toLowerCase().includes(q) ||
        f.subpath.toLowerCase().includes(q)
      );
    });
  }, [files, onlyFavorites, favSet, yearFilter, courseFilter, query]);

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="stack" style={{ gap: 14 }}>
      <div className="card stack">
        <div className="search-box">
          <Search size={17} />
          <input
            className="input"
            placeholder="Cerca slide, appunti, esami, docenti, codice…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          />
        </div>

        <div className="row wrap" style={{ gap: 8 }}>
          <button
            className={`chip ${yearFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => {
              setYearFilter('ALL');
              setCourseFilter('ALL');
            }}
          >
            Tutti gli anni
          </button>
          {years.map((y) => (
            <button
              key={y}
              className={`chip ${yearFilter === y ? 'active' : ''}`}
              onClick={() => {
                setYearFilter(y);
                setCourseFilter('ALL');
              }}
            >
              {y}
            </button>
          ))}
          <button
            className={`chip ${onlyFavorites ? 'active' : ''}`}
            onClick={() => setOnlyFavorites((v) => !v)}
          >
            <Star size={14} fill={onlyFavorites ? 'currentColor' : 'none'} />
            Preferiti ({favoritePaths.length})
          </button>
        </div>

        <div className="row-between wrap">
          <select
            className="select"
            style={{ maxWidth: 340 }}
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
          >
            <option value="ALL">Tutti i corsi ({courses.length})</option>
            {courses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <span className="muted">{filtered.length} file trovati</span>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="card muted">Nessun materiale trovato con i filtri selezionati.</div>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {shown.map((file) => {
            const tone = getCourseTone(file.course);
            const isFav = favSet.has(file.urlPath);
            return (
              <div
                key={file.urlPath}
                className="list-item"
                style={{ cursor: 'pointer' }}
                onClick={() => onOpenFile(file)}
              >
                <div className="row" style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: 'var(--tile)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      color: tone.fill,
                    }}
                  >
                    {file.isPdf ? (
                      <FileText size={18} />
                    ) : file.isZip ? (
                      <FolderArchive size={18} />
                    ) : file.isImage ? (
                      <Image size={18} />
                    ) : (
                      <FileCode size={18} />
                    )}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.92rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {file.name}
                    </div>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>
                      {getCourseShortName(file.course)} · {file.cat}
                      {file.prof ? ` · ${file.prof}` : ''} · {formatBytes(file.size)}
                      {file.dateDisplay ? ` · ${file.dateDisplay}` : ''}
                    </div>
                  </div>
                </div>

                <button
                  className="btn btn-icon btn-ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(file.urlPath);
                  }}
                  title="Preferito"
                >
                  <Star size={17} fill={isFav ? 'var(--primary)' : 'none'} color={isFav ? 'var(--primary)' : 'var(--ink-2)'} />
                </button>
              </div>
            );
          })}

          {filtered.length > visibleCount && (
            <button className="btn" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}>
              Carica altri ({filtered.length - visibleCount} rimanenti)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
