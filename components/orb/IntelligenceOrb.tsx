"use client";

import { memo, useMemo, type CSSProperties } from "react";
import type { AIState } from "@/lib/ai/types";
import { useFridayStore } from "@/store/friday-store";

const CENTER_X = 360;
const CENTER_Y = 210;

const statePalette: Record<
  AIState,
  {
    accent: string;
    danger: string;
    glow: string;
    pulse: number;
    scan: string;
    speed: number;
  }
> = {
  EXECUTING: {
    accent: "#ff7a18",
    danger: "#ff3b18",
    glow: "rgba(255, 86, 20, 0.42)",
    pulse: 1.065,
    scan: "#ff3b18",
    speed: 0.72,
  },
  IDLE: {
    accent: "#ff7a18",
    danger: "#ff4c1c",
    glow: "rgba(255, 122, 24, 0.32)",
    pulse: 1.025,
    scan: "#ff9d2e",
    speed: 1,
  },
  LISTENING: {
    accent: "#20d6c7",
    danger: "#ff7a18",
    glow: "rgba(32, 214, 199, 0.34)",
    pulse: 1.04,
    scan: "#20d6c7",
    speed: 0.86,
  },
  SPEAKING: {
    accent: "#27e0c9",
    danger: "#ff7a18",
    glow: "rgba(39, 224, 201, 0.38)",
    pulse: 1.058,
    scan: "#27e0c9",
    speed: 0.8,
  },
  SUCCESS: {
    accent: "#44f0a6",
    danger: "#20d6c7",
    glow: "rgba(68, 240, 166, 0.32)",
    pulse: 1.05,
    scan: "#44f0a6",
    speed: 0.92,
  },
  THINKING: {
    accent: "#ffb020",
    danger: "#ff3b18",
    glow: "rgba(255, 176, 32, 0.38)",
    pulse: 1.075,
    scan: "#ffb020",
    speed: 0.62,
  },
};

function polarToCartesian(cx: number, cy: number, rx: number, ry: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180;

  return {
    x: cx + rx * Math.cos(angleInRadians),
    y: cy + ry * Math.sin(angleInRadians),
  };
}

function describeArc(cx: number, cy: number, rx: number, ry: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, rx, ry, endAngle);
  const end = polarToCartesian(cx, cy, rx, ry, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";

  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${rx} ${ry} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const ringData = [
  {
    duration: 28,
    rx: 246,
    ry: 94,
    segments: [
      [12, 286, "orange"],
      [302, 352, "orange"],
    ],
    stroke: 20,
  },
  {
    duration: 20,
    reverse: true,
    rx: 214,
    ry: 78,
    segments: [
      [18, 82, "muted"],
      [112, 206, "orange"],
      [228, 326, "dash"],
    ],
    stroke: 8,
  },
  {
    duration: 16,
    rx: 180,
    ry: 62,
    segments: [
      [20, 104, "cyan"],
      [128, 252, "orange"],
      [286, 338, "danger"],
    ],
    stroke: 9,
  },
  {
    duration: 12,
    reverse: true,
    rx: 144,
    ry: 48,
    segments: [
      [36, 162, "orange"],
      [190, 286, "cyan"],
      [306, 344, "danger"],
    ],
    stroke: 7,
  },
  {
    duration: 10,
    rx: 112,
    ry: 36,
    segments: [
      [8, 126, "orange"],
      [162, 244, "muted"],
      [278, 338, "cyan"],
    ],
    stroke: 5,
  },
  {
    duration: 8,
    reverse: true,
    rx: 82,
    ry: 28,
    segments: [
      [28, 144, "orange"],
      [188, 330, "muted"],
    ],
    stroke: 3,
  },
] as const;

const hexLines = [
  "326,101 340,93 354,101 354,118 340,126 326,118 326,101",
  "385,94 401,85 417,94 417,113 401,122 385,113 385,94",
  "440,109 457,99 474,109 474,128 457,138 440,128 440,109",
  "287,128 302,120 317,128 317,146 302,154 287,146 287,128",
  "491,143 507,134 523,143 523,162 507,171 491,162 491,143",
  "236,163 252,154 268,163 268,182 252,191 236,182 236,163",
] as const;

function segmentColor(kind: "cyan" | "danger" | "dash" | "muted" | "orange", palette: (typeof statePalette)[AIState]) {
  if (kind === "cyan") {
    return "#20d6c7";
  }

  if (kind === "danger") {
    return palette.danger;
  }

  if (kind === "muted") {
    return "rgba(255,122,24,0.34)";
  }

  return palette.accent;
}

function ReactorRing({
  duration,
  palette,
  reverse,
  rx,
  ry,
  segments,
  stroke,
}: {
  duration: number;
  palette: (typeof statePalette)[AIState];
  reverse?: boolean;
  rx: number;
  ry: number;
  segments: readonly (readonly [number, number, "cyan" | "danger" | "dash" | "muted" | "orange"])[];
  stroke: number;
}) {
  return (
    <g
      className={`friday-reactor-ring${reverse ? " is-reverse" : ""}`}
      style={{ "--ring-duration": `${duration * palette.speed}s` } as CSSProperties}
    >
      <ellipse
        className="friday-reactor-dashed-band"
        cx={CENTER_X}
        cy={CENTER_Y}
        fill="none"
        rx={rx}
        ry={ry}
        stroke="rgba(255,122,24,0.12)"
        strokeDasharray="4 14"
        strokeWidth={Math.max(1, stroke * 0.28)}
      />
      {segments.map(([start, end, kind], index) => (
        <path
          className="friday-reactor-segment"
          key={`${rx}-${start}-${end}-${index}`}
          d={describeArc(CENTER_X, CENTER_Y, rx, ry, start, end)}
          fill="none"
          stroke={segmentColor(kind, palette)}
          strokeDasharray={kind === "dash" ? "10 8" : undefined}
          strokeLinecap="round"
          strokeOpacity={kind === "muted" ? 0.7 : 0.96}
          strokeWidth={stroke}
          style={{ "--segment-delay": `${index * 0.12}s` } as CSSProperties}
        />
      ))}
    </g>
  );
}

function OrbitNode({
  delay,
  duration,
  palette,
  radiusX,
  radiusY,
  reverse,
}: {
  delay: number;
  duration: number;
  palette: (typeof statePalette)[AIState];
  radiusX: number;
  radiusY: number;
  reverse?: boolean;
}) {
  return (
    <g
      className={`friday-reactor-node-orbit${reverse ? " is-reverse" : ""}`}
      style={
        {
          "--node-delay": `${delay}s`,
          "--node-duration": `${duration * palette.speed}s`,
        } as CSSProperties
      }
    >
      <circle
        cx={CENTER_X + radiusX}
        cy={CENTER_Y}
        fill={palette.accent}
        opacity="0.9"
        r="4.5"
        style={{ filter: "url(#fridayNodeGlow)" }}
      />
      <circle
        cx={CENTER_X + radiusX * 0.78}
        cy={CENTER_Y + radiusY * 0.16}
        fill="#20d6c7"
        opacity="0.62"
        r="2.8"
      />
    </g>
  );
}

function IntelligenceOrb() {
  const aiState = useFridayStore((state) => state.aiState);
  const activationBurst = useFridayStore((state) => state.activationBurst);
  const audioLevel = useFridayStore((state) => state.audioLevel);
  const palette = statePalette[aiState];
  const amplitude = Math.min(1, Math.max(0, audioLevel));
  const pulseScale = palette.pulse + amplitude * 0.048;
  const statusCopy = useMemo(() => {
    if (aiState === "LISTENING") {
      return "listening";
    }

    if (aiState === "THINKING") {
      return "processing";
    }

    if (aiState === "SPEAKING") {
      return "speaking";
    }

    if (aiState === "EXECUTING") {
      return "executing";
    }

    if (aiState === "SUCCESS") {
      return "confirmed";
    }

    return "online";
  }, [aiState]);

  return (
    <div
      key={activationBurst}
      className="friday-hud-reactor relative h-full w-full"
      style={{
        "--core-pulse-duration": aiState === "THINKING" ? "0.9s" : "1.8s",
        "--core-scale": String(pulseScale),
        "--friday-core-accent": palette.accent,
        "--friday-core-glow": palette.glow,
      } as CSSProperties}
    >
      <svg
        aria-label="FRIDAY intelligence reactor"
        height="100%"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox="0 0 720 420"
        width="100%"
      >
        <defs>
          <radialGradient cx="50%" cy="50%" id="fridayCoreGradient" r="64%">
            <stop offset="0%" stopColor="rgba(255,122,24,0.4)" />
            <stop offset="48%" stopColor="rgba(0,0,0,0.78)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0.96)" />
          </radialGradient>
          <linearGradient id="fridayRingMetal" x1="0%" x2="100%" y1="0%" y2="0%">
            <stop offset="0%" stopColor="rgba(255,122,24,0.08)" />
            <stop offset="48%" stopColor="rgba(255,122,24,0.76)" />
            <stop offset="100%" stopColor="rgba(255,122,24,0.12)" />
          </linearGradient>
          <filter id="fridayNodeGlow" x="-120%" y="-120%" width="340%" height="340%">
            <feGaussianBlur result="blur" stdDeviation="3" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="fridaySoftGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur result="blur" stdDeviation="7" />
            <feColorMatrix in="blur" result="color" type="matrix" values="1 0 0 0 1  0 0.58 0 0 0.32  0 0 0.18 0 0.02  0 0 0 0.75 0" />
            <feMerge>
              <feMergeNode in="color" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <rect fill="rgba(3,1,0,0.82)" height="420" rx="22" width="720" />
        <g opacity="0.12">
          {Array.from({ length: 18 }, (_, index) => (
            <line key={`v-${index}`} stroke="#ff7a18" strokeWidth="0.8" x1={40 + index * 38} x2={40 + index * 38} y1="0" y2="420" />
          ))}
          {Array.from({ length: 10 }, (_, index) => (
            <line key={`h-${index}`} stroke="#ff7a18" strokeWidth="0.8" x1="0" x2="720" y1={22 + index * 38} y2={22 + index * 38} />
          ))}
        </g>

        <g opacity="0.16">
          {hexLines.map((points) => (
            <polyline key={points} fill="none" points={points} stroke="#20d6c7" strokeWidth="1" />
          ))}
        </g>

        <g className="friday-reactor-core-pulse">
          <ellipse
            cx={CENTER_X}
            cy={CENTER_Y}
            fill="none"
            rx="244"
            ry="92"
            stroke="url(#fridayRingMetal)"
            strokeOpacity="0.28"
            strokeWidth="44"
          />
          {ringData.map((ring) => (
            <ReactorRing key={`${ring.rx}-${ring.ry}`} palette={palette} {...ring} />
          ))}
        </g>

        <g
          className="friday-reactor-scan"
          style={{ "--scan-duration": `${18 * palette.speed}s` } as CSSProperties}
        >
          <path
            d={describeArc(CENTER_X, CENTER_Y, 205, 80, 280, 324)}
            fill="none"
            stroke={palette.scan}
            strokeLinecap="round"
            strokeOpacity="0.7"
            strokeWidth="4"
          />
          <line
            stroke={palette.scan}
            strokeOpacity="0.48"
            strokeWidth="1.4"
            x1={CENTER_X}
            x2={CENTER_X + 198}
            y1={CENTER_Y}
            y2={CENTER_Y}
          />
        </g>

        <OrbitNode delay={0} duration={9} palette={palette} radiusX={188} radiusY={86} />
        <OrbitNode delay={-3} duration={12} palette={palette} radiusX={150} radiusY={61} reverse />
        <OrbitNode delay={-6} duration={7} palette={palette} radiusX={108} radiusY={42} />

        <g className="friday-reactor-telemetry" opacity="0.86">
          <text className="friday-reactor-label" x="18" y="18">AVENGERS</text>
          <text className="friday-reactor-label muted" x="18" y="32">PROTOCOL</text>
          <text className="friday-reactor-label muted" x="18" y="46">ACTIVE</text>
          <text className="friday-reactor-label" textAnchor="end" x="688" y="18">IRON MAN</text>
          <text className="friday-reactor-label muted" textAnchor="end" x="688" y="32">SUIT READY</text>
          <text className="friday-reactor-label muted" textAnchor="end" x="688" y="46">MK-XLVII</text>
          <text className="friday-reactor-label" x="18" y="185">POWER</text>
          <text className="friday-reactor-label muted" x="78" y="198">95%</text>
          <text className="friday-reactor-label" x="18" y="210">SHIELD</text>
          <text className="friday-reactor-label muted" x="78" y="223">ACTIVE</text>
          <text className="friday-reactor-label" x="562" y="176">POWER</text>
          <text className="friday-reactor-label muted" x="632" y="198">25%</text>
          <text className="friday-reactor-label" x="562" y="276">THREAT</text>
          <text className="friday-reactor-label muted" x="562" y="292">LOW</text>
          <text className="friday-reactor-label" x="204" y="316">SYSTEMS</text>
          <text className="friday-reactor-label muted" x="248" y="332">OK</text>
        </g>

        <g className="friday-reactor-core-voice" style={{ "--voice-scale": String(1 + amplitude * 0.08) } as CSSProperties}>
          <circle
            cx={CENTER_X}
            cy={CENTER_Y}
            fill="url(#fridayCoreGradient)"
            r="66"
            stroke={palette.accent}
            strokeOpacity="0.72"
            strokeWidth="2"
            style={{ filter: "url(#fridaySoftGlow)" }}
          />
          <circle cx={CENTER_X} cy={CENTER_Y} fill="none" opacity="0.4" r="54" stroke={palette.accent} strokeDasharray="2 8" strokeWidth="1.5" />
          <circle cx={CENTER_X} cy={CENTER_Y} fill="none" opacity="0.26" r="42" stroke="#20d6c7" strokeWidth="1" />
          <circle cx={CENTER_X - 28} cy={CENTER_Y + 15} fill={palette.accent} opacity="0.82" r="2.2" />
          <circle cx={CENTER_X - 12} cy={CENTER_Y + 15} fill={palette.accent} opacity="0.58" r="1.8" />
          <circle cx={CENTER_X + 12} cy={CENTER_Y + 15} fill={palette.accent} opacity="0.58" r="1.8" />
          <circle cx={CENTER_X + 28} cy={CENTER_Y + 15} fill={palette.accent} opacity="0.82" r="2.2" />
          <text className="friday-reactor-title" textAnchor="middle" x={CENTER_X} y={CENTER_Y - 3}>F.R.I.D.A.Y</text>
          <text className="friday-reactor-subtitle" textAnchor="middle" x={CENTER_X} y={CENTER_Y + 22}>{statusCopy}</text>
          <text className="friday-reactor-subtitle dim" textAnchor="middle" x={CENTER_X} y={CENTER_Y + 39}>v4.1.7</text>
        </g>
      </svg>
    </div>
  );
}

export default memo(IntelligenceOrb);
