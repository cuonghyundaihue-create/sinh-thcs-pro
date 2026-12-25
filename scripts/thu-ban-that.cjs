// Bản 1.0.0 đã cài phải tự lên 1.0.1 từ GitHub Releases thật, không sửa cấu hình cập nhật.
const { _electron } = require("playwright"), fs = require("fs"), path = require("path"), asar = require("@electron/asar"), { execSync } = require("child_process");
const exe = process.env.APP_EXE, dir = path.dirname(exe), want = "1.0.1", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (s) => console.log(new Date().toISOString().slice(11, 19), s);
const version = () => { asar.uncacheAll(); return JSON.parse(asar.extractFile(path.join(dir, "resources", "app.asar"), "package.json").toString()).version; };
(async () => {
  say("Đang cài v" + version()); if (version() !== "1.0.0") throw new Error("Không phải bản 1.0.0"); console.log(fs.readFileSync(path.join(dir, "resources", "app-update.yml"), "utf8"));
  let app = await _electron.launch({ executablePath: exe }), p = await app.firstWindow(); await p.evaluate(() => { window.__tt = []; window.studyApp.onUpdateStatus((s) => window.__tt.push(s)); });
  await p.getByLabel("Tên đăng nhập").fill("hocsinh"); await p.getByLabel("Mật khẩu").fill("123456"); await p.getByRole("button", { name: "Đăng nhập", exact: true }).click(); await p.locator("nav").waitFor();
  const f = path.join(await app.evaluate(({ app }) => app.getPath("userData")), "sinh-thcs-db.json"); let h;
  for (let i = 0; i < 300 && !h; i++) { const s = await p.evaluate(() => window.__tt); h = s.find((x) => x.status === "downloaded"); const e = s.find((x) => x.status === "error"); if (e) throw new Error("Lỗi cập nhật: " + e.message); await sleep(1000); }
  if (!h || h.version !== want) throw new Error("Không tải được bản mới: " + JSON.stringify(h)); say("Tự tải xong v" + h.version + " từ GitHub"); const truoc = JSON.parse(fs.readFileSync(f, "utf8")).users.map((u) => u.id).join();
  await p.getByRole("button", { name: "Cài và mở lại ngay" }).click().catch(() => {});
  for (let i = 0; ; i++) { await sleep(1000); let v = ""; try { v = version(); } catch {} if (v === want) break; if (i > 150) throw new Error("Vẫn là v" + v); }
  say("Đã lên v" + want); await sleep(8000); if (!execSync('tasklist /FI "IMAGENAME eq Sinh THCS Pro.exe"').toString().includes("Sinh THCS Pro")) throw new Error("Không tự mở lại"); say("Bản mới tự mở lại"); execSync('taskkill /F /IM "Sinh THCS Pro.exe"'); await sleep(2000);
  if (JSON.parse(fs.readFileSync(f, "utf8")).users.map((u) => u.id).join() !== truoc) throw new Error("Mất dữ liệu học"); say("Dữ liệu học còn nguyên");
  app = await _electron.launch({ executablePath: exe }); p = await app.firstWindow(); await sleep(2000); if (await p.getByLabel("Tên đăng nhập").count()) { await p.getByLabel("Tên đăng nhập").fill("hocsinh"); await p.getByLabel("Mật khẩu").fill("123456"); await p.getByRole("button", { name: "Đăng nhập", exact: true }).click(); }
  await p.locator("nav").getByRole("button", { name: "Cài đặt" }).click(); await p.getByText("Phiên bản phần mềm: v" + want).waitFor(); await p.getByRole("tab", { name: "Đổi mật khẩu" }).waitFor(); say("Có khu vực Cài đặt, hiện v" + want); await app.close(); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
