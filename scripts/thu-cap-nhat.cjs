// Chạy trên Windows: phần mềm đã cài (bản cũ) phải tự thấy bản mới, bỏ tệp hỏng, tải tệp đúng, cài và giữ nguyên bài học.
// Biến: APP_EXE = phần mềm đã cài, NEXT = thư mục có latest.yml và bộ cài bản mới, NEXT_VERSION = số bản mới.
const { _electron } = require("playwright"); const http = require("http"), fs = require("fs"), path = require("path"), asar = require("@electron/asar"), { execSync } = require("child_process");
const exe = process.env.APP_EXE, dir = path.dirname(exe), next = path.resolve(process.env.NEXT), want = process.env.NEXT_VERSION;
const say = (s) => console.log(new Date().toISOString().slice(11, 19), s); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const version = () => { asar.uncacheAll(); return JSON.parse(asar.extractFile(path.join(dir, "resources", "app.asar"), "package.json").toString()).version; };
let hong = true, tai = 0;
const srv = http.createServer((q, r) => {
  const f = path.join(next, path.basename(decodeURIComponent(q.url.split("?")[0]))); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f); if (f.endsWith(".exe")) { tai++; if (hong) { b = Buffer.from(b); b[b.length >> 1] ^= 255; b[1000] ^= 255; } } if (hong && f.endsWith(".blockmap")) { r.writeHead(404); return r.end(); }
  const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ""); if (m) { const a = +m[1], z = Math.min(m[2] ? +m[2] : b.length - 1, b.length - 1); r.writeHead(206, { "content-range": `bytes ${a}-${z}/${b.length}`, "content-length": z - a + 1 }); return r.end(b.subarray(a, z + 1)); }
  r.writeHead(200, { "content-length": b.length }); r.end(b);
});
const open = async () => { const app = await _electron.launch({ executablePath: exe }); const p = await app.firstWindow(); await p.evaluate(() => { window.__tt = []; window.studyApp.onUpdateStatus((s) => window.__tt.push(s)); }); return { app, p }; };
const cho = async (p, st, giay) => { for (let i = 0; i < giay; i++) { const s = await p.evaluate(() => window.__tt); const h = s.find((x) => st.includes(x.status)); if (h) return h; await sleep(1000); } throw new Error("Hết giờ chờ " + st + ": " + JSON.stringify((await p.evaluate(() => window.__tt)).slice(-3))); };
(async () => {
  const cu = version(); if (cu === want) throw new Error("Bản cũ trùng bản mới"); say(`Đang cài v${cu}, bản mới v${want}`);
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const yml = path.join(dir, "resources", "app-update.yml");
  fs.writeFileSync(yml, `provider: generic\nurl: http://127.0.0.1:${srv.address().port}\nupdaterCacheDirName: sinh-thcs-pro-updater\n`);
  let { app, p } = await open();
  await p.getByLabel("Tên đăng nhập").fill("hocsinh"); await p.getByLabel("Mật khẩu").fill("123456"); await p.getByRole("button", { name: "Đăng nhập", exact: true }).click(); await p.locator("nav").waitFor();
  const db = await app.evaluate(({ app }) => app.getPath("userData")); const e = await cho(p, ["error", "downloaded"], 120); if (e.status !== "error") throw new Error("Phần mềm nhận tệp hỏng"); say("Tệp hỏng bị từ chối"); await app.close();
  const f = path.join(db, "sinh-thcs-db.json"); const truoc = fs.readFileSync(f, "utf8"); if (!truoc.includes("hocsinh")) throw new Error("Chưa thấy dữ liệu học"); fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(truoc), dauThu: "giu-nguyen" }));
  hong = false; ({ app, p } = await open()); await cho(p, ["downloaded"], 180); say("Tự thấy và tải xong bản mới, số lượt tải " + tai);
  await p.getByRole("button", { name: "Cài và mở lại ngay" }).click().catch(() => {});
  for (let i = 0; i < 120; i++) { await sleep(1000); let v = ""; try { v = version(); } catch (x) { v = " không đọc được: " + x.message; } if (v === want) break; if (i === 119) console.log(execSync(`dir "${dir}" "${dir}\\resources" & tasklist | findstr /i "sinh nsis"`, { shell: "cmd.exe" }).toString()); if (i === 119) throw new Error("Vẫn là v" + v); }
  say("Đã lên v" + want); await sleep(8000); const chay = execSync('tasklist /FI "IMAGENAME eq Sinh THCS Pro.exe"').toString(); if (!chay.includes("Sinh THCS Pro")) throw new Error("Bản mới không tự mở lại"); say("Bản mới tự mở lại");
  execSync('taskkill /F /IM "Sinh THCS Pro.exe"'); const sau = JSON.parse(fs.readFileSync(f, "utf8")); if (sau.dauThu !== "giu-nguyen" || !JSON.stringify(sau).includes("hocsinh")) throw new Error("Mất dữ liệu học"); say("Dữ liệu học còn nguyên"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
