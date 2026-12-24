# Sinh THCS Pro
Phần mềm Windows học Sinh học lớp 6 đến 9 (GDPT 2018). Electron + React + Vite, chạy không cần mạng.

- Nội dung soạn trong `content/lop6..9.txt`, `content/atlas.txt`. Sửa xong chạy `npm run content`, rồi `python3 scripts/tts.py 0 1` để đọc lại các đoạn đã đổi (cần sherpa-onnx 1.12.40 và giọng piper vi_VN-vais1000-medium, đường dẫn ở biến TTS_MODEL).
- Không đổi, không dùng lại mã bài và mã câu đã phát hành: `s6-01`, `s6-01-q01`, `sinh:mẫu:bài:số`. Câu mới thêm vào cuối bài; mẫu tự sinh đã phát hành thì không sửa cách sinh.
- Chữ riêng của môn nằm ở `src/data/subject.ts`. Dữ liệu học: `%APPDATA%/sinh-thcs-pro/sinh-thcs-db.json`, có trường `version`.
- Kiểm tra: `npm run typecheck`, `npm test`, `xvfb-run node scripts/e2e.cjs`. Đóng gói: `npm run build:win`.
- Phát hành: tăng `version` trong package.json và CHANGELOG, tạo GitHub Release `vX.Y.Z` kèm `.exe`, `.exe.blockmap`, `latest.yml`. Đẩy tag `vX.Y.Z` thì GitHub tự đóng gói trên Windows, cài thử, chạy thử rồi phát hành (`.github/workflows/phat-hanh.yml`).
