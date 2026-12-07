import type { ReactNode } from "react";
import { formatNumber } from "@/shared/formatting/format";

export function PostingKpi({
  label,
  value,
  valueText,
  delta,
  note,
  variant = "",
  onClick,
}: {
  label: string;
  value: number;
  /** Thay cho `value` khi con số cần đơn vị riêng (ví dụ tỷ lệ %). */
  valueText?: string;
  /** Chênh lệch so với kỳ trước, đặt ngay dưới con số. */
  delta?: ReactNode;
  note: string;
  variant?: string;
  onClick?: () => void;
}) {
  const content = (
    <>
      <span>{label}</span>
      <strong>{valueText ?? formatNumber(value)}</strong>
      {delta}
      <small>{note}</small>
    </>
  );
  return onClick ? (
    <button
      type="button"
      className={`postingKpiCard interactive ${variant}`.trim()}
      onClick={onClick}
    >
      {content}
    </button>
  ) : (
    <div className={`postingKpiCard ${variant}`.trim()}>
      {content}
    </div>
  );
}
