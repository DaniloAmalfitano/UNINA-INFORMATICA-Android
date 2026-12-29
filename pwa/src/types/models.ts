export type ThemeMode = 'SYSTEM' | 'LIGHT' | 'DARK';
export type GraduationTimeline = 'WITHIN_3_YEARS' | 'WITHIN_4_YEARS' | 'BEYOND_4_YEARS';

export interface ApiHashes {
  catalog: string;
  calendar: string;
  schedule: string;
  campusPlaces: string;
  graduationRules: string;
  community: string;
  appRelease: string;
  tools: string;
}

export interface ApiEndpoints {
  catalog: string;
  calendar: string;
  schedule: string;
  campusPlaces: string;
  graduationRules: string;
  community: string;
  appRelease: string;
  tools: string;
  statusLive: string;
  statusFallback: string;
}

export interface ApiMeta {
  schemaVersion: number;
  generatedAt: string;
  generatedAtIso: string;
  hashes: ApiHashes;
  endpoints: ApiEndpoints;
  stats: {
    totalFiles: number;
    totalCourses: number;
    teamsCount: number;
    totalExamDates: number;
  };
}

export interface RecentUpdateDto {
  date: string;
  action: string;
  yearGroup: string;
  course: string;
  prof: string;
  cat: string;
  subpath: string;
  label: string;
}

export interface ProfDto {
  folder: string;
  display: string;
  teamsCode: string;
  teamsUrl: string;
  fileCount: number;
  urlPath: string;
}

export interface CourseDto {
  name: string;
  aliases: string;
  titleEn: string;
  yearGroup: string;
  semester: string;
  cfu: string;
  ssd: string;
  propedeuticita: string;
  modalita: string;
  obiettivi: string;
  matIcon: string;
  matLevel: string;
  fileCount: number;
  relPath: string;
  urlPath: string;
  profs: ProfDto[];
}

export interface FilesCompactDto {
  ygs: string[];
  crs: string[];
  prs: string[];
  cts: string[];
  dirs: string[];
  rows: (string | number)[][];
}

export interface CatalogPayload {
  stats: {
    totalFiles: number;
    totalCourses: number;
    totalBytes: number;
    teamsCount: number;
    generatedAt: string;
  };
  recentUpdates: RecentUpdateDto[];
  courses: CourseDto[];
  filesCompact: FilesCompactDto;
}

export interface CatalogFile {
  urlPath: string;
  name: string;
  ext: string;
  size: number;
  yearGroup: string;
  course: string;
  prof: string;
  cat: string;
  subpath: string;
  dateIso: string;
  dateDisplay: string;
  rawDownloadUrl: string;
  githubBlobUrl: string;
  isPdf: boolean;
  isZip: boolean;
  isMarkdown: boolean;
  isImage: boolean;
  isCodeOrText: boolean;
}

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const TEXT_CODE_EXTS = new Set([
  '.md', '.txt', '.c', '.h', '.cpp', '.hpp', '.cc', '.java', '.py',
  '.js', '.ts', '.html', '.css', '.json', '.sql', '.sh', '.makefile',
  '.lisp', '.lsp', '.cl', '.pro', '.pl', '.asm', '.s', '.xml', '.csv', '.yml', '.yaml',
]);

export function unpackFilesCompact(compact?: FilesCompactDto): CatalogFile[] {
  if (!compact?.rows?.length) return [];
  const out: CatalogFile[] = [];
  for (const row of compact.rows) {
    if (!Array.isArray(row) || row.length < 7) continue;
    const name = String(row[0] ?? '');
    if (!name) continue;
    const size = Number(row[1] ?? 0);
    const yg = compact.ygs[Number(row[2])] ?? '';
    const cr = compact.crs[Number(row[3])] ?? '';
    const pr = compact.prs[Number(row[4])] ?? '';
    const ct = compact.cts[Number(row[5])] ?? '';
    const dir = compact.dirs[Number(row[6])] ?? '';
    const subpath = String(row[7] ?? '');
    const dateIso = String(row[8] ?? '');
    const dateDisplay = String(row[9] ?? '');
    const encodedName = encodeURIComponent(name);
    const urlPath = dir ? `${dir}/${encodedName}` : encodedName;
    const dot = name.lastIndexOf('.');
    const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
    out.push({
      urlPath,
      name,
      ext,
      size,
      yearGroup: yg,
      course: cr,
      prof: pr,
      cat: ct,
      subpath,
      dateIso,
      dateDisplay,
      rawDownloadUrl: `https://raw.githubusercontent.com/Carloj005/UNINA-INFORMATICA/master/${urlPath}`,
      githubBlobUrl: `https://github.com/Carloj005/UNINA-INFORMATICA/blob/master/${urlPath}`,
      isPdf: ext === '.pdf',
      isZip: ext === '.zip',
      isMarkdown: ext === '.md',
      isImage: IMAGE_EXTS.has(ext),
      isCodeOrText: TEXT_CODE_EXTS.has(ext),
    });
  }
  return out;
}

export interface ExamDateDto {
  iso: string;
  display: string;
  day: number;
  month: number;
  year: number;
  monthKey: string;
  weekLabel: string;
  isTentative: boolean;
  warning: string;
}

export interface ExamCalendarEntryDto {
  id: string;
  yearGroup: string;
  semester: string;
  regolamento: string;
  course: string;
  repoCourse: string;
  aliases: string;
  prof: string;
  email: string;
  channel: string;
  dates: ExamDateDto[];
  note: string;
}

export interface CalendarPayload {
  academicYear: string;
  sourcePageUrl: string;
  pdfUrl: string;
  sessionTitle: string;
  pdfModifiedAt: string;
  totalEntries: number;
  totalDates: number;
  entries: ExamCalendarEntryDto[];
}

export interface ScheduleEntryDto {
  year: number;
  channel: string;
  dayOfWeek: number; // 1 = Lunedì ... 5 = Venerdì
  startTime: string;
  endTime: string;
  course: string;
  professor: string;
  roomId: string;
  campus: string;
}

export interface SchedulePayload {
  academicYear: string;
  semester: number;
  semesterLabel: string;
  pdfUrl: string;
  note: string;
  entries: ScheduleEntryDto[];
}

export interface CampusDto {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  mapImageUrl: string;
}

export interface CampusPlaceDto {
  id: string;
  name: string;
  campus: string;
  building: string;
  floor: string;
  category: string;
  lat: number;
  lng: number;
  notes: string;
}

export interface CampusPlacesPayload {
  campuses: CampusDto[];
  places: CampusPlaceDto[];
}

export interface GraduationRulesPayload {
  academicYear: string;
  degreeName: string;
  source: string;
  totalCfuRequired: number;
  electiveCfuRequired: number;
  internshipCfu: number;
  finalExamCfu: number;
  englishCfu: number;
  commissionMinPoints: number;
  commissionMaxPoints: number;
  speedBonus: {
    within3Years: number;
    within4Years: number;
    beyond4Years: number;
  };
  averageBonus: {
    minBase110: number;
    slopeNumerator: number;
    slopeDenominator: number;
    offset: number;
    maxPoints: number;
    formulaDescription: string;
  };
  lode: {
    minWeightedAverage30: number;
    minFinalScore: number;
    requiresUnanimousCommission: boolean;
    note: string;
  };
}

export const DEFAULT_GRADUATION_RULES: GraduationRulesPayload = {
  academicYear: '2026/2027',
  degreeName: 'Informatica (L-31)',
  source: 'Guida dello Studente Federico II (Sez. 11)',
  totalCfuRequired: 180,
  electiveCfuRequired: 12,
  internshipCfu: 5,
  finalExamCfu: 4,
  englishCfu: 3,
  commissionMinPoints: 1,
  commissionMaxPoints: 6,
  speedBonus: { within3Years: 5, within4Years: 2, beyond4Years: 0 },
  averageBonus: {
    minBase110: 81.0,
    slopeNumerator: 3.0,
    slopeDenominator: 22.0,
    offset: 11.0,
    maxPoints: 4.0,
    formulaDescription: '(Base110 * 3 / 22) - 11, max 4 punti',
  },
  lode: {
    minWeightedAverage30: 28.0,
    minFinalScore: 110,
    requiresUnanimousCommission: true,
    note: 'Richiede media ponderata >= 28/30, punteggio >= 110 e unanimità della commissione.',
  },
};

export interface CommunityIssueDto {
  number: number;
  title: string;
  htmlUrl: string;
  labels: string[];
  createdAt: string;
  author: string;
  comments: number;
}

export interface CommunityPayload {
  generatedAt: string;
  issues: CommunityIssueDto[];
}

export interface ServiceStatusDto {
  id: string;
  name: string;
  url: string;
  status: string;
  httpStatus: number;
  latencyMs: number;
  detail: string;
}

export interface DietiStatusPayload {
  status: string;
  label: string;
  summary: string;
  checkedAt: string;
  url: string;
  httpStatus: number;
  latencyMs: number;
  uptimePct?: number | null;
  services: ServiceStatusDto[];
  extraServices: ServiceStatusDto[];
}

export interface StudyToolDto {
  id: string;
  course: string;
  title: string;
  subtitle: string;
  badge: string;
  webUrl: string;
  repoUrl: string;
  offlineReady: boolean;
}

export interface ToolsPayload {
  schemaVersion: number;
  tools: StudyToolDto[];
}

// Local User Profile & Backup Snapshot (100% schema-compatible with Android UserBackupSnapshot)
export interface UserProfile {
  onboardingDone: boolean;
  year: number;
  channel: string;
  pinnedCourses: string[];
  savedExamIds: string[];
  themeMode: ThemeMode;
  useDynamicColor: boolean;
  amoledDark: boolean;
  notificationsEnabled: boolean;
  notifyNewFiles: boolean;
  notifyExamReminders: boolean;
  notifyDietiRecovery: boolean;
  pdfDarkMode: boolean;
  githubUsername: string;
  backupGistId: string;
  googleEmail: string;
  googleDisplayName: string;
  lastCloudSyncAtMs: number;
  introSeen: boolean;
  betaBannerDismissed: boolean;
  lastSeenVersionCode: number;
}

export interface ExamRecordBackup {
  courseName: string;
  cfu: number;
  grade: number; // 18..30 (31 = 30 e lode)
  dateIso: string;
  isElective: boolean;
}

export interface ReadingProgressBackup {
  urlPath: string;
  fileName: string;
  course: string;
  lastPage: number;
  totalPages: number;
  updatedAt: number;
}

export interface StudySessionBackup {
  courseName: string;
  durationMinutes: number;
  completedAt: number;
}

export interface FlashcardProgressBackup {
  cardId: string;
  courseName: string;
  mastered: boolean;
  updatedAt: number;
}

export interface UserBackupSnapshot {
  formatVersion: number;
  exportedAtEpochMs: number;
  profile: UserProfile;
  exams: ExamRecordBackup[];
  completedChecklistPaths: string[];
  favoritePaths: string[];
  readingProgress: ReadingProgressBackup[];
  studySessions: StudySessionBackup[];
  flashcardProgress: FlashcardProgressBackup[];
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  onboardingDone: true,
  year: 1,
  channel: 'FG1',
  pinnedCourses: [],
  savedExamIds: [],
  themeMode: 'SYSTEM',
  useDynamicColor: false,
  amoledDark: false,
  notificationsEnabled: true,
  notifyNewFiles: true,
  notifyExamReminders: true,
  notifyDietiRecovery: false,
  pdfDarkMode: false,
  githubUsername: '',
  backupGistId: '',
  googleEmail: '',
  googleDisplayName: '',
  lastCloudSyncAtMs: 0,
  introSeen: true,
  betaBannerDismissed: false,
  lastSeenVersionCode: 10400,
};

export const DEFAULT_USER_BACKUP: UserBackupSnapshot = {
  formatVersion: 1,
  exportedAtEpochMs: Date.now(),
  profile: DEFAULT_USER_PROFILE,
  exams: [],
  completedChecklistPaths: [],
  favoritePaths: [],
  readingProgress: [],
  studySessions: [],
  flashcardProgress: [],
};
