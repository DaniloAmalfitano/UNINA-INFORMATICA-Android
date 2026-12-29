import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_USER_BACKUP,
  DEFAULT_USER_PROFILE,
  ExamRecordBackup,
  ReadingProgressBackup,
  ThemeMode,
  UserBackupSnapshot,
} from '../types/models';
import { AppRemoteData, loadCachedRemoteData, syncRemoteData } from '../lib/api';

const USER_STORE_KEY = 'neacode_user_snapshot_v1';

function loadUserSnapshot(): UserBackupSnapshot {
  try {
    const raw = localStorage.getItem(USER_STORE_KEY);
    if (!raw) return DEFAULT_USER_BACKUP;
    const parsed = JSON.parse(raw) as Partial<UserBackupSnapshot>;
    return {
      ...DEFAULT_USER_BACKUP,
      ...parsed,
      profile: {
        ...DEFAULT_USER_PROFILE,
        ...(parsed.profile ?? {}),
        pinnedCourses: Array.isArray(parsed.profile?.pinnedCourses) ? parsed.profile.pinnedCourses : [],
        savedExamIds: Array.isArray(parsed.profile?.savedExamIds) ? parsed.profile.savedExamIds : [],
      },
      exams: Array.isArray(parsed.exams) ? parsed.exams : [],
      completedChecklistPaths: Array.isArray(parsed.completedChecklistPaths) ? parsed.completedChecklistPaths : [],
      favoritePaths: Array.isArray(parsed.favoritePaths) ? parsed.favoritePaths : [],
      readingProgress: Array.isArray(parsed.readingProgress) ? parsed.readingProgress : [],
      studySessions: Array.isArray(parsed.studySessions) ? parsed.studySessions : [],
      flashcardProgress: Array.isArray(parsed.flashcardProgress) ? parsed.flashcardProgress : [],
    };
  } catch {
    return DEFAULT_USER_BACKUP;
  }
}

export function useAppStore() {
  const [snapshot, setSnapshot] = useState<UserBackupSnapshot>(loadUserSnapshot);
  const [remote, setRemote] = useState<AppRemoteData>(loadCachedRemoteData);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);

  // Persist user snapshot
  useEffect(() => {
    try {
      localStorage.setItem(USER_STORE_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore quota errors
    }
  }, [snapshot]);

  // Apply theme mode & AMOLED
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const mode: ThemeMode = snapshot.profile.themeMode;
      const dark = mode === 'DARK' || (mode === 'SYSTEM' && mq.matches);
      setIsDark(dark);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.documentElement.dataset.amoled = dark && snapshot.profile.amoledDark ? 'true' : 'false';
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [snapshot.profile.themeMode, snapshot.profile.amoledDark]);

  const refreshRemote = useCallback(async (force = false) => {
    setSyncing(true);
    setSyncError(null);
    try {
      const data = await syncRemoteData(force);
      setRemote(data);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : 'Errore di sincronizzazione');
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    refreshRemote(false);
  }, [refreshRemote]);

  const updateProfile = useCallback((patch: Partial<UserBackupSnapshot['profile']>) => {
    setSnapshot((prev) => ({
      ...prev,
      exportedAtEpochMs: Date.now(),
      profile: { ...prev.profile, ...patch },
    }));
  }, []);

  const togglePinnedCourse = useCallback((courseName: string) => {
    setSnapshot((prev) => {
      const cur = prev.profile.pinnedCourses;
      const next = cur.includes(courseName) ? cur.filter((c) => c !== courseName) : [...cur, courseName];
      return {
        ...prev,
        exportedAtEpochMs: Date.now(),
        profile: { ...prev.profile, pinnedCourses: next },
      };
    });
  }, []);

  const toggleSavedExam = useCallback((examId: string) => {
    setSnapshot((prev) => {
      const cur = prev.profile.savedExamIds;
      const next = cur.includes(examId) ? cur.filter((id) => id !== examId) : [...cur, examId];
      return {
        ...prev,
        exportedAtEpochMs: Date.now(),
        profile: { ...prev.profile, savedExamIds: next },
      };
    });
  }, []);

  const toggleFavoriteFile = useCallback((urlPath: string) => {
    setSnapshot((prev) => {
      const cur = prev.favoritePaths;
      const next = cur.includes(urlPath) ? cur.filter((p) => p !== urlPath) : [...cur, urlPath];
      return { ...prev, exportedAtEpochMs: Date.now(), favoritePaths: next };
    });
  }, []);

  const toggleChecklistPath = useCallback((urlPath: string) => {
    setSnapshot((prev) => {
      const cur = prev.completedChecklistPaths;
      const next = cur.includes(urlPath) ? cur.filter((p) => p !== urlPath) : [...cur, urlPath];
      return { ...prev, exportedAtEpochMs: Date.now(), completedChecklistPaths: next };
    });
  }, []);

  const upsertCareerExam = useCallback((record: ExamRecordBackup) => {
    setSnapshot((prev) => {
      const filtered = prev.exams.filter(
        (e) => e.courseName.toLowerCase() !== record.courseName.toLowerCase(),
      );
      return { ...prev, exportedAtEpochMs: Date.now(), exams: [...filtered, record] };
    });
  }, []);

  const deleteCareerExam = useCallback((courseName: string) => {
    setSnapshot((prev) => ({
      ...prev,
      exportedAtEpochMs: Date.now(),
      exams: prev.exams.filter((e) => e.courseName.toLowerCase() !== courseName.toLowerCase()),
    }));
  }, []);

  const updateReadingProgress = useCallback((entry: ReadingProgressBackup) => {
    setSnapshot((prev) => {
      const filtered = prev.readingProgress.filter((r) => r.urlPath !== entry.urlPath);
      return {
        ...prev,
        exportedAtEpochMs: Date.now(),
        readingProgress: [entry, ...filtered].slice(0, 30),
      };
    });
  }, []);

  const addStudySession = useCallback((courseName: string, durationMinutes: number) => {
    setSnapshot((prev) => ({
      ...prev,
      exportedAtEpochMs: Date.now(),
      studySessions: [
        { courseName, durationMinutes, completedAt: Date.now() },
        ...prev.studySessions,
      ].slice(0, 200),
    }));
  }, []);

  const replaceSnapshot = useCallback((next: UserBackupSnapshot) => {
    setSnapshot({
      ...DEFAULT_USER_BACKUP,
      ...next,
      profile: {
        ...DEFAULT_USER_PROFILE,
        ...(next.profile ?? {}),
        pinnedCourses: Array.isArray(next.profile?.pinnedCourses) ? next.profile.pinnedCourses : [],
        savedExamIds: Array.isArray(next.profile?.savedExamIds) ? next.profile.savedExamIds : [],
      },
    });
  }, []);

  return {
    snapshot,
    remote,
    syncing,
    syncError,
    isDark,
    refreshRemote,
    updateProfile,
    togglePinnedCourse,
    toggleSavedExam,
    toggleFavoriteFile,
    toggleChecklistPath,
    upsertCareerExam,
    deleteCareerExam,
    updateReadingProgress,
    addStudySession,
    replaceSnapshot,
  };
}
