export interface CourseTone {
  fill: string;
  onFill: string;
  inkLight: string;
  inkDark: string;
}

export const COURSE_PALETTE: CourseTone[] = [
  { fill: '#B3392B', onFill: '#FFFFFF', inkLight: '#B3392B', inkDark: '#F0806F' }, // 0 rosso mattone
  { fill: '#0B6E5B', onFill: '#FFFFFF', inkLight: '#0B6E5B', inkDark: '#3FC3A6' }, // 1 verde petrolio
  { fill: '#F2B632', onFill: '#2B1D00', inkLight: '#A06A00', inkDark: '#F2B632' }, // 2 ocra oro
  { fill: '#6F3184', onFill: '#FFFFFF', inkLight: '#6F3184', inkDark: '#C58ADB' }, // 3 prugna
  { fill: '#0D6A94', onFill: '#FFFFFF', inkLight: '#0D6A94', inkDark: '#56B9E6' }, // 4 ceruleo
  { fill: '#AD4707', onFill: '#FFFFFF', inkLight: '#AD4707', inkDark: '#F58B4C' }, // 5 ambra bruciata
  { fill: '#5C6B12', onFill: '#FFFFFF', inkLight: '#5C6B12', inkDark: '#B5C650' }, // 6 oliva
  { fill: '#A83261', onFill: '#FFFFFF', inkLight: '#A83261', inkDark: '#F2A0BE' }, // 7 magenta scuro
  { fill: '#0A656E', onFill: '#FFFFFF', inkLight: '#0A656E', inkDark: '#6CCBD3' }, // 8 ciano profondo
  { fill: '#85571C', onFill: '#FFFFFF', inkLight: '#85571C', inkDark: '#D9AE70' }, // 9 bronzo
  { fill: '#3F4A9E', onFill: '#FFFFFF', inkLight: '#3F4A9E', inkDark: '#A5AEF0' }, // 10 indaco
];

const FIXED_COURSE_INDEX: Record<string, number> = {
  'analisi matematica 1': 5,
  'analisi matematica i': 5,
  'architettura degli elaboratori': 6,
  'architettura degli elaboratori i': 6,
  'programmazione 1': 7,
  'programmazione': 7,
  'algebra': 8,
  'basi di dati': 9,
  'programmazione object oriented': 10,
  'programmazione object-oriented': 10,
  'object orientation': 10,
  'analisi e progettazione di strutture dati': 2,
  'elementi di informatica teorica': 1,
  'fisica generale 1': 0,
  'fisica generale i': 0,
  'geometria': 4,
  'analisi e progettazione di algoritmi': 5,
  'algoritmi i': 5,
  'linguaggi di programmazione 1': 7,
  'linguaggi di programmazione': 7,
  "metodi statistici per l'informazione": 6,
  'sistemi operativi': 10,
  'calcolo numerico': 3,
  'ingegneria del software': 4,
  'reti e programmazione distribuita': 1,
  'tecnologie web': 5,
  'economia e organizzazione aziendale': 9,
};

const SHORT_NAMES: Record<string, string> = {
  'Analisi Matematica 1': 'Analisi 1',
  'Architettura degli Elaboratori': 'Architettura',
  'Programmazione Object Oriented': 'Object Oriented',
  'Analisi e Progettazione di Strutture Dati': 'Strutture Dati',
  'Elementi di Informatica Teorica': 'Informatica Teorica',
  'Fisica Generale 1': 'Fisica 1',
  'Analisi e Progettazione di Algoritmi': 'Algoritmi',
  'Linguaggi di Programmazione 1': 'Linguaggi 1',
  "Metodi Statistici per l'Informazione": 'Metodi Statistici',
  'Reti e Programmazione Distribuita': 'Reti',
  'Tecniche di Programmazione Avanzata': 'Tecniche Avanzate',
  'Istituzioni di Matematica II': 'Istituzioni II',
  'Operating Systems for Mobile, Cloud and IoT': 'OS Mobile e IoT',
  'Economia e Organizzazione Aziendale': 'Economia',
  "Diritto dell'Informatica": 'Diritto',
  'Multimedia Information Systems': 'Multimedia',
  'Logics for Computer Science': 'Logics',
  'Parallel and Distributed Computing': 'Parallel Computing',
};

function javaHashCode(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  }
  return h & 0x7fffffff;
}

export function getCourseTone(courseName: string): CourseTone {
  const key = courseName.replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
  const fixed = FIXED_COURSE_INDEX[key];
  if (fixed !== undefined) return COURSE_PALETTE[fixed % COURSE_PALETTE.length];
  return COURSE_PALETTE[javaHashCode(key) % COURSE_PALETTE.length];
}

export function getCourseShortName(courseName: string): string {
  if (SHORT_NAMES[courseName]) return SHORT_NAMES[courseName];
  const lower = courseName.toLowerCase();
  for (const [k, v] of Object.entries(SHORT_NAMES)) {
    if (k.toLowerCase() === lower) return v;
  }
  return courseName;
}
