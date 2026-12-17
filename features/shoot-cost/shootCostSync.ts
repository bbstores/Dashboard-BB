// Giữ bảng 2.19 Chi Phí Theo Ca khớp với cột Mẫu (chọn nhiều) ở 2.11 Lịch Quay.
//
// Mỗi dòng 2.19 = một khoản chi của một ca (Mẫu / Makeup / Địa Điểm). Ca có 3 mẫu thì có
// 3 dòng Mẫu, nên không cần thêm cột Mẫu 3 (user chốt 14/12/2026). Workflow ở 2.11 gọi
// endpoint này khi cột Mẫu đổi:
// - mẫu mới chọn mà chưa có dòng → tạo dòng (Số Tiền lấy Tiền Công/Ca Quay ở 2.16 nếu có);
// - mẫu bị bỏ khỏi ca → xoá dòng nếu chưa nhập tiền và chưa gắn phiếu chi, ngược lại giữ
//   nguyên và ghi chú để lead xử lý.
//
// Makeup / Địa Điểm không có danh sách người ở Lịch Quay, nên người dùng gõ số lượng vào cột
// "Số Makeup" / "Số Địa Điểm" (user chốt 17/12/2026). Gõ 2 thì ca có đủ 2 dòng, đã gắn ca, chỉ
// còn điền người nhận và tiền. Ô trống = không quản lý, dòng tự thêm tay được giữ nguyên. Giảm
// số thì chỉ xoá dòng còn trống hoàn toàn, không xoá dòng đã có tiền, phiếu, người nhận, ghi chú.
//
// Chọn 2 mẫu liền tay thì Lark ghi 2 lần sửa trong cùng một giây và chạy workflow 2 lần.
// Hai lần chạy cùng đọc 2.19 lúc chưa có dòng nào nên cùng tạo, ra mỗi mẫu 2 dòng (OST145,
// 15/12/2026). Vì vậy sau khi tạo, endpoint đọc lại 2.19 và xoá dòng trùng chưa đụng tới,
// giữ dòng có Mã Chi Phí nhỏ nhất. Hai lần chạy chọn cùng một dòng để giữ nên không xoá nhầm.

import {
  createBaseRecords,
  deleteBaseRecord,
  getTenantAccessToken,
  searchBaseRecords,
  updateBaseRecord,
  type FetchLike,
  type LarkRecord,
} from "@/shared/lark/larkClient";
import { cellText } from "@/features/outsource-payment/pendingTaskOptions";
import { linkedRecordIds } from "@/features/outsource-payment/paymentTaskSync";
import {
  COST_FIELD,
  DEFAULT_COST_TABLE_ID,
  DEFAULT_STAFF_TABLE_ID,
  normalizeName,
} from "@/features/shoot-cost/costTable";

export type ShootCostSyncConfig = {
  appId: string;
  appSecret: string;
  requestToken: string;
  // Chờ trước khi đọc lại 2.19 để thấy dòng do lần chạy song song tạo. Test đặt 0.
  recheckDelayMs?: number;
};

const RECHECK_DELAY_MS = 1500;

const SYNC_TIMEOUT_MS = 8000;

const SHOOT_MODELS = "Mẫu";
// Cột số lượng ở Lịch Quay → Loại của dòng 3.3.
const COUNTED_KINDS = [
  { field: "Số Makeup", kind: "Makeup" },
  { field: "Số Địa Điểm", kind: "Địa Điểm" },
] as const;
// Chặn gõ nhầm số tiền vào cột số lượng.
const MAX_COUNT = 10;
const STAFF_NAME = "Tên Nhân Sự";
const STAFF_ROLE = "Chức Vụ";
const STAFF_RATE = "Tiền Công/Ca Quay";
const REMOVED_NOTE = "Mẫu này đã bị bỏ khỏi ca ở Lịch Quay";
// Bản ghi chú cũ (trước khi Base đánh số lại 15/12/2026) vẫn phải nhận ra.
const REMOVED_NOTES = [REMOVED_NOTE, "Mẫu này đã bị bỏ khỏi ca ở 2.11"];

// Ô chọn nhiều đọc qua API v1 là mảng chuỗi.
export function selectedNames(value: unknown): string[] {
  const list = Array.isArray(value) ? value : value == null ? [] : [value];
  return [...new Set(list.map((item) => cellText(item).trim()).filter(Boolean))];
}

function numberOf(value: unknown): number | null {
  const text = cellText(value).trim();
  if (!text) return null;
  const parsed = Number(text.replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

type Staff = { id: string; name: string; rate: number | null };

type CostRow = {
  id: string;
  code?: string;
  kind: string;
  modelIds: string[];
  amount: number | null;
  paymentIds: string[];
  note: string;
  payeeText?: string;
};

export type ShootCostPlan = {
  create: { modelId: string; name: string; amount: number | null }[];
  remove: string[];
  flag: string[];
  unknown: string[];
};

function isUntouched(row: CostRow): boolean {
  return (row.amount ?? 0) === 0 && row.paymentIds.length === 0;
}

// Thứ tự cố định để mọi lần chạy chọn cùng một dòng giữ lại: CP00026 trước CP00028.
function codeOrder(row: CostRow): [number, string] {
  const digits = (row.code ?? "").match(/\d+/)?.[0];
  return [digits ? Number(digits) : Number.MAX_SAFE_INTEGER, row.id];
}

function byCode(a: CostRow, b: CostRow): number {
  const [na, ia] = codeOrder(a);
  const [nb, ib] = codeOrder(b);
  return na - nb || ia.localeCompare(ib);
}

// Dòng Mẫu trùng (cùng ca, cùng một mẫu): xoá các dòng chưa nhập tiền, chưa gắn phiếu.
// Nếu nhóm có dòng đã có tiền / phiếu thì giữ các dòng đó và xoá hết dòng trống; nếu không
// thì giữ dòng có Mã Chi Phí nhỏ nhất. Dòng đã có tiền / phiếu không bao giờ bị xoá.
export function duplicateModelRows(rows: CostRow[]): string[] {
  const groups = new Map<string, CostRow[]>();
  for (const row of rows) {
    if (normalizeName(row.kind) !== "mau" || row.modelIds.length !== 1) continue;
    const key = row.modelIds[0];
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const extra: string[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const empty = group.filter(isUntouched).sort(byCode);
    const keepOneEmpty = empty.length === group.length;
    extra.push(...(keepOneEmpty ? empty.slice(1) : empty).map((row) => row.id));
  }
  return extra;
}

// Phần thuần: so cột Mẫu của ca với các dòng Mẫu đang có ở 2.19.
export function planShootCosts(modelNames: string[], staff: Staff[], rows: CostRow[]): ShootCostPlan {
  const byName = new Map(staff.map((person) => [normalizeName(person.name), person]));
  const wanted = new Map<string, Staff>();
  const unknown: string[] = [];
  for (const name of modelNames) {
    const person = byName.get(normalizeName(name));
    if (person) wanted.set(person.id, person);
    else unknown.push(name);
  }

  const modelRows = rows.filter((row) => normalizeName(row.kind) === "mau");
  const existing = new Set(modelRows.flatMap((row) => row.modelIds));

  const create = [...wanted.values()]
    .filter((person) => !existing.has(person.id))
    .map((person) => ({ modelId: person.id, name: person.name, amount: person.rate }));

  const remove: string[] = [];
  const flag: string[] = [];
  for (const row of modelRows) {
    // Dòng Mẫu chưa chọn người thì để người dùng tự xử lý.
    if (row.modelIds.length === 0 || row.modelIds.some((id) => wanted.has(id))) continue;
    if (isUntouched(row)) remove.push(row.id);
    else if (!REMOVED_NOTES.some((n) => row.note.includes(n))) flag.push(row.id);
  }
  // Dọn luôn dòng trùng còn sót từ lần chạy trước.
  for (const id of duplicateModelRows(rows)) if (!remove.includes(id)) remove.push(id);
  return { create, remove, flag, unknown };
}

// Phần thuần: so số lượng gõ ở Lịch Quay với các dòng cùng loại đang có.
export function planCountedRows(kind: string, count: number | null, rows: CostRow[]): { create: number; remove: string[] } {
  if (count == null || !Number.isInteger(count) || count < 0 || count > MAX_COUNT) return { create: 0, remove: [] };
  const same = rows.filter((row) => normalizeName(row.kind) === normalizeName(kind));
  const surplus = same.length - count;
  if (surplus <= 0) return { create: -surplus, remove: [] };
  // Xoá từ dòng mới nhất, để các lần chạy song song cùng giữ dòng có Mã Chi Phí nhỏ nhất.
  const blank = same
    .filter((row) => isUntouched(row) && !row.note.trim() && !row.payeeText?.trim() && row.modelIds.length === 0)
    .sort(byCode)
    .reverse();
  return { create: 0, remove: blank.slice(0, surplus).map((row) => row.id) };
}

function toCostRow(record: LarkRecord): CostRow {
  return {
    id: record.record_id,
    code: cellText(record.fields[COST_FIELD.code]),
    kind: cellText(record.fields[COST_FIELD.kind]),
    modelIds: linkedRecordIds(record.fields[COST_FIELD.model]),
    amount: numberOf(record.fields[COST_FIELD.amount]),
    paymentIds: linkedRecordIds(record.fields[COST_FIELD.payments]),
    note: cellText(record.fields[COST_FIELD.note]),
    payeeText: cellText(record.fields[COST_FIELD.payeeText]),
  };
}

type SyncResult =
  | {
      code: 0;
      result: "updated" | "skipped";
      msg: string;
      created: string[];
      removed: string[];
      deduped: string[];
      flagged: string[];
      unknown: string[];
    }
  | { code: number; result: "error"; msg: string };

export async function handleShootCostSyncRequest(
  body: unknown,
  config: ShootCostSyncConfig,
  fetchImpl: FetchLike = fetch,
): Promise<SyncResult> {
  const request = (body ?? {}) as Record<string, unknown>;
  if (!config.requestToken || cellText(request.token) !== config.requestToken) {
    return { code: 401, result: "error", msg: "invalid token" };
  }
  const baseToken = cellText(request.base_token);
  const shootTableId = cellText(request.table_id);
  const recordId = cellText(request.record_id);
  const costTableId = cellText(request.cost_table_id) || DEFAULT_COST_TABLE_ID;
  const staffTableId = cellText(request.staff_table_id) || DEFAULT_STAFF_TABLE_ID;
  if (!baseToken || !/^tbl/.test(shootTableId) || !/^rec/.test(recordId)) {
    return { code: 400, result: "error", msg: "thiếu base_token, table_id hoặc record_id" };
  }

  try {
    const accessToken = await getTenantAccessToken(config.appId, config.appSecret, fetchImpl, Date.now(), SYNC_TIMEOUT_MS);
    const base = { fetchImpl, accessToken, baseToken, timeoutMs: SYNC_TIMEOUT_MS };

    // Đọc một dòng 2.11 qua API GET bị Lark trả lỗi 1254002 (bảng nhiều cột công thức),
    // nên đọc cột Mẫu và số lượng của cả bảng bằng API tìm kiếm rồi lấy đúng dòng.
    const readShootRows = async () =>
      (
        await searchBaseRecords({
          ...base,
          tableId: costTableId,
          fieldNames: [COST_FIELD.code, COST_FIELD.shoot, COST_FIELD.kind, COST_FIELD.model, COST_FIELD.amount, COST_FIELD.payments, COST_FIELD.note, COST_FIELD.payeeText],
        })
      )
        .filter((record) => linkedRecordIds(record.fields[COST_FIELD.shoot]).includes(recordId))
        .map(toCostRow);

    const readShoot = async () =>
      (
        await searchBaseRecords({
          ...base,
          tableId: shootTableId,
          fieldNames: [SHOOT_MODELS, ...COUNTED_KINDS.map((item) => item.field)],
        })
      ).find((record) => record.record_id === recordId);

    const [shoot, staffRecords, rows] = await Promise.all([
      readShoot(),
      searchBaseRecords({
        ...base,
        tableId: staffTableId,
        fieldNames: [STAFF_NAME, STAFF_ROLE, STAFF_RATE],
        filter: { conjunction: "and", conditions: [{ field_name: STAFF_ROLE, operator: "is", value: ["Mẫu"] }] },
      }),
      readShootRows(),
    ]);

    if (!shoot) return { code: 404, result: "error", msg: `không tìm thấy ca ${recordId} ở 2.8 Lịch Quay` };

    const staff: Staff[] = staffRecords.map((record) => ({
      id: record.record_id,
      name: cellText(record.fields[STAFF_NAME]).trim(),
      rate: numberOf(record.fields[STAFF_RATE]),
    }));

    const plan = planShootCosts(selectedNames(shoot.fields[SHOOT_MODELS]), staff, rows);

    const counted = COUNTED_KINDS.map(({ field, kind }) => {
      const count = numberOf(shoot.fields[field]);
      return { field, kind, count, ...planCountedRows(kind, count, rows) };
    });
    const countedRemove = counted.flatMap((item) => item.remove);
    const badCounts = counted.filter(
      ({ count }) => count != null && (!Number.isInteger(count) || count < 0 || count > MAX_COUNT),
    );

    const created = await createBaseRecords({
      ...base,
      tableId: costTableId,
      records: [
        ...plan.create.map((item) => ({
          [COST_FIELD.shoot]: [recordId],
          [COST_FIELD.kind]: "Mẫu",
          [COST_FIELD.model]: [item.modelId],
          ...(item.amount != null ? { [COST_FIELD.amount]: item.amount } : {}),
        })),
        ...counted.flatMap((item) =>
          Array.from({ length: item.create }, () => ({
            [COST_FIELD.shoot]: [recordId],
            [COST_FIELD.kind]: item.kind,
          })),
        ),
      ],
    });
    for (const id of [...plan.remove, ...countedRemove]) {
      await deleteBaseRecord({ ...base, tableId: costTableId, recordId: id });
    }
    for (const id of plan.flag) {
      const note = rows.find((row) => row.id === id)?.note ?? "";
      await updateBaseRecord({
        ...base,
        tableId: costTableId,
        recordId: id,
        fields: { [COST_FIELD.note]: [note, `${REMOVED_NOTE}, nhưng dòng đã có tiền hoặc phiếu chi nên được giữ lại.`].filter(Boolean).join("\n") },
      });
    }

    // Lần chạy song song có thể đã tạo cùng các dòng: đọc lại và xoá dòng trùng. Hai lần chạy
    // có thể cùng xoá một dòng, nên lỗi khi xoá ở bước này chỉ ghi log.
    const deduped: string[] = [];
    if (created.length > 0) {
      await new Promise((resolve) => setTimeout(resolve, config.recheckDelayMs ?? RECHECK_DELAY_MS));
      // Đọc lại cả số lượng: người dùng có thể vừa đổi số, dùng số cũ sẽ xoá nhầm dòng mới.
      const [latest, latestRows] = await Promise.all([readShoot(), readShootRows()]);
      const extra = [
        ...duplicateModelRows(latestRows),
        ...COUNTED_KINDS.flatMap(
          ({ field, kind }) => planCountedRows(kind, numberOf(latest?.fields[field]), latestRows).remove,
        ),
      ];
      for (const id of extra) {
        try {
          await deleteBaseRecord({ ...base, tableId: costTableId, recordId: id });
          deduped.push(id);
        } catch (error) {
          console.warn("[shoot-cost-sync]", recordId, "xoá dòng trùng", id, error);
        }
      }
    }

    const changed = created.length + plan.remove.length + countedRemove.length + plan.flag.length + deduped.length > 0;
    const parts = [
      created.length
        ? `tạo ${created.length} dòng (${[
            ...plan.create.map((item) => item.name),
            ...counted.filter((item) => item.create > 0).map((item) => `${item.create} ${item.kind}`),
          ].join(", ")})`
        : "",
      plan.remove.length ? `xoá ${plan.remove.length} dòng mẫu đã bỏ hoặc bị trùng` : "",
      countedRemove.length ? `xoá ${countedRemove.length} dòng Makeup / Địa Điểm còn trống do giảm số lượng` : "",
      ...badCounts.map((item) => `${item.field} = ${item.count} không hợp lệ (chỉ nhận 0–${MAX_COUNT})`),
      deduped.length ? `xoá ${deduped.length} dòng trùng do workflow chạy 2 lần` : "",
      plan.flag.length ? `ghi chú ${plan.flag.length} dòng mẫu đã bỏ nhưng có tiền / phiếu` : "",
      plan.unknown.length ? `không có ở 3.4 Nhân Sự Ngoài: ${plan.unknown.join(", ")}` : "",
    ].filter(Boolean);
    console.info("[shoot-cost-sync]", recordId, parts.join("; ") || "không đổi");
    return {
      code: 0,
      result: changed ? "updated" : "skipped",
      msg: parts.join("; ") || "đã khớp, không đổi",
      created,
      removed: [...plan.remove, ...countedRemove],
      deduped,
      flagged: plan.flag,
      unknown: plan.unknown,
    };
  } catch (error) {
    console.error("[shoot-cost-sync]", recordId, error);
    return { code: 500, result: "error", msg: error instanceof Error ? error.message : "lỗi không xác định" };
  }
}
