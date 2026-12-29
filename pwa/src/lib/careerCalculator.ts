import {
  CourseDto,
  DEFAULT_GRADUATION_RULES,
  ExamRecordBackup,
  GraduationRulesPayload,
  GraduationTimeline,
} from '../types/models';

export interface CareerSummary {
  passedExamsCount: number;
  totalPassedCfu: number;
  electivePassedCfu: number;
  arithmeticAverage30: number;
  weightedAverage30: number;
  base110: number;
  speedBonus: number;
  averageBonus: number;
  commissionPoints: number;
  projectedRawScore: number;
  projectedFinalScore: number;
  lodeEligible: boolean;
  laudeCount: number;
}

export type CourseUnlockState = 'PASSED' | 'UNLOCKED' | 'LOCKED';

export interface CoursePrerequisiteNode {
  course: CourseDto;
  cfu: number;
  prerequisites: string[];
  missingPrerequisites: string[];
  unlockState: CourseUnlockState;
}

export const MIN_EXAMS_FOR_PROJECTION = 3;
export const DEFAULT_GRADED_CFU = 168;

export function formatGradeShort(grade: number): string {
  return grade > 30 ? '30L' : String(grade);
}

export function formatGradeLong(grade: number): string {
  return grade > 30 ? '30 e lode' : String(grade);
}

export function parseCfu(raw: string): number {
  const m = raw.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 6;
}

export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .replace(/à/g, 'a')
    .replace(/[èé]/g, 'e')
    .replace(/ì/g, 'i')
    .replace(/ò/g, 'o')
    .replace(/ù/g, 'u')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function speedBonusFor(timeline: GraduationTimeline, rules: GraduationRulesPayload): number {
  switch (timeline) {
    case 'WITHIN_3_YEARS':
      return rules.speedBonus.within3Years;
    case 'WITHIN_4_YEARS':
      return rules.speedBonus.within4Years;
    case 'BEYOND_4_YEARS':
      return rules.speedBonus.beyond4Years;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function calculateCareer(
  exams: ExamRecordBackup[],
  rules: GraduationRulesPayload = DEFAULT_GRADUATION_RULES,
  timeline: GraduationTimeline = 'WITHIN_3_YEARS',
  commissionPoints = 4,
): CareerSummary {
  const clampedCommission = clamp(commissionPoints, rules.commissionMinPoints, rules.commissionMaxPoints);
  const speedBonus = speedBonusFor(timeline, rules);

  if (exams.length === 0) {
    return {
      passedExamsCount: 0,
      totalPassedCfu: 0,
      electivePassedCfu: 0,
      arithmeticAverage30: 0,
      weightedAverage30: 0,
      base110: 0,
      speedBonus,
      averageBonus: 0,
      commissionPoints: clampedCommission,
      projectedRawScore: 0,
      projectedFinalScore: 0,
      lodeEligible: false,
      laudeCount: 0,
    };
  }

  const totalCfu = exams.reduce((acc, e) => acc + Math.max(0, e.cfu), 0);
  const electiveCfu = exams.filter((e) => e.isElective).reduce((acc, e) => acc + Math.max(0, e.cfu), 0);
  const laudeCount = exams.filter((e) => e.grade >= 31).length;
  const normalizedGrades = exams.map((e) => clamp(e.grade, 18, 30));
  const arithmeticAvg = normalizedGrades.reduce((a, b) => a + b, 0) / normalizedGrades.length;
  const weightedSum = exams.reduce((acc, e, i) => acc + normalizedGrades[i] * Math.max(0, e.cfu), 0);
  const weightedAvg = totalCfu > 0 ? weightedSum / totalCfu : arithmeticAvg;

  const base110 = (weightedAvg * 110) / 30;
  let averageBonus = 0;
  if (base110 >= rules.averageBonus.minBase110) {
    const rawBonus =
      (base110 * rules.averageBonus.slopeNumerator) / rules.averageBonus.slopeDenominator -
      rules.averageBonus.offset;
    averageBonus = clamp(rawBonus, 0, rules.averageBonus.maxPoints);
  }

  const rawTotal = base110 + clampedCommission + speedBonus + averageBonus;
  const finalScore = Math.min(110, Math.round(rawTotal));
  const lodeEligible =
    weightedAvg >= rules.lode.minWeightedAverage30 && Math.round(rawTotal) >= rules.lode.minFinalScore;

  return {
    passedExamsCount: exams.length,
    totalPassedCfu: totalCfu,
    electivePassedCfu: electiveCfu,
    arithmeticAverage30: arithmeticAvg,
    weightedAverage30: weightedAvg,
    base110,
    speedBonus,
    averageBonus,
    commissionPoints: clampedCommission,
    projectedRawScore: rawTotal,
    projectedFinalScore: finalScore,
    lodeEligible,
    laudeCount,
  };
}

export function simulateWhatIf(
  currentExams: ExamRecordBackup[],
  hypotheticalExam: ExamRecordBackup,
  rules: GraduationRulesPayload = DEFAULT_GRADUATION_RULES,
  timeline: GraduationTimeline = 'WITHIN_3_YEARS',
  commissionPoints = 4,
): { before: CareerSummary; after: CareerSummary } {
  const before = calculateCareer(currentExams, rules, timeline, commissionPoints);
  const updated = [
    ...currentExams.filter((e) => e.courseName.toLowerCase() !== hypotheticalExam.courseName.toLowerCase()),
    hypotheticalExam,
  ];
  const after = calculateCareer(updated, rules, timeline, commissionPoints);
  return { before, after };
}

export function buildPrerequisiteGraph(
  courses: CourseDto[],
  passedCourseNames: Set<string>,
): CoursePrerequisiteNode[] {
  const normalizedPassed = new Set(Array.from(passedCourseNames).map(normalizeName));
  const knownByNorm = new Map<string, CourseDto>();
  for (const c of courses) knownByNorm.set(normalizeName(c.name), c);

  const yearOrder: Record<string, number> = {
    'Primo Anno': 1,
    'Secondo Anno': 2,
    'Terzo Anno': 3,
    'Esami a Scelta': 4,
  };

  return [...courses]
    .sort((a, b) => {
      const ya = yearOrder[a.yearGroup] ?? 9;
      const yb = yearOrder[b.yearGroup] ?? 9;
      if (ya !== yb) return ya - yb;
      if (a.semester !== b.semester) return a.semester.localeCompare(b.semester);
      return a.name.localeCompare(b.name);
    })
    .map((course) => {
      const prerequisites = resolvePrerequisites(course.propedeuticita, knownByNorm, course.name);
      const missingPrerequisites = prerequisites.filter((p) => !normalizedPassed.has(normalizeName(p)));
      const unlockState: CourseUnlockState = normalizedPassed.has(normalizeName(course.name))
        ? 'PASSED'
        : missingPrerequisites.length === 0
          ? 'UNLOCKED'
          : 'LOCKED';
      return {
        course,
        cfu: parseCfu(course.cfu),
        prerequisites,
        missingPrerequisites,
        unlockState,
      };
    });
}

function resolvePrerequisites(
  rawProp: string,
  knownByNorm: Map<string, CourseDto>,
  selfName: string,
): string[] {
  const cleaned = (rawProp || '').trim();
  if (!cleaned) return [];
  const low = cleaned.toLowerCase();
  if (low.startsWith('nessun') || low === '-' || low === 'n/a') return [];

  const found = new Set<string>();
  const normSelf = normalizeName(selfName);
  const parts = cleaned
    .split(/[,;/]/)
    .map((p) => normalizeName(p.replace(/\([^)]*\)/g, ' ')))
    .filter((p) => p.length >= 4);

  for (const part of parts) {
    if (part === normSelf) continue;
    let resolved = knownByNorm.get(part);
    if (!resolved) {
      if (part === 'analisi 1' || part === 'analisi matematica i') {
        resolved = knownByNorm.get('analisi matematica 1');
      } else if (part === 'programmazione 1' || part === 'programmazione i') {
        resolved = knownByNorm.get('programmazione 1');
      } else if (
        ['fisica', 'fisica 1', 'fisica generale 1', 'fisica generale i', 'fisica i'].includes(part)
      ) {
        resolved = knownByNorm.get('fisica generale 1') ?? knownByNorm.get('fisica 1');
      }
    }
    if (resolved && normalizeName(resolved.name) !== normSelf) {
      found.add(resolved.name);
    }
  }
  return Array.from(found);
}

export function buildCareerSummaryText(
  exams: ExamRecordBackup[],
  summary: CareerSummary,
  rules: GraduationRulesPayload = DEFAULT_GRADUATION_RULES,
  timeline: GraduationTimeline = 'WITHIN_3_YEARS',
): string {
  if (exams.length === 0) return '';
  const fmt2 = (n: number) => n.toFixed(2).replace('.', ',');
  const timelineLabel =
    timeline === 'WITHIN_3_YEARS'
      ? 'in 3 anni'
      : timeline === 'WITHIN_4_YEARS'
        ? 'in 4 anni'
        : 'oltre 4 anni';

  const lines = [
    'Libretto NeaCode',
    `Esami superati: ${summary.passedExamsCount}`,
    `CFU: ${summary.totalPassedCfu} / ${rules.totalCfuRequired}`,
    `Media ponderata: ${fmt2(summary.weightedAverage30)} / 30 (aritmetica: ${fmt2(summary.arithmeticAverage30)})`,
  ];
  if (summary.laudeCount > 0) lines.push(`Lodi: ${summary.laudeCount}`);
  if (exams.length >= MIN_EXAMS_FOR_PROJECTION) {
    const lodeSuffix = summary.lodeEligible ? ' e lode' : '';
    lines.push(
      `Stima voto di laurea (${timelineLabel}, comm. +${summary.commissionPoints}): ${summary.projectedFinalScore}/110${lodeSuffix}`,
    );
  }
  lines.push('', 'Elenco esami:');
  for (const ex of [...exams].sort((a, b) => a.courseName.localeCompare(b.courseName, 'it'))) {
    const datePart = ex.dateIso?.trim() ? ` [${ex.dateIso.trim()}]` : '';
    lines.push(`- ${ex.courseName} (${ex.cfu} CFU): ${formatGradeShort(ex.grade)}${datePart}`);
  }
  return lines.join('\n');
}
