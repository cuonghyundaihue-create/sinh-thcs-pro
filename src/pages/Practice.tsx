import { useState } from "react";
import { useStore } from "../store";
import { GRADES, curated, getLesson, lessonsOf } from "../engine/content";
import { generate } from "../engine/generator";
import { makeRng, newSeed } from "../engine/rng";
import { DIFF, TYPE, type Difficulty, type Grade, type Question, type QuestionType } from "../types";
import { Runner, type Item } from "../components/Runner";
import { Empty, Head } from "../components/ui";

export default function Practice({ initial }: { initial?: string }) {
  const { user, attempts } = useStore(); const l0 = getLesson(initial);
  const [grade, setGrade] = useState<Grade>(l0?.grade ?? user!.grade); const [lesson, setLesson] = useState(initial ?? ""); const [level, setLevel] = useState<0 | Difficulty>(0); const [type, setType] = useState<"" | QuestionType>(""); const [src, setSrc] = useState<"all" | "new" | "gen">("all"); const [n, setN] = useState(10); const [items, setItems] = useState<Item[] | null>(null); const [empty, setEmpty] = useState(false);
  const ids = lesson ? [lesson] : lessonsOf(grade).map((l) => l.id); const done = new Set(attempts.map((a) => a.questionId));
  const pool = curated({ grade, lessonId: lesson || undefined, difficulty: level || undefined }).filter((q) => (!type || q.type === type) && (src !== "new" || !done.has(q.id)));
  const canGen = src !== "new" && (!type || type === "mcq" || type === "short_answer");
  const start = () => {
    const r = makeRng(newSeed()); const out: Question[] = []; const seen = new Set<string>();
    const add = (q?: Question) => { if (q && (!type || q.type === type) && !seen.has(q.prompt)) { seen.add(q.prompt); out.push(q); } };
    if (src !== "gen") r.shuffle(pool).slice(0, canGen ? Math.ceil(n * 0.6) : n).forEach(add);
    if (canGen) for (let i = 0; out.length < n && i < 300; i++) add(generate(r.pick(ids), level || undefined, r.int(1, 1e9)));
    if (src === "all") for (const q of r.shuffle(pool)) if (out.length < n) add(q);
    if (!out.length) return setEmpty(true); setEmpty(false); setItems(out.sort((a, b) => a.difficulty - b.difficulty).map((question) => ({ question })));
  };
  if (items) return <Runner items={items} mode="practice" title={lesson ? `Luyện tập: ${getLesson(lesson)!.title}` : `Luyện tập lớp ${grade}`} lessonId={lesson || undefined} onExit={() => setItems(null)} />;
  return (
    <div className="mx-auto max-w-3xl"><Head title="Kho bài tập" sub="Câu soạn sẵn và câu tự sinh với số liệu mới mỗi lần." />
      <div className="card grid gap-4 sm:grid-cols-2">
        <label className="font-medium">Lớp<select className="field mt-1" value={grade} onChange={(e) => { setGrade(Number(e.target.value) as Grade); setLesson(""); }}>{GRADES.map((g) => <option key={g} value={g}>Lớp {g}</option>)}</select></label>
        <label className="font-medium">Bài<select className="field mt-1" value={lesson} onChange={(e) => setLesson(e.target.value)}><option value="">Tất cả các bài</option>{lessonsOf(grade).map((l) => <option key={l.id} value={l.id}>{l.order}. {l.title}</option>)}</select></label>
        <label className="font-medium">Mức độ<select className="field mt-1" value={level} onChange={(e) => setLevel(Number(e.target.value) as 0 | Difficulty)}><option value={0}>Từ dễ đến khó</option>{([1, 2, 3, 4] as Difficulty[]).map((d) => <option key={d} value={d}>{DIFF[d].name}</option>)}</select></label>
        <label className="font-medium">Dạng câu<select className="field mt-1" value={type} onChange={(e) => setType(e.target.value as QuestionType)}><option value="">Mọi dạng</option>{Object.entries(TYPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="font-medium">Nguồn câu<select className="field mt-1" value={src} onChange={(e) => setSrc(e.target.value as typeof src)}><option value="all">Soạn sẵn và tự sinh</option><option value="new">Câu soạn sẵn chưa làm</option><option value="gen">Chỉ câu tự sinh</option></select></label>
        <label className="font-medium">Số câu<select className="field mt-1" value={n} onChange={(e) => setN(Number(e.target.value))}>{[5, 10, 15, 20].map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p className="text-slate-600">Có {pool.length} câu soạn sẵn hợp với lựa chọn.</p><button className="btn-main" onClick={start}>Bắt đầu luyện</button></div>
      {empty && <div className="mt-4"><Empty text="Không có câu nào hợp với lựa chọn này. Em thử chọn mức khác hoặc mọi dạng câu." /></div>}
    </div>
  );
}
