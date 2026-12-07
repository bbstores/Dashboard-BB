import type { ReactNode } from "react";

/**
 * Tiêu đề của một mục lớn trên dashboard. `id` là đích cho thanh mục lục;
 * mục sâu có thể thu gọn, khi đó `summary` giữ lại kết luận chính của mục.
 */
export function SectionHeader({
  id,
  number,
  kicker,
  title,
  className = "",
  collapsed,
  onToggle,
  summary,
}: {
  id: string;
  number: string;
  kicker: string;
  title: string;
  className?: string;
  collapsed?: boolean;
  onToggle?: () => void;
  summary?: ReactNode;
}) {
  return (
    <header id={id} className={`dashboardGroupHeader ${className}`}>
      <span>{number}</span>
      <div>
        <p>{kicker}</p>
        <h2>{title}</h2>
        {collapsed && summary && (
          <small className="groupSummary">{summary}</small>
        )}
      </div>
      {onToggle && (
        <button
          type="button"
          className="groupToggle"
          aria-expanded={!collapsed}
          onClick={onToggle}
        >
          {collapsed ? "Mở chi tiết" : "Thu gọn"}
          <i aria-hidden="true">{collapsed ? "▾" : "▴"}</i>
        </button>
      )}
    </header>
  );
}
