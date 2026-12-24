import type { Database, Submission, User } from "../types";
import { SUBJECT } from "../data/subject";
import { dayKey } from "../engine/date";

export const DB_VERSION = 1;
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const bytes = (h: string) => new Uint8Array((h.match(/../g) ?? []).map((x) => parseInt(x, 16)));
export async function hashPassword(password: string, salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer)) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
  return { salt, hash: hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt: bytes(salt), iterations: 100000 }, key, 256)) };
}
export const verifyPassword = async (u: User, password: string) => (await hashPassword(password, u.salt)).hash === u.hash;

const COLORS = ["#0f766e", "#b45309", "#1d4ed8", "#be123c", "#7c3aed", "#15803d"];
export async function createUser(db: Database, v: { username: string; password: string; fullName: string; grade: User["grade"] }): Promise<User> {
  const username = v.username.trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,24}$/.test(username)) throw new Error("Tên đăng nhập dài 3 đến 24 kí tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch.");
  if (v.password.length < 6) throw new Error("Mật khẩu cần ít nhất 6 kí tự.");
  if (!v.fullName.trim()) throw new Error("Em nhập họ tên nhé.");
  if (db.users.some((u) => u.username === username)) throw new Error("Tên đăng nhập này đã có trên máy.");
  return { id: crypto.randomUUID(), username, fullName: v.fullName.trim(), ...(await hashPassword(v.password)), grade: v.grade, goalMinutes: 20, color: COLORS[db.users.length % COLORS.length], createdAt: new Date().toISOString(), lessonsDone: [], studySeconds: {} };
}

/** Đọc dữ liệu từ mọi phiên bản: bù trường còn thiếu, giữ nguyên trường lạ để bản mới hơn vẫn dùng được. */
export function migrate(raw: unknown): Database {
  const v = raw as Partial<Database> & Record<string, unknown>;
  if (!v || typeof v !== "object" || !Array.isArray(v.users) || !Array.isArray(v.submissions)) throw new Error("Tệp không phải dữ liệu học của phần mềm này.");
  return { ...v, version: Math.max(DB_VERSION, Number(v.version) || 0), activeUserId: v.activeUserId ?? null, settings: { audioRate: 1, fontScale: 1, ...(v.settings ?? {}) },
    users: v.users.map((u: User) => ({ ...u, lessonsDone: u.lessonsDone ?? [], studySeconds: u.studySeconds ?? {}, goalMinutes: u.goalMinutes ?? 20 })),
    submissions: v.submissions.filter((s: Submission) => s && Array.isArray(s.attempts)) };
}
export async function emptyDb(): Promise<Database> {
  const db: Database = { version: DB_VERSION, users: [], submissions: [], activeUserId: null, settings: { audioRate: 1, fontScale: 1 } };
  db.users.push(await createUser(db, { ...SUBJECT.demo, grade: 6 }));
  return db;
}
export async function loadDb(): Promise<{ db: Database; notice?: string }> {
  if (window.studyApp) {
    const r = await window.studyApp.readDb();
    if (r.raw) return { db: migrate(JSON.parse(r.raw)), notice: r.recoveredFrom ? "Tệp dữ liệu học bị hỏng, phần mềm đã lấy lại từ bản sao lưu gần nhất. Vài lượt làm bài mới nhất có thể bị thiếu." : undefined };
    return { db: await emptyDb(), notice: r.corruptCopy ? "Tệp dữ liệu học bị hỏng và chưa có bản sao lưu. Tệp hỏng vẫn được giữ lại trong thư mục dữ liệu." : undefined };
  }
  const raw = localStorage.getItem(SUBJECT.storageKey);
  return { db: raw ? migrate(JSON.parse(raw)) : await emptyDb() };
}
let chain: Promise<unknown> = Promise.resolve();
export function saveDb(db: Database): Promise<unknown> {
  const raw = JSON.stringify(db);
  const run = async () => { if (window.studyApp) await window.studyApp.writeDb(raw, dayKey()); else localStorage.setItem(SUBJECT.storageKey, raw); };
  return (chain = chain.catch(() => undefined).then(run));
}
/** Gộp tệp sao lưu vào dữ liệu đang có, không ghi đè tài khoản hay lượt làm bài đã có. */
export function mergeBackup(cur: Database, inc: Database): Database {
  const users = cur.users.map((u) => structuredClone(u)); const map = new Map<string, string>();
  for (const u of inc.users) {
    const same = users.find((x) => x.id === u.id);
    if (same) { map.set(u.id, same.id); same.lessonsDone = [...new Set([...same.lessonsDone, ...u.lessonsDone])]; for (const [d, s] of Object.entries(u.studySeconds)) same.studySeconds[d] = Math.max(same.studySeconds[d] ?? 0, s); continue; }
    let name = u.username; for (let i = 2; users.some((x) => x.username === name); i++) name = `${u.username}${i}`;
    users.push({ ...u, username: name }); map.set(u.id, u.id);
  }
  const have = new Set(cur.submissions.map((s) => s.id));
  return { ...cur, users, submissions: [...cur.submissions, ...inc.submissions.filter((s) => !have.has(s.id) && map.has(s.userId))].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt)) };
}
