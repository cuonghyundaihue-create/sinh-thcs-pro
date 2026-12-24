import type { AnswerInput, Attempt, Database, Difficulty, Grade, GradeResult, Lesson, Mode, Question, Submission, User } from "../types";
import { GRADES, LESSONS, curated, getLesson, getQuestion, lessonsOf } from "./content";
import { addDays, dayKey, diffDays, weekStart } from "./date";
import { generate } from "./generator";
import { cleanText, gradeQuestion, matchShort, readNumbers } from "./grader";
import { makeRng, newSeed, type Rng } from "./rng";

/* ---------- Gợi ý 3 tầng và điểm kinh nghiệm ---------- */
const KEEP = [1, 0.8, 0.5, 0.2];
const words = (s: string) => new Set(s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2));
const SENT = new Map<string, { section: string; text: string; w: Set<string> }[]>();
const sentences = (l: Lesson) => { let x = SENT.get(l.id); if (!x) { x = l.sections.flatMap((s) => s.body.flatMap((b) => b.split(/(?<=[.!?])\s+(?=\p{Lu})/u)).map((text) => ({ section: s.title, text, w: words(s.title + " " + text) }))); SENT.set(l.id, x); } return x; };
/** Câu trong bài học sát với câu hỏi nhất: từ càng hiếm trong bài càng nặng, từ trong đáp án nặng gấp đôi. */
export function passage(q: Question): { section: string; text: string } {
  const l = getLesson(q.lessonId)!, all = sentences(l), ask = words(q.prompt), ans = words(q.finalAnswer + " " + (q.type === "mcq" ? "" : q.solutionSteps.join(" ")));
  const rare = (w: string) => Math.log(1 + all.length / (1 + all.filter((s) => s.w.has(w)).length));
  const point = (s: { w: Set<string> }) => { let n = 0; for (const w of s.w) n += rare(w) * ((ask.has(w) ? 1 : 0) + (ans.has(w) ? 2 : 0)); return n / Math.sqrt(8 + s.w.size); };
  const best = all.map((s) => ({ s, n: point(s) })).sort((x, y) => y.n - x.n)[0].s;
  const next = all[all.indexOf(best) + 1]; return { section: best.section, text: next?.section === best.section && best.text.length < 140 ? `${best.text} ${next.text}` : best.text };
}
/** Câu tự sinh: tính ra vì sao phương án đó sai từ chính số liệu của đề. */
function whyGenerated(q: Question, o: string): string | undefined {
  const kind = q.id.split(":")[1], p = q.prompt;
  if (kind === "camung") return ({ "ánh sáng": "Ánh sáng làm ngọn cây mọc cong về phía có sáng", "va chạm cơ học": "Va chạm làm lá cây trinh nữ cụp lại", "nguồn nước": "Nguồn nước làm rễ mọc lan về phía đất ẩm", "tiếp xúc với giá thể": "Tiếp xúc với giá thể làm tua cuốn quấn quanh giàn", "trọng lực": "Trọng lực làm rễ mọc cắm xuống đất" } as Record<string, string>)[o]?.concat(", không phải hiện tượng trong đề.");
  if (kind === "nhommau") return o.startsWith("Không") ? "Hồng cầu nhóm O không có kháng nguyên A, B nên vẫn truyền được." : `Hồng cầu nhóm ${o.slice(5)} có kháng nguyên ${/nhóm máu A /.test(p) ? "B" : "A"}, gặp kháng thể của người nhận sẽ kết dính.`;
  if (kind === "nhomnhan") {
    const mine = o.split(", "), right = q.finalAnswer.split(", "), extra = mine.filter((x) => !right.includes(x)), miss = right.filter((x) => !mine.includes(x));
    return [extra.length ? `Người nhóm ${extra.join(", ")} có kháng thể làm hồng cầu này kết dính nên không nhận được.` : "", miss.length ? `Em còn bỏ sót nhóm ${miss.join(", ")}.` : ""].filter(Boolean).join(" ");
  }
  if (kind === "chuoithucan") { const c = p.slice(p.indexOf(": ") + 2, p.indexOf(", ")).split(" → "), i = o === "Sinh vật sản xuất" ? 0 : +o.slice(-1); return `Trong chuỗi này, ${o.toLowerCase()} là ${c[i].toLowerCase()}, mắt xích thứ ${i + 1}.`; }
  if (kind === "kieugene") return `${o} là kết quả của phép lai ${({ "100% AA": "AA × AA", "100% Aa": "AA × aa", "1 AA : 2 Aa : 1 aa": "Aa × Aa", "1 Aa : 1 aa": "Aa × aa", "1 AA : 1 Aa": "AA × Aa" } as Record<string, string>)[o]}.`;
  if (kind === "dangdotbien") {
    const gc = /cặp G-C$/.test(o), say = (n: number) => (n > 0 ? `tăng ${n}` : n < 0 ? `giảm ${-n}` : "không đổi");
    const [n, h] = o.startsWith("Thay") ? [0, gc ? 1 : -1] : o.startsWith("Mất") ? [-2, gc ? -3 : -2] : [2, gc ? 3 : 2];
    return `${o} thì số nucleotide ${say(n)}, số liên kết hydrogen ${say(h)}, không khớp với số liệu của đề.`;
  }
  return undefined;
}
/** Hai từ chỉ lệch nhau một chữ cái (thừa, thiếu hoặc thay). */
const oneSlip = (x: string, y: string) => { if (x === y || x.length < 4 || Math.abs(x.length - y.length) > 1) return false; let i = 0; while (i < x.length && x[i] === y[i]) i++; return x.slice(i + (x.length >= y.length ? 1 : 0)) === y.slice(i + (y.length >= x.length ? 1 : 0)); };
/** Chỉ ra chỗ sai cụ thể khi nhận ra được: lẫn khái niệm, hiểu nhầm hay gặp, dừng giữa chừng, sai đơn vị. */
export function whyWrong(q: Question, a: AnswerInput): string | undefined {
  if (q.type === "mcq") {
    const o = a.option === undefined ? "" : q.options![a.option], k = o.toLowerCase();
    if (!o || a.option === q.correct) return undefined;
    if (q.why?.[a.option!]) return `“${o}” chưa đúng: ${q.why[a.option!]}`;
    for (const l of LESSONS) {
      const t = l.terms.find((x) => x.term.toLowerCase() === k); if (t) return `“${t.term}” là: ${t.def}.`;
      const d = l.terms.find((x) => x.def === o); if (d) return `Điều em chọn là nói về “${d.term}”.`;
      const m = l.mistakes.find((x) => x.wrong === o); if (m) return `Đây là chỗ hay nhầm. Đúng ra: ${m.right}.`;
    }
    return whyGenerated(q, o);
  }
  if (q.type !== "short_answer") return undefined;
  const right = readNumbers(q.finalAnswer)[0], mine = readNumbers(a.text ?? "")[0], said = cleanText(a.text ?? "");
  if (!said || matchShort(q.accepted ?? [], a.text!)) return undefined;
  if (right !== undefined && mine === undefined) return "Câu này cần trả lời bằng một con số.";
  if (right === undefined) {
    if (q.accepted?.some((x) => oneSlip(cleanText(x), said))) return `Em viết gần đúng rồi, chỉ sai chính tả. Viết đúng là “${q.finalAnswer}”.`;
    for (const l of LESSONS) { const t = l.terms.find((x) => x.term.toLowerCase() === said); if (t) return `“${t.term}” là: ${t.def}. Câu này hỏi về thứ khác.`; }
    return `“${a.text!.trim()}” chưa khớp với điều đề hỏi. Dấu hiệu cần bám vào: ${q.solutionSteps[0]}`;
  }
  if (right === undefined || mine === undefined) return undefined;
  const near = (x: number, y: number) => x !== 0 && y !== 0 && Math.abs(x / y - 1) < 1e-6;
  for (const f of [10, 100, 1000]) if (near(mine, right * f) || near(mine * f, right)) return `Kết quả lệch đúng ${f} lần. Em xem lại chỗ đặt dấu phẩy hoặc đổi đơn vị.`;
  const mid = q.solutionSteps.slice(0, -1).findIndex((s) => (s.match(/\d[\d.,]*/g) ?? []).some((x) => readNumbers(x.replace(/[.,]$/, "")).some((y) => y && near(y, mine))) && !q.prompt.includes((a.text ?? "").trim()));
  if (mid >= 0) return `Số ${a.text!.trim()} mới là kết quả giữa chừng. Còn bước: ${q.solutionSteps[mid + 1]}`;
  if (near(mine, right * 2) || near(mine * 2, right)) return "Kết quả lệch đúng 2 lần. Em xem lại đã nhân đôi hoặc chia đôi đúng chưa.";
  return `Em ra ${a.text!.trim()}, ${mine > right ? "lớn" : "nhỏ"} hơn kết quả đúng. Em so lại từ bước đầu: ${q.solutionSteps[0]}`;
}
export function hints(q: Question): { title: string; text: string }[] {
  const l = getLesson(q.lessonId)!, best = passage(q);
  const steps = q.solutionSteps;
  const two = q.type === "mcq" ? `Loại bớt hai phương án: ${q.options!.filter((_, i) => i !== q.correct).slice(0, 2).map((o) => `“${o}”`).join(" và ")} không đúng.`
    : q.rubric ? `Bài làm nên có: ${q.rubric.slice(0, Math.ceil(q.rubric.length / 2)).map((c) => c.label.toLowerCase()).join("; ")}.`
    : steps.length > 1 ? steps[0] : `Đáp án là ${/^\d/.test(q.finalAnswer) ? "một con số" : `một cụm có ${q.finalAnswer.split(" ").length} tiếng, bắt đầu bằng chữ “${q.finalAnswer[0]}”`}.`;
  return [
    { title: "Nhớ lại bài học", text: `Xem lại mục “${best.section}” của bài ${l.title}.` },
    { title: "Gợi ý cách làm", text: two },
    { title: "Hướng dẫn gần đủ", text: q.rubric ? `Các ý cần có: ${q.rubric.map((c) => c.label.toLowerCase()).join("; ")}.` : steps.length > 1 && q.type !== "mcq" ? steps.slice(0, -1).join(" ") + " Em làm nốt bước cuối nhé." : `Trong bài có viết: “${best.text}”` }
  ];
}
export function xpFor(q: Question, r: GradeResult, hint: number, mode: Mode, solvedBefore: boolean): number {
  if (r.max === 0) return 0;
  const base = q.difficulty * 10 * (r.score / r.max);
  return Math.round(base * (mode === "exam" || mode === "placement" ? 1 : KEEP[hint] ?? 0.2) * (solvedBefore && mode !== "review" ? 0.2 : 1));
}

/* ---------- Tổng hợp từ lịch sử: mọi con số đều cộng từ từng lượt trả lời ---------- */
export const subsOf = (db: Database, userId: string) => db.submissions.filter((s) => s.userId === userId);
export const attemptsOf = (subs: Submission[]) => subs.flatMap((s) => s.attempts);
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const totals = (a: Attempt[]) => {
  const score = sum(a.map((x) => x.score)), max = sum(a.map((x) => x.max)), correct = a.filter((x) => x.correct).length;
  return { answered: a.length, correct, wrong: a.length - correct, score, max, score10: max ? Math.round((score / max) * 100) / 10 : 0, accuracy: a.length ? Math.round((correct / a.length) * 100) : 0, xp: sum(a.map((x) => x.xp)) };
};

export function makeAttempt(q: Question, input: AnswerInput, mode: Mode, hintTier: number, history: Attempt[], inkIds?: string[], now = new Date()): Attempt {
  const r = gradeQuestion(q, input);
  const solved = history.some((a) => a.questionId === q.id && a.correct);
  return { questionId: q.id, lessonId: q.lessonId, grade: q.grade, difficulty: q.difficulty, type: q.type, score: r.score, max: r.max, correct: r.correct, hintTier, at: now.toISOString(), day: dayKey(now), xp: xpFor(q, r, hintTier, mode, solved),
    answer: { option: input.option, text: input.text, checked: q.rubric ? r.matched : undefined, inkIds } };
}

/* ---------- Sổ tay câu sai: ôn sau 1, 3, 7, 14, 30 ngày ---------- */
export const STEPS = [1, 3, 7, 14, 30];
export interface Mistake { questionId: string; lessonId: string; wrong: number; stage: number; due: string; done: boolean; lastDay: string }
export function mistakes(attempts: Attempt[]): Mistake[] {
  const m = new Map<string, Mistake>();
  for (const a of [...attempts].sort((x, y) => x.at.localeCompare(y.at))) {
    const c = m.get(a.questionId);
    if (!a.correct) m.set(a.questionId, { questionId: a.questionId, lessonId: a.lessonId, wrong: (c?.wrong ?? 0) + 1, stage: 0, due: addDays(a.day, STEPS[0]), done: false, lastDay: a.day });
    else if (c && !c.done && a.day >= c.due) {
      const stage = c.stage + 1;
      m.set(a.questionId, { ...c, stage, done: stage >= STEPS.length, due: stage < STEPS.length ? addDays(a.day, STEPS[stage]) : c.due, lastDay: a.day });
    }
  }
  return [...m.values()].filter((x) => getQuestion(x.questionId)).sort((a, b) => a.due.localeCompare(b.due) || b.wrong - a.wrong);
}
export const dueMistakes = (a: Attempt[], today = dayKey()) => mistakes(a).filter((m) => !m.done && m.due <= today);

/* ---------- Chọn câu ---------- */
export function pickQuestion(lessonId: string, level: Difficulty, avoid: Set<string>, r: Rng, auto = false): Question | undefined {
  const pool = curated({ lessonId, difficulty: level }).filter((q) => !avoid.has(q.id) && (!auto || q.type === "mcq" || q.type === "short_answer"));
  const useGen = !pool.length || r.next() < 0.35;
  if (useGen) for (let i = 0; i < 6; i++) { const g = generate(lessonId, level, r.int(1, 1e9)); if (g && !avoid.has(g.id) && ![...avoid].some((id) => id.startsWith("sinh:") && getQuestion(id)?.prompt === g.prompt)) return g; }
  return pool.length ? r.pick(pool) : undefined;
}
/** Mức vừa sức: 10 lượt gần nhất của bài đúng từ 80% thì lên mức, dưới 50% thì xuống mức. */
export function levelFor(attempts: Attempt[], lessonId: string): Difficulty {
  const a = attempts.filter((x) => x.lessonId === lessonId).slice(-10);
  if (a.length < 3) return 1;
  const cur = Math.round(sum(a.slice(-5).map((x) => x.difficulty)) / Math.min(5, a.length));
  const rate = a.filter((x) => x.correct).length / a.length;
  return Math.min(4, Math.max(1, cur + (rate >= 0.8 ? 1 : rate < 0.5 ? -1 : 0))) as Difficulty;
}
export function focusLesson(u: User, attempts: Attempt[]): Lesson {
  const f = getLesson(u.focusLessonId);
  if (f && !(u.lessonsDone.includes(f.id) && mastery(attempts, f.id).status === "vung")) return f;
  return lessonsOf(u.grade).find((l) => !u.lessonsDone.includes(l.id)) ?? lessonsOf(u.grade).sort((a, b) => mastery(attempts, a.id).accuracy - mastery(attempts, b.id).accuracy)[0];
}
export interface DailyItem { question: Question; why: string }
export function dailyPlan(u: User, attempts: Attempt[], today = dayKey(), seed = newSeed()): { lesson: Lesson; items: DailyItem[] } {
  const r = makeRng(seed), lesson = focusLesson(u, attempts), avoid = new Set(attempts.slice(-60).map((a) => a.questionId)); const items: DailyItem[] = [];
  const add = (q: Question | undefined, why: string) => { if (q && !items.some((i) => i.question.id === q.id)) { items.push({ question: q, why }); avoid.add(q.id); } };
  for (const m of dueMistakes(attempts, today).filter((m) => ["mcq", "short_answer"].includes(getQuestion(m.questionId)!.type)).slice(0, 4)) add(getQuestion(m.questionId), "Ôn lại câu từng sai");
  const base = levelFor(attempts, lesson.id);
  for (const d of [-1, 0, 0, 0, 1]) add(pickQuestion(lesson.id, Math.min(4, Math.max(1, base + d)) as Difficulty, avoid, r, true), "Bài đang học");
  const old = r.shuffle(LESSONS.filter((l) => l.id !== lesson.id && (u.lessonsDone.includes(l.id) || attempts.some((a) => a.lessonId === l.id)))).slice(0, 2);
  for (const l of old) add(pickQuestion(l.id, levelFor(attempts, l.id), avoid, r, true), "Nhắc lại bài cũ");
  for (let i = 0; items.length < 8 && i < 20; i++) add(pickQuestion(lesson.id, (1 + (i % 3)) as Difficulty, avoid, r, true), "Bài đang học");
  return { lesson, items };
}

/* ---------- Đề kiểm tra ---------- */
export type ExamKind = "15" | "45" | "60";
export const EXAMS: Record<ExamKind, { title: string; minutes: number; mix: [Difficulty, number][]; hand: number; note: string }> = {
  "15": { title: "Kiểm tra 15 phút", minutes: 15, mix: [[1, 4], [2, 3], [3, 2], [4, 1]], hand: 0, note: "10 câu về một bài học" },
  "45": { title: "Kiểm tra 45 phút", minutes: 45, mix: [[1, 8], [2, 6], [3, 4], [4, 2]], hand: 1, note: "20 câu, nửa đầu hoặc nửa sau chương trình" },
  "60": { title: "Kiểm tra 60 phút", minutes: 60, mix: [[1, 10], [2, 7], [3, 5], [4, 3]], hand: 1, note: "25 câu, cả chương trình của lớp" }
};
export function buildExam(kind: ExamKind, lessonIds: string[], seed = newSeed()): Question[] {
  const r = makeRng(seed), cfg = EXAMS[kind], out: Question[] = [], used = new Set<string>(); let cursor: string[] = [];
  const nextLesson = () => { if (!cursor.length) cursor = r.shuffle(lessonIds); return cursor.pop()!; };
  const isOpen = (q: Question) => q.type === "essay" || q.type === "handwriting";
  const prompts = new Set<string>();
  const add = (q?: Question) => { if (!q || used.has(q.id) || prompts.has(q.prompt + (q.options?.slice().sort().join() ?? ""))) return false; used.add(q.id); prompts.add(q.prompt + (q.options?.slice().sort().join() ?? "")); out.push(q); return true; };
  for (const [level, n] of cfg.mix) {
    let left = n;
    if (level === 3) { const e = r.shuffle(lessonIds.flatMap((id) => curated({ lessonId: id, difficulty: 3 }))).find((q) => q.type === "essay"); if (add(e)) left--; }
    if (level === 4 && cfg.hand) { const h = r.shuffle(lessonIds.flatMap((id) => curated({ lessonId: id, difficulty: 4 }))).find((q) => q.type === "handwriting"); if (add(h)) left--; }
    for (let i = 0; left > 0 && i < 400; i++) { const q = pickQuestion(nextLesson(), level, used, r, i < 200); if (q && (i >= 200 || !isOpen(q)) && add(q)) left--; }
    // Bài nào hết câu ở mức này thì lấy mức gần nhất để đề luôn đủ câu.
    for (let i = 0; left > 0 && i < 200; i++) if (add(pickQuestion(nextLesson(), (1 + (i % 3)) as Difficulty, used, r, true))) left--;
  }
  const quick = r.shuffle(out.filter((q) => !isOpen(q))).sort((a, b) => a.difficulty - b.difficulty);
  return [...quick, ...out.filter(isOpen)];
}

/* ---------- Kiểm tra đầu vào: độ khó thay đổi theo câu trả lời ---------- */
export const PLACEMENT_LENGTH = 12;
export interface PlacementState { grade: Grade; seed: number; asked: { question: Question; correct: boolean }[] }
export function nextPlacement(s: PlacementState): Question | undefined {
  if (s.asked.length >= PLACEMENT_LENGTH) return undefined;
  const r = makeRng(s.seed + s.asked.length * 7919); const L = lessonsOf(s.grade);
  let level = 2;
  for (const a of s.asked) level = Math.min(4, Math.max(1, level + (a.correct ? 1 : -1)));
  const i = s.asked.length; const lesson = i < 10 ? L[i] : (s.asked.filter((a) => !a.correct).map((a) => getLesson(a.question.lessonId)!)[i - 10] ?? L[(i * 3) % L.length]);
  const used = new Set(s.asked.map((a) => a.question.id));
  for (const d of [level, level - 1, level + 1, 1, 2]) if (d >= 1 && d <= 4) { const q = pickQuestion(lesson.id, d as Difficulty, used, r, true); if (q) return q; }
  return undefined;
}
const totals10 = (s: PlacementState) => Math.round((sum(s.asked.map((a) => (a.correct ? a.question.maxPoints : 0))) / Math.max(1, sum(s.asked.map((a) => a.question.maxPoints)))) * 100) / 10;
export function placementResult(s: PlacementState): NonNullable<User["placement"]> {
  const max = sum(s.asked.map((a) => a.question.difficulty)), got = sum(s.asked.map((a) => (a.correct ? a.question.difficulty : 0)));
  const share = max ? got / max : 0, hard = s.asked.filter((a) => a.correct && a.question.difficulty >= 3).length;
  const weak = [...new Set(s.asked.filter((a) => !a.correct).map((a) => a.question.lessonId))].sort();
  return { day: dayKey(), grade: s.grade, score: totals10(s), level: share >= 0.8 && hard >= 4 ? "Giỏi" : share >= 0.6 ? "Khá" : share >= 0.35 ? "Trung bình" : "Cần củng cố", startLessonId: weak[0] ?? lessonsOf(s.grade)[0].id, weakLessonIds: weak };
}

/* ---------- Đánh giá ---------- */
export type Status = "chua" | "dang" | "kha" | "vung";
export const STATUS: Record<Status, { name: string; tone: string }> = { chua: { name: "Chưa luyện", tone: "bg-slate-100 text-slate-600" }, dang: { name: "Đang luyện", tone: "bg-amber-100 text-amber-900" }, kha: { name: "Khá", tone: "bg-sky-100 text-sky-800" }, vung: { name: "Vững", tone: "bg-emerald-100 text-emerald-800" } };
export function mastery(attempts: Attempt[], lessonId: string) {
  const a = attempts.filter((x) => x.lessonId === lessonId), t = totals(a), recent = totals(a.slice(-10));
  const status: Status = !a.length ? "chua" : a.length >= 8 && recent.accuracy >= 80 && a.some((x) => x.correct && x.difficulty >= 3) ? "vung" : a.length >= 5 && recent.accuracy >= 60 ? "kha" : "dang";
  return { lessonId, status, ...t };
}
export function evaluation(u: User, subs: Submission[], today = dayKey()) {
  const a = attemptsOf(subs), all = totals(a);
  const lessons = LESSONS.map((l) => ({ lesson: l, ...mastery(a, l.id) }));
  const group = <K extends string | number>(keys: K[], of: (x: Attempt) => K) => keys.map((k) => ({ key: k, ...totals(a.filter((x) => of(x) === k)) }));
  const tried = lessons.filter((l) => l.answered >= 3);
  const strengths = [...tried].filter((l) => l.accuracy >= 70).sort((x, y) => y.accuracy - x.accuracy).slice(0, 3);
  const weaknesses = [...tried].filter((l) => l.accuracy < 70).sort((x, y) => x.accuracy - y.accuracy).slice(0, 3);
  const comment = a.length < 5 ? "Em làm thêm vài câu nữa để phần mềm nhận xét được đúng sức." : all.accuracy >= 80 ? "Em đang nắm bài rất chắc. Hãy thử nhiều câu Vận dụng và Vận dụng cao hơn." : all.accuracy >= 60 ? "Em nắm được phần lớn kiến thức. Ôn lại các bài còn yếu để lên mức Vững." : "Em nên học lại bài giảng, nghe giọng đọc, rồi làm câu Nhận biết và Thông hiểu trước.";
  return { all, lessons, levels: group([1, 2, 3, 4] as Difficulty[], (x) => x.difficulty), grades: group(GRADES, (x) => x.grade), strengths, weaknesses, comment,
    exams: subs.filter((s) => s.mode === "exam"), studySeconds: sum(Object.values(u.studySeconds)), days: Array.from({ length: 14 }, (_, i) => { const day = addDays(today, i - 13); return { day, seconds: u.studySeconds[day] ?? 0, ...totals(a.filter((x) => x.day === day)) }; }) };
}
export function streak(u: User, attempts: Attempt[], today = dayKey()): number {
  const days = new Set(attempts.map((a) => a.day)); let d = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
export const RANKS = [["Hạt giống", 0], ["Mầm non", 200], ["Cây con", 600], ["Cây trưởng thành", 1500], ["Cây cổ thụ", 3500], ["Khu rừng", 7000], ["Nhà sinh học", 12000]] as const;
export function rankOf(xp: number) { let i = 0; RANKS.forEach(([, m], k) => { if (xp >= m) i = k; }); const next = RANKS[i + 1]; return { name: RANKS[i][0], index: i, next: next?.[0], need: next ? next[1] - xp : 0, progress: next ? (xp - RANKS[i][1]) / (next[1] - RANKS[i][1]) : 1 }; }
export function leaderboard(db: Database, span: "week" | "month" | "all", grade?: Grade, today = dayKey()) {
  const from = span === "week" ? weekStart(today) : span === "month" ? today.slice(0, 8) + "01" : "0000";
  const rows = db.users.filter((u) => !grade || u.grade === grade).map((u) => { const every = attemptsOf(subsOf(db, u.id)); const a = every.filter((x) => x.day >= from && x.day <= today); return { user: u, streak: streak(u, every, today), total: totals(every).xp, ...totals(a) }; })
    .sort((a, b) => b.xp - a.xp || b.accuracy - a.accuracy || a.user.fullName.localeCompare(b.user.fullName, "vi"));
  let rank = 0; return rows.map((r, i) => { if (!i || r.xp !== rows[i - 1].xp || r.accuracy !== rows[i - 1].accuracy) rank = i + 1; return { ...r, rank }; });
}
export { diffDays };
