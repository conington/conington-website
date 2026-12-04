"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";

const PAPER = "#f4efe6";
const TARGET_BYTES = 40 * 1024;
const EXPORT_SIZE = 400;

export const INK_COLORS = [
  { id: "black", label: "Black", value: "#111" },
  { id: "white", label: "White", value: "#fff" },
  { id: "cream", label: "Cream", value: "#f2ede2" },
  { id: "red", label: "Red", value: "#d62828" },
  { id: "hot-pink", label: "Hot pink", value: "#ea4383" },
  { id: "red-orange", label: "Red-orange", value: "#e4572e" },
  { id: "orange", label: "Orange", value: "#f77f00" },
  { id: "yellow", label: "Yellow", value: "#ffd60a" },
  { id: "green", label: "Green", value: "#2a9d3f" },
  { id: "dark-green", label: "Dark green", value: "#1b5e20" },
  { id: "ice-blue", label: "Ice blue", value: "#8ecae6" },
  { id: "blue", label: "Blue", value: "#1d4ed8" },
  { id: "purple", label: "Purple", value: "#7b2cbf" },
  { id: "brown", label: "Brown", value: "#7a4a2a" },
  { id: "gray", label: "Gray", value: "#8a8a8a" },
] as const;

export const BRUSHES = [
  { id: "thin", label: "Thin brush", name: "Thin", size: 0.016 },
  { id: "medium", label: "Medium brush", name: "Medium", size: 0.04 },
  { id: "thick", label: "Thick brush", name: "Thick", size: 0.075 },
] as const;

type Point = { x: number; y: number };

type Stroke = {
  color: string;
  size: number;
  points: Point[];
};

const INK_KEY = "winter-doodles-ink:v1";

function isStroke(value: unknown): value is Stroke {
  if (!value || typeof value !== "object") return false;
  const stroke = value as Partial<Stroke>;
  return (
    typeof stroke.color === "string" &&
    typeof stroke.size === "number" &&
    Array.isArray(stroke.points) &&
    stroke.points.every(
      (point) =>
        !!point &&
        typeof point === "object" &&
        typeof (point as Point).x === "number" &&
        typeof (point as Point).y === "number",
    )
  );
}

function loadStrokes(): Stroke[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(INK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isStroke) : [];
  } catch {
    return [];
  }
}

function saveStrokes(strokes: readonly Stroke[]) {
  try {
    if (strokes.length === 0) sessionStorage.removeItem(INK_KEY);
    else sessionStorage.setItem(INK_KEY, JSON.stringify(strokes));
  } catch {
    // The drawing still lives in this page if storage is full.
  }
}

export function clearSavedInk() {
  try {
    sessionStorage.removeItem(INK_KEY);
  } catch {
    // Ignore storage failures.
  }
}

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
  deskAction,
  ref,
}: {
  disabled: boolean;
  onInkChange?: (hasInk: boolean) => void;
  deskAction?: React.ReactNode;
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
    strokesRef.current = loadStrokes();
    redraw();
    publishInk();
  }, [redraw, publishInk]);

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
    saveStrokes(strokesRef.current);
    redraw();
    publishInk();
  }

  function clear() {
    strokesRef.current = [];
    activeRef.current = null;
    saveStrokes(strokesRef.current);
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
    saveStrokes(strokesRef.current);
    redraw();
    publishInk();
  }

  return (
    <div className="wd-studio">
      <div className="wd-canvas-slot">
        <div className="wd-canvas-wrap" ref={wrapRef}>
          <canvas
            ref={canvasRef}
            className="wd-canvas"
            aria-label="Drawing canvas"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            onContextMenu={(event) => event.preventDefault()}
          />
          {disabled ? <p className="wd-canvas-lock">Sheet&apos;s closed</p> : null}
        </div>
      </div>
      <div className="wd-tin" role="group" aria-label="Ink colors">
        {INK_COLORS.map((swatch) => (
          <button
            key={swatch.id}
            type="button"
            className={`wd-marker${color === swatch.value ? " is-on" : ""}`}
            aria-label={swatch.label}
            title={swatch.label}
            aria-pressed={color === swatch.value}
            disabled={disabled}
            onClick={() => chooseColor(swatch.value)}
          >
            <span className="wd-marker-swatch" style={{ background: swatch.value }} />
            <span className="wd-marker-name">{swatch.label}</span>
          </button>
        ))}
      </div>
      <div className="wd-desk-tools">
        <div className="wd-nibs" role="group" aria-label="Brush size">
          {BRUSHES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`wd-nib${brush === entry.id ? " is-on" : ""}`}
              aria-label={entry.label}
              aria-pressed={brush === entry.id}
              disabled={disabled}
              onClick={() => chooseBrush(entry)}
            >
              <span className={`wd-nib-tip wd-nib-tip-${entry.id}`} />
              <span className="wd-nib-name">{entry.name}</span>
            </button>
          ))}
        </div>
        <button className="wd-eraser-tool" type="button" onClick={undo} disabled={disabled || !canUndo} aria-label="Undo">
          Undo
        </button>
        <button className="wd-scrap" type="button" onClick={clear} disabled={disabled || !canUndo} aria-label="Clear drawing">
          Clear
        </button>
        {deskAction}
      </div>
    </div>
  );
}
