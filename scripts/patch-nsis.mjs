// Trên Linux không cần Wine: dùng bộ đọc trình gỡ cài đặt có sẵn của electron-builder (vốn dành cho macOS).
import fs from "node:fs";
const f = "node_modules/app-builder-lib/out/targets/nsis/NsisTarget.js"; const s = fs.readFileSync(f, "utf8");
if (process.platform === "linux") fs.writeFileSync(f, s.replace("if ((0, macosVersion_1.isMacOsCatalina)()) {", "if (process.platform === \"linux\" || (0, macosVersion_1.isMacOsCatalina)()) {"));
