import { app, BrowserWindow, ipcMain, protocol, shell } from "electron";
import path from "node:path";
import fs from "node:fs";
import { autoUpdater } from "electron-updater";
import { readDb, writeDb } from "./storage";

let win: BrowserWindow | null = null;
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (process.env.STUDY_DATA_DIR) app.setPath("userData", process.env.STUDY_DATA_DIR);

const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".mp3": "audio/mpeg", ".glb": "model/gltf-binary", ".woff2": "font/woff2", ".woff": "font/woff", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".txt": "text/plain; charset=utf-8" };

function serve(req: Request): Response {
  const root = path.join(__dirname, "../dist");
  const name = decodeURIComponent(new URL(req.url).pathname);
  const file = path.normalize(path.join(root, name === "/" ? "index.html" : name));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return new Response("Không tìm thấy", { status: 404 });
  const buf = fs.readFileSync(file);
  const headers: Record<string, string> = { "content-type": MIME[path.extname(file)] ?? "application/octet-stream", "accept-ranges": "bytes" };
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (m) {
    const from = Number(m[1]);
    const to = Math.min(m[2] ? Number(m[2]) : buf.length - 1, buf.length - 1);
    if (from > to) return new Response(null, { status: 416, headers: { "content-range": `bytes */${buf.length}` } });
    return new Response(buf.subarray(from, to + 1), { status: 206, headers: { ...headers, "content-range": `bytes ${from}-${to}/${buf.length}`, "content-length": String(to - from + 1) } });
  }
  return new Response(buf, { headers: { ...headers, "content-length": String(buf.length) } });
}

const send = (p: Record<string, unknown>) => { if (win && !win.isDestroyed()) win.webContents.send("update-status", p); };

function friendly(err: unknown): string {
  const s = String((err as Error)?.message ?? err);
  if (/404|No published versions|Unable to find latest/i.test(s)) return "Chưa có bản mới nào được phát hành.";
  if (/ENOTFOUND|ECONN|ETIMEDOUT|ERR_INTERNET|ERR_NAME|ERR_NETWORK|net::/i.test(s)) return "Chưa có mạng nên chưa kiểm tra được bản mới. Việc học vẫn bình thường.";
  return "Chưa kiểm tra được bản mới. Phần mềm sẽ tự thử lại sau.";
}

function setupUpdater() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;
  autoUpdater.on("checking-for-update", () => send({ status: "checking", message: "Đang kiểm tra bản mới..." }));
  autoUpdater.on("update-available", (i) => send({ status: "available", version: i.version, message: `Có bản mới v${i.version}, đang tải ngầm.` }));
  autoUpdater.on("download-progress", (p) => send({ status: "downloading", percent: Math.round(p.percent), message: `Đang tải bản mới: ${Math.round(p.percent)}%` }));
  autoUpdater.on("update-downloaded", (i) => send({ status: "downloaded", version: i.version, message: `Đã tải xong v${i.version}. Bản mới tự cài khi tắt phần mềm.` }));
  autoUpdater.on("update-not-available", () => send({ status: "up-to-date", message: `Đang dùng bản mới nhất (v${app.getVersion()}).` }));
  autoUpdater.on("error", (e) => send({ status: "error", message: friendly(e) }));
  if (app.isPackaged) {
    const check = () => autoUpdater.checkForUpdates().catch(() => undefined);
    setTimeout(check, 5000);
    setInterval(check, 60 * 60 * 1000);
  }
}

const inkDir = () => { const d = path.join(app.getPath("userData"), "bai-viet-tay"); fs.mkdirSync(d, { recursive: true }); return d; };
const inkFile = (id: string) => path.join(inkDir(), `${String(id).replace(/[^a-zA-Z0-9_-]/g, "")}.png`);

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 1024, minHeight: 680, title: "Sinh THCS Pro", backgroundColor: "#f8fafc", autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("app://study/")) e.preventDefault(); });
  win.loadURL("app://study/index.html");
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle("app", serve);
    const dir = () => app.getPath("userData");
    ipcMain.handle("db:read", () => readDb(dir()));
    ipcMain.handle("db:write", (_e, raw: string, day: string) => writeDb(dir(), raw, /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "0000-00-00"));
    ipcMain.handle("ink:save", (_e, id: string, url: string) => { fs.writeFileSync(inkFile(id), Buffer.from(url.replace(/^data:image\/\w+;base64,/, ""), "base64")); return true; });
    ipcMain.handle("ink:read", (_e, id: string) => (fs.existsSync(inkFile(id)) ? `data:image/png;base64,${fs.readFileSync(inkFile(id)).toString("base64")}` : null));
    ipcMain.handle("app:version", () => app.getVersion());
    ipcMain.handle("updater:check", async () => {
      if (!app.isPackaged) return send({ status: "up-to-date", message: "Bản chạy thử, chỉ bản cài đặt mới tự cập nhật." });
      await autoUpdater.checkForUpdates().catch(() => undefined);
    });
    ipcMain.handle("updater:install", () => autoUpdater.quitAndInstall(false, true));
    createWindow();
    setupUpdater();
  });
  app.on("window-all-closed", () => app.quit());
}
