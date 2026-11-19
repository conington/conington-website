"use client";

import { useEffect, useRef, useState } from "react";

const PAPER = "#f7f4ee";
const COLORS = [
  { id: "ink", label: "Black", value: "#1b1520" },
  { id: "cranberry", label: "Cranberry", value: "#d94b5a" },
  { id: "pine", label: "Pine", value: "#1d3b30" },
  { id: "ice", label: "Ice", value: "#7ea8b8" },
  { id: "plum", label: "Plum", value: "#6d3a78" },
  { id: "cream", label: "Cream", value: "#f6f1e6" },
];
const SIZES = [
  { id: "thin", label: "Thin pen", size: 0.012 },
  { id: "thick", label: "Thick pen", size: 0.045 },
];

type Point = { x: number; y: number };
type Stroke = { color: string; size: number; points: Point[] };

export function DrawPad({ onDone, disabled }: { onDone: (image: string) => void; disabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [color, setColor] = useState(COLORS[0]?.value ?? "#1b1520");
  const [size, setSize] = useState(SIZES[1]?.size ?? 0.045);
  const drawing = useRef<Stroke | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    ctx.clearRect(0, 0, width, width);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, width, width);
    for (const stroke of strokes) {
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = Math.max(2, stroke.size * width);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      stroke.points.forEach((point, index) => {
        const x = point.x * width;
        const y = point.y * width;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }, [strokes]);

  function point(event: React.PointerEvent<HTMLCanvasElement>): Point {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        className="wg-pad"
        width={640}
        height={640}
        aria-label="Drawing pad"
        onPointerDown={(event) => {
          if (disabled) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drawing.current = { color, size, points: [point(event)] };
          setStrokes((current) => [...current, drawing.current as Stroke]);
        }}
        onPointerMove={(event) => {
          if (!drawing.current) return;
          drawing.current.points.push(point(event));
          setStrokes((current) => current.slice());
        }}
        onPointerUp={() => {
          drawing.current = null;
        }}
      />
      <div className="wg-row" style={{ marginTop: 10 }}>
        {COLORS.map((ink) => (
          <button key={ink.id} type="button" className="wg-btn" aria-pressed={color === ink.value} aria-label={ink.label} onClick={() => setColor(ink.value)} style={{ background: ink.value, color: ink.id === "cream" || ink.id === "ice" ? "#16131a" : "#f6f1e6" }}>
            {ink.label}
          </button>
        ))}
        {SIZES.map((pen) => (
          <button key={pen.id} type="button" className="wg-btn ice" aria-pressed={size === pen.size} onClick={() => setSize(pen.size)}>
            {pen.label}
          </button>
        ))}
        <button type="button" className="wg-btn ice" onClick={() => { setColor(PAPER); }}>
          Eraser
        </button>
        <button type="button" className="wg-btn ice" onClick={() => setStrokes((current) => current.slice(0, -1))}>
          Undo
        </button>
        <button
          type="button"
          className="wg-btn"
          disabled={disabled || strokes.length === 0}
          onClick={() => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            onDone(canvas.toDataURL("image/jpeg", 0.62));
          }}
        >
          Done
        </button>
        <button type="button" className="wg-btn wg-warn" onClick={() => setStrokes([])}>
          Clear
        </button>
      </div>
    </div>
  );
}
