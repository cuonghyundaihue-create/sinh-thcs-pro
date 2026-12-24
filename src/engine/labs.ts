import type { Rng } from "./rng";
/* Mô hình của các thí nghiệm ảo, tách khỏi giao diện để kiểm thử được. */
export function photosynthesis(light: number, co2: number, temp: number) {
  const L = 1 - Math.exp(-light / 30), C = co2 / (co2 + 0.05), T = temp <= 0 || temp >= 48 ? 0 : temp <= 30 ? Math.max(0, temp / 30) ** 1.3 : Math.max(0, (48 - temp) / 18);
  const parts: [string, number][] = [["ánh sáng", L], ["carbon dioxide", C / 0.8], ["nhiệt độ", T]];
  return { rate: Math.round(60 * L * (C / 0.8) * T), limit: [...parts].sort((a, b) => a[1] - b[1])[0][0] };
}
export function gametes(g: string): string[] { const pairs = g.match(/../g) ?? []; return pairs.reduce<string[]>((acc, p) => acc.flatMap((a) => [a + p[0], a + p[1]]), [""]); }
export const joinGene = (a: string, b: string) => [...a].map((x, i) => [x, b[i]].sort((p, q) => (p < q ? -1 : 1)).join("")).join("");
export function punnett(p1: string, p2: string) { const r = gametes(p1), c = gametes(p2); return { rows: r, cols: c, cells: r.map((x) => c.map((y) => joinGene(x, y))) }; }
export const phenotype = (g: string, names: [string, string][]) => (g.match(/../g) ?? []).map((p, i) => (/[A-Z]/.test(p) ? names[i][0] : names[i][1])).join(", ");
export function tally<T extends string>(a: T[]) { return a.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<T, number>()); }
export function crossSample(p1: string, p2: string, n: number, r: Rng) { const a = gametes(p1), b = gametes(p2); return Array.from({ length: n }, () => joinGene(r.pick(a), r.pick(b))); }

const AA = "Phe Phe Leu Leu Ser Ser Ser Ser Tyr Tyr KT KT Cys Cys KT Trp Leu Leu Leu Leu Pro Pro Pro Pro His His Gln Gln Arg Arg Arg Arg Ile Ile Ile Met Thr Thr Thr Thr Asn Asn Lys Lys Ser Ser Arg Arg Val Val Val Val Ala Ala Ala Ala Asp Asp Glu Glu Gly Gly Gly Gly".split(" ");
export const codon = (c: string) => { const i = [...c].map((x) => "UCAG".indexOf(x)); return AA[i[0] * 16 + i[1] * 4 + i[2]]; };
export const AA_ORDER = "UCAG";
export const transcribe = (t: string) => [...t].map((x) => ({ A: "U", T: "A", G: "C", C: "G" })[x] ?? "").join("");
/** Dịch mã từ AUG đầu tiên đến bộ ba kết thúc. */
export function translate(m: string) { const s = m.indexOf("AUG"); if (s < 0) return { start: -1, acids: [] as string[], stopped: false }; const acids: string[] = []; for (let i = s; i + 3 <= m.length; i += 3) { const a = codon(m.slice(i, i + 3)); if (a === "KT") return { start: s, acids, stopped: true }; acids.push(a); } return { start: s, acids, stopped: false }; }

export function selectGeneration(dark: number, total: number, barkDark: boolean, r: Rng) {
  const live = (n: number, p: number) => { let k = 0; for (let i = 0; i < n; i++) if (r.next() < p) k++; return k; };
  const d = live(dark, barkDark ? 0.75 : 0.35), l = live(total - dark, barkDark ? 0.35 : 0.75);
  return { survivorsDark: d, survivorsLight: l, nextDark: d + l === 0 ? dark : Math.round((d / (d + l)) * total) };
}
export function ecosystem(grass0: number, rabbit0: number, fox0: number, years = 40) {
  let g = grass0, r = rabbit0, f = fox0; const out = [{ g, r, f }]; const dt = 0.05;
  for (let y = 0; y < years; y++) { for (let i = 0; i < 1 / dt; i++) { const eat = (0.01 * g * r) / (1 + 0.001 * g), hunt = (0.025 * r * f) / (1 + 0.005 * r); const dg = 1.5 * g * (1 - g / 1000) - eat, dr = 0.1 * eat - 0.2 * r - hunt, df = 0.15 * hunt - 0.25 * f; g = Math.max(1, g + dg * dt); r = Math.max(0, r + dr * dt); f = Math.max(0, f + df * dt); if (r < 0.5) r = 0; if (f < 0.5) f = 0; } out.push({ g, r, f }); }
  return out;
}
export const heart = { rest: { n: "Ngồi nghỉ", hr: 75, sv: 70 }, walk: { n: "Đi bộ", hr: 100, sv: 80 }, run: { n: "Chạy nhanh", hr: 160, sv: 95 }, after: { n: "Nghỉ sau khi chạy 5 phút", hr: 92, sv: 75 }, sleep: { n: "Ngủ", hr: 60, sv: 70 } } as const;
