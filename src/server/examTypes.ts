export type ExamBoard = 'JAMB' | 'WAEC';

export type SubjectCategory =
  | 'Core'
  | 'Sciences'
  | 'Humanities & Arts'
  | 'Business & Commercial'
  | 'Trade & Entrepreneurship';

export interface SyllabusTopic {
  title: string;
  summary: string;
  keyTakeaways: string[];
}

export interface ExamSubjectInfo {
  id: string;
  name: string;
  waecAlias?: string;
  jambAlias?: string;
  boards: ExamBoard[];
  category: SubjectCategory;
  compulsoryFor?: ExamBoard[];
  examFormat: string;
  recommendedFor: string[];
  overview: string;
  keyNotes: string[];
  formulasOrRules: string[];
  syllabusTopics: SyllabusTopic[];
  examTips: string[];
}

export interface CbtQuestion {
  id: string;
  board: ExamBoard | 'BOTH';
  subject: string;
  category: SubjectCategory;
  topic: string;
  yearTag: string;
  difficulty: 'Foundational' | 'Standard' | 'Challenging';
  question: string;
  options: [string, string, string, string] | string[];
  correctIndex: number;
  workingSteps?: string[];
  explanation: string;
}

export interface CourseCombinationPreset {
  id: string;
  course: string;
  faculty: string;
  jambSubjects: string[];
  waecCoreRequired: string[];
  notes: string;
}
