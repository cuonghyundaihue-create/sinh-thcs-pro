import { useEffect, useState } from "react";
import type { UpdateStatus } from "../types";
let last: UpdateStatus | null = null;
export function useUpdate() { const [s, set] = useState<UpdateStatus | null>(last); useEffect(() => window.studyApp?.onUpdateStatus((p) => { last = p; set(p); }), []); return s; }
export function UpdateBanner() {
  const s = useUpdate(); const [hide, setHide] = useState(false);
  if (s?.status !== "downloaded" || hide) return null;
  return <div className="flex items-center justify-between gap-3 bg-teal-800 px-6 py-2.5 text-sm text-white"><span>{s.message}</span><span className="flex gap-2"><button className="rounded-md bg-white px-3 py-1 font-semibold text-teal-900" onClick={() => window.studyApp?.installUpdate()}>Cài và mở lại ngay</button><button className="rounded-md px-3 py-1 hover:bg-teal-700" onClick={() => setHide(true)}>Để sau</button></span></div>;
}
