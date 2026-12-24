import { LESSONS, QUESTIONS, ATLAS } from "../data";
import type { Difficulty, Grade, Question } from "../types";
import { rebuildGenerated } from "./generator";

export { LESSONS, QUESTIONS, ATLAS };
export const GRADES: Grade[] = [6, 7, 8, 9];
const byId = new Map(LESSONS.map((l) => [l.id, l]));
const qById = new Map(QUESTIONS.map((q) => [q.id, q]));
export const getLesson = (id?: string) => (id ? byId.get(id) : undefined);
export const lessonsOf = (g: Grade) => LESSONS.filter((l) => l.grade === g);
export const getQuestion = (id: string): Question | undefined => qById.get(id) ?? rebuildGenerated(id);
export const curated = (f: { grade?: Grade; lessonId?: string; difficulty?: Difficulty }) =>
  QUESTIONS.filter((q) => (!f.grade || q.grade === f.grade) && (!f.lessonId || q.lessonId === f.lessonId) && (!f.difficulty || q.difficulty === f.difficulty));
