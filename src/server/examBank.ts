import { COURSE_COMBINATION_PRESETS, EXAM_SUBJECT_CATALOG, JAMB_SUBJECT_COUNT, WAEC_SUBJECT_COUNT } from './examCatalog';
import { EXAM_QUESTIONS_ARTS_BUS_TRADE } from './examQuestionsArtsBusTrade';
import { EXAM_QUESTIONS_CORE_SCI } from './examQuestionsCoreSci';
import { CbtQuestion, ExamBoard, ExamSubjectInfo } from './examTypes';

export const ALL_CBT_QUESTIONS: CbtQuestion[] = [
  ...EXAM_QUESTIONS_CORE_SCI,
  ...EXAM_QUESTIONS_ARTS_BUS_TRADE,
];

export interface EnrichedExamSubject extends ExamSubjectInfo {
  questionCount: number;
  jambCount: number;
  waecCount: number;
}

export const ENRICHED_SUBJECT_CATALOG: EnrichedExamSubject[] = EXAM_SUBJECT_CATALOG.map((info) => {
  const qs = ALL_CBT_QUESTIONS.filter((q) => q.subject === info.name);
  const jambCount = qs.filter((q) => q.board === 'JAMB' || q.board === 'BOTH').length;
  const waecCount = qs.filter((q) => q.board === 'WAEC' || q.board === 'BOTH').length;
  return {
    ...info,
    questionCount: qs.length,
    jambCount,
    waecCount,
  };
});

export function getSubjectByNameOrId(query: string): EnrichedExamSubject | undefined {
  const normalized = query.trim().toLowerCase();
  return ENRICHED_SUBJECT_CATALOG.find(
    (s) =>
      s.id.toLowerCase() === normalized ||
      s.name.toLowerCase() === normalized ||
      s.waecAlias?.toLowerCase() === normalized ||
      s.jambAlias?.toLowerCase() === normalized
  );
}

export function getQuestionsForExam(options: {
  board?: ExamBoard;
  subjects?: string[];
  difficulty?: string;
  questionIds?: string[];
}): CbtQuestion[] {
  let list = ALL_CBT_QUESTIONS;

  if (options.questionIds && options.questionIds.length > 0) {
    const idSet = new Set(options.questionIds);
    return list.filter((q) => idSet.has(q.id));
  }

  if (options.subjects && options.subjects.length > 0) {
    const subjSet = new Set(options.subjects.map((s) => s.toLowerCase()));
    list = list.filter((q) => subjSet.has(q.subject.toLowerCase()));
  }

  if (options.board) {
    // Prefer matching board, but keep all subject questions if a subject is exclusively tested in one board
    const boardMatches = list.filter((q) => q.board === options.board || q.board === 'BOTH');
    if (boardMatches.length > 0) {
      // Ensure every selected subject still contributes its questions
      const subjectsRequested = options.subjects && options.subjects.length > 0 ? options.subjects : null;
      if (!subjectsRequested) {
        list = boardMatches;
      } else {
        const covered = new Set(boardMatches.map((q) => q.subject));
        const missing = list.filter((q) => !covered.has(q.subject));
        list = [...boardMatches, ...missing];
      }
    }
  }

  if (options.difficulty && options.difficulty !== 'All') {
    const filtered = list.filter((q) => q.difficulty === options.difficulty);
    if (filtered.length > 0) list = filtered;
  }

  return list;
}

export { COURSE_COMBINATION_PRESETS, EXAM_SUBJECT_CATALOG, JAMB_SUBJECT_COUNT, WAEC_SUBJECT_COUNT };
export type { CbtQuestion, ExamBoard, ExamSubjectInfo };
