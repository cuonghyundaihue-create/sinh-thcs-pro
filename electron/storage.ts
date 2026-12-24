import fs from "node:fs";
import path from "node:path";

const DB = "sinh-thcs-db.json";
const KEEP = 7;

function parse(file: string): string | null {
  try {
    const raw = fs.readFileSync(file, "utf-8");
    const v = JSON.parse(raw);
    return v && typeof v === "object" && Array.isArray(v.users) && Array.isArray(v.submissions) ? raw : null;
  } catch {
    return null;
  }
}

const backupDir = (dir: string) => path.join(dir, "backups");
const listBackups = (dir: string) =>
  fs.existsSync(backupDir(dir)) ? fs.readdirSync(backupDir(dir)).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().reverse() : [];

export interface ReadResult { raw: string | null; recoveredFrom?: string; corruptCopy?: string }

/** Đọc dữ liệu học. Tệp chính hỏng thì giữ lại một bản để tra cứu rồi lấy bản sao lưu mới nhất còn tốt. */
export function readDb(dir: string, now = Date.now()): ReadResult {
  const main = path.join(dir, DB);
  const exists = fs.existsSync(main);
  const good = exists ? parse(main) : null;
  if (good) return { raw: good };
  let corruptCopy: string | undefined;
  if (exists) {
    corruptCopy = `${main}.hong-${now}`;
    fs.copyFileSync(main, corruptCopy);
  }
  for (const f of [`${main}.bak`, ...listBackups(dir).map((b) => path.join(backupDir(dir), b))]) {
    const raw = fs.existsSync(f) ? parse(f) : null;
    if (raw) return { raw, recoveredFrom: path.basename(f), corruptCopy };
  }
  return { raw: null, corruptCopy };
}

/** Ghi an toàn: ghi tệp tạm, giữ bản trước thành .bak, mỗi ngày giữ thêm một bản sao (7 ngày gần nhất). */
export function writeDb(dir: string, raw: string, day: string): boolean {
  const v = JSON.parse(raw);
  if (!Array.isArray(v.users) || !Array.isArray(v.submissions)) throw new Error("Dữ liệu không đúng định dạng");
  fs.mkdirSync(backupDir(dir), { recursive: true });
  const main = path.join(dir, DB);
  const tmp = `${main}.tmp`;
  const fd = fs.openSync(tmp, "w");
  fs.writeFileSync(fd, raw, "utf-8");
  fs.fsyncSync(fd);
  fs.closeSync(fd);
  if (fs.existsSync(main) && parse(main)) {
    fs.copyFileSync(main, `${main}.bak`);
    const daily = path.join(backupDir(dir), `${day}.json`);
    if (!fs.existsSync(daily)) {
      fs.copyFileSync(main, daily);
      listBackups(dir).slice(KEEP).forEach((f) => fs.unlinkSync(path.join(backupDir(dir), f)));
    }
  }
  fs.renameSync(tmp, main);
  return true;
}
