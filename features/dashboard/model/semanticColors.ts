// ─── Màu theo nghĩa ─────────────────────────────────────────────────────────
//
// Màu gán theo thứ hạng làm cùng một màu mang hai nghĩa trái ngược ở hai biểu
// đồ cạnh nhau (xanh đậm = "đúng hạn" bên này, "trễ hạn" bên kia). Các hàm dưới
// đây cố định màu theo nội dung nhãn để người đọc lướt không hiểu ngược.

import { normalizedKey } from "./taskUtils";

const ON_TIME = "#174f3d";
const LATE = "#f3b562";
const OVERDUE = "#d46b5f";
const ONGOING = "#79a7a0";
const REWORK = "#cd7da4";
const NOT_STARTED = "#c4c9c0";
const EXCLUDED = "#e0ddd2";
const INVALID = "#7b72b7";

/** Nhãn của `evaluateHandoff` / `evaluateOverall`. */
export function milestoneColor(label: string) {
  const key = normalizedKey(label);
  if (key.includes("đúng hạn")) return ON_TIME;
  if (key.includes("trễ hạn")) return LATE;
  if (key.includes("quá hạn")) return OVERDUE;
  if (key.includes("làm lại")) return REWORK;
  if (key.includes("đang")) return ONGOING;
  if (key.includes("chưa bắt đầu")) return NOT_STARTED;
  if (key.includes("không tính")) return EXCLUDED;
  return INVALID;
}

const STATUS_COLORS: Record<string, string> = {
  done: ON_TIME,
  "kinh doanh done": "#8fbf45",
  "kinh doanh duyệt": "#8fbf45",
  "to do": "#a9bdb4",
  "in progress": "#338ced",
  "thực hiện lại": "#e76624",
  reject: "#e76624",
  checking: "#9887ef",
  reviewing: "#d28e05",
  skip: "#e24d8b",
  "pending / cancel": EXCLUDED,
  archived: EXCLUDED,
};
const OTHER_STATUS_COLOR = "#6f8a7f";

export function statusColor(label: string) {
  const key = normalizedKey(label).replace(/\s*\/\s*/g, " / ");
  return STATUS_COLORS[key] ?? OTHER_STATUS_COLOR;
}

/** Dải màu cho nhóm có thứ tự: càng về cuối càng cần chú ý. */
const SEVERITY_RAMP = ["#8fbf45", "#cfd35f", "#f3b562", "#e58d5a", "#d46b5f", "#b9483f"];

export function severityColor(index: number, count: number) {
  if (count <= 1) return SEVERITY_RAMP[0];
  const position = Math.round(
    (index / (count - 1)) * (SEVERITY_RAMP.length - 1),
  );
  return SEVERITY_RAMP[position];
}

/** Màu chữ đọc được trên nền `background` (hex 6 ký tự): tối trên nền sáng, trắng trên nền đậm. */
export function readableInk(background: string) {
  const hex = background.replace("#", "");
  if (hex.length !== 6) return "#14201c";
  const [red, green, blue] = [0, 2, 4].map(
    (start) => parseInt(hex.slice(start, start + 2), 16) / 255,
  );
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.5 ? "#14201c" : "#ffffff";
}
