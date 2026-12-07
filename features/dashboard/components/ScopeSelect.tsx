import type { PieScope } from "../model/types";

/**
 * Phạm vi task của một biểu đồ. "Bắt đầu trong kỳ" đứng đầu và là mặc định:
 * carry-in không được cộng vào sản lượng hay tỷ lệ đúng hạn, nên người xem
 * phải chủ động chọn mới thấy.
 */
const SCOPE_OPTIONS: Array<{ value: PieScope; label: string }> = [
  { value: "started", label: "Bắt đầu trong kỳ" },
  { value: "inspectionCarry", label: "Chỉ carry-in bàn giao" },
  { value: "completionCarry", label: "Chỉ carry-in hoàn thành" },
  { value: "combined", label: "Gồm cả carry-in" },
];

export function ScopeSelect({
  value,
  onChange,
  label,
}: {
  value: PieScope | undefined;
  onChange: (scope: PieScope) => void;
  label: string;
}) {
  return (
    <select
      className="scopeSelector"
      value={value}
      onChange={(event) => onChange(event.target.value as PieScope)}
      aria-label={label}
      title="Phạm vi task của biểu đồ này"
    >
      {SCOPE_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
