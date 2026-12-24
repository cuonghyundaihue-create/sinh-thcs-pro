import { describe, expect, it } from "vitest";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { gradeQuestion, hasKeyword, matchShort, readNumbers } from "../src/engine/grader";
import { EXAMS, PLACEMENT_LENGTH, STEPS, attemptsOf, buildExam, dailyPlan, evaluation, hints, leaderboard, levelFor, makeAttempt, mistakes, nextPlacement, placementResult, streak, sum, totals, whyWrong, type ExamKind, type PlacementState } from "../src/engine/learning";
import { LESSONS, QUESTIONS, getQuestion, lessonsOf } from "../src/engine/content";
import { addDays, dayKey, diffDays, weekStart } from "../src/engine/date";
import { makeRng } from "../src/engine/rng";
import { generate, rebuildGenerated } from "../src/engine/generator";
import { codon, ecosystem, photosynthesis, punnett, selectGeneration, transcribe, translate } from "../src/engine/labs";
import { createUser, emptyDb, mergeBackup, migrate, verifyPassword } from "../src/services/db";
import { readDb, writeDb } from "../electron/storage";
import type { Attempt, Grade, Question, Submission } from "../src/types";

const mcq = QUESTIONS.find((q) => q.type === "mcq")!, essay = QUESTIONS.find((q) => q.type === "essay")!, hand = QUESTIONS.find((q) => q.type === "handwriting")!;
const at = (q: typeof mcq, ok: boolean, day: string, hist: Attempt[] = []) => makeAttempt(q, { option: ok ? q.correct : (q.correct! + 1) % 4 }, "practice", 0, hist, undefined, new Date(`${day}T08:00:00`));
const sub = (userId: string, attempts: Attempt[], day: string): Submission => ({ id: crypto.randomUUID(), userId, mode: "practice", title: "", grade: 6, startedAt: "", submittedAt: `${day}T09:00:00`, day, seconds: 60, attempts });

describe("chấm điểm", () => {
  it("hiểu số kiểu Việt Nam, đơn vị, phân số, phần trăm", () => {
    for (const s of ["1500", "1.500", "1 500", "1500 ml", "= 1500"]) expect(matchShort(["1500"], s), s).toBe(true);
    for (const s of ["0,5", "0.5", "1/2", "50%"]) expect(matchShort(["0,5"], s), s).toBe(true);
    for (const s of ["", "150", "15000", "1500 hoặc 1600", "không biết"]) expect(matchShort(["1500"], s), s).toBe(false);
    expect(readNumbers("abc")).toEqual([]); expect(matchShort(["25"], "25%")).toBe(true); expect(matchShort(["0"], "")).toBe(false);
  });
  it("chữ: không phân biệt hoa thường, chấp nhận gõ không dấu, không nhận sai dấu", () => { expect(matchShort(["lục lạp"], " Lục  lạp. ")).toBe(true); expect(matchShort(["lục lạp"], "luc lap")).toBe(true); expect(matchShort(["mạch rây"], "mạch rẫy")).toBe(false); expect(matchShort(["mạch rây"], "mạch gỗ")).toBe(false); });
  it("kiểu gene phân biệt chữ hoa, trình tự bỏ qua gạch nối", () => { expect(matchShort(["Aa"], "AA")).toBe(false); expect(matchShort(["Aa"], "Aa")).toBe(true); expect(matchShort(["TACG"], "t-a-c-g")).toBe(true); expect(matchShort(["TACG"], "TACC")).toBe(false); });
  it("từ khóa khớp trọn từ và đúng dấu", () => { expect(hasKeyword("bạn an rất vui", "ăn")).toBe(false); expect(hasKeyword("ban khong rua tay", "rửa tay")).toBe(true); expect(hasKeyword("Phải rửa tay!", "rửa tay")).toBe(true); });
  it("bài viết tay không có hình thì 0 điểm, có hình thì tính ý đã đối chiếu", () => { const ids = hand.rubric!.map((c) => c.id); expect(gradeQuestion(hand, { checked: ids }).score).toBe(0); expect(gradeQuestion(hand, { ink: ["x"] }).score).toBe(0); expect(gradeQuestion(hand, { ink: ["x"], checked: ids }).score).toBe(hand.maxPoints); });
  it("học sinh đánh dấu lại ý tự luận thì điểm đổi theo", () => { expect(gradeQuestion(essay, { text: "x", checked: [essay.rubric![0].id] }).score).toBe(1); });
});
describe("gợi ý", () => { it("ba tầng có nội dung, hai tầng đầu không lộ đáp án", () => { for (const q of QUESTIONS) { const h = hints(q); expect(h).toHaveLength(3); h.forEach((x) => expect(x.text.length, q.id).toBeGreaterThan(5)); if (q.type === "mcq") expect(h[1].text).not.toContain(`“${q.finalAnswer}”`); if (q.type === "short_answer" && /^\d/.test(q.finalAnswer) && q.solutionSteps.length === 1) expect(h[1].text).not.toContain(q.finalAnswer); } }); });
describe("ôn câu sai", () => {
  it("ôn sau 1, 3, 7, 14, 30 ngày rồi mới coi là đã nhớ", () => { let day = "2026-02-27"; const a = [at(mcq, false, day)]; for (let i = 0; i < 5; i++) { const m = mistakes(a)[0]; expect(diffDays(day, m.due)).toBe(STEPS[i]); expect(m.done).toBe(false); day = m.due; a.push(at(mcq, true, day)); } expect(mistakes(a)[0].done).toBe(true); });
  it("làm đúng trước hạn không nhảy bậc, sai lại thì về đầu", () => { const a = [at(mcq, false, "2026-12-24"), at(mcq, true, "2026-12-24")]; expect(mistakes(a)[0].stage).toBe(0); a.push(at(mcq, true, "2026-12-25")); expect(mistakes(a)[0].stage).toBe(1); a.push(at(mcq, false, "2026-12-28")); expect(mistakes(a)[0]).toMatchObject({ stage: 0, wrong: 2, due: "2026-12-29" }); });
});
describe("ngày học", () => { it("qua tháng, năm nhuận, đầu tuần thứ Hai", () => { expect(addDays("2026-12-31", 1)).toBe("2027-01-01"); expect(addDays("2028-02-28", 1)).toBe("2028-02-29"); expect(weekStart("2026-12-27")).toBe("2026-12-21"); expect(weekStart("2026-12-21")).toBe("2026-12-21"); expect(dayKey(new Date(2026, 11, 24, 0, 5))).toBe("2026-12-24"); }); });
describe("đề kiểm tra và bài hằng ngày", () => {
  it("đủ số câu, đúng tỉ lệ mức, không trùng, cùng hạt giống ra cùng đề", () => {
    for (const g of [6, 7, 8, 9] as Grade[]) for (const k of Object.keys(EXAMS) as ExamKind[]) for (let s = 1; s <= 8; s++) { const L = lessonsOf(g).map((l) => l.id), ids = k === "15" ? [L[s % 10]] : k === "45" ? L.slice(0, 5) : L; const e = buildExam(k, ids, s * 31); expect(e.length, `${g} ${k} ${s}`).toBe(sum(EXAMS[k].mix.map((x) => x[1]))); expect(new Set(e.map((q) => q.id)).size).toBe(e.length); expect(e.every((q) => ids.includes(q.lessonId))).toBe(true); expect(e.map((q) => q.id)).toEqual(buildExam(k, ids, s * 31).map((q) => q.id)); if (k !== "15") { expect(e.some((q) => q.type === "handwriting")).toBe(true); expect(e.filter((q) => q.difficulty >= 3).length).toBeGreaterThanOrEqual(4); } }
    expect(buildExam("60", lessonsOf(6).map((l) => l.id), 1).map((q) => q.id)).not.toEqual(buildExam("60", lessonsOf(6).map((l) => l.id), 2).map((q) => q.id));
  });
  it("bài hôm nay ưu tiên câu sai đến hạn, luôn đủ 8 câu", async () => { const u = (await emptyDb()).users[0]; expect(dailyPlan(u, [], "2026-12-24", 5).items.length).toBeGreaterThanOrEqual(8); const p = dailyPlan(u, [at(mcq, false, "2026-12-20")], "2026-12-24", 5); expect(p.items[0].question.id).toBe(mcq.id); });
  it("mức vừa sức tăng khi đúng nhiều, giảm khi sai nhiều", () => { const l = mcq.lessonId; const mk = (ok: boolean, d: 1 | 2 | 3) => ({ ...at(mcq, ok, "2026-12-24"), difficulty: d }); expect(levelFor([], l)).toBe(1); expect(levelFor(Array(6).fill(mk(true, 2)), l)).toBe(3); expect(levelFor(Array(6).fill(mk(false, 2)), l)).toBe(1); });
  it("đầu vào: 12 câu, đúng thì khó lên, kết quả phân được mức", () => {
    const run = (ok: (i: number) => boolean) => { let s: PlacementState = { grade: 9, seed: 7, asked: [] }; for (;;) { const q = nextPlacement(s); if (!q) break; s = { ...s, asked: [...s.asked, { question: q, correct: ok(s.asked.length) }] }; } return s; };
    const hi = run(() => true), lo = run(() => false); expect(hi.asked).toHaveLength(PLACEMENT_LENGTH); expect(lo.asked).toHaveLength(PLACEMENT_LENGTH); expect(sum(hi.asked.map((a) => a.question.difficulty))).toBeGreaterThan(sum(lo.asked.map((a) => a.question.difficulty)) + 8); expect(placementResult(hi).level).toBe("Giỏi"); expect(placementResult(lo).level).toBe("Cần củng cố"); expect(placementResult(lo).weakLessonIds.length).toBe(10); expect(new Set(hi.asked.map((a) => a.question.id)).size).toBe(12);
  });
});
describe("số liệu: tổng bằng chi tiết", () => {
  it("cộng theo bài, mức, lớp, ngày đều ra cùng tổng; xếp hạng khớp", async () => {
    const db = await emptyDb(); const u = db.users[0]; const r = makeRng(3); const today = "2026-12-24"; const qs = QUESTIONS.filter((q) => q.type === "mcq"); let hist: Attempt[] = [];
    for (let d = 0; d < 10; d++) { const day = addDays(today, -d); const a = Array.from({ length: 15 }, () => at(r.pick(qs), r.next() < 0.7, day, hist)); hist = [...hist, ...a]; db.submissions.push(sub(u.id, a, day)); }
    const e = evaluation(u, db.submissions, today), t = totals(attemptsOf(db.submissions)); expect(t.answered).toBe(150); expect(t.correct + t.wrong).toBe(150);
    for (const part of [e.lessons, e.levels, e.grades, e.days]) { expect(sum(part.map((x) => x.answered))).toBe(t.answered); expect(sum(part.map((x) => x.correct))).toBe(t.correct); expect(sum(part.map((x) => x.score))).toBe(t.score); expect(sum(part.map((x) => x.xp))).toBe(t.xp); }
    expect(leaderboard(db, "all", undefined, today)[0].xp).toBe(t.xp); expect(leaderboard(db, "week", undefined, today)[0].answered).toBe(60); expect(streak(u, attemptsOf(db.submissions), today)).toBe(10);
  });
  it("làm lại câu đã đúng chỉ được ít điểm kinh nghiệm", () => { const a = at(mcq, true, "2026-12-24"); expect(at(mcq, true, "2026-12-24", [a]).xp).toBeLessThan(a.xp); });
});
describe("dữ liệu", () => {
  const good = (n: number) => JSON.stringify({ version: 1, users: [{ id: "u" + n }], submissions: [] }); const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), "sinh-"));
  it("tệp hỏng: lấy bản sao lưu, giữ lại tệp hỏng", () => { const d = dir(); writeDb(d, good(1), "2026-12-23"); writeDb(d, good(2), "2026-12-24"); fs.writeFileSync(path.join(d, "sinh-thcs-db.json"), '{"users":[{"id"'); const r = readDb(d, 1); expect(r.raw).toBe(good(1)); expect(r.recoveredFrom).toBe("sinh-thcs-db.json.bak"); expect(fs.existsSync(r.corruptCopy!)).toBe(true); writeDb(d, r.raw!, "2026-12-24"); expect(readDb(d).raw).toBe(good(1)); });
  it("mất cả tệp chính và .bak thì lấy bản theo ngày, chỉ giữ 7 ngày", () => { const d = dir(); for (let i = 1; i <= 12; i++) writeDb(d, good(i), `2026-12-${String(i).padStart(2, "0")}`); expect(fs.readdirSync(path.join(d, "backups"))).toHaveLength(7); fs.writeFileSync(path.join(d, "sinh-thcs-db.json"), ""); fs.writeFileSync(path.join(d, "sinh-thcs-db.json.bak"), "x"); expect(readDb(d).raw).toBe(good(11)); });
  it("không ghi dữ liệu sai dạng", () => { const d = dir(); writeDb(d, good(1), "2026-12-24"); expect(() => writeDb(d, "{}", "2026-12-24")).toThrow(); expect(() => writeDb(d, "hỏng", "2026-12-24")).toThrow(); expect(readDb(d).raw).toBe(good(1)); });
  it("đọc bản cũ thiếu trường, giữ trường lạ của bản mới hơn", () => { const v = migrate({ version: 5, users: [{ id: "a", monHoc: "sinh" }], submissions: [], truongMoi: 7 }) as unknown as Record<string, unknown>; expect(v.version).toBe(5); expect(v.truongMoi).toBe(7); expect((v.users as Record<string, unknown>[])[0]).toMatchObject({ monHoc: "sinh", lessonsDone: [] }); expect(() => migrate({ a: 1 })).toThrow(); });
  it("nhập sao lưu không nhân đôi bài, không đè tài khoản", async () => { const a = await emptyDb(); a.submissions.push(sub(a.users[0].id, [at(mcq, true, "2026-12-24")], "2026-12-24")); const twice = mergeBackup(mergeBackup(a, a), a); expect(twice.submissions).toHaveLength(1); expect(twice.users).toHaveLength(1); const other = await emptyDb(); const m = mergeBackup(a, other); expect(m.users.map((u) => u.username)).toEqual(["hocsinh", "hocsinh2"]); });
  it("mật khẩu băm có muối, tài khoản thử hocsinh/123456", async () => { const db = await emptyDb(); expect(db.users[0].hash).toHaveLength(64); expect(await verifyPassword(db.users[0], "123456")).toBe(true); expect(await verifyPassword(db.users[0], "1234567")).toBe(false); await expect(createUser(db, { username: "hocsinh", password: "123456", fullName: "A", grade: 6 })).rejects.toThrow(/đã có/); await expect(createUser(db, { username: "ab c", password: "123456", fullName: "A", grade: 6 })).rejects.toThrow(); });
});
describe("thí nghiệm ảo", () => {
  it("mã di truyền chuẩn", () => { expect([codon("AUG"), codon("UUU"), codon("UGG"), codon("UAA"), codon("UAG"), codon("UGA"), codon("GGG"), codon("CCU"), codon("AAA"), codon("GAU"), codon("CAC"), codon("AGU")]).toEqual(["Met", "Phe", "Trp", "KT", "KT", "KT", "Gly", "Pro", "Lys", "Asp", "His", "Ser"]); const t = translate(transcribe("TACGGAAAACCGTTCATT")); expect(t.acids).toEqual(["Met", "Pro", "Phe", "Gly", "Lys"]); expect(t.stopped).toBe(true); });
  it("bảng lai đúng tỉ lệ 3:1 và 9:3:3:1", () => { expect(punnett("Aa", "Aa").cells.flat().sort()).toEqual(["AA", "Aa", "Aa", "aa"]); const c = punnett("AaBb", "AaBb").cells.flat(); const n = (a: RegExp, b: RegExp) => c.filter((g) => a.test(g) && b.test(g)).length; expect([n(/A/, /B/), n(/A/, /bb/), n(/aa/, /B/), n(/aa/, /bb/)]).toEqual([9, 3, 3, 1]); });
  it("quang hợp, chọn lọc, hệ sinh thái có xu hướng đúng", () => { expect(photosynthesis(0, 0.1, 30).rate).toBe(0); expect(photosynthesis(80, 0.1, 30).rate).toBeGreaterThan(photosynthesis(20, 0.1, 30).rate); expect(photosynthesis(80, 0.1, 45).rate).toBeLessThan(photosynthesis(80, 0.1, 30).rate); const r = makeRng(1); let d = 6; for (let i = 0; i < 25; i++) d = selectGeneration(d, 60, true, r).nextDark; expect(d).toBeGreaterThan(45); const a = ecosystem(500, 40, 8), b = ecosystem(500, 40, 0); expect(a.at(-1)!.r).toBeGreaterThan(0); expect(a.at(-1)!.f).toBeGreaterThan(0); expect(b.at(-1)!.r).toBeGreaterThan(a.at(-1)!.r); expect(b.at(-1)!.g).toBeLessThan(a.at(-1)!.g); expect(ecosystem(500, 0, 8).at(-1)!.f).toBe(0); });
});
void LESSONS; void getQuestion;

describe("chỉ ra chỗ sai", () => {
  it("nhận ra kết quả giữa chừng, sai đơn vị, lẫn khái niệm và không báo sai khi đúng", () => {
    const q = getQuestion("s6-01-q09")!; expect(whyWrong(q, { text: "0,05" })).toContain("1000 lần"); expect(whyWrong(q, { text: "50" })).toBeUndefined();
    const k = getQuestion("s9-03-q09")!; expect(whyWrong(k, { text: "1200" })).toContain("giữa chừng");
    for (const l of LESSONS) for (let i = 0; i < 20; i++) { const g = rebuildGenerated(`sinh:${["thuatngu", "dinhnghia", "haynham"][i % 3]}:${l.id}:${i}`)!; g.options!.forEach((_, o) => (o === g.correct ? expect(whyWrong(g, { option: o })).toBeUndefined() : expect(whyWrong(g, { option: o })).toBeTruthy())); }
  });
  it("mọi phương án sai của mọi câu trắc nghiệm, soạn tay và tự sinh, đều có lời giải thích riêng", () => {
    const miss: string[] = []; const check = (q: Question) => { if (q.type !== "mcq") return; const w = q.options!.map((_, i) => whyWrong(q, { option: i })); if (w[q.correct!] !== undefined) miss.push(q.id + " đúng mà báo sai"); const bad = w.filter((_, i) => i !== q.correct); if (bad.some((x) => !x || x.length < 20 || /undefined|NaN/.test(x))) miss.push(q.id); };
    QUESTIONS.forEach(check); for (const l of LESSONS) for (const d of [1, 2, 3, 4] as const) for (let i = 1; i < 60; i++) { const g = generate(l.id, d, i * 97); if (g) check(g); }
    expect(miss).toEqual([]);
  });
  it("câu điền sai luôn được chỉ chỗ xem lại, sai chính tả được báo riêng", () => {
    for (const q of QUESTIONS.filter((q) => q.type === "short_answer")) { expect(whyWrong(q, { text: q.finalAnswer }), q.id).toBeUndefined(); for (const t of ["7,77", "con voi"]) expect(whyWrong(q, { text: t }), q.id).toBeTruthy(); }
    const w = QUESTIONS.find((q) => q.type === "short_answer" && /^\p{L}{6,}$/u.test(q.finalAnswer) && q.accepted!.length === 1)!; expect(whyWrong(w, { text: w.finalAnswer + "p" })).toContain("chính tả");
  });
  it("tự luận: nói ngược hoặc chỉ ném từ khóa rời thì không có điểm", () => {
    const q: Question = { ...essay, prompt: "Vì sao máu có màu đỏ?", solutionSteps: ["Máu chứa nhiều hồng cầu, hồng cầu có hemoglobin màu đỏ."], maxPoints: 2, rubric: [{ id: "c1", label: "Có hồng cầu", points: 1, keywords: ["hồng cầu"] }, { id: "c2", label: "Có hemoglobin", points: 1, keywords: ["hemoglobin"] }] };
    const s = (text: string) => gradeQuestion(q, { text }).score;
    expect(s("Vì máu có nhiều hồng cầu chứa hemoglobin.")).toBe(2); expect(s("Vì máu không có hồng cầu.")).toBe(0); expect(s("mau khong co hong cau")).toBe(0);
    expect(s("hồng cầu, hemoglobin")).toBe(0); expect(s("Không chỉ có hồng cầu mà bên trong còn chứa hemoglobin")).toBe(2); expect(s("Nếu không có hồng cầu thì máu mất màu đỏ")).toBe(1);
  });
});
