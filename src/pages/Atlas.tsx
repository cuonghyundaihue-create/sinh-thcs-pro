import { useMemo, useState } from "react";
import { ATLAS } from "../engine/content";
import { pictureQuestion } from "../engine/generator";
import { makeRng, newSeed } from "../engine/rng";
import type { AtlasItem } from "../types";
import { Empty, Head, Pic, Speak, Tabs } from "../components/ui";

const CATS = [...new Set(ATLAS.map((a) => a.category))];
export default function Atlas() {
  const [cat, setCat] = useState(""); const [find, setFind] = useState(""); const [open, setOpen] = useState<AtlasItem | null>(null); const [tab, setTab] = useState<"see" | "quiz">("see"); const [seed, setSeed] = useState(newSeed); const [pick, setPick] = useState<string | null>(null); const [score, setScore] = useState([0, 0]);
  const list = ATLAS.filter((a) => (!cat || a.category === cat) && `${a.name} ${a.desc}`.toLowerCase().includes(find.trim().toLowerCase())); const quiz = useMemo(() => pictureQuestion(makeRng(seed), cat || undefined), [seed, cat]);
  return (
    <div><Head title="Thư viện hình" sub={`${ATLAS.length} hình có tên và mô tả, bấm vào hình để xem lớn.`} /><Tabs items={[["see", "Xem hình"], ["quiz", "Nhìn hình đoán tên"]]} value={tab} onChange={setTab} />
      <div className="mb-4 flex flex-wrap gap-3"><select aria-label="Nhóm hình" className="field !w-auto" value={cat} onChange={(e) => { setCat(e.target.value); setPick(null); }}><option value="">Tất cả các nhóm</option>{CATS.map((c) => <option key={c}>{c}</option>)}</select>{tab === "see" && <input className="field !w-72" placeholder="Tìm theo tên" aria-label="Tìm theo tên" value={find} onChange={(e) => setFind(e.target.value)} />}</div>
      {tab === "see" ? list.length ? <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">{list.map((a) => <button key={a.key} onClick={() => setOpen(a)} className="rounded-xl border border-slate-200 bg-white p-3 text-center hover:border-teal-600"><Pic k={a.key} alt="" className="mx-auto h-28 w-full" /><span className="mt-2 block font-semibold">{a.name}</span></button>)}</div> : <Empty text="Không có hình nào khớp. Em thử từ khác nhé." />
        : <div className="card mx-auto max-w-2xl"><div className="flex justify-between text-slate-600"><span>Đây là gì?</span><span>Đúng {score[0]}/{score[1]}</span></div><Pic k={quiz.item.key} alt="Hình cần đoán tên" className="mx-auto my-4 h-64 w-full" /><div className="grid gap-2 sm:grid-cols-2">{quiz.options.map((o) => <button key={o.key} disabled={!!pick} onClick={() => { setPick(o.key); setScore([score[0] + (o.key === quiz.item.key ? 1 : 0), score[1] + 1]); }} className={`rounded-lg border px-4 py-3 text-left font-semibold ${pick && o.key === quiz.item.key ? "border-emerald-600 bg-emerald-50" : pick === o.key ? "border-rose-500 bg-rose-50" : "border-slate-300"}`}>{o.name}</button>)}</div>{pick && <div className="mt-4 flex items-center justify-between gap-3" aria-live="polite"><p><strong>{pick === quiz.item.key ? "Đúng rồi." : `Đây là ${quiz.item.name}.`}</strong> {quiz.item.desc}.</p><button className="btn-main shrink-0" autoFocus onClick={() => { setPick(null); setSeed(newSeed()); }}>Hình khác</button></div>}</div>}
      {open && <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/60 p-6" role="dialog" aria-modal="true" aria-label={open.name} onClick={() => setOpen(null)} onKeyDown={(e) => e.key === "Escape" && setOpen(null)}><div className="card w-full max-w-2xl" onClick={(e) => e.stopPropagation()}><Pic k={open.key} alt={open.name} className="mx-auto h-[55vh] w-full" /><div className="mt-4 flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{open.name}</h2><p>{open.desc}.</p></div><div className="flex shrink-0 gap-2"><Speak k={`hinh-${open.key}`} label="Nghe" /><button className="btn-soft" autoFocus onClick={() => setOpen(null)}>Đóng</button></div></div></div></div>}
    </div>
  );
}
