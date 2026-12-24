import { useState } from "react";
import { useStore } from "../store";
import { RANKS, leaderboard, rankOf, totals } from "../engine/learning";
import type { Grade } from "../types";
import { Bar, Head, Tabs } from "../components/ui";

export default function Rank() {
  const { db, user, attempts, go } = useStore(); const [span, setSpan] = useState<"week" | "month" | "all">("week"); const [g, setG] = useState(0); const rows = leaderboard(db, span, (g || undefined) as Grade | undefined); const xp = totals(attempts).xp, r = rankOf(xp);
  return (
    <div className="mx-auto max-w-4xl"><Head title="Bảng xếp hạng" sub="Xếp theo điểm kinh nghiệm của các tài khoản trên máy này." />
      <section className="card mb-5"><div className="flex flex-wrap justify-between"><strong className="text-lg">Em đang ở hạng {r.name}</strong><span>{xp} điểm kinh nghiệm</span></div><div className="my-3"><Bar value={r.progress * 100} label="Tiến tới hạng sau" /></div><p className="text-slate-700">{r.next ? `Còn ${r.need} điểm nữa để lên ${r.next}. Câu càng khó càng nhiều điểm, dùng gợi ý thì điểm giảm.` : "Em đã đạt hạng cao nhất."}</p><ol className="mt-4 grid grid-cols-7 gap-1 text-center text-xs">{RANKS.map(([n, m], i) => <li key={n} className={`rounded-md px-1 py-2 ${i <= r.index ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-600"}`}><strong className="block">{n}</strong>{m}</li>)}</ol></section>
      <Tabs items={[["week", "Tuần này"], ["month", "Tháng này"], ["all", "Từ đầu"]]} value={span} onChange={setSpan} />
      <label className="mb-3 block w-48 font-medium">Lớp<select className="field mt-1" value={g} onChange={(e) => setG(Number(e.target.value))}><option value={0}>Tất cả</option>{[6, 7, 8, 9].map((x) => <option key={x} value={x}>Lớp {x}</option>)}</select></label>
      <table className="w-full rounded-xl border border-slate-200 bg-white text-left"><thead className="text-sm text-slate-600"><tr><th className="px-4 py-3">Hạng</th><th>Học sinh</th><th>Danh hiệu</th><th className="text-right">Tỉ lệ đúng</th><th className="text-right">Ngày liên tiếp</th><th className="px-4 text-right">Điểm</th></tr></thead><tbody>{rows.map((x) => <tr key={x.user.id} className={`border-t border-slate-100 ${x.user.id === user!.id ? "bg-teal-50 font-semibold" : ""}`}><td className="px-4 py-3">{x.rank}</td><td><span className="mr-2 inline-grid h-8 w-8 place-items-center rounded-full text-sm font-bold text-white" style={{ background: x.user.color }}>{x.user.fullName[0]}</span>{x.user.fullName}, lớp {x.user.grade}</td><td>{rankOf(x.total).name}</td><td className="text-right tabular-nums">{x.answered ? `${x.accuracy}%` : ""}</td><td className="text-right tabular-nums">{x.streak}</td><td className="px-4 text-right tabular-nums">{x.xp}</td></tr>)}</tbody></table>
      {db.users.length < 2 && <p className="mt-3 text-slate-600">Máy này mới có một tài khoản. Anh chị em trong nhà tạo thêm tài khoản để thi đua cùng.</p>}
      <button className="btn-soft mt-4" onClick={() => go({ page: "practice" })}>Luyện thêm để lên hạng</button>
    </div>
  );
}
