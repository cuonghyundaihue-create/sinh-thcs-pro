import { useState } from "react";
import type { Grade } from "../types";
import { SUBJECT } from "../data/subject";
import { createUser, verifyPassword } from "../services/db";
import { useStore } from "../store";
import { Pic } from "../components/ui";

export default function Auth() {
  const { db, update, go } = useStore(); const [reg, setReg] = useState(false); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ username: "", password: "", again: "", fullName: "", grade: 6 as Grade });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: k === "grade" ? Number(e.target.value) : e.target.value });
  const login = async (username: string, password: string) => { const u = db.users.find((x) => x.username === username.trim().toLowerCase()); if (!u || !(await verifyPassword(u, password))) throw new Error("Tên đăng nhập hoặc mật khẩu chưa đúng."); update((d) => ({ ...d, activeUserId: u.id })); go({ page: "home" }); };
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr((e as Error).message); } setBusy(false); };
  const submit = () => run(async () => {
    if (!reg) return login(f.username, f.password);
    if (f.password !== f.again) throw new Error("Hai lần nhập mật khẩu chưa giống nhau.");
    const u = await createUser(db, f); update((d) => ({ ...d, users: [...d.users, u], activeUserId: u.id })); go({ page: "placement" });
  });
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="hidden flex-col justify-between bg-teal-900 p-12 text-white lg:flex"><div><h1 className="text-4xl font-bold">{SUBJECT.app}</h1><p className="mt-3 max-w-md text-lg text-teal-50">{SUBJECT.tagline}. Học được cả khi không có mạng.</p></div><div className="grid grid-cols-3 gap-4">{["cell-complete", "heart-chambers-visible", "Common_carp", "Swallowtail", "Structure_of_Plant_Cell", "DNA_double_helix"].map((k) => <div key={k} className="rounded-xl bg-white p-3"><Pic k={k} alt="" className="h-36 w-full" /></div>)}</div><p className="text-teal-100">Bài giảng có hình và giọng đọc, thí nghiệm ảo, cơ thể người 3D.</p></section>
      <section className="grid place-items-center p-8"><form className="w-full max-w-sm" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <h2 className="mb-5 text-2xl font-bold">{reg ? "Tạo tài khoản" : "Đăng nhập"}</h2>
        {reg && <><label className="mb-3 block font-medium">Họ và tên<input className="field mt-1" value={f.fullName} onChange={set("fullName")} /></label><label className="mb-3 block font-medium">Em học lớp<select className="field mt-1" value={f.grade} onChange={set("grade")}>{[6, 7, 8, 9].map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select></label></>}
        <label className="mb-3 block font-medium">Tên đăng nhập<input className="field mt-1" autoComplete="username" value={f.username} onChange={set("username")} /></label>
        <label className="mb-3 block font-medium">Mật khẩu<input className="field mt-1" type="password" autoComplete={reg ? "new-password" : "current-password"} value={f.password} onChange={set("password")} /></label>
        {reg && <label className="mb-3 block font-medium">Nhập lại mật khẩu<input className="field mt-1" type="password" autoComplete="new-password" value={f.again} onChange={set("again")} /></label>}
        {err && <p role="alert" className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-rose-800">{err}</p>}
        <button className="btn-main w-full py-3 text-base" disabled={busy}>{reg ? "Tạo tài khoản" : "Đăng nhập"}</button>
        <button type="button" className="btn-soft mt-2 w-full" onClick={() => { setReg(!reg); setErr(""); }}>{reg ? "Em đã có tài khoản" : "Tạo tài khoản mới"}</button>
        {!reg && db.users.some((u) => u.username === SUBJECT.demo.username) && <button type="button" className="mt-4 w-full text-center text-sm font-semibold text-teal-800 underline" disabled={busy} onClick={() => run(() => login(SUBJECT.demo.username, SUBJECT.demo.password))}>Dùng thử ngay với tài khoản {SUBJECT.demo.username} / {SUBJECT.demo.password}</button>}
        <p className="mt-6 text-sm text-slate-600">Tài khoản và kết quả học chỉ lưu trên máy này.</p>
      </form></section>
    </div>
  );
}
