"use client";

import { useId, useMemo, useState } from "react";
import type { TimeseriesPoint } from "@/lib/dashboard/types";

// Datas em pt-BR, sem ano (rótulo do eixo). Determinístico (UTC).
const SHORT_FMT = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "UTC",
});

const LONG_FMT = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

type Props = {
  data: TimeseriesPoint[];
  ariaLabel: string;
};

export function LineChart({ data, ariaLabel }: Props) {
  const clipId = useId();
  const gradId = useId();
  const [hover, setHover] = useState<number | null>(null);

  const width = 720;
  const height = 260;
  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const { points, maxY, minY, ticksY, ticksX } = useMemo(() => {
    if (data.length === 0) {
      return {
        points: [] as { x: number; y: number; p: TimeseriesPoint }[],
        maxY: 30,
        minY: 0,
        ticksY: [0, 10, 20, 30],
        ticksX: [] as { x: number; label: string }[],
      };
    }
    const rates = data.map((d) => d.rate);
    const rawMax = Math.max(...rates, 5);
    const rawMin = Math.min(...rates, 0);
    // Arredonda topo para múltiplo de 5 para escala limpa.
    const maxY = Math.ceil(Math.max(rawMax + 2, 5) / 5) * 5;
    const minY = Math.max(0, Math.floor(rawMin / 5) * 5);
    const range = maxY - minY || 1;

    const pts = data.map((p, i) => {
      const x = data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW;
      const y = innerH - ((p.rate - minY) / range) * innerH;
      return { x, y, p };
    });

    const tickCount = 4;
    const ticksY: number[] = [];
    for (let i = 0; i <= tickCount; i++) {
      ticksY.push(minY + (range * i) / tickCount);
    }

    // Aproximadamente 6 marcações no eixo X.
    const desiredTicks = Math.min(6, data.length);
    const step = Math.max(1, Math.floor(data.length / desiredTicks));
    const ticksX: { x: number; label: string }[] = [];
    for (let i = 0; i < data.length; i += step) {
      ticksX.push({
        x: pts[i].x,
        label: SHORT_FMT.format(new Date(data[i].date + "T00:00:00Z")),
      });
    }
    // Garante última marcação.
    const last = pts[pts.length - 1];
    if (ticksX.length === 0 || ticksX[ticksX.length - 1].x !== last.x) {
      ticksX.push({
        x: last.x,
        label: SHORT_FMT.format(
          new Date(data[data.length - 1].date + "T00:00:00Z"),
        ),
      });
    }

    return { points: pts, maxY, minY, ticksY, ticksX };
  }, [data, innerW, innerH]);

  const pathD = useMemo(() => {
    if (points.length === 0) return "";
    return points
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
  }, [points]);

  const areaD = useMemo(() => {
    if (points.length === 0) return "";
    const first = points[0];
    const last = points[points.length - 1];
    return `M${first.x.toFixed(1)},${innerH} ${points
      .map((p) => `L${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ")} L${last.x.toFixed(1)},${innerH} Z`;
  }, [points, innerH]);

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (points.length === 0) return;
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const local = pt.matrixTransform(ctm.inverse());
    const relX = local.x - padL;
    // Encontra o índice mais próximo.
    let nearest = 0;
    let bestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = Math.abs(points[i].x - relX);
      if (d < bestDist) {
        bestDist = d;
        nearest = i;
      }
    }
    setHover(nearest);
  };

  return (
    <div className="relative">
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="w-full select-none"
        onMouseMove={onMove}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </linearGradient>
          <clipPath id={clipId}>
            <rect x="0" y="0" width={innerW} height={innerH} />
          </clipPath>
        </defs>

        {/* Eixo Y — grade + rótulos */}
        <g transform={`translate(${padL}, ${padT})`}>
          {ticksY.map((t, i) => {
            const y = innerH - ((t - minY) / (maxY - minY || 1)) * innerH;
            return (
              <g key={i}>
                <line
                  x1={0}
                  x2={innerW}
                  y1={y}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />
                <text
                  x={-8}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-slate-500 text-[10px]"
                >
                  {t.toFixed(0)}%
                </text>
              </g>
            );
          })}

          {/* Área + linha */}
          <g clipPath={`url(#${clipId})`}>
            <path d={areaD} fill={`url(#${gradId})`} />
            <path
              d={pathD}
              fill="none"
              stroke="#0369a1"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>

          {/* Eixo X — rótulos */}
          {ticksX.map((t, i) => (
            <text
              key={i}
              x={t.x}
              y={innerH + 18}
              textAnchor="middle"
              className="fill-slate-500 text-[10px]"
            >
              {t.label}
            </text>
          ))}

          {/* Marcador de hover */}
          {hover !== null && points[hover] ? (
            <g>
              <line
                x1={points[hover].x}
                x2={points[hover].x}
                y1={0}
                y2={innerH}
                stroke="#94a3b8"
                strokeDasharray="2 3"
                strokeWidth={1}
              />
              <circle
                cx={points[hover].x}
                cy={points[hover].y}
                r={4}
                fill="#0369a1"
                stroke="#ffffff"
                strokeWidth={2}
              />
            </g>
          ) : null}
        </g>
      </svg>

      {hover !== null && points[hover] ? (
        <Tooltip
          x={points[hover].x + padL}
          y={points[hover].y + padT}
          containerWidth={width}
          point={points[hover].p}
        />
      ) : null}
    </div>
  );
}

function Tooltip({
  x,
  y,
  containerWidth,
  point,
}: {
  x: number;
  y: number;
  containerWidth: number;
  point: TimeseriesPoint;
}) {
  // Posiciona em % do viewBox para acompanhar o redimensionamento.
  const leftPct = (x / containerWidth) * 100;
  const isRight = leftPct > 70;
  return (
    <div
      role="tooltip"
      style={{
        left: `${leftPct}%`,
        top: `${(y / 260) * 100}%`,
        transform: `translate(${isRight ? "-105%" : "5%"}, -110%)`,
      }}
      className="pointer-events-none absolute z-10 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-md"
    >
      <p className="font-medium text-slate-700">
        {LONG_FMT.format(new Date(point.date + "T00:00:00Z"))}
      </p>
      <p className="mt-0.5 text-slate-900">
        Taxa de falta: <span className="font-semibold">{point.rate.toFixed(1)}%</span>
      </p>
    </div>
  );
}
