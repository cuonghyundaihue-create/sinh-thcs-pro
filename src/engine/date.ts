const p = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
const toDate = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
export const addDays = (k: string, n: number) => { const d = toDate(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const diffDays = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);
export const weekStart = (k: string) => addDays(k, -((toDate(k).getDay() + 6) % 7));
export const viDay = (k: string) => k.split("-").reverse().join("/");
export const viMinutes = (s: number) => (s < 60 ? `${Math.round(s)} giây` : s < 3600 ? `${Math.round(s / 60)} phút` : `${Math.floor(s / 3600)} giờ ${Math.round((s % 3600) / 60)} phút`);
