// Nội dung thông báo 9h cho team Kinh Doanh: bài 2.7 Đăng Bài của ngày hôm qua đã lên
// lịch nhưng chưa tích Đã Đăng, nhóm theo Nền Tảng. Workflow trong Base gọi endpoint này
// rồi tự gửi tin nhắn (title/text lấy từ kết quả), nên ở đây chỉ đọc dữ liệu, không ghi.
// "Quá hạn" lấy từ cột công thức Quá Hạn Chưa Đăng để khớp view và báo cáo web.

import {
  getTenantAccessToken,
  searchBaseRecords,
  type FetchLike,
  type LarkRecord,
} from "@/shared/lark/larkClient";
import { cellText } from "@/features/outsource-payment/pendingTaskOptions";

export type OverduePostsNotifyConfig = {
  appId: string;
  appSecret: string;
  requestToken: string;
};

const LARK_WEB = "https://bbstores.sg.larksuite.com";
const TIMEOUT_MS = 8000;
// Lark lưu ngày theo giờ Việt Nam; server Vercel chạy UTC nên tự đổi múi giờ.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const FIELD = {
  code: "ID Task",
  title: "Tên Bài Đăng",
  timeSlot: "Khung Giờ",
  platform: "Nền Tảng",
  scheduledAt: "Ngày Đăng",
  posted: "Đã Đăng",
  overdue: "Quá Hạn Chưa Đăng",
} as const;

export type OverdueNotifyItem = {
  recordId: string;
  code: string;
  title: string;
  timeSlot: string;
  platform: string;
  dayKey: string;
};

type NotifyResult =
  | {
      code: 0;
      result: "ok";
      msg: string;
      count: number;
      older: number;
      title: string;
      text: string;
    }
  | { code: number; result: "error"; msg: string };

/** yyyy-mm-dd theo giờ Việt Nam. */
export function vnDayKey(timestamp: number): string {
  return new Date(timestamp + VN_OFFSET_MS).toISOString().slice(0, 10);
}

function displayDate(dayKey: string): string {
  const [year, month, day] = dayKey.split("-");
  return `${day}/${month}/${year}`;
}

function cellTimestamp(value: unknown): number | null {
  if (typeof value === "number") return value;
  const parsed = Number(cellText(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function toNotifyItem(record: LarkRecord): OverdueNotifyItem | null {
  const fields = record.fields;
  if (cellText(fields[FIELD.overdue]).trim() !== "1") return null;
  const timestamp = cellTimestamp(fields[FIELD.scheduledAt]);
  if (timestamp === null) return null;
  return {
    recordId: record.record_id,
    code: cellText(fields[FIELD.code]).trim(),
    title: cellText(fields[FIELD.title]).replace(/\s+/g, " ").trim(),
    timeSlot: cellText(fields[FIELD.timeSlot]).trim(),
    platform: cellText(fields[FIELD.platform]).trim() || "Chưa có Nền Tảng",
    dayKey: vnDayKey(timestamp),
  };
}

function recordLink(
  baseToken: string,
  tableId: string,
  viewId: string,
  recordId: string,
): string {
  const query = new URLSearchParams({ table: tableId });
  if (viewId) query.set("view", viewId);
  query.set("record", recordId);
  return `${LARK_WEB}/base/${baseToken}?${query}`;
}

export function buildOverdueMessage(
  items: OverdueNotifyItem[],
  now: number,
  link: (item: OverdueNotifyItem) => string,
) {
  const yesterday = vnDayKey(now - DAY_MS);
  // Chỉ so theo ngày nên bài của hôm nay (nếu công thức Lark chưa kịp tính lại) bị bỏ qua.
  const target = items.filter((item) => item.dayKey === yesterday);
  const older = items.filter((item) => item.dayKey < yesterday).length;
  const title = `Danh Sách Bài Đăng Đã Lên Lịch Nhưng Chưa Đăng Ngày ${displayDate(yesterday)}`;

  const byPlatform = new Map<string, OverdueNotifyItem[]>();
  for (const item of target) {
    const list = byPlatform.get(item.platform) ?? [];
    list.push(item);
    byPlatform.set(item.platform, list);
  }
  const sections = [...byPlatform.entries()]
    .sort(
      ([leftName, left], [rightName, right]) =>
        right.length - left.length || leftName.localeCompare(rightName, "vi"),
    )
    .map(([platform, list]) => {
      const lines = [...list]
        .sort(
          (left, right) =>
            left.timeSlot.localeCompare(right.timeSlot) ||
            left.code.localeCompare(right.code),
        )
        .map(
          (item) =>
            `- [${item.code || "Không mã"}](${link(item)}) - ${item.title || "Chưa có tên"} - ${item.timeSlot || "Chưa có khung giờ"}`,
        );
      return [`**${platform}** (${list.length} bài):`, ...lines].join("\n");
    });

  const footer =
    older > 0
      ? `Ngoài ra còn ${older} bài quá hạn từ các ngày trước chưa xử lý. Nhấn nút bên dưới để xem toàn bộ.`
      : "Không còn bài quá hạn nào từ các ngày trước.";
  const text = target.length
    ? [...sections, footer].join("\n\n")
    : [`Không có bài nào của ngày ${displayDate(yesterday)} bị lỡ lịch.`, footer].join("\n\n");

  return {
    title,
    text,
    count: target.length,
    older,
  };
}

export async function handleOverduePostsRequest(
  body: unknown,
  config: OverduePostsNotifyConfig,
  fetchImpl: FetchLike = fetch,
  now: number = Date.now(),
): Promise<NotifyResult> {
  const request = (body ?? {}) as {
    token?: unknown;
    base_token?: unknown;
    table_id?: unknown;
    view_id?: unknown;
  };
  if (!config.requestToken || cellText(request.token) !== config.requestToken) {
    return { code: 401, result: "error", msg: "invalid token" };
  }
  const baseToken = cellText(request.base_token);
  const tableId = cellText(request.table_id);
  const viewId = cellText(request.view_id);
  if (!baseToken || !/^tbl/.test(tableId)) {
    return { code: 400, result: "error", msg: "thiếu base_token hoặc table_id" };
  }

  try {
    const accessToken = await getTenantAccessToken(
      config.appId,
      config.appSecret,
      fetchImpl,
      Date.now(),
      TIMEOUT_MS,
    );
    // Chỉ đọc dòng chưa tích và đã qua ngày, phần còn lại do cột công thức quyết định.
    const records = await searchBaseRecords({
      fetchImpl,
      accessToken,
      baseToken,
      tableId,
      timeoutMs: TIMEOUT_MS,
      fieldNames: Object.values(FIELD),
      filter: {
        conjunction: "and",
        conditions: [
          { field_name: FIELD.posted, operator: "is", value: ["false"] },
          { field_name: FIELD.scheduledAt, operator: "isLess", value: ["Today"] },
        ],
      },
    });
    const items = records
      .map(toNotifyItem)
      .filter((item): item is OverdueNotifyItem => item !== null);
    const message = buildOverdueMessage(items, now, (item) =>
      recordLink(baseToken, tableId, viewId, item.recordId),
    );
    return {
      code: 0,
      result: "ok",
      msg: `${message.count} bài hôm qua, ${message.older} bài cũ hơn`,
      count: message.count,
      older: message.older,
      title: message.title,
      text: message.text,
    };
  } catch (error) {
    return {
      code: 500,
      result: "error",
      msg: error instanceof Error ? error.message : String(error),
    };
  }
}
