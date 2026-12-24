import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { ATLAS, LESSONS, QUESTIONS, getQuestion } from "../src/engine/content";
import { TEMPLATES, generate, generatorsFor, rebuildGenerated } from "../src/engine/generator";
import { gradeQuestion } from "../src/engine/grader";
import type { Difficulty } from "../src/types";

const ESSAYS = QUESTIONS.filter((q) => q.type === "essay");
const perfect = (q: ReturnType<typeof getQuestion>) => q!.type === "mcq" ? { option: q!.correct } : q!.type === "short_answer" ? { text: q!.finalAnswer } : {};
describe("nội dung", () => {
  it("đủ 40 bài, mỗi lớp 10 bài, mã không trùng", () => {
    for (const g of [6, 7, 8, 9]) expect(LESSONS.filter((l) => l.grade === g)).toHaveLength(10);
    const ids = [...LESSONS, ...QUESTIONS].map((x) => x.id); expect(new Set(ids).size).toBe(ids.length);
    for (const l of LESSONS) { expect(l.sections.length).toBeGreaterThanOrEqual(3); expect(l.terms.length).toBeGreaterThanOrEqual(3); expect(l.mistakes.length).toBeGreaterThanOrEqual(1); expect(l.examples.length).toBeGreaterThanOrEqual(1); expect(l.opening).not.toBe(""); for (const s of l.sections) expect(s.body.length, l.id + s.title).toBeGreaterThan(0); }
  });
  it("mỗi bài có câu ở mức 1, 2, 3; mức 4 có soạn sẵn hoặc tự sinh ở mọi lớp", () => {
    for (const l of LESSONS) for (const d of [1, 2, 3]) expect(QUESTIONS.some((q) => q.lessonId === l.id && q.difficulty === d), `${l.id} mức ${d}`).toBe(true);
    for (const g of [6, 7, 8, 9]) expect(QUESTIONS.filter((q) => q.grade === g && q.difficulty === 4).length).toBeGreaterThan(3);
  });
  it("đáp án đúng luôn được chấm đúng, phương án sai luôn bị chấm sai", () => {
    for (const q of QUESTIONS) {
      if (q.type === "mcq") { expect(new Set(q.options).size).toBe(4); q.options!.forEach((_, i) => expect(gradeQuestion(q, { option: i }).correct, q.id).toBe(i === q.correct)); }
      if (q.type === "short_answer") for (const a of q.accepted!) expect(gradeQuestion(q, { text: a }).correct, q.id + a).toBe(true);
    }
  });
  it("bài mẫu của câu tự luận đạt đủ mọi ý, câu lạc đề không có điểm", () => {
    const bad: string[] = [];
    for (const q of QUESTIONS.filter((q) => q.type === "essay")) { const r = gradeQuestion(q, { text: q.solutionSteps.join(" ") }); if (r.score !== r.max) bad.push(`${q.id}: thiếu ${q.rubric!.filter((c) => !r.matched.includes(c.id)).map((c) => c.label + " [" + c.keywords + "]")}`); expect(gradeQuestion(q, { text: "Em không biết câu này" }).score, q.id).toBe(0); }
    expect(bad).toEqual([]);
  });
  it("đáp án trắc nghiệm không dồn vào một chữ cái", () => { const n = [0, 0, 0, 0]; QUESTIONS.forEach((q) => q.type === "mcq" && n[q.correct!]++); const t = n.reduce((a, b) => a + b); n.forEach((x) => expect(x / t).toBeGreaterThan(0.17)); });
  it("mọi hình và đoạn đọc đều có tệp thật", () => {
    for (const k of [...LESSONS.flatMap((l) => l.sections.map((s) => s.image)), ...ATLAS.map((a) => a.key)]) expect(fs.statSync(`public/images/${k}.webp`).size).toBeGreaterThan(500);
    for (const k of Object.keys(JSON.parse(fs.readFileSync("content/audio.json", "utf8")))) expect(fs.statSync(`public/audio/${k}.mp3`).size, k).toBeGreaterThan(3000);
  });
  it("tên tệp không trùng nhau khi bỏ hoa thường (Windows)", () => { for (const d of ["public/images", "public/audio"]) { const f = fs.readdirSync(d).map((x) => x.toLowerCase()); expect(new Set(f).size).toBe(f.length); } });
  it("chép lại đề không được điểm, kiểu gene phân biệt chữ hoa thường", () => {
    for (const q of ESSAYS) expect(gradeQuestion(q, { text: q.prompt }).score, q.id).toBe(0);
    const g = ESSAYS.find((q) => q.id === "s9-01-q07")!;
    expect(gradeQuestion(g, { text: "con có kiểu gene dd" }).score).toBe(1);
    expect(gradeQuestion(g, { text: "con dd, bố mẹ đều Dd" }).score).toBe(2);
  });
  it("có đủ các ý chương trình 2018 hay bị bỏ sót", () => {
    const need: Record<number, string[]> = {
      6: ["cảnh báo", "nhân sơ", "nhân thực", "khóa lưỡng phân", "tên khoa học", "virus", "vaccine", "kháng sinh", "nguyên sinh vật", "nấm", "rêu", "dương xỉ", "hạt trần", "hạt kín", "ruột khoang", "giun", "thân mềm", "chân khớp", "lưỡng cư", "bò sát", "đa dạng sinh học"],
      7: ["phân cực", "iodine", "hô hấp tế bào", "bảo quản", "khí khổng", "mạch gỗ", "mạch rây", "thoát hơi nước", "vòng tuần hoàn", "hướng sáng", "tập tính", "mô phân sinh", "vòng đời", "giâm", "nuôi cấy mô", "trinh sản", "thụ phấn", "thống nhất"],
      8: ["loãng xương", "đòn bẩy", "sâu răng", "an toàn thực phẩm", "nhóm máu", "kháng thể", "đột quỵ", "hô hấp nhân tạo", "chạy thận", "uric acid", "loạn thị", "đau mắt", "đái tháo đường", "bướu cổ", "cảm lạnh", "ghép da", "tránh thai", "hiv", "giới hạn sinh thái", "mật độ", "loài ưu thế", "tháp sinh thái", "sinh quyển", "biến đổi khí hậu", "động vật hoang dã"],
      9: ["lai phân tích", "phân li độc lập", "nguyên tắc bổ sung", "tái bản", "phiên mã", "dịch mã", "đột biến gene", "nguyên phân", "giảm phân", "tỉ lệ giới tính", "liên kết gene", "đảo đoạn", "đa bội", "klinefelter", "câm điếc", "khe hở môi", "hôn nhân", "đạo đức", "lamarck", "darwin", "di nhập gene", "tiến hóa nhỏ", "tiến hóa lớn"]
    };
    for (const [g, ks] of Object.entries(need)) { const t = LESSONS.filter((l) => l.grade === Number(g)).map((l) => l.title + l.sections.map((x) => x.title + x.body.join(" ")).join(" ") + l.terms.map((x) => x.term + x.def).join(" ")).join(" ").toLowerCase(); expect(ks.filter((k) => !t.includes(k)), "lớp " + g).toEqual([]); }
  });
  it("không còn dấu gạch dài hay chữ lạ trong nội dung", () => { expect(JSON.stringify([LESSONS, QUESTIONS])).not.toMatch(/—|undefined|TODO|\?\?/); });
});
describe("câu tự sinh", () => {
  it("300 hạt giống mỗi mẫu: dựng lại y nguyên, 4 phương án khác nhau, đáp án chấm đúng, số gọn", () => {
    for (const t of TEMPLATES) for (let s = 1; s <= 300; s++) {
      const id = `sinh:${t.id}:${t.lesson}:${s}`, q = rebuildGenerated(id)!; expect(rebuildGenerated(id)).toEqual(q); expect(gradeQuestion(q, perfect(q)).correct, id + q.finalAnswer).toBe(true); expect(JSON.stringify(q)).not.toMatch(/NaN|undefined|null|Infinity/);
      if (q.options) { expect(new Set(q.options).size, id).toBe(4); expect(q.options.filter((o) => o === q.finalAnswer)).toHaveLength(1); } else expect(q.finalAnswer.replace(/^\d+$|[.,]/g, "").length, id).toBeLessThan(12);
    }
  });
  it("mọi bài đều sinh được câu mức 1, 2 với 4 phương án", () => { for (const l of LESSONS) for (const d of [1, 2] as Difficulty[]) for (let s = 1; s < 25; s++) { const q = generate(l.id, d, s * 97)!; expect(q.difficulty).toBe(d); if (q.options) expect(new Set(q.options).size, q.id).toBe(4); } });
  it("mã lạ không làm hỏng phần mềm", () => { expect(getQuestion("sinh:khongco:s6-01:1")).toBeUndefined(); expect(getQuestion("abc")).toBeUndefined(); expect(getQuestion("sinh:phongdai:s9-99:1")).toBeUndefined(); expect(generatorsFor("s6-01", 2)).toContain("phongdai"); });
});
