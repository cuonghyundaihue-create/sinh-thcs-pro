export type Grade = 6 | 7 | 8 | 9;
export type Difficulty = 1 | 2 | 3 | 4;
export type QuestionType = "mcq" | "short_answer" | "essay" | "handwriting";
export type Mode = "practice" | "daily" | "review" | "exam" | "placement";

export interface Criterion { id: string; label: string; points: number; keywords?: string[] }
export interface Question {
  id: string; grade: Grade; lessonId: string; difficulty: Difficulty; type: QuestionType; prompt: string;
  options?: string[]; correct?: number; why?: string[]; accepted?: string[]; solutionSteps: string[]; finalAnswer: string;
  rubric?: Criterion[]; maxPoints: number; image?: string;
}
export interface Lesson {
  id: string; grade: Grade; order: number; title: string; subtitle: string; strand: string; minutes: number; opening: string;
  sections: { title: string; image: string; body: string[] }[];
  terms: { term: string; def: string }[];
  mistakes: { wrong: string; right: string }[];
  examples: { title: string; problem: string; steps: string[]; answer: string }[];
}
export interface AtlasItem { key: string; name: string; desc: string; category: string }

export interface AnswerInput { option?: number; text?: string; ink?: string[]; checked?: string[] }
export interface GradeResult { score: number; max: number; correct: boolean; feedback: string; matched: string[] }

export interface Attempt {
  questionId: string; lessonId: string; grade: Grade; difficulty: Difficulty; type: QuestionType;
  score: number; max: number; correct: boolean; hintTier: number; at: string; day: string; xp: number;
  answer: { option?: number; text?: string; inkIds?: string[]; checked?: string[] };
}
export interface Submission {
  id: string; userId: string; mode: Mode; title: string; grade: Grade; lessonId?: string;
  startedAt: string; submittedAt: string; day: string; seconds: number; attempts: Attempt[];
}
export interface User {
  id: string; username: string; fullName: string; hash: string; salt: string; grade: Grade; goalMinutes: number; color: string;
  createdAt: string; lessonsDone: string[]; focusLessonId?: string; studySeconds: Record<string, number>;
  placement?: { day: string; grade: Grade; level: string; score: number; startLessonId: string; weakLessonIds: string[] };
}
export interface Settings { audioRate: number; fontScale: number }
export interface Database { version: number; users: User[]; submissions: Submission[]; activeUserId: string | null; settings: Settings }

export const DIFF: Record<Difficulty, { name: string; tone: string }> = {
  1: { name: "Nhận biết", tone: "bg-emerald-100 text-emerald-800" }, 2: { name: "Thông hiểu", tone: "bg-sky-100 text-sky-800" },
  3: { name: "Vận dụng", tone: "bg-amber-100 text-amber-900" }, 4: { name: "Vận dụng cao", tone: "bg-rose-100 text-rose-800" }
};
export const TYPE: Record<QuestionType, string> = { mcq: "Trắc nghiệm", short_answer: "Điền đáp án", essay: "Tự luận", handwriting: "Viết, vẽ tay" };

export interface UpdateStatus { status: string; version?: string; percent?: number; message: string }
declare global {
  interface Window {
    studyApp?: {
      readDb: () => Promise<{ raw: string | null; recoveredFrom?: string; corruptCopy?: string }>;
      writeDb: (raw: string, day: string) => Promise<boolean>;
      saveInk: (id: string, dataUrl: string) => Promise<boolean>;
      readInk: (id: string) => Promise<string | null>;
      getVersion: () => Promise<string>;
      checkForUpdates: () => Promise<void>;
      installUpdate: () => Promise<void>;
      onUpdateStatus: (cb: (p: UpdateStatus) => void) => () => void;
    };
  }
}
