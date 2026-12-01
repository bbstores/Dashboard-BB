import { formatNumber } from "@/shared/formatting/format";

export function ProgressDonut({
  title,
  done,
  total,
  unit,
  onSelect,
}: {
  title: string;
  done: number;
  total: number;
  unit: string;
  onSelect?: (scope: "done" | "all" | "remaining") => void;
}) {
  const percent = total ? Math.min(100, (done / total) * 100) : 0;
  return (
    <div
      className={`progressPanel ${onSelect ? "interactive" : ""}`}
      style={{ minHeight: 304, height: 304 }}
    >
      <div
        className="progressDonut"
        style={{
          background: `conic-gradient(var(--lime) 0 ${percent}%, rgba(255,255,255,.16) ${percent}% 100%)`,
        }}
        role={onSelect ? "button" : undefined}
        tabIndex={onSelect ? 0 : undefined}
        aria-label={onSelect ? `${title}: xem các task đã hoàn thành` : undefined}
        onClick={() => onSelect?.("done")}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect?.("done");
          }
        }}
      >
        <div>
          <strong>{Math.round(percent)}%</strong>
          <span>hoàn thành</span>
        </div>
      </div>
      <div className="progressActions">
        <button type="button" className="progressSummary" onClick={() => onSelect?.("all")}>
          <span className="chartKicker">{title}</span>
          <h3>
            {formatNumber(done)} <small>/ {formatNumber(total)} {unit}</small>
          </h3>
        </button>
        {onSelect && (
          <button type="button" className="progressRemaining" onClick={() => onSelect("remaining")}>
            Chưa Done: {formatNumber(Math.max(0, total - done))} {unit}
          </button>
        )}
      </div>
    </div>
  );
}
