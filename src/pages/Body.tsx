import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import data from "../data/anatomy.json";
import { Bar, Head } from "../components/ui";

type Part = { id: string; s: string; n: string; d: string; c: string };
const PARTS = new Map((data.parts as Part[]).map((p) => [p.id, p])); const SYS = data.systems;
const VIEWS: [string, string[]][] = [["Nhìn ngoài", ["teg", "mus"]], ["Hệ cơ", ["mus"]], ["Bộ xương", ["esq"]], ["Nội quan", ["car", "res", "dig", "uri", "end", "lin"]], ["Tuần hoàn", ["car"]], ["Hô hấp", ["res", "car"]], ["Tiêu hóa", ["dig"]], ["Bài tiết", ["uri", "car"]], ["Thần kinh", ["ner"]]];
const QUIZ = ["Gan", "Dạ dày", "Tụy", "Lá lách", "Khí quản", "Bóng đái", "Phổi", "Thận", "Ruột già", "Ruột non", "Xương đùi", "Xương chày", "Xương bánh chè", "Xương đòn", "Xương bả vai", "Xương chậu", "Xương ức", "Xương hàm dưới", "Tiểu não", "Cơ hai đầu cánh tay", "Cơ delta", "Cơ ngực"];
const base = (n: string) => n.replace(/ (trái|phải)$/, "");

export default function Body() {
  const box = useRef<HTMLDivElement>(null); const api = useRef<{ show: (s: Set<string>) => void; select: (id: string | null) => void; reset: () => void } | null>(null);
  const [on, setOn] = useState(new Set(VIEWS[0][1])); const [pick, setPick] = useState<Part | null>(null); const [load, setLoad] = useState(0); const [err, setErr] = useState(""); const [quiz, setQuiz] = useState<string | null>(null); const [msg, setMsg] = useState(""); const [score, setScore] = useState([0, 0]); const quizRef = useRef(quiz); quizRef.current = quiz;
  const answer = useRef<(p: Part) => void>(() => undefined);
  answer.current = (p) => { setPick(p); if (!quizRef.current) return; const ok = base(p.n) === quizRef.current; setScore((s) => [s[0] + (ok ? 1 : 0), s[1] + 1]); setMsg(ok ? `Đúng, đây là ${p.n.toLowerCase()}.` : `Chưa đúng, em vừa chọn ${p.n.toLowerCase()}. Thử lại nhé.`); };
  useEffect(() => {
    const el = box.current!; let raf = 0, dead = false, dirty = true; let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setErr("Máy này chưa bật được đồ họa 3D. Em xem các cơ quan trong Thư viện hình nhé."); return; }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio)); el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.01, 100), ctl = new OrbitControls(cam, renderer.domElement); ctl.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 2.2)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(2, 3, 4); scene.add(sun); const back = new THREE.DirectionalLight(0xffffff, 1.2); back.position.set(-3, 2, -4); scene.add(back);
    const root = new THREE.Group(); scene.add(root); const meshes = new Map<string, THREE.Mesh[]>(); let visible = new Set(VIEWS[0][1]), sel: string | null = null; const hl = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xa16207, emissiveIntensity: 0.5, roughness: 0.5 }); const mats = new Map<string, THREE.Material>();
    const matOf = (p: Part) => { const k = p.s + p.c; if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: p.c, roughness: 0.55, transparent: p.s === "teg", opacity: p.s === "teg" ? 0.28 : 1, depthWrite: p.s !== "teg" })); return mats.get(k)!; };
    const apply = () => { meshes.forEach((l, id) => { const p = PARTS.get(id)!; l.forEach((m) => { m.visible = visible.has(p.s); m.material = id === sel ? hl : matOf(p); }); }); dirty = true; };
    const frame = () => { root.updateMatrixWorld(true); const b = new THREE.Box3(); meshes.forEach((l) => l.forEach((m) => m.visible && b.expandByObject(m))); if (b.isEmpty()) return; const c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), h = Math.max(z.y, z.x / Math.max(0.3, cam.aspect)); ctl.target.copy(c); const f = Math.max(h, 0.001) / 2 / Math.tan((cam.fov * Math.PI) / 360); cam.position.set(c.x, c.y, c.z + f * 1.12 + z.z / 2); cam.near = f / 200; cam.far = f * 10; cam.updateProjectionMatrix(); ctl.minDistance = f * 0.08; ctl.maxDistance = f * 3; dirty = true; };
    const size = () => { const w = el.clientWidth, h = el.clientHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); dirty = true; }; const ro = new ResizeObserver(size); ro.observe(el); size();
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); let n = 0;
    void Promise.all(SYS.map(async (s) => { try { const g = await loader.loadAsync(`./models/${s.k}.glb`); if (dead) return; const drop: THREE.Object3D[] = []; g.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const id = PARTS.has(o.name) ? o.name : o.parent && PARTS.has(o.parent.name) ? o.parent.name : ""; if (!id) { drop.push(o); return; } if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); m.userData.id = id; meshes.set(id, [...(meshes.get(id) ?? []), m]); }); drop.forEach((o) => o.removeFromParent()); root.add(g.scene); apply(); if (visible.has(s.k)) frame(); } catch { if (!dead) setErr(`Chưa mở được phần ${s.n.toLowerCase()}.`); } n++; if (!dead) setLoad(n / SYS.length); }));
    const ray = new THREE.Raycaster(); let down = { x: 0, y: 0 };
    const pd = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; }; const pu = (e: PointerEvent) => { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return; const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), cam); const all = [...meshes.values()].flat().filter((m) => m.visible); const hits = ray.intersectObjects(all, false); const only = visible.size === 1 && visible.has("teg"); const hit = hits.find((h) => only || PARTS.get(h.object.userData.id)!.s !== "teg"); if (hit) { sel = hit.object.userData.id; apply(); answer.current(PARTS.get(sel!)!); } };
    renderer.domElement.addEventListener("pointerdown", pd); renderer.domElement.addEventListener("pointerup", pu);
    // Chỉ vẽ lại khi hình có thay đổi, để máy yếu không bị nóng và đơ.
    const loop = () => { raf = requestAnimationFrame(loop); if (ctl.update() || dirty) { dirty = false; renderer.render(scene, cam); } }; loop();
    api.current = { show: (s) => { visible = s; apply(); frame(); }, select: (id) => { sel = id; apply(); }, reset: frame };
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose(); root.traverse((o) => { (o as THREE.Mesh).geometry?.dispose(); }); mats.forEach((m) => m.dispose()); hl.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); api.current = null; };
  }, []);
  const show = (s: string[]) => { const x = new Set(s); setOn(x); api.current?.show(x); };
  const ask = () => { const q = QUIZ[Math.floor(Math.random() * QUIZ.length)]; const p = [...PARTS.values()].find((x) => base(x.n) === q)!; show([p.s]); setQuiz(q); setMsg(""); setPick(null); api.current?.select(null); };
  return (
    <div><Head title="Cơ thể người 3D" sub="Kéo để xoay, lăn chuột để phóng to, bấm vào một bộ phận để xem tên." />
      <div className="grid gap-5 lg:grid-cols-[1fr_300px]"><div><div className="mb-3 flex flex-wrap gap-2">{VIEWS.map(([n, s]) => <button key={n} className={s.length === on.size && s.every((x) => on.has(x)) ? "btn-main !px-3 !py-1.5" : "btn-soft !px-3 !py-1.5"} onClick={() => { show(s); setQuiz(null); }}>{n}</button>)}<button className="btn-soft !px-3 !py-1.5" onClick={() => api.current?.reset()}>Về góc ban đầu</button></div><div ref={box} data-testid="body3d" className="h-[68vh] overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-white to-slate-200" />{load < 1 && !err && <div className="mt-2"><Bar value={load * 100} label="Đang mở mô hình" /><p className="text-sm text-slate-600">Đang mở mô hình...</p></div>}{err && <p role="alert" className="mt-2 text-rose-800">{err}</p>}</div>
        <aside className="space-y-4"><section className="card" aria-live="polite">{quiz ? <><p className="text-slate-600">Tìm và bấm vào</p><p className="text-2xl font-bold text-teal-800">{quiz}</p><p className="mt-2">{msg}</p><p className="mt-2 text-sm text-slate-600">Đúng {score[0]}/{score[1]} lần bấm</p></> : pick ? <><h2 className="text-xl font-bold">{pick.n}</h2><p className="text-sm text-slate-600">{SYS.find((s) => s.k === pick.s)!.n}</p><p className="mt-2">{pick.d}</p></> : <p>Bấm vào một bộ phận trên mô hình để xem tên và chức năng.</p>}<div className="mt-3 flex gap-2"><button className="btn-main" disabled={load < 1} onClick={ask}>{quiz ? "Câu khác" : "Chơi tìm bộ phận"}</button>{quiz && <button className="btn-soft" onClick={() => { setQuiz(null); setMsg(""); }}>Thôi</button>}</div></section>
          <section className="card"><h2 className="mb-2 font-bold">Bật, tắt từng hệ</h2>{SYS.map((s) => <label key={s.k} className="flex cursor-pointer items-center gap-2 py-1" title={s.d}><input type="checkbox" className="h-4 w-4 accent-teal-700" checked={on.has(s.k)} onChange={() => show(on.has(s.k) ? [...on].filter((x) => x !== s.k) : [...on, s.k])} />{s.n}</label>)}</section></aside></div></div>
  );
}
