import { expect, it } from "vitest";
import { TEMPLATES, rebuildGenerated } from "../src/engine/generator";
import { readNumbers } from "../src/engine/grader";
// Tính lại đáp án từ chính lời văn của đề, bằng công thức viết độc lập với bộ sinh.
const N = (s: string) => [...s.matchAll(/\d+(?:\.\d{3})*(?:,\d+)?/g)].map((m) => Number(m[0].replace(/\./g, "").replace(",", ".")));
const RULE: Record<string, (n: number[], p: string) => number> = {
  phongdai: ([a, b]) => a * b, anhtebao: ([L, a, b]) => L * a * b, vatthat: ([a, b, L]) => L / (a * b), phanchia: ([, n]) => 2 ** n, phanchianhieu: ([a, n]) => a * 2 ** n, solanphanchia: ([a, t]) => Math.log2(t / a), vikhuan: ([t, , h]) => h, thoathoinuoc: ([w, p]) => w * (1 - p / 100), nuocuong: ([m, , k]) => m * k, sinhtruong: ([a, d, b]) => (b - a) / d,
  nangluong: ([c, p, l]) => 4 * c + 4 * p + 9 * l, phantramlipid: ([e, l]) => (l * 900) / e, luuluongtim: ([h, v]) => h * v, thongkhi: ([n, v]) => n * v, khihuuich: ([v, d, n]) => (v - d) * n, locmau: ([a, h]) => (a * h * 60) / 1000, matdo: ([s, n]) => n / s, batthalai: ([m, c, r]) => (m * c) / r,
  hieusuat: (n, p) => n[0] * 0.1 ** Number(/bậc (\d) nhận/.exec(p)![1]), lienketh: ([a, g]) => 2 * a + 3 * g, tinhG: ([n, a]) => n / 2 - a, phantramX: ([p]) => (100 - 2 * p) / 2, taiban: ([n]) => 2 ** n, socodon: ([n]) => n / 3 - 1, chonloc: ([n, a, , b]) => (n * (b - a)) / 100
};
const special: Record<string, (p: string) => number> = {
  vikhuan: (p) => { const m = /cứ (\d+) phút.*Từ (\d+) vi khuẩn, sau (\d+) giờ/.exec(p)!; return +m[2] * 2 ** ((+m[3] * 60) / +m[1]); },
  nuocuong: (p) => { const m = /cần (\d+) ml.*nặng (\d+) kg/.exec(p)!; return +m[1] * +m[2]; },
  laimot: (p) => { const n = +/được (\d+) cá thể/.exec(p)![1]; const dom = /quy định (.+?) trội/.exec(p)![1]; const ask = /bao nhiêu cá thể (.+)\?/.exec(p)![1]; const rec = p.includes("× aa") ? 0.5 : 0.25; return n * (ask === dom ? 1 - rec : rec); },
  giaotu: (p) => { const g = /kiểu gene (\w+)/.exec(p)![1]; return 2 ** g.match(/../g)!.filter((x) => x[0] !== x[1]).length; },
  tile9331: (p) => { const n = +/được (\d+) hạt/.exec(p)![1]; return n * (/bao nhiêu hạt vàng/.test(p) ? 3 / 4 : 1 / 4) * (/, trơn\?/.test(p) ? 3 / 4 : 1 / 4); },
  nguyenphan: (p) => { const m = /2n = (\d+).*liên tiếp (\d) lần/.exec(p)!; return +m[1] * 2 ** +m[2]; }, giamphan: (p) => +/2n = (\d+)/.exec(p)![1] / 2,
  lechboi: (p) => +/2n = (\d+)/.exec(p)![1] + (/thể ba/.test(p) ? 1 : -1), daboi: (p) => (+/2n = (\d+)/.exec(p)![1] / 2) * (/tam bội/.test(p) ? 3 : 4),
  benhlan: (p) => { const m = /\((\w\w) × (\w\w)\)/.exec(p)!; let k = 0; for (const a of m[1]) for (const b of m[2]) if (a + b === "aa") k++; return k * 25; }
};
const pair = (s: string, m: Record<string, string>) => [...s].map((c) => m[c]).join("");
it("đáp án mọi câu tính toán khớp với phép tính độc lập", () => {
  const checked = new Set<string>();
  for (const t of TEMPLATES) for (let s = 1; s <= 200; s++) {
    const q = rebuildGenerated(`sinh:${t.id}:${t.lesson}:${s}`)!; if (q.type !== "short_answer") continue;
    if (t.id === "bosung") expect(q.finalAnswer).toBe(pair(/trình tự (\w+)/.exec(q.prompt)![1], { A: "T", T: "A", G: "C", C: "G" }));
    else if (t.id === "phienma") expect(q.finalAnswer).toBe(pair(/trình tự (\w+)/.exec(q.prompt)![1], { A: "U", T: "A", G: "C", C: "G" }));
    else { const f = special[t.id] ? special[t.id](q.prompt) : RULE[t.id]?.(N(q.prompt), q.prompt); expect(f, `${t.id} chưa có phép kiểm tra`).toBeTypeOf("number"); expect(Math.abs(readNumbers(q.finalAnswer)[0] - f!), `${q.id} ${q.prompt} => ${q.finalAnswer}, tính lại ${f}`).toBeLessThan(1e-6); }
    checked.add(t.id);
  }
  expect(checked.size).toBe(TEMPLATES.filter((t) => rebuildGenerated(`sinh:${t.id}:${t.lesson}:1`)!.type === "short_answer").length);
});
