import { useEffect, useState } from 'react';
import {
  BookMarked,
  Calendar,
  Download,
  FolderSearch,
  Home,
  LayoutGrid,
  Moon,
  Sun,
  WifiOff,
} from 'lucide-react';
import { useAppStore } from './hooks/useAppStore';
import { HomeScreen } from './screens/HomeScreen';
import { ArchiveScreen } from './screens/ArchiveScreen';
import { CoursesScreen } from './screens/CoursesScreen';
import { AgendaScreen } from './screens/AgendaScreen';
import { HubScreen } from './screens/HubScreen';
import { FileViewerModal } from './components/FileViewerModal';
import { CatalogFile } from './types/models';

type TabId = 'home' | 'archive' | 'courses' | 'agenda' | 'hub';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Oggi', icon: Home },
  { id: 'archive', label: 'Archivio', icon: FolderSearch },
  { id: 'courses', label: 'Corsi', icon: BookMarked },
  { id: 'agenda', label: 'Agenda', icon: Calendar },
  { id: 'hub', label: 'Hub', icon: LayoutGrid },
];

export function App() {
  const store = useAppStore();
  const [tab, setTab] = useState<TabId>('home');
  const [archiveCourseFilter, setArchiveCourseFilter] = useState<string | undefined>(undefined);
  const [viewerFile, setViewerFile] = useState<{ file: CatalogFile; page?: number } | null>(null);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const openCourseInArchive = (courseName: string) => {
    setArchiveCourseFilter(courseName);
    setTab('archive');
  };

  const cycleTheme = () => {
    const next = store.isDark ? 'LIGHT' : 'DARK';
    store.updateProfile({ themeMode: next });
  };

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="topbar-brand" style={{ padding: '6px 8px 14px' }}>
          <img src="/favicon.svg" alt="NeaCode" className="topbar-logo" />
          <div>
            <div className="topbar-title">NeaCode</div>
            <div className="topbar-sub">UNINA Informatica PWA</div>
          </div>
        </div>
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-btn ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}

        <div style={{ marginTop: 'auto', paddingTop: 12 }}>
          {installPrompt && (
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleInstall}>
              <Download size={16} /> Installa App
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="main-col">
        <header className="topbar">
          <div className="topbar-brand">
            <img src="/favicon.svg" alt="NeaCode" className="topbar-logo" />
            <div>
              <h1 className="topbar-title">
                {NAV_ITEMS.find((n) => n.id === tab)?.label ?? 'NeaCode'}
              </h1>
              <p className="topbar-sub">
                {store.snapshot.profile.year}° Anno · {store.snapshot.profile.channel}
              </p>
            </div>
          </div>

          <div className="row">
            {!online && (
              <span className="badge badge-warn">
                <WifiOff size={13} /> Offline
              </span>
            )}
            {installPrompt && (
              <button className="btn btn-primary" style={{ padding: '6px 10px', fontSize: '0.8rem' }} onClick={handleInstall}>
                <Download size={14} /> Installa
              </button>
            )}
            <button className="btn btn-icon" onClick={cycleTheme} title="Cambia tema">
              {store.isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </header>

        <main className="page-content">
          {store.syncError && (
            <div className="badge badge-warn" style={{ padding: '8px 12px' }}>
              Modalità cache offline ({store.syncError})
            </div>
          )}

          {tab === 'home' && (
            <HomeScreen
              snapshot={store.snapshot}
              remote={store.remote}
              syncing={store.syncing}
              onSync={() => store.refreshRemote(true)}
              onUpdateProfile={store.updateProfile}
              onOpenFile={(file, page) => setViewerFile({ file, page })}
              onNavigateCourse={openCourseInArchive}
              onNavigateTab={setTab}
            />
          )}

          {tab === 'archive' && (
            <ArchiveScreen
              files={store.remote.files}
              favoritePaths={store.snapshot.favoritePaths}
              initialCourseFilter={archiveCourseFilter}
              onClearInitialCourse={() => setArchiveCourseFilter(undefined)}
              onOpenFile={(file) => {
                const prog = store.snapshot.readingProgress.find((r) => r.urlPath === file.urlPath);
                setViewerFile({ file, page: prog?.lastPage });
              }}
              onToggleFavorite={store.toggleFavoriteFile}
            />
          )}

          {tab === 'courses' && (
            <CoursesScreen
              courses={store.remote.catalog?.courses ?? []}
              files={store.remote.files}
              pinnedCourses={store.snapshot.profile.pinnedCourses}
              completedChecklistPaths={store.snapshot.completedChecklistPaths}
              onTogglePin={store.togglePinnedCourse}
              onToggleChecklist={store.toggleChecklistPath}
              onOpenCourseArchive={openCourseInArchive}
              onOpenFile={(file) => setViewerFile({ file })}
            />
          )}

          {tab === 'agenda' && (
            <AgendaScreen
              schedule={store.remote.schedule}
              calendar={store.remote.calendar}
              year={store.snapshot.profile.year}
              channel={store.snapshot.profile.channel}
              savedExamIds={store.snapshot.profile.savedExamIds}
              onChangeYear={(year) => store.updateProfile({ year })}
              onChangeChannel={(channel) => store.updateProfile({ channel })}
              onToggleSavedExam={store.toggleSavedExam}
            />
          )}

          {tab === 'hub' && (
            <HubScreen
              snapshot={store.snapshot}
              remote={store.remote}
              onUpdateProfile={store.updateProfile}
              onUpsertExam={store.upsertCareerExam}
              onDeleteExam={store.deleteCareerExam}
              onAddStudySession={store.addStudySession}
              onReplaceSnapshot={store.replaceSnapshot}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Navigazione principale">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-btn ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}
          >
            <Icon size={20} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* In-App File Viewer Modal */}
      <FileViewerModal
        file={viewerFile?.file ?? null}
        initialPage={viewerFile?.page}
        isFavorite={viewerFile ? store.snapshot.favoritePaths.includes(viewerFile.file.urlPath) : false}
        pdfDarkMode={store.snapshot.profile.pdfDarkMode}
        onToggleFavorite={store.toggleFavoriteFile}
        onTogglePdfDarkMode={() => store.updateProfile({ pdfDarkMode: !store.snapshot.profile.pdfDarkMode })}
        onReadingProgress={store.updateReadingProgress}
        onClose={() => setViewerFile(null)}
      />
    </div>
  );
}
