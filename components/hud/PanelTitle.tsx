export default function PanelTitle({
  title,
  value,
}: {
  title: string;
  value?: string;
}) {
  return (
    <div className="relative z-10 mb-4 flex items-center justify-between gap-4">
      <div className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#e8d5ff]">
        {title}
      </div>
      {value ? (
        <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[rgba(232,213,255,0.54)]">
          {value}
        </div>
      ) : null}
    </div>
  );
}
