export type DeltaPolarity = "higherIsBetter" | "lowerIsBetter" | "neutral";

const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

/**
 * Chênh lệch so với kỳ liền trước. `previous` là `undefined` khi không xác
 * định được kỳ trước (không hiện gì), `null` khi kỳ trước không có mẫu.
 */
export function SummaryDelta({
  current,
  previous,
  polarity,
  unit = "",
}: {
  current: number | null;
  previous: number | null | undefined;
  polarity: DeltaPolarity;
  /** Đơn vị của chênh lệch; có đơn vị nghĩa là hai số đang so là tỷ lệ %. */
  unit?: string;
}) {
  if (previous === undefined) return null;
  if (current === null || previous === null) {
    return <em className="summaryDelta flat">Kỳ trước: chưa có mẫu</em>;
  }
  const diff = current - previous;
  const tone =
    diff === 0 || polarity === "neutral"
      ? "flat"
      : (diff > 0) === (polarity === "higherIsBetter")
        ? "good"
        : "bad";
  const arrow = diff > 0 ? "▲" : diff < 0 ? "▼" : "=";
  return (
    <em className={`summaryDelta ${tone}`}>
      {arrow} {decimal.format(Math.abs(diff))}
      {unit} <span>so với kỳ trước ({decimal.format(previous)}{unit ? "%" : ""})</span>
    </em>
  );
}
