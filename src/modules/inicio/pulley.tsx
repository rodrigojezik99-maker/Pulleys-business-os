"use client";
import { useRef, useState } from "react";

const TRAVEL = 90;
const ARC = 2 * Math.PI * 52;

/** Rueda del logo: cuatro arcos lima, aro blanco y rayos. */
function Wheel() {
  return (
    <g data-part="wheel">
      <circle cx="80" cy="80" r="52" fill="none" stroke="var(--brand)" strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${ARC / 4 - 18} 18`} strokeDashoffset={-9} />
      <circle cx="80" cy="80" r="37" fill="none" stroke="#fff" strokeWidth="2.5" />
      {[0, 45, 90, 135].map((a) => (
        <line key={a} x1="80" y1={a % 90 ? 43 : 38} x2="80" y2={a % 90 ? 117 : 122} stroke="#fff" strokeOpacity={a % 90 ? 0.25 : 1} strokeWidth="2.5" transform={`rotate(${a} 80 80)`} />
      ))}
      {[45, 135, 225, 315].map((a) => <circle key={a} cx="80" cy="43" r="4" fill="var(--brand)" transform={`rotate(${a} 80 80)`} />)}
      <circle cx="80" cy="80" r="13" fill="var(--deep)" stroke="var(--brand)" strokeWidth="6" />
    </g>
  );
}

/**
 * La polea de Pulleys: la pesa sube a medida que se completan las tareas del día (progress de 0 a 1).
 * También se puede tirar de la manija para jugar; al soltarla vuelve a su lugar.
 */
export function Pulley({ progress, label }: { progress: number; label: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const start = useRef<number | null>(null);
  const [pull, setPull] = useState(0);
  const lift = Math.min(TRAVEL, Math.max(0, progress * TRAVEL + pull));
  const release = () => { start.current = null; setPull(0); };

  return (
    <svg ref={svg} viewBox="-10 0 300 300" role="img" aria-label={label} className="pulley h-full w-full select-none"
      data-drag={pull !== 0 || undefined} data-full={(progress >= 1 && pull === 0) || undefined} style={{ "--lift": lift } as React.CSSProperties}>
      <defs>
        <clipPath id="pulley-handle"><rect x="-20" y="80" width="140" height="240" /></clipPath>
        <clipPath id="pulley-stack"><rect x="160" y="40" width="130" height="260" /></clipPath>
      </defs>

      {/* Estructura */}
      <path d="M80 80V0M206 40V0" stroke="#fff" strokeOpacity="0.18" strokeWidth="6" />
      <path d="M186 58V292M258 58V292" stroke="#fff" strokeOpacity="0.22" strokeWidth="3" />
      <path d="M164 295H280" stroke="#fff" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
      {[0, 1].map((i) => <rect key={i} x="172" y={262 + i * 15} width="100" height="12.5" rx="3" fill="#fff" fillOpacity="0.16" />)}

      {/* Cable quieto: de la rueda grande a la chica */}
      <path d="M24 80A56 56 0 0 1 80 24H206A16 16 0 0 1 222 40" fill="none" stroke="#fff" strokeWidth="3" />
      <Wheel />
      <g data-part="wheel-2">
        <circle cx="206" cy="40" r="12.5" fill="var(--deep)" stroke="var(--brand)" strokeWidth="5" />
        <path d="M206 32V48M198 40H214" stroke="#fff" strokeWidth="2" />
      </g>

      {/* Pesa */}
      <g clipPath="url(#pulley-stack)">
        <g data-part="stack">
          <path d="M222 -60V190" stroke="#fff" strokeWidth="3" />
          <rect x="213" y="172" width="18" height="16" rx="4" fill="#fff" />
          {[0, 1, 2, 3, 4].map((i) => <rect key={i} x="172" y={187 + i * 15} width="100" height="12.5" rx="3" fill="var(--brand)" fillOpacity={1 - i * 0.07} />)}
        </g>
      </g>

      {/* Manija */}
      <g clipPath="url(#pulley-handle)">
        <g data-part="handle" className="grab"
          onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => {
            if (start.current === null) return;
            const scale = 300 / svg.current!.getBoundingClientRect().height;
            setPull((e.clientY - start.current) * scale || 0.01);
          }}
          onPointerUp={release} onPointerCancel={release}>
          <path d="M24 -40V126" stroke="#fff" strokeWidth="3" />
          <path d="M24 124L4 152H44Z" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
          <rect x="-4" y="147" width="56" height="12" rx="6" fill="var(--brand)" />
          <rect x="-16" y="100" width="80" height="80" fill="transparent" />
        </g>
      </g>
    </svg>
  );
}
