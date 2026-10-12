"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

const PAPER = "#fff6e8";
const TARGET_BYTES = 40 * 1024;
const EXPORT_SIZE = 400;

export const INK_COLORS = [
  { id: "ink", label: "Black", value: "#1a1020" },
  { id: "plum", label: "Plum", value: "#5c2a57" },
  { id: "berry", label: "Berry", value: "#7a2438" },
  { id: "pumpkin", label: "Pumpkin", value: "#e36b2c" },
  { id: "mustard", label: "Mustard", value: "#e2b33c" },
  { id: "forest", label: "Forest", value: "#1f6b45" },
  { id: "cream", label: "Cream", value: "#f3e2c4" },
  { id: "white", label: "White", value: "#ffffff" },
] as const;

export const BRUSHES = [
  { id: "thin", label: "Thin brush", size: 0.012 },
  { id: "medium", label: "Medium brush", size: 0.03 },
  { id: "thick", label: "Thick brush", size: 0.062 },
] as const;

type Point = { x: number; y: number };

type Stroke = {
  color: string;
  size: number;
  points: Point[];
};

export type DoodleCanvasHandle = {
  hasInk: () => boolean;
  toImage: () => Promise<string | null>;
};

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function paint(ctx: CanvasRenderingContext2D, strokes: readonly Stroke[], size: number) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, size, size);
  for (const stroke of strokes) {
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = Math.max(1, stroke.size * size);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const [first] = stroke.points;
    if (!first) continue;
    if (stroke.points.length === 1) {
      ctx.beginPath();
      ctx.arc(first.x * size, first.y * size, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(first.x * size, first.y * size);
    for (const point of stroke.points.slice(1)) {
      ctx.lineTo(point.x * size, point.y * size);
    }
    ctx.stroke();
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the doodle."));
    };
    reader.onerror = () => reject(new Error("Could not read the doodle."));
    reader.readAsDataURL(blob);
  });
}

export async function exportDrawing(strokes: readonly Stroke[]): Promise<string | null> {
  if (strokes.length === 0) return null;
  const canvas = document.createElement("canvas");
  canvas.width = EXPORT_SIZE;
  canvas.height = EXPORT_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  paint(ctx, strokes, EXPORT_SIZE);
  const groups = [
    { type: "image/webp", qualities: [0.72, 0.56, 0.4, 0.28] },
    { type: "image/jpeg", qualities: [0.72, 0.56, 0.4, 0.28] },
  ];
  let fallback: Blob | null = null;
  for (const group of groups) {
    for (const quality of group.qualities) {
      const blob = await toBlob(canvas, group.type, quality);
      if (!blob || blob.type !== group.type) break;
      fallback = blob;
      if (blob.size <= TARGET_BYTES) return blobToDataUrl(blob);
    }
  }
  if (fallback && fallback.size <= 150 * 1024) return blobToDataUrl(fallback);
  return null;
}

export function DoodleCanvas({
  disabled,
  onInkChange,
  ref,
}: {
  disabled: boolean;
  onInkChange?: (hasInk: boolean) => void;
  ref?: React.Ref<DoodleCanvasHandle | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeRef = useRef<Stroke | null>(null);
  const colorRef = useRef<string>(INK_COLORS[0].value);
  const sizeRef = useRef<number>(BRUSHES[1].size);
  const disabledRef = useRef(disabled);
  const [color, setColor] = useState<string>(INK_COLORS[0].value);
  const [brush, setBrush] = useState<(typeof BRUSHES)[number]["id"]>("medium");
  const [canUndo, setCanUndo] = useState(false);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const strokes = activeRef.current ? [...strokesRef.current, activeRef.current] : strokesRef.current;
    paint(ctx, strokes, canvas.width);
  }, []);

  const publishInk = useCallback(() => {
    setCanUndo(strokesRef.current.length > 0);
    onInkChange?.(strokesRef.current.length > 0);
  }, [onInkChange]);

  useImperativeHandle(
    ref,
    () => ({
      hasInk: () => strokesRef.current.length > 0 || (activeRef.current?.points.length ?? 0) > 0,
      toImage: () => {
        const active = activeRef.current;
        if (active && active.points.length > 0) {
          strokesRef.current = [...strokesRef.current, active];
          activeRef.current = null;
        }
        return exportDrawing(strokesRef.current);
      },
    }),
    [],
  );

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const fit = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.max(1, Math.round(rect.width * dpr));
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      redraw();
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [redraw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const block = (event: TouchEvent) => {
      if (disabledRef.current) return;
      if (event.cancelable) event.preventDefault();
    };
    canvas.addEventListener("touchmove", block, { passive: false });
    return () => canvas.removeEventListener("touchmove", block);
  }, []);

  function chooseColor(next: string) {
    colorRef.current = next;
    setColor(next);
  }

  function chooseBrush(next: (typeof BRUSHES)[number]) {
    sizeRef.current = next.size;
    setBrush(next.id);
  }

  function undo() {
    strokesRef.current = strokesRef.current.slice(0, -1);
    activeRef.current = null;
    redraw();
    publishInk();
  }

  function clear() {
    strokesRef.current = [];
    activeRef.current = null;
    redraw();
    publishInk();
  }

  function locate(event: React.PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };
  }

  function pointsFrom(event: React.PointerEvent<HTMLCanvasElement>): Point[] {
    const native = event.nativeEvent;
    const list = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [native];
    const rect = event.currentTarget.getBoundingClientRect();
    return list.map((entry) => ({
      x: clamp01((entry.clientX - rect.left) / rect.width),
      y: clamp01((entry.clientY - rect.top) / rect.height),
    }));
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    activeRef.current = { color: colorRef.current, size: sizeRef.current, points: [locate(event)] };
    redraw();
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled || !activeRef.current) return;
    if (event.pointerId != null && !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    event.preventDefault();
    activeRef.current.points.push(...pointsFrom(event));
    redraw();
  }

  function finishStroke() {
    const active = activeRef.current;
    activeRef.current = null;
    if (!active || active.points.length === 0) return;
    strokesRef.current = [...strokesRef.current, active];
    redraw();
    publishInk();
  }

  return (
    <div className="md-studio">
      <div className="md-canvas-wrap" ref={wrapRef}>
        <canvas
          ref={canvasRef}
          className="md-canvas"
          aria-label="Drawing canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onContextMenu={(event) => event.preventDefault()}
        />
        {disabled ? <p className="md-canvas-lock">Sheet&apos;s closed</p> : null}
      </div>
      <div className="md-tools">
        <div className="md-tool-block">
          <p className="md-tool-label" aria-hidden="true">
            Inks
          </p>
          <div className="md-colors" role="group" aria-label="Ink colors">
            {INK_COLORS.map((swatch) => (
              <button
                key={swatch.id}
                type="button"
                className={`md-swatch${color === swatch.value ? " is-on" : ""}`}
                aria-label={swatch.label}
                aria-pressed={color === swatch.value}
                disabled={disabled}
                onClick={() => chooseColor(swatch.value)}
              >
                <span className="md-ink" style={{ background: swatch.value }} />
              </button>
            ))}
          </div>
        </div>
        <div className="md-tool-block">
          <p className="md-tool-label" aria-hidden="true">
            Point
          </p>
          <div className="md-brushes" role="group" aria-label="Brush size">
            {BRUSHES.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`md-brush${brush === entry.id ? " is-on" : ""}`}
                aria-label={entry.label}
                aria-pressed={brush === entry.id}
                disabled={disabled}
                onClick={() => chooseBrush(entry)}
              >
                <span style={{ width: `${10 + entry.size * 150}px`, height: `${10 + entry.size * 150}px` }} />
              </button>
            ))}
          </div>
        </div>
        <div className="md-tool-actions">
          <button className="md-btn md-eraser" type="button" onClick={undo} disabled={disabled || !canUndo} aria-label="Undo">
            Eraser
          </button>
          <button
            className="md-btn md-btn-secondary"
            type="button"
            onClick={clear}
            disabled={disabled || !canUndo}
            aria-label="Clear drawing"
          >
            New sheet
          </button>
        </div>
      </div>
    </div>
  );
}
