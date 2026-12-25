// Danh sách task outsource chờ thanh toán, trả cho ô "external options" của phiếu Approval.
// Nguồn: cột "TSK Chờ Thanh Toán" ở 2.16 Nhân Sự Ngoài (đã loại Pending/Cancel, Archived
// và task đã có trong dòng 2.8 Outsource + Đã Thanh Toán). Tên task lấy từ 2.6 Tasklist.
// Giá: "Tiền Công Riêng" ở 2.6 nếu có, không thì "Tiền Công/Task" của editor (25/12/2026).
// Task đang nằm trong phiếu dự trù chưa duyệt vẫn hiện (user chốt 07/11/2026).
// Lọc theo nhân sự: ô Tên Nhân Sự trong nhóm "Data from Base" không chọn được làm Dependent
// parameter, nên form có thêm ô chọn một "Nhân Sự Thanh Toán" lấy danh sách từ
// `handleEditorOptionsRequest` (17/12/2026) rồi gắn ô đó vào "Dependent parameters" của ô task.
// Lark gửi giá trị qua `linkage_params`, dạng chữ hay mã đều khớp được. Bản V2 của form gửi thêm `query` (chữ người dùng gõ)
// và `page_token`, nên gõ tên editor vào ô chọn là lọc được.

import {
  getTenantAccessToken,
  searchBaseRecords,
  type FetchLike,
} from "@/shared/lark/larkClient";

export type PendingTaskOptionsConfig = {
  appId: string;
  appSecret: string;
  baseToken: string;
  staffTableId: string;
  taskTableId: string;
  requestToken: string;
};

type EditorRow = {
  name: string;
  // Mã open_id và tên hiển thị của Tài Khoản Lark, dùng để khớp khi form gửi ô người dùng.
  accounts: string[];
  wagePerTask: number | null;
  codes: string[];
};

type ExternalOption = { id: string; value: string; label: string };

// customWage: "Tiền Công Riêng" ở 2.6, null khi task dùng mức chung của editor.
type TaskInfo = { name: string; customWage: number | null };

type OptionData = { editors: EditorRow[]; tasks: Map<string, TaskInfo> };

const CACHE_MS = 60_000;
const TASK_NAME_MAX = 60;
const PAGE_SIZE = 50;
let cachedData: { key: string; data: OptionData; expiresAt: number } | null = null;

// Ô Lark trả về nhiều dạng: chuỗi, số, mảng đoạn văn bản [{text}], công thức {value: [...]}.
export function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(cellText).join("");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("text" in record) return cellText(record.text);
    if ("value" in record) return cellText(record.value);
    if ("name" in record) return cellText(record.name);
  }
  return "";
}

function cellNumber(value: unknown): number | null {
  const parsed = Number(cellText(value).replace(/[^\d.-]/g, ""));
  return cellText(value).trim() === "" || Number.isNaN(parsed) ? null : parsed;
}

function cellUsers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((user) => {
    if (!user || typeof user !== "object") return [];
    const record = user as Record<string, unknown>;
    return [record.id, record.name, record.en_name].map(cellText).filter(Boolean);
  });
}

export function parseTaskCodes(text: string): string[] {
  const codes = text
    .split(/[,\s]+/)
    .map((code) => code.trim().toUpperCase())
    .filter((code) => /^TSK\d+$/.test(code));
  return [...new Set(codes)];
}

// So tên không phân biệt hoa thường, dấu và khoảng trắng thừa.
function normalizeName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Gom mọi chuỗi trong linkage_params, kể cả chuỗi JSON lồng bên trong (dạng Lark hay gửi).
export function linkageValues(linkage: unknown): string[] {
  const values: string[] = [];
  const visit = (value: unknown) => {
    if (value == null) return;
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (/^[[{]/.test(trimmed)) {
        try {
          visit(JSON.parse(trimmed));
          return;
        } catch {
          // Không phải JSON, giữ nguyên chuỗi.
        }
      }
      if (trimmed) values.push(trimmed);
      return;
    }
    if (typeof value === "number") values.push(String(value));
    else if (Array.isArray(value)) value.forEach(visit);
    else if (typeof value === "object") Object.values(value).forEach(visit);
  };
  visit(linkage);
  return values;
}

// Mã không dấu của một tên: "Uyên Nhi" → "uyen-nhi". Dùng làm id lựa chọn và để khớp, nên Lark
// gửi lại tên hay mã đều ra cùng một người.
function nameKey(text: string): string {
  return normalizeName(text).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// Chọn editor theo giá trị liên kết. Trả null khi không có giá trị nào hoặc không khớp ai,
// để vẫn hiện toàn bộ danh sách thay vì một ô trống khó hiểu.
export function selectEditors(editors: EditorRow[], values: string[]): EditorRow[] | null {
  const wanted = new Set(values.map(nameKey).filter(Boolean));
  if (wanted.size === 0) return null;
  const matched = editors.filter((editor) =>
    [editor.name, ...editor.accounts].some((key) => wanted.has(nameKey(key))),
  );
  return matched.length > 0 ? matched : null;
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

function shorten(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > TASK_NAME_MAX ? `${clean.slice(0, TASK_NAME_MAX - 1)}…` : clean;
}

export function buildPendingTaskOptions(
  editors: Pick<EditorRow, "name" | "wagePerTask" | "codes">[],
  tasks: Map<string, TaskInfo>,
): ExternalOption[] {
  const byCode = new Map<string, { names: string[]; wage: number | null }>();
  for (const editor of editors) {
    for (const code of editor.codes) {
      const existing = byCode.get(code);
      if (existing) {
        // Một task gán hai editor: gộp tên, giữ một lựa chọn để id không trùng.
        existing.names.push(editor.name);
      } else {
        byCode.set(code, { names: [editor.name], wage: editor.wagePerTask });
      }
    }
  }

  return [...byCode.entries()]
    .map(([code, entry]) => {
      const parts = [entry.names.join(" + "), code];
      const task = tasks.get(code);
      if (task?.name) parts.push(shorten(task.name));
      const wage = task?.customWage ?? entry.wage;
      if (wage != null) parts.push(formatVnd(wage));
      return { id: code, value: code, label: parts.join(" · "), editor: entry.names[0] };
    })
    .sort(
      (a, b) =>
        a.editor.localeCompare(b.editor, "vi") ||
        Number(a.id.slice(3)) - Number(b.id.slice(3)),
    )
    .map(({ id, value, label }) => ({ id, value, label }));
}

// Danh sách người cho ô "Nhân Sự Thanh Toán": chỉ người đang có task chờ thanh toán.
export function buildEditorOptions(editors: Pick<EditorRow, "name" | "codes">[]): ExternalOption[] {
  const byKey = new Map<string, ExternalOption>();
  for (const { name, codes } of editors) {
    const key = nameKey(name);
    if (key && codes.length > 0 && !byKey.has(key)) byKey.set(key, { id: key, value: key, label: name });
  }
  return [...byKey.values()].sort((a, b) => a.label.localeCompare(b.label, "vi"));
}

type PageInfo = { hasMore: boolean; nextPageToken?: string };

export function toExternalOptionsResponse(options: ExternalOption[], page?: PageInfo) {
  const texts = Object.fromEntries(options.map((option) => [option.value, option.label]));
  return {
    code: 0,
    msg: "success",
    data: {
      result: {
        options: options.map(({ id, value }) => ({ id, value })),
        i18nResources: [
          { locale: "en_us", isDefault: true, texts },
          { locale: "zh_cn", isDefault: false, texts },
        ],
        ...(page ?? {}),
      },
    },
  };
}

// V2 (tìm kiếm + chia trang): giữ lựa chọn có chứa mọi từ khoá, so không dấu.
export function searchOptions(options: ExternalOption[], query: string): ExternalOption[] {
  const words = normalizeName(query).split(" ").filter(Boolean);
  if (words.length === 0) return options;
  return options.filter((option) => {
    const label = normalizeName(option.label);
    return words.every((word) => label.includes(word));
  });
}

// page_token là vị trí bắt đầu của trang. Lark yêu cầu mỗi trang có ít nhất 10 lựa chọn.
export function paginateOptions(
  options: ExternalOption[],
  pageToken: string,
  pageSize: number = PAGE_SIZE,
): { options: ExternalOption[]; page: PageInfo } {
  const start = Math.max(0, Number.parseInt(pageToken, 10) || 0);
  const end = start + pageSize;
  const hasMore = end < options.length;
  return {
    options: options.slice(start, end),
    page: hasMore ? { hasMore, nextPageToken: String(end) } : { hasMore },
  };
}

async function loadOptionData(
  config: PendingTaskOptionsConfig,
  fetchImpl: FetchLike,
): Promise<OptionData> {
  const accessToken = await getTenantAccessToken(config.appId, config.appSecret, fetchImpl);

  const [staffRecords, taskRecords] = await Promise.all([
    searchBaseRecords({
      fetchImpl,
      accessToken,
      baseToken: config.baseToken,
      tableId: config.staffTableId,
      fieldNames: [
        "Tên Nhân Sự",
        "Tài Khoản Lark",
        "Chức Vụ",
        "Tiền Công/Task",
        "TSK Chờ Thanh Toán",
      ],
      filter: {
        conjunction: "and",
        conditions: [{ field_name: "Chức Vụ", operator: "is", value: ["Editor"] }],
      },
    }),
    // Task trong "TSK Chờ Thanh Toán" đều có cột Outsource, nên chỉ cần đọc nhóm này.
    searchBaseRecords({
      fetchImpl,
      accessToken,
      baseToken: config.baseToken,
      tableId: config.taskTableId,
      fieldNames: ["Công việc", "Tên Task", "Tiền Công Riêng"],
      filter: {
        conjunction: "and",
        conditions: [{ field_name: "Outsource", operator: "isNotEmpty", value: [] }],
      },
    }),
  ]);

  const editors: EditorRow[] = staffRecords.map((record) => ({
    name: cellText(record.fields["Tên Nhân Sự"]).trim() || "(chưa có tên)",
    accounts: cellUsers(record.fields["Tài Khoản Lark"]),
    wagePerTask: cellNumber(record.fields["Tiền Công/Task"]),
    codes: parseTaskCodes(cellText(record.fields["TSK Chờ Thanh Toán"])),
  }));
  const tasks = new Map<string, TaskInfo>(
    taskRecords.map((record) => [
      cellText(record.fields["Công việc"]).trim().toUpperCase(),
      {
        name: cellText(record.fields["Tên Task"]),
        customWage: cellNumber(record.fields["Tiền Công Riêng"]),
      },
    ]),
  );

  return { editors, tasks };
}

type OptionsRequest = {
  token?: unknown;
  linkage_params?: unknown;
  query?: unknown;
  page_token?: unknown;
  locale?: unknown;
};

// Phần chung của hai ô (task và nhân sự): kiểm token, đọc Base (nhớ 1 phút), tìm kiếm, chia trang.
async function answerOptionsRequest(
  body: unknown,
  config: PendingTaskOptionsConfig,
  fetchImpl: FetchLike,
  now: number,
  build: (data: OptionData, request: OptionsRequest) => ExternalOption[],
) {
  const request = (body ?? {}) as OptionsRequest;
  if (!config.requestToken || cellText(request.token) !== config.requestToken) {
    return { code: 401, msg: "invalid token" };
  }

  const cacheKey = `${config.baseToken}:${config.staffTableId}`;
  let data: OptionData;
  if (cachedData && cachedData.key === cacheKey && cachedData.expiresAt > now) {
    data = cachedData.data;
  } else {
    try {
      data = await loadOptionData(config, fetchImpl);
      cachedData = { key: cacheKey, data, expiresAt: now + CACHE_MS };
    } catch (error) {
      console.error("[approval-options]", error);
      return { code: 500, msg: "Không đọc được danh sách task từ Lark Base" };
    }
  }

  const options = build(data, request);

  // V1 không gửi các trường này và cần nhận toàn bộ danh sách trong một lần.
  const isV2 = ["query", "page_token", "locale"].some((key) => key in request);
  if (!isV2) return toExternalOptionsResponse(options);

  const matched = searchOptions(options, cellText(request.query));
  const { options: pageOptions, page } = paginateOptions(matched, cellText(request.page_token));
  return toExternalOptionsResponse(pageOptions, page);
}

// Ô Task Thanh Toán. Luôn trả HTTP 200: Lark chỉ đọc trường `code`.
export async function handleExternalOptionsRequest(
  body: unknown,
  config: PendingTaskOptionsConfig,
  fetchImpl: FetchLike = fetch,
  now: number = Date.now(),
) {
  return answerOptionsRequest(body, config, fetchImpl, now, (data, request) => {
    const values = linkageValues(request.linkage_params);
    const selected = selectEditors(data.editors, values);
    if (values.length > 0) {
      // Ghi lại dạng Lark gửi để chỉnh cách khớp nếu cần (chỉ có tên/mã người, không có bí mật).
      console.info(
        "[approval-options] linkage",
        JSON.stringify(request.linkage_params),
        selected ? `→ ${selected.map((editor) => editor.name).join(", ")}` : "→ không khớp, trả tất cả",
      );
    }
    return buildPendingTaskOptions(selected ?? data.editors, data.tasks);
  });
}

// Ô Nhân Sự Thanh Toán, dùng để lọc ô Task Thanh Toán.
export async function handleEditorOptionsRequest(
  body: unknown,
  config: PendingTaskOptionsConfig,
  fetchImpl: FetchLike = fetch,
  now: number = Date.now(),
) {
  return answerOptionsRequest(body, config, fetchImpl, now, (data) => buildEditorOptions(data.editors));
}
