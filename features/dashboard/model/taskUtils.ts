// ─── Task Classification & Grouping Utilities ──────────────────────────────

import type {
  DateWindow,
  Feedback,
  FeedbackReturnSource,
  PieDatum,
  Task,
  WorkNorm,
} from "./types";

// normalize/normalizedKey bị gọi hàng trăm nghìn lần trên cùng một tập chuỗi
// nhỏ (trạng thái, công đoạn, tên người), nên cache kết quả thay vì lặp lại
// NFC + lowercase theo locale cho mỗi lần gọi.
const NORMALIZE_CACHE_LIMIT = 50_000;
const normalizeCache = new Map<string, string>();
const normalizedKeyCache = new Map<string, string>();

function cachedText(
  cache: Map<string, string>,
  text: string,
  compute: (text: string) => string,
) {
  let result = cache.get(text);
  if (result === undefined) {
    if (cache.size >= NORMALIZE_CACHE_LIMIT) cache.clear();
    result = compute(text);
    cache.set(text, result);
  }
  return result;
}

export function normalize(value: unknown) {
  return cachedText(normalizeCache, String(value ?? ""), (text) =>
    text.normalize("NFC").replace(/\s+/g, " ").trim(),
  );
}

export function normalizedKey(value: unknown) {
  return cachedText(normalizedKeyCache, String(value ?? ""), (text) =>
    normalize(text).toLocaleLowerCase("vi"),
  );
}

/** Tên người không dấu, bỏ ký tự trang trí, để so khớp tài khoản Lark ổn định. */
export function personKey(value: string | undefined) {
  return normalizedKey(value)
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Cổng kiểm duyệt của từng tài khoản Reject By. Thùy An và Boss BB vừa duyệt ở
 * cấp lead vừa bấm BOD, nên phần BOD được tách bằng cột Nguồn Trả chứ không
 * theo tên. Tài khoản ngoài danh sách (nhân sự tự bấm nhầm, ô trống) bị loại.
 */
const FEEDBACK_SOURCE_NAMES = new Map<string, FeedbackReturnSource>([
  ["hieu producer", "hieu"],
  ["thuy an", "lead"],
  ["boss bb", "lead"],
  ["thu trang", "lead"],
  ["thu trang content mkt", "lead"],
  ["media planner", "lead"],
  ["thuy sang", "business"],
  ["thuy sang om social", "business"],
]);

export function isBodFeedback(feedback: Pick<Feedback, "source">) {
  return normalizedKey(feedback.source) === "bod";
}

export function feedbackReturnSource(
  feedback: Pick<Feedback, "rejectedBy" | "source">,
): FeedbackReturnSource | null {
  if (isBodFeedback(feedback)) return "bod";
  return FEEDBACK_SOURCE_NAMES.get(personKey(feedback.rejectedBy)) ?? null;
}

export function numberValue(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = Number(String(value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function matchesGroup(value: string, label: string) {
  return (normalize(value) || "Chưa xác định") === label;
}

export function assigneeNames(value: string) {
  const names = Array.from(
    new Set(
      value
        .split(",")
        .map(normalize)
        .filter(Boolean),
    ),
  );
  return names.length ? names : ["Chưa có assignee"];
}

export function isVideoPublication(task: Task) {
  const formatType = normalizedKey(task.formatType);
  return (
    (formatType.includes("video") || formatType.includes("xào source")) &&
    normalizedKey(task.stage) === "edit"
  );
}

export function isGraphicPublication(task: Task) {
  const formatType = normalizedKey(task.formatType);
  return (
    Boolean(formatType) &&
    !formatType.includes("video") &&
    !formatType.includes("xào source") &&
    normalizedKey(task.stage) === "graphic design"
  );
}

export function isFinalPublicationTask(task: Task) {
  return isVideoPublication(task) || isGraphicPublication(task);
}

export function isNoSocialPublicationTask(task: Task) {
  return normalizedKey(task.platform) === "không đăng social";
}

export function isPendingCancelTask(
  task: Pick<Task, "status">,
) {
  return (
    normalizedKey(task.status).replace(/\s*\/\s*/g, "/") ===
    "pending/cancel"
  );
}

/** Pending / Cancel và Archived là hai trạng thái duy nhất bị loại khỏi sản lượng. */
export function isStoppedTask(task: Pick<Task, "status">) {
  return (
    isPendingCancelTask(task) || normalizedKey(task.status) === "archived"
  );
}

export function publicationSkipsBusinessApproval(task: Task) {
  const title = normalizedKey(task.title);
  const isInstagramTask =
    title.includes("instagram") ||
    /(^|[^\p{L}\p{N}])ig(?=$|[^\p{L}\p{N}])/u.test(title);
  return Boolean(normalize(task.collection)) || isInstagramTask;
}

export function isPublicationReady(task: Task) {
  if (!isFinalPublicationTask(task) || isNoSocialPublicationTask(task)) {
    return false;
  }
  const status = normalizedKey(task.status);
  if (publicationSkipsBusinessApproval(task)) {
    return ["done", "kinh doanh done", "kinh doanh duyệt"].includes(status);
  }
  return ["kinh doanh done", "kinh doanh duyệt"].includes(status);
}

export function publicationSupplyReadyDate(task: Task) {
  if (!isPublicationReady(task)) return null;
  return publicationSkipsBusinessApproval(task)
    ? task.completedDate ?? task.businessApprovalDate
    : task.businessApprovalDate;
}

export function publicationReadyDate(task: Task) {
  return (
    task.businessApprovalDate ??
    task.completedDate ??
    task.inspectionDate ??
    task.startDate
  );
}

export function normMinutesFor(task: Task, norms: Map<string, WorkNorm>) {
  const norm = norms.get(normalizedKey(task.formatType));
  if (!norm) return null;
  const stage = normalizedKey(task.stage);
  if (stage === "quay" || stage === "chụp") return norm.recordMinutes || null;
  if (stage === "edit") return norm.editMinutes || null;
  if (stage === "graphic design") return norm.graphicMinutes || null;
  if (stage === "viết content") return norm.contentMinutes || null;
  return null;
}

/** Thứ tự cố định của các nhóm; biểu đồ luôn hiện đủ, kể cả nhóm bằng 0. */
export const CYCLE_BUCKETS = [
  "Hoàn thành cùng ngày",
  "Sau 1 ngày",
  "2–3 ngày",
  "4–5 ngày",
  "Trên 5 ngày",
];
export const AGING_BUCKETS = ["1 ngày", "2–3 ngày", "4–7 ngày", "Trên 7 ngày"];

/** Xếp lại kết quả `groupCount` theo thứ tự nhóm cố định, bù 0 cho nhóm trống. */
export function orderedBuckets(rows: PieDatum[], order: string[]): PieDatum[] {
  const values = new Map(rows.map((row) => [row.label, row.value]));
  return order.map((label) => ({ label, value: values.get(label) ?? 0 }));
}

export function cycleBucket(days: number) {
  if (days === 0) return "Hoàn thành cùng ngày";
  if (days === 1) return "Sau 1 ngày";
  if (days <= 3) return "2–3 ngày";
  if (days <= 5) return "4–5 ngày";
  return "Trên 5 ngày";
}

/** Task tồn luôn bắt đầu trước ngày mốc nên `days` tối thiểu là 1. */
export function agingBucket(days: number) {
  if (days <= 1) return "1 ngày";
  if (days <= 3) return "2–3 ngày";
  if (days <= 7) return "4–7 ngày";
  return "Trên 7 ngày";
}

export function groupCount<T>(rows: T[], key: (row: T) => string): PieDatum[] {
  const result = new Map<string, number>();
  for (const row of rows) {
    const label = normalize(key(row)) || "Chưa xác định";
    result.set(label, (result.get(label) ?? 0) + 1);
  }
  return Array.from(result.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

/**
 * Gom đuôi phân bố thành một nhóm "Khác".
 *
 * Bảng màu chỉ có 10 màu và lặp bằng modulo, nên phân bố nhiều hơn 10 nhóm sẽ
 * có hai nhóm cùng màu. Gom đuôi vừa tránh trùng màu vừa bỏ các lát 1 task
 * không đọc được.
 */
export function groupWithOther(
  rows: PieDatum[],
  maxGroups = 9,
): PieDatum[] {
  if (rows.length <= maxGroups + 1) return rows;
  const head = rows.slice(0, maxGroups);
  const tail = rows.slice(maxGroups);
  return [
    ...head,
    {
      label: `Khác · ${tail.length} nhóm`,
      value: tail.reduce((sum, row) => sum + row.value, 0),
    },
  ];
}

/** Các nhãn đã bị gộp vào lát "Khác", để drill-down lấy đúng tập task. */
export function otherGroupLabels(
  rows: PieDatum[],
  maxGroups = 9,
): string[] {
  if (rows.length <= maxGroups + 1) return [];
  return rows.slice(maxGroups).map((row) => row.label);
}

export function isOtherGroupLabel(label: string) {
  return label.startsWith("Khác · ");
}

export function collectionMonths(task: Task) {
  return Array.from(new Set(task.collection.match(/\d{2}\.\d{4}/g) ?? []));
}

export function collectionNames(task: Task, month: string) {
  return Array.from(
    new Set(
      task.collection
        .split(",")
        .map(normalize)
        .filter((name) => name && name.includes(month)),
    ),
  );
}

/**
 * Skip bỏ qua bước Checking và đi thẳng lên BOD: chỉ xong khi BOD DUYỆT đúng
 * bằng "Duyệt". So khớp nguyên ô vì "KHÔNG DUYỆT" cũng chứa chữ "duyệt".
 */
function isBodApprovedSkip(task: Pick<Task, "status" | "bodApproval">) {
  return (
    normalizedKey(task.status) === "skip" &&
    normalizedKey(task.bodApproval) === "duyệt"
  );
}

export function isCollectionDone(task: Task) {
  const status = normalizedKey(task.status);
  return (
    status === "done" ||
    status === "kinh doanh done" ||
    isBodApprovedSkip(task)
  );
}

export function outsourceName(task: Task) {
  return normalizedKey(task.outsource) === "outsource"
    ? "Chưa xác định người outsource"
    : task.outsource;
}

export function inWindow(date: Date | null, window: DateWindow) {
  if (!window.hasFilter) return true;
  if (!date) return false;
  if (window.from && date < window.from) return false;
  if (window.to && date > window.to) return false;
  return true;
}

export function classifyTask(task: Task, window: DateWindow) {
  if (!window.hasFilter) {
    return {
      included: true,
      started: true,
      inspectionCarry: false,
      completionCarry: false,
    };
  }
  const started = inWindow(task.startDate, window);
  const startsOutside =
    Boolean(task.startDate) && !inWindow(task.startDate, window);
  const inspectionCarry =
    startsOutside &&
    Boolean(task.inspectionDate) &&
    inWindow(task.inspectionDate, window);
  const completionCarry =
    startsOutside &&
    Boolean(task.completedDate) &&
    inWindow(task.completedDate, window);
  return {
    included: started || inspectionCarry || completionCarry,
    started,
    inspectionCarry,
    completionCarry,
  };
}
