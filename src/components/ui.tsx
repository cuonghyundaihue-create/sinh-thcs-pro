import { useEffect, useState, type ReactNode } from "react";
import { Pause, Volume2 } from "lucide-react";
import { useStore } from "../store";
import { DIFF, type Difficulty } from "../types";

export const Head = ({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) => <header className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold text-slate-900">{title}</h1>{sub && <p className="mt-0.5 text-slate-600">{sub}</p>}</div>{children}</header>;
export const Level = ({ d }: { d: Difficulty }) => <span className={`tag ${DIFF[d].tone}`}>{DIFF[d].name}</span>;
export const Bar = ({ value, label, tone = "bg-teal-600" }: { value: number; label: string; tone?: string }) => <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>;
export const Pic = ({ k, alt, className = "" }: { k: string; alt: string; className?: string }) => <img src={`./images/${k}.webp`} alt={alt} loading="lazy" className={`object-contain ${className}`} />;
export const Tabs = <K extends string>({ items, value, onChange }: { items: [K, string][]; value: K; onChange: (k: K) => void }) => <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200" role="tablist">{items.map(([k, n]) => <button key={k} role="tab" aria-selected={k === value} onClick={() => onChange(k)} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${k === value ? "border-teal-700 text-teal-800" : "border-transparent text-slate-600 hover:text-slate-900"}`}>{n}</button>)}</div>;
export const Empty = ({ text, action }: { text: string; action?: ReactNode }) => <div className="card grid place-items-center gap-3 py-12 text-center text-slate-600"><p className="max-w-md">{text}</p>{action}</div>;

/* Một máy đọc dùng chung: bấm đoạn khác thì đoạn đang đọc dừng lại. */
let el: HTMLAudioElement | null = null; let current = ""; const subs = new Set<() => void>();
const ping = () => { if (el) el.dataset.playing = el.paused ? "0" : "1"; subs.forEach((f) => f()); };
export function stopAudio() { el?.pause(); current = ""; ping(); }
function ensure() { if (!el) { el = document.createElement("audio"); el.hidden = true; document.body.appendChild(el); el.onended = () => { const next = queue.shift(); if (next) start(next); else stopAudio(); }; el.onpause = ping; el.onplay = ping; } return el; }
let queue: string[] = []; let rate = 1;
function start(k: string) { const a = ensure(); current = k; a.src = `./audio/${k}.mp3`; a.playbackRate = rate; a.play().catch(() => stopAudio()); ping(); }
export const playList = (keys: string[], r: number) => { rate = r; queue = keys.slice(1); start(keys[0]); };
export function useAudio() { const [, f] = useState(0); useEffect(() => { const g = () => f((n) => n + 1); subs.add(g); return () => { subs.delete(g); }; }, []); return { current, playing: !!el && !el.paused && !!current }; }
export function Speak({ k, label = "Nghe đọc", small }: { k: string | string[]; label?: string; small?: boolean }) {
  const { db } = useStore(); const a = useAudio(); const keys = Array.isArray(k) ? k : [k]; const on = a.playing && keys.includes(a.current);
  return <button type="button" className={small ? "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-semibold text-teal-800 hover:bg-teal-50" : "btn-soft"} aria-label={on ? "Dừng đọc" : label} onClick={() => (on ? stopAudio() : playList(keys, db.settings.audioRate))}>{on ? <Pause size={16} /> : <Volume2 size={16} />}{on ? "Dừng đọc" : label}</button>;
}
