import { useState } from "react";
import { useStore } from "../store";
import { dailyPlan } from "../engine/learning";
import { Runner } from "../components/Runner";
import { Head, Pic } from "../components/ui";

export default function Daily() {
  const { user, attempts, go } = useStore(); const [plan, setPlan] = useState(() => dailyPlan(user!, attempts)); const [run, setRun] = useState(false);
  if (run) return <Runner items={plan.items} mode="daily" title="Bài học hôm nay" lessonId={plan.lesson.id} onExit={() => { setRun(false); setPlan(dailyPlan(user!, attempts)); }} />;
  const count = plan.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.why]: (a[i.why] ?? 0) + 1 }), {});
  return (
    <div className="mx-auto max-w-3xl"><Head title="Bài học hôm nay" sub="Đọc lại bài, rồi làm vài câu vừa sức. Khoảng 15 phút." />
      <section className="card"><h2 className="text-lg font-bold">1. Nhớ lại: {plan.lesson.title}</h2><div className="mt-3 flex gap-5"><Pic k={plan.lesson.sections[0].image} alt="" className="h-36 w-40" /><ul className="flex-1 space-y-1.5">{plan.lesson.terms.slice(0, 4).map((t) => <li key={t.term}><strong>{t.term}:</strong> {t.def}.</li>)}</ul></div><button className="btn-soft mt-4" onClick={() => go({ page: "lesson", lessonId: plan.lesson.id })}>Mở cả bài giảng</button></section>
      <section className="card mt-4"><h2 className="text-lg font-bold">2. Luyện {plan.items.length} câu</h2><ul className="mt-2">{Object.entries(count).map(([k, n]) => <li key={k}>{k}: {n} câu</li>)}</ul><button className="btn-main mt-4" onClick={() => setRun(true)}>Bắt đầu làm</button></section></div>
  );
}
