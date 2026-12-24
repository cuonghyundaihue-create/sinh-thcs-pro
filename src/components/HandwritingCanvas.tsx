import React, { useEffect, useRef, useState } from "react";
import { Eraser, PenTool, Plus, Redo2, Trash2, Undo2, Upload } from "lucide-react";

interface HandwritingCanvasProps {
  value: string[];
  onChange: (images: string[]) => void;
  disabled?: boolean;
}

type PaperStyle = "grid" | "lined" | "blank";

const INK_COLORS = [
  { id: "blue", label: "Mực xanh", hex: "#1d4ed8" },
  { id: "black", label: "Mực đen", hex: "#0f172a" },
  { id: "red", label: "Mực đỏ", hex: "#dc2626" }
];

const PEN_SIZES = [
  { id: "thin", label: "Mảnh", width: 2 },
  { id: "med", label: "Vừa", width: 3.5 },
  { id: "bold", label: "Đậm", width: 6 }
];

export const HandwritingCanvas: React.FC<HandwritingCanvasProps> = ({ value, onChange, disabled = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pages, setPages] = useState<string[]>(value.length > 0 ? value : [""]);
  const [activePage, setActivePage] = useState(0);
  const [tool, setTool] = useState<"pen" | "eraser">("pen");
  const [inkColor, setInkColor] = useState(INK_COLORS[0].hex);
  const [penWidth, setPenWidth] = useState(3.5);
  const [paperStyle, setPaperStyle] = useState<PaperStyle>("grid");
  const [isDrawing, setIsDrawing] = useState(false);
  const [undoStack, setUndoStack] = useState<Record<number, string[]>>({});
  const [redoStack, setRedoStack] = useState<Record<number, string[]>>({});
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  const drawBackground = (ctx: CanvasRenderingContext2D, w: number, h: number, style: PaperStyle) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    if (style === "grid") {
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Red notebook margin line
      ctx.strokeStyle = "#fecaca";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(56, 0);
      ctx.lineTo(56, h);
      ctx.stroke();
    } else if (style === "lined") {
      ctx.strokeStyle = "#dbeafe";
      ctx.lineWidth = 1;
      for (let y = 32; y <= h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "#fecaca";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(56, 0);
      ctx.lineTo(56, h);
      ctx.stroke();
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    drawBackground(ctx, canvas.width, canvas.height, paperStyle);
    const dataUrl = pages[activePage];
    if (dataUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = dataUrl;
    }
  }, [activePage, paperStyle]);

  const emitPages = (nextPages: string[]) => {
    setPages(nextPages);
    onChange(nextPages.filter((p) => p.length > 0));
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height
    };
  };

  const pushUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const snap = canvas.toDataURL("image/png");
    setUndoStack((prev) => ({
      ...prev,
      [activePage]: [...(prev[activePage] || []).slice(-15), snap]
    }));
    setRedoStack((prev) => ({ ...prev, [activePage]: [] }));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndo();
    setIsDrawing(true);
    lastPosRef.current = getCoords(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || disabled) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !lastPosRef.current) return;

    const pt = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = tool === "eraser" ? "#ffffff" : inkColor;
    ctx.lineWidth = tool === "eraser" ? penWidth * 4.5 : penWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastPosRef.current = pt;
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    lastPosRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const next = [...pages];
    next[activePage] = url;
    emitPages(next);
  };

  const handleUndo = () => {
    const stack = undoStack[activePage] || [];
    if (stack.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const current = canvas.toDataURL("image/png");
    const prevUrl = stack[stack.length - 1];
    setUndoStack((u) => ({ ...u, [activePage]: stack.slice(0, -1) }));
    setRedoStack((r) => ({ ...r, [activePage]: [...(r[activePage] || []), current] }));

    const img = new Image();
    img.onload = () => {
      drawBackground(ctx, canvas.width, canvas.height, paperStyle);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const next = [...pages];
      next[activePage] = prevUrl;
      emitPages(next);
    };
    img.src = prevUrl;
  };

  const handleRedo = () => {
    const stack = redoStack[activePage] || [];
    if (stack.length === 0) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const current = canvas.toDataURL("image/png");
    const nextUrl = stack[stack.length - 1];
    setRedoStack((r) => ({ ...r, [activePage]: stack.slice(0, -1) }));
    setUndoStack((u) => ({ ...u, [activePage]: [...(u[activePage] || []), current] }));

    const img = new Image();
    img.onload = () => {
      drawBackground(ctx, canvas.width, canvas.height, paperStyle);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const next = [...pages];
      next[activePage] = nextUrl;
      emitPages(next);
    };
    img.src = nextUrl;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    pushUndo();
    drawBackground(ctx, canvas.width, canvas.height, paperStyle);
    const next = [...pages];
    next[activePage] = "";
    emitPages(next);
  };

  const handleAddPage = () => {
    const next = [...pages, ""];
    setPages(next);
    setActivePage(next.length - 1);
  };

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (canvas && ctx && result) {
        pushUndo();
        const img = new Image();
        img.onload = () => {
          drawBackground(ctx, canvas.width, canvas.height, "blank");
          const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
          const merged = canvas.toDataURL("image/png");
          const next = [...pages];
          next[activePage] = merged;
          emitPages(next);
        };
        img.src = result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTool("pen")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              tool === "pen" ? "bg-emerald-700 text-white shadow-sm" : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            <PenTool className="w-3.5 h-3.5" /> Bút viết
          </button>
          <button
            type="button"
            onClick={() => setTool("eraser")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              tool === "eraser" ? "bg-emerald-700 text-white shadow-sm" : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Eraser className="w-3.5 h-3.5" /> Tẩy
          </button>

          <div className="h-5 w-px bg-slate-300 mx-1" />

          {INK_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              title={c.label}
              onClick={() => {
                setInkColor(c.hex);
                setTool("pen");
              }}
              className={`w-6 h-6 rounded-full border-2 transition ${
                inkColor === c.hex && tool === "pen" ? "border-emerald-500 scale-110 ring-2 ring-emerald-200" : "border-white shadow-sm"
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}

          <div className="h-5 w-px bg-slate-300 mx-1" />

          {PEN_SIZES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setPenWidth(s.width)}
              className={`px-2 py-1 rounded-md text-xs font-medium transition ${
                penWidth === s.width ? "bg-emerald-100 text-emerald-800" : "text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {s.label}
            </button>
          ))}

          <div className="h-5 w-px bg-slate-300 mx-1" />

          <select aria-label="Kiểu giấy"
            value={paperStyle}
            onChange={(e) => setPaperStyle(e.target.value as PaperStyle)}
            className="text-xs font-medium bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-slate-700"
          >
            <option value="grid">Vở ô ly</option>
            <option value="lined">Giấy kẻ ngang</option>
            <option value="blank">Giấy trắng</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            title="Hoàn tác"
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            title="Làm lại"
            className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClear}
            title="Xóa trang"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-rose-600 hover:bg-rose-50"
          >
            <Trash2 className="w-3.5 h-3.5" /> Xóa trang
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Upload className="w-3.5 h-3.5" /> Tải ảnh bài làm
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/jpg"
            className="hidden"
            onChange={handleUploadPhoto}
          />
        </div>
      </div>

      {/* Canvas */}
      <div className="relative bg-slate-100 p-2">
        <canvas
          ref={canvasRef}
          width={860}
          height={380}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className="w-full h-[320px] rounded-xl border border-slate-200 bg-white touch-none cursor-crosshair shadow-inner"
        />
      </div>

      {/* Multi-page footer */}
      <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-t border-slate-200 text-xs">
        <div className="flex items-center gap-1.5">
          {pages.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActivePage(idx)}
              className={`px-2.5 py-1 rounded-md font-semibold transition ${
                activePage === idx ? "bg-emerald-700 text-white" : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              Trang {idx + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddPage}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-dashed border-emerald-300 text-emerald-700 font-semibold hover:bg-emerald-50"
          >
            <Plus className="w-3.5 h-3.5" /> Thêm trang
          </button>
        </div>
        <span className="text-slate-500">Hỗ trợ chuột, bút cảm ứng & tải ảnh chụp vở (.png/.jpg)</span>
      </div>
    </div>
  );
};
