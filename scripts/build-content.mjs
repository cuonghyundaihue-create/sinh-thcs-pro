// Dịch nội dung soạn tay (content/*.txt) thành src/data/content.json và danh sách câu cần đọc.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const err = []; const lessons = [], questions = [], audio = {};
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const fold = (s) => s.normalize("NFC").trim();
for (const g of [6, 7, 8, 9]) {
  let L = null, ex = null, q = null, qn = 0, order = 0;
  const lines = fs.readFileSync(path.join(R, `content/lop${g}.txt`), "utf8").normalize("NFC").split("\n");
  lines.forEach((raw, i) => {
    const l = raw.trim(); if (!l) return; const at = `lop${g}:${i + 1}`;
    let m;
    if (l.startsWith("# ")) {
      const [id, title, subtitle, strand, minutes] = l.slice(2).split("|");
      L = { id, grade: g, order: ++order, title, subtitle, strand, minutes: +minutes, opening: "", sections: [], terms: [], mistakes: [], examples: [] };
      if (!minutes) err.push(at + " đầu bài thiếu mục"); lessons.push(L); q = ex = null; qn = 0;
    } else if (l.startsWith("> ")) L.opening += (L.opening ? " " : "") + l.slice(2);
    else if (l.startsWith("## ")) { const [h, image] = l.slice(3).split("|"); L.sections.push({ title: h, image, body: [] }); q = ex = null; }
    else if (l.startsWith("* ")) { const k = l.indexOf(" = "); if (k < 0) err.push(at); L.terms.push({ term: fold(l.slice(2, k)), def: fold(l.slice(k + 3)) }); }
    else if (l.startsWith("! ")) { const [wrong, right] = l.slice(2).split(" || "); if (!right) err.push(at); L.mistakes.push({ wrong, right }); }
    else if (l.startsWith("? ")) { const [title, problem] = l.slice(2).split(" || "); ex = { title, problem, steps: [], answer: "" }; L.examples.push(ex); q = null; }
    else if (ex && l.startsWith("- ")) ex.steps.push(l.slice(2));
    else if (ex && l.startsWith("=> ")) { ex.answer = l.slice(3); ex = null; }
    else if ((m = /^Q([1-4]) ([mseh]) (.+)$/.exec(l))) {
      q = { id: `${L.id}-q${String(++qn).padStart(2, "0")}`, grade: g, lessonId: L.id, difficulty: +m[1], type: { m: "mcq", s: "short_answer", e: "essay", h: "handwriting" }[m[2]], prompt: m[3], solutionSteps: [], finalAnswer: "", maxPoints: +m[1] <= 2 ? 1 : 2 };
      questions.push(q); ex = null;
    } else if (q && l.startsWith("~ ")) {
      const o = l.slice(2).split("|").map(fold); if (o.length !== 4 || new Set(o).size !== 4) err.push(at + " cần 4 phương án khác nhau");
      const pos = hash(q.id) % 4; const right = o.shift(); let h = hash(q.id + "x"); if (h % 2) o.reverse(); o.push(...o.splice(0, h % 3)); o.splice(pos, 0, right);
      q.options = o; q.correct = pos; q.finalAnswer = right;
    } else if (q && l.startsWith("= ")) { q.accepted = l.slice(2).split(";").map(fold); q.finalAnswer = q.accepted[0]; }
    else if (q && l.startsWith("+ ")) { const [label, kw] = l.slice(2).split(" :: "); (q.rubric ??= []).push({ id: `c${(q.rubric?.length ?? 0) + 1}`, label, points: 1, ...(kw ? { keywords: kw.split(",").map(fold) } : {}) }); q.maxPoints = q.rubric.length; }
    else if (q && l.startsWith(": ")) { q.solutionSteps = l.slice(2).split(" // ").map(fold); if (!q.finalAnswer) q.finalAnswer = q.solutionSteps.join(" "); }
    else if (L && !q && !ex && L.sections.length && !/^[*!?~=+:-]/.test(l)) L.sections.at(-1).body.push(l);
    else err.push(`${at} không hiểu: ${l.slice(0, 60)}`);
  });
}
// Lời giải thích riêng cho phương án sai: khớp theo chữ của phương án, không theo vị trí.
{ let q; fs.readFileSync(path.join(R, "content/giai-thich.txt"), "utf8").normalize("NFC").split("\n").forEach((raw, i) => {
  const l = raw.trim(), at = `giai-thich:${i + 1}`; if (!l) return;
  if (!l.startsWith("- ")) { q = questions.find((x) => x.id === l); if (!q?.options) err.push(`${at} không có câu ${l}`); return; }
  const k = l.indexOf(" => "), o = fold(l.slice(2, k)), n = q?.options?.indexOf(o) ?? -1;
  if (k < 0 || n < 0 || n === q.correct) return err.push(`${at} không khớp phương án sai: ${o}`);
  (q.why ??= q.options.map(() => ""))[n] = fold(l.slice(k + 4)) + ".";
}); }
const atlas = []; let cat = "";
for (const l of fs.readFileSync(path.join(R, "content/atlas.txt"), "utf8").normalize("NFC").split("\n")) {
  if (l.startsWith("@")) cat = l.slice(1).trim(); else if (l.trim()) { const [key, name, desc] = l.trim().split("|"); if (!desc) err.push("atlas " + key); atlas.push({ key, name, desc, category: cat }); }
}
const LT = ["A", "B", "C", "D"];
for (const L of lessons) {
  audio[`${L.id}-mo-dau`] = `${L.title}. ${L.opening}`;
  L.sections.forEach((s, i) => (audio[`${L.id}-muc-${i + 1}`] = `${s.title}. ${s.body.join(" ")}`));
  audio[`${L.id}-thuat-ngu`] = "Các thuật ngữ cần nhớ. " + L.terms.map((t) => `${t.term}: ${t.def}.`).join(" ");
  audio[`${L.id}-hay-nham`] = "Những chỗ hay nhầm. " + L.mistakes.map((t) => `Nhiều bạn nghĩ: ${t.wrong}. Thực ra: ${t.right}.`).join(" ");
  audio[`${L.id}-vi-du`] = L.examples.map((e) => `Ví dụ: ${e.title}. ${e.problem} ${e.steps.join(" ")} Kết quả: ${e.answer}.`).join(" ");
}
for (const q of questions) {
  audio[`${q.id}-de`] = q.prompt + (q.options ? " " + q.options.map((o, i) => `${LT[i]}: ${o}.`).join(" ") : "");
  audio[`${q.id}-giai`] = (q.options ? `Đáp án ${LT[q.correct]}: ${q.finalAnswer}. ` : "Lời giải. ") + q.solutionSteps.join(" ");
}
for (const a of atlas) audio[`hinh-${a.key}`] = `${a.name}. ${a.desc}.`;
for (const q of questions) if (!q.solutionSteps.length || (q.type === "mcq" && !q.options) || (q.type === "short_answer" && !q.accepted) || ((q.type === "essay" || q.type === "handwriting") && !q.rubric)) err.push("thiếu phần: " + q.id);
const img = path.join(R, "public/images");
if (fs.existsSync(img)) for (const k of [...lessons.flatMap((l) => l.sections.map((s) => s.image)), ...atlas.map((a) => a.key)]) if (!fs.existsSync(path.join(img, k + ".webp"))) err.push("thiếu hình " + k);
if (err.length) { console.error(err.join("\n")); process.exit(1); }
fs.mkdirSync(path.join(R, "src/data"), { recursive: true });
fs.writeFileSync(path.join(R, "src/data/content.json"), JSON.stringify({ version: 1, subject: "sinh-hoc", lessons, questions, atlas }));
fs.writeFileSync(path.join(R, "content/audio.json"), JSON.stringify(audio, null, 0));
console.log(`${lessons.length} bài, ${questions.length} câu, ${atlas.length} hình, ${Object.keys(audio).length} đoạn đọc, ${Object.values(audio).join("").length} ký tự`);
