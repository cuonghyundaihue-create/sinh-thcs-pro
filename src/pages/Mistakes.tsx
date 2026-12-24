import { useState } from "react";
import { useStore } from "../store";
import { STEPS, mistakes } from "../engine/learning";
import { getLesson, getQuestion } from "../engine/content";
import { dayKey, viDay } from "../engine/date";
import { Runner, type Item } from "../components/Runner";
import { Empty, Head, Level, Tabs } from "../components/ui";

export default function Mistakes() {
  const { attempts, go } = useStore(); const [tab, setTab] = useState<"due" | "wait" | "done">("due"); const [items, setItems] = useState<Item[] | null>(null);
  const today = dayKey(), all = mistakes(attempts), due = all.filter((m) => !m.done && m.due <= today), wait = all.filter((m) => !m.done && m.due > today), done = all.filter((m) => m.done); const list = { due, wait, done }[tab];
  if (items) return <Runner items={items} mode="review" title="Ôn câu sai" onExit={() => setItems(null)} />;
  const to = (l: typeof all) => l.slice(0, 15).map((m) => ({ question: getQuestion(m.questionId)!, why: `Đã sai ${m.wrong} lần` }));
  return (
    <div className="mx-auto max-w-4xl"><Head title="Sổ tay câu sai" sub={`Mỗi câu sai được ôn lại sau ${STEPS.join(", ")} ngày. Đúng đủ 5 lần thì coi như đã nhớ.`}>{due.length > 0 && <button className="btn-main" onClick={() => setItems(to(due))}>Ôn {Math.min(15, due.length)} câu đến hạn</button>}</Head>
      <Tabs items={[["due", `Đến hạn (${due.length})`], ["wait", `Chờ ngày ôn (${wait.length})`], ["done", `Đã nhớ (${done.length})`]]} value={tab} onChange={setTab} />
      {!all.length ? <Empty text="Chưa có câu sai nào. Khi em làm sai, câu đó tự vào đây." action={<button className="btn-main" onClick={() => go({ page: "practice" })}>Đi luyện tập</button>} /> : !list.length ? <Empty text={tab === "due" ? "Hôm nay không có câu nào đến hạn." : tab === "wait" ? "Không có câu nào đang chờ." : "Chưa có câu nào ôn đủ 5 lần."} /> :
        <ul className="grid gap-3">{list.map((m) => { const q = getQuestion(m.questionId)!; return <li key={m.questionId} className="card"><div className="flex flex-wrap items-center gap-2 text-sm text-slate-600"><Level d={q.difficulty} />{getLesson(m.lessonId)?.title}<span>Sai {m.wrong} lần</span><span className="ml-auto">{m.done ? "Đã nhớ" : `Ôn lần ${m.stage + 1}/5, ngày ${viDay(m.due)}`}</span></div><p className="mt-2 font-semibold">{q.prompt}</p><details className="mt-2"><summary className="cursor-pointer text-sm font-semibold text-teal-800">Xem lời giải</summary>{q.options && <p className="mt-1">Đáp án: {q.finalAnswer}</p>}{q.solutionSteps.map((s, i) => <p key={i} className="mt-1">{s}</p>)}</details></li>; })}</ul>}
    </div>
  );
}
