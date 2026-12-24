import data from "./content.json";
import type { AtlasItem, Lesson, Question } from "../types";
export const LESSONS = data.lessons as Lesson[];
export const QUESTIONS = data.questions as Question[];
export const ATLAS = data.atlas as AtlasItem[];
