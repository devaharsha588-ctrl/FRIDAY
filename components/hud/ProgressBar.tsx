export default function ProgressBar({
  value,
  color = "#c084fc",
}: {
  value: number;
  color?: string;
}) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full border border-[rgba(192,132,252,0.12)] bg-[rgba(255,255,255,0.035)] shadow-[inset_0_1px_4px_rgba(0,0,0,0.35)]">
      <div
        className="h-full rounded-full"
        style={{
          width: `${Math.min(100, Math.max(0, value))}%`,
          background: `linear-gradient(90deg, ${color}, #60a5fa)`,
          boxShadow: `0 0 8px ${color}88`,
        }}
      />
    </div>
  );
}
