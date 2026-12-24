import type { AnswerInput, GradeResult, Question } from "../types";

const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
export const cleanText = (s: string) => s.normalize("NFC").toLowerCase().replace(/[.,;!?"'“”()]/g, " ").replace(/\s+/g, " ").trim();
const compact = (s: string) => s.replace(/[\s\-–'’5′3]/g, "");
const hasMarks = (s: string) => strip(s) !== s;

/** Đọc số kiểu Việt Nam: 1.500 là một nghìn rưỡi, 0,5 là một nửa. Trả về mọi cách hiểu hợp lệ. */
export function readNumbers(raw: string): number[] {
  const s = raw.normalize("NFC").trim().replace(/−/g, "-").replace(/^[^\d]*=\s*/, "");
  const m = /^(-?\d[\d.,\s]*)(?:\s*\/\s*(\d[\d.,]*))?\s*(%|[^\d]*)$/.exec(s);
  if (!m) return [];
  const one = (t: string): number[] => {
    const u = t.trim().replace(/[.,]$/, "").replace(/(\d)\s+(?=\d{3}\b)/g, "$1");
    if (/\s/.test(u)) return [];
    const out: number[] = [];
    if (/^-?\d+$/.test(u)) return [Number(u)];
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(u)) out.push(Number(u.replace(/\./g, "").replace(",", ".")));
    if (/^-?\d+,\d+$/.test(u)) out.push(Number(u.replace(",", ".")));
    if (/^-?\d+\.\d+$/.test(u) && !out.length) out.push(Number(u));
    return out;
  };
  const a = one(m[1]);
  if (!m[2]) return a;
  const b = one(m[2]);
  return a.flatMap((x) => b.filter((y) => y !== 0).map((y) => x / y));
}

const isGenotype = (s: string) => /^[ABDXYabdy]{1,8}$/.test(s.trim()) && /[A-Z]/.test(s);

export function matchShort(accepted: string[], answer: string): boolean {
  const a = answer.normalize("NFC").trim();
  if (!a) return false;
  return accepted.some((k) => {
    if (isGenotype(k)) return a.replace(/\s/g, "") === k.replace(/\s/g, "");
    const kn = readNumbers(k);
    if (kn.length) {
      const an = readNumbers(a);
      const pct = /%/.test(k), apct = /%/.test(a);
      return an.some((x) => kn.some((y) => Math.abs(x - y) < 1e-6 || (pct !== apct && Math.abs(pct ? x * 100 - y : x - y * 100) < 1e-6)));
    }
    const x = cleanText(a), y = cleanText(k);
    if (x === y) return true;
    if (/^[acgtu\s\-–'’5′3]+$/i.test(k)) return compact(x) === compact(y);
    if (/^\d+(\s*:\s*\d+)+$/.test(k)) return x.replace(/\s/g, "") === y.replace(/\s/g, "");
    return !hasMarks(x) && x === strip(y);
  });
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function hasKeyword(text: string, kw: string): boolean {
  if (/^[A-DXY]*[a-dXY]*$/.test(kw) && /^([A-DXY][A-Da-dXY]|dd|aa|bb)$/.test(kw)) return new RegExp(`(^|[^\\p{L}\\p{N}])${kw}($|[^\\p{L}\\p{N}])`, "u").test(text);
  let t = cleanText(text), k = cleanText(kw);
  if (!hasMarks(t)) { t = strip(t); k = strip(k); }
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escape(k)}($|[^\\p{L}\\p{N}])`, "u").test(t);
}

/** Từ đã có sẵn trong đề thì không tính, để chép lại đề không được điểm. */
export function keywordsFor(q: Question, kws: string[] = []): string[] { const own = kws.filter((k) => !hasKeyword(q.prompt, k)); return own.length ? own : kws; }

const NEG = /(^|\s)(không|chẳng|chưa|khong|chang|chua)(\s|$)/;
/** Ý bị phủ định ngay trước từ khóa ("không có hồng cầu") ở mọi chỗ nhắc tới. "Nếu không", "không chỉ" không phải là phủ định ý. */
function denied(text: string, kw: string): boolean {
  const spots = text.normalize("NFC").split(/[.,;:!?\n]+/).filter((c) => hasKeyword(c, kw));
  return spots.length > 0 && spots.every((c) => {
    let t = cleanText(c), k = cleanText(kw); if (!hasMarks(t)) { t = strip(t); k = strip(k); }
    const before = t.slice(0, t.search(new RegExp(`(^|[^\\p{L}\\p{N}])${escape(k)}($|[^\\p{L}\\p{N}])`, "u"))).replace(/(nếu|neu)\s+(không|khong)|(không|khong)\s+(chỉ|những|chi|nhung)(?=\s|$)/g, " ");
    return NEG.test(before.trim().split(/\s+/).slice(-3).join(" "));
  });
}
/** Từ khóa được tính khi có mặt và không nói ngược với bài mẫu. */
const saysIt = (q: Question, text: string, kw: string) => hasKeyword(text, kw) && (!denied(text, kw) || denied(q.solutionSteps.join(" "), kw));
/** Chỉ ném ra từ khóa rời, không thành câu. Đề hỏi kể tên thì liệt kê là hợp lệ. */
function bareWords(q: Question, text: string, ids: string[]): boolean {
  if (ids.length < 2 || /(kể tên|nêu tên|liệt kê|kể ra)/i.test(q.prompt)) return false;
  const known = new Set((q.rubric ?? []).flatMap((c) => c.keywords ?? []).flatMap((k) => strip(cleanText(k)).split(" ")));
  return strip(cleanText(text)).split(" ").filter((w) => w && !known.has(w)).length < ids.length;
}

/** Máy chấm trắc nghiệm, điền đáp án, tự luận theo từng ý; bài viết tay chỉ tính ý học sinh tự đối chiếu. */
export function gradeQuestion(q: Question, a: AnswerInput): GradeResult {
  const max = q.maxPoints;
  if (q.type === "mcq" || q.type === "short_answer") {
    const ok = q.type === "mcq" ? a.option === q.correct : matchShort(q.accepted ?? [], a.text ?? "");
    return { score: ok ? max : 0, max, correct: ok, matched: [], feedback: ok ? "Đúng rồi!" : `Chưa đúng. Đáp án: ${q.finalAnswer}` };
  }
  const rubric = q.rubric ?? [];
  const self = a.checked;
  const text = a.text ?? "";
  const matched = q.type === "handwriting" && !a.ink?.length ? []
    : self ? rubric.filter((c) => self.includes(c.id)).map((c) => c.id)
    : q.type === "essay" ? rubric.filter((c) => keywordsFor(q, c.keywords).some((k) => saysIt(q, text, k))).map((c) => c.id) : [];
  const bare = q.type === "essay" && !self && bareWords(q, text, matched); if (bare) matched.length = 0;
  const score = rubric.filter((c) => matched.includes(c.id)).reduce((s, c) => s + c.points, 0);
  const correct = max > 0 && score / max >= 0.75;
  return { score, max, correct, matched, feedback: bare ? "Em mới ghi các từ rời. Hãy viết thành câu nói rõ chúng liên quan với nhau thế nào." : `Đạt ${matched.length}/${rubric.length} ý.${score < max ? " Xem ý còn thiếu bên dưới." : ""}` };
}
export const isAnswered = (q: Question, a?: AnswerInput) => !!a && (q.type === "mcq" ? a.option !== undefined : q.type === "handwriting" ? !!a.ink?.length : !!a.text?.trim());
