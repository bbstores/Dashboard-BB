import type { ReactNode } from "react";
import type { PieDatum, DashboardHelp } from "../model/types";
import { formatNumber, formatPercent } from "@/shared/formatting/format";
import { HelpButton } from "./HelpButton";
import { dashboardHelp } from "../help/helpContent";

export function HorizontalBars({
  title,
  subtitle,
  rows,
  format = formatNumber,
  onSelect,
  tooltip,
  headerAction,
  className = "",
  help,
  ordered = false,
  colorFor,
}: {
  title: string;
  subtitle: string;
  rows: Array<
    PieDatum & { started?: number; carried?: number; waiting?: number }
  >;
  format?: (value: number) => string;
  onSelect?: (
    label: string,
    metric?: "total" | "started" | "carried" | "waiting",
  ) => void;
  tooltip?: (value: number) => string;
  headerAction?: ReactNode;
  className?: string;
  help?: DashboardHelp;
  /** Các dòng là nhóm có thứ tự cố định (khoảng ngày, khoảng phút): không đánh số hạng. */
  ordered?: boolean;
  colorFor?: (label: string, index: number) => string;
}) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  const VISIBLE_ROWS = 15;
  const hidden = rows.slice(VISIBLE_ROWS);
  return (
    <article className={`chartCard ${className}`}>
      <div className="chartTitle">
        <div>
          <span className="chartKicker">{subtitle}</span>
          <h3>{title}</h3>
        </div>
        <div className="chartHeaderTools">
          {headerAction}
          <HelpButton help={help ?? dashboardHelp(title)} />
        </div>
      </div>
      {rows.some(
        (row) =>
          row.started !== undefined ||
          row.carried !== undefined ||
          row.waiting !== undefined,
      ) && (
        <div className="stackedLegend">
          <span><i className="startedSegment" />Bắt đầu trong kỳ, đã làm</span>
          <span><i className="waitingSegment" />Bắt đầu trong kỳ, còn To Do</span>
          <span><i className="carriedSegment" />Carry-in bàn giao (không cộng vào số bên phải)</span>
        </div>
      )}
      <div className="horizontalBars">
        {rows.slice(0, VISIBLE_ROWS).map((row, index) => (
          <button
            type="button"
            className={`horizontalRow ${ordered ? "orderedRow" : ""} ${onSelect ? "interactive" : ""}`}
            key={row.label}
            onClick={() => onSelect?.(row.label, "total")}
          >
            {!ordered && (
              <span className="rank">{String(index + 1).padStart(2, "0")}</span>
            )}
            <span className="barLabel" title={row.label}>{row.label}</span>
            <div className="barTrack">
              {row.started !== undefined ||
              row.carried !== undefined ||
              row.waiting !== undefined ? (
                <span
                  className="stackedBar"
                  style={{ width: `${Math.max(2, (row.value / max) * 100)}%` }}
                >
                  <i
                    className="startedSegment"
                    style={{
                      width: `${row.value ? ((row.started ?? 0) / row.value) * 100 : 0}%`,
                    }}
                    onClick={(e) => {
                      if (onSelect && row.started) {
                        e.stopPropagation();
                        onSelect(row.label, "started");
                      }
                    }}
                  />
                  <i
                    className="carriedSegment"
                    style={{
                      width: `${row.value ? ((row.carried ?? 0) / row.value) * 100 : 0}%`,
                    }}
                    onClick={(e) => {
                      if (onSelect && row.carried) {
                        e.stopPropagation();
                        onSelect(row.label, "carried");
                      }
                    }}
                  />
                  <i
                    className="waitingSegment"
                    style={{
                      width: `${row.value ? ((row.waiting ?? 0) / row.value) * 100 : 0}%`,
                    }}
                    onClick={(e) => {
                      if (onSelect && row.waiting) {
                        e.stopPropagation();
                        onSelect(row.label, "waiting");
                      }
                    }}
                  />
                </span>
              ) : (
                <i
                  style={{
                    width: `${row.value ? Math.max(2, (row.value / max) * 100) : 0}%`,
                    background: colorFor?.(row.label, index),
                  }}
                />
              )}
            </div>
            <strong
              className={tooltip ? "valueTooltip" : undefined}
              data-tooltip={tooltip?.(row.value)}
              tabIndex={tooltip ? 0 : undefined}
            >
              {format(row.value - (row.carried ?? 0))}
              {Boolean(row.carried) && (
                <small className="carryNote">
                  +{format(row.carried ?? 0)} carry-in
                </small>
              )}
            </strong>
            {(row.started !== undefined ||
              row.carried !== undefined ||
              row.waiting !== undefined) && (
              <span className="barBreakdown" role="tooltip">
                <b>{row.label}</b>
                <span>
                  <i className="startedSegment" />
                  Bắt đầu trong kỳ, đã làm
                  <strong>{format(row.started ?? 0)}</strong>
                  <small>{formatPercent(row.started ?? 0, row.value)}</small>
                </span>
                <span>
                  <i className="carriedSegment" />
                  Carry-in bàn giao
                  <strong>{format(row.carried ?? 0)}</strong>
                  <small>{formatPercent(row.carried ?? 0, row.value)}</small>
                </span>
                <span>
                  <i className="waitingSegment" />
                  Bắt đầu trong kỳ, còn To Do
                  <strong>{format(row.waiting ?? 0)}</strong>
                  <small>{formatPercent(row.waiting ?? 0, row.value)}</small>
                </span>
              </span>
            )}
          </button>
        ))}
        {hidden.length > 0 && (
          <p className="barsOverflow">
            … và {hidden.length} nhóm khác ·{" "}
            {format(hidden.reduce((sum, row) => sum + row.value, 0))}
          </p>
        )}
        {!rows.length && <p className="emptyText">Chưa có dữ liệu phù hợp.</p>}
      </div>
    </article>
  );
}
