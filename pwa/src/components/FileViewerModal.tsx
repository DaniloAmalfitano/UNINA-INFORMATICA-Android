import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Moon,
  Star,
  Sun,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CatalogFile, ReadingProgressBackup } from '../types/models';
import { formatBytes } from '../lib/api';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface FileViewerModalProps {
  file: CatalogFile | null;
  isFavorite: boolean;
  pdfDarkMode: boolean;
  initialPage?: number;
  onToggleFavorite: (urlPath: string) => void;
  onTogglePdfDarkMode: () => void;
  onReadingProgress: (entry: ReadingProgressBackup) => void;
  onClose: () => void;
}

export function FileViewerModal({
  file,
  isFavorite,
  pdfDarkMode,
  initialPage = 1,
  onToggleFavorite,
  onTogglePdfDarkMode,
  onReadingProgress,
  onClose,
}: FileViewerModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(initialPage);
  const [numPages, setNumPages] = useState(0);
  const [scale, setScale] = useState(1.2);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setTextContent(null);
    setPdfDoc(null);
    setPage(Math.max(1, initialPage));
    setNumPages(0);

    (async () => {
      try {
        if (file.isPdf) {
          const loadingTask = pdfjsLib.getDocument({ url: file.rawDownloadUrl });
          const doc = await loadingTask.promise;
          if (cancelled) {
            doc.destroy();
            return;
          }
          setPdfDoc(doc);
          setNumPages(doc.numPages);
          setPage((p) => Math.min(Math.max(1, p), doc.numPages));
        } else if (file.isCodeOrText) {
          const res = await fetch(file.rawDownloadUrl);
          if (!res.ok) throw new Error(`Impossibile caricare il file (HTTP ${res.status})`);
          const txt = await res.text();
          if (!cancelled) setTextContent(txt);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'Impossibile aprire il file in anteprima (potrebbe essere un file Git LFS o protetto da CORS).',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, initialPage]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current || !file) return;
    let cancelled = false;

    (async () => {
      try {
        const pdfPage = await pdfDoc.getPage(page);
        if (cancelled) return;
        const viewport = pdfPage.getViewport({ scale });
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.height = viewport.height;
        canvas.width = viewport.width;
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) {
          onReadingProgress({
            urlPath: file.urlPath,
            fileName: file.name,
            course: file.course,
            lastPage: page,
            totalPages: pdfDoc.numPages,
            updatedAt: Date.now(),
          });
        }
      } catch {
        // ignore cancelled renders
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, page, scale, file, onReadingProgress]);

  if (!file) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file.name}
            </div>
            <div className="muted" style={{ fontSize: '0.78rem' }}>
              {file.course} · {file.cat} · {formatBytes(file.size)}
            </div>
          </div>
          <div className="row" style={{ flexShrink: 0 }}>
            <button
              className="btn btn-icon"
              title={isFavorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
              onClick={() => onToggleFavorite(file.urlPath)}
            >
              <Star size={18} fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
            <a className="btn btn-icon" href={file.rawDownloadUrl} target="_blank" rel="noreferrer" title="Scarica">
              <Download size={18} />
            </a>
            <a className="btn btn-icon" href={file.githubBlobUrl} target="_blank" rel="noreferrer" title="Apri su GitHub">
              <ExternalLink size={18} />
            </a>
            <button className="btn btn-icon" onClick={onClose} title="Chiudi">
              <X size={18} />
            </button>
          </div>
        </div>

        {file.isPdf && numPages > 0 && (
          <div
            className="row-between wrap"
            style={{ padding: '8px 16px', borderBottom: '1px solid var(--line)', background: 'var(--nav)' }}
          >
            <div className="row">
              <button className="btn btn-icon" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft size={16} />
              </button>
              <span style={{ fontSize: '0.86rem', fontWeight: 650 }}>
                Pag. {page} / {numPages}
              </span>
              <button
                className="btn btn-icon"
                disabled={page >= numPages}
                onClick={() => setPage((p) => Math.min(numPages, p + 1))}
              >
                <ChevronRight size={16} />
              </button>
            </div>
            <div className="row">
              <button className="btn btn-icon" onClick={() => setScale((s) => Math.max(0.6, +(s - 0.2).toFixed(1)))}>
                <ZoomOut size={16} />
              </button>
              <span className="muted">{Math.round(scale * 100)}%</span>
              <button className="btn btn-icon" onClick={() => setScale((s) => Math.min(2.6, +(s + 0.2).toFixed(1)))}>
                <ZoomIn size={16} />
              </button>
              <button className="btn" onClick={onTogglePdfDarkMode}>
                {pdfDarkMode ? <Sun size={15} /> : <Moon size={15} />}
                {pdfDarkMode ? 'Slide chiare' : 'Dark PDF'}
              </button>
            </div>
          </div>
        )}

        <div className="modal-body">
          {loading && <div className="muted">Caricamento anteprima…</div>}
          {error && (
            <div className="stack">
              <div className="badge badge-warn">{error}</div>
              <p className="muted">
                Puoi comunque aprire o scaricare il file direttamente dal repository GitHub:
              </p>
              <div className="row">
                <a className="btn btn-primary" href={file.rawDownloadUrl} target="_blank" rel="noreferrer">
                  <Download size={16} /> Scarica file
                </a>
                <a className="btn" href={file.githubBlobUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={16} /> Apri su GitHub
                </a>
              </div>
            </div>
          )}

          {!loading && !error && file.isPdf && (
            <div className={`pdf-canvas-wrap ${pdfDarkMode ? 'inverted' : ''}`}>
              <canvas ref={canvasRef} />
            </div>
          )}

          {!loading && !error && file.isImage && (
            <div style={{ textAlign: 'center' }}>
              <img
                src={file.rawDownloadUrl}
                alt={file.name}
                style={{ maxWidth: '100%', maxHeight: '72dvh', borderRadius: 12 }}
              />
            </div>
          )}

          {!loading && !error && file.isCodeOrText && textContent !== null && (
            <pre className="code-viewer">{textContent}</pre>
          )}

          {!loading && !error && !file.isPdf && !file.isImage && !file.isCodeOrText && (
            <div className="stack">
              <p className="muted">
                Anteprima diretta non disponibile per i file <code>{file.ext || 'binari'}</code>.
              </p>
              <div className="row">
                <a className="btn btn-primary" href={file.rawDownloadUrl} target="_blank" rel="noreferrer">
                  <Download size={16} /> Scarica file ({formatBytes(file.size)})
                </a>
                <a className="btn" href={file.githubBlobUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={16} /> Visualizza su GitHub
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
