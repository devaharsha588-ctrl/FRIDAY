"use client";

const dots = [
  { label: "Core", color: "#34d399" },
  { label: "Neural", color: "#c084fc" },
  { label: "Watch", color: "#fbbf24" },
];

export default function StatusDots() {
  return (
    <div className="flex items-center gap-2" aria-label="System status indicators">
      {dots.map((dot) => (
        <span
          key={dot.label}
          className="size-2.5 rounded-full"
          title={dot.label}
          style={{
            background: dot.color,
            boxShadow: `0 0 10px ${dot.color}, 0 0 22px ${dot.color}`,
          }}
        />
      ))}
    </div>
  );
}
