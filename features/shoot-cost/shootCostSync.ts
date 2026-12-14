// Giữ bảng 2.19 Chi Phí Theo Ca khớp với cột Mẫu (chọn nhiều) ở 2.11 Lịch Quay.
//
// Mỗi dòng 2.19 = một khoản chi của một ca (Mẫu / Makeup / Địa Điểm). Ca có 3 mẫu thì có
// 3 dòng Mẫu, nên không cần thêm cột Mẫu 3 (user chốt 14/12/2026). Workflow ở 2.11 gọi
// endpoint này khi cột Mẫu đổi:
// - mẫu mới chọn mà chưa có dòng → tạo dòng (Số Tiền lấy Tiền Công/Ca Quay ở 2.16 nếu có);
// - mẫu bị bỏ khỏi ca → xoá dòng nếu chưa nhập tiền và chưa gắn phiếu chi, ngược lại giữ
//   nguyên và ghi chú để lead xử lý.
// Dòng Makeup / Địa Điểm do người dùng tự thêm, endpoint này không đụng tới.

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
};

const SYNC_TIMEOUT_MS = 8000;

const SHOOT_MODELS = "Mẫu";
const STAFF_NAME = "Tên Nhân Sự";
const STAFF_ROLE = "Chức Vụ";
const STAFF_RATE = "Tiền Công/Ca Quay";
const REMOVED_NOTE = "Mẫu này đã bị bỏ khỏi ca ở 2.11";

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
  kind: string;
  modelIds: string[];
  amount: number | null;
  paymentIds: string[];
  note: string;
};

export type ShootCostPlan = {
  create: { modelId: string; name: string; amount: number | null }[];
  remove: string[];
  flag: string[];
  unknown: string[];
};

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
    const untouched = (row.amount ?? 0) === 0 && row.paymentIds.length === 0;
    if (untouched) remove.push(row.id);
    else if (!row.note.includes(REMOVED_NOTE)) flag.push(row.id);
  }
  return { create, remove, flag, unknown };
}

function toCostRow(record: LarkRecord): CostRow {
  return {
    id: record.record_id,
    kind: cellText(record.fields[COST_FIELD.kind]),
    modelIds: linkedRecordIds(record.fields[COST_FIELD.model]),
    amount: numberOf(record.fields[COST_FIELD.amount]),
    paymentIds: linkedRecordIds(record.fields[COST_FIELD.payments]),
    note: cellText(record.fields[COST_FIELD.note]),
  };
}

type SyncResult =
  | { code: 0; result: "updated" | "skipped"; msg: string; created: string[]; removed: string[]; flagged: string[]; unknown: string[] }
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
    // nên đọc cột Mẫu của cả bảng bằng API tìm kiếm rồi lấy đúng dòng.
    const [shoots, staffRecords, costRecords] = await Promise.all([
      searchBaseRecords({ ...base, tableId: shootTableId, fieldNames: [SHOOT_MODELS] }),
      searchBaseRecords({
        ...base,
        tableId: staffTableId,
        fieldNames: [STAFF_NAME, STAFF_ROLE, STAFF_RATE],
        filter: { conjunction: "and", conditions: [{ field_name: STAFF_ROLE, operator: "is", value: ["Mẫu"] }] },
      }),
      searchBaseRecords({
        ...base,
        tableId: costTableId,
        fieldNames: [COST_FIELD.shoot, COST_FIELD.kind, COST_FIELD.model, COST_FIELD.amount, COST_FIELD.payments, COST_FIELD.note],
      }),
    ]);

    const shoot = shoots.find((record) => record.record_id === recordId);
    if (!shoot) return { code: 404, result: "error", msg: `không tìm thấy ca ${recordId} ở 2.11` };

    const staff: Staff[] = staffRecords.map((record) => ({
      id: record.record_id,
      name: cellText(record.fields[STAFF_NAME]).trim(),
      rate: numberOf(record.fields[STAFF_RATE]),
    }));
    const rows = costRecords
      .filter((record) => linkedRecordIds(record.fields[COST_FIELD.shoot]).includes(recordId))
      .map(toCostRow);

    const plan = planShootCosts(selectedNames(shoot.fields[SHOOT_MODELS]), staff, rows);

    const created = await createBaseRecords({
      ...base,
      tableId: costTableId,
      records: plan.create.map((item) => ({
        [COST_FIELD.shoot]: [recordId],
        [COST_FIELD.kind]: "Mẫu",
        [COST_FIELD.model]: [item.modelId],
        ...(item.amount != null ? { [COST_FIELD.amount]: item.amount } : {}),
      })),
    });
    for (const id of plan.remove) {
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

    const changed = created.length + plan.remove.length + plan.flag.length > 0;
    const parts = [
      created.length ? `tạo ${created.length} dòng (${plan.create.map((item) => item.name).join(", ")})` : "",
      plan.remove.length ? `xoá ${plan.remove.length} dòng mẫu đã bỏ` : "",
      plan.flag.length ? `ghi chú ${plan.flag.length} dòng mẫu đã bỏ nhưng có tiền / phiếu` : "",
      plan.unknown.length ? `không có ở 2.16: ${plan.unknown.join(", ")}` : "",
    ].filter(Boolean);
    console.info("[shoot-cost-sync]", recordId, parts.join("; ") || "không đổi");
    return {
      code: 0,
      result: changed ? "updated" : "skipped",
      msg: parts.join("; ") || "đã khớp, không đổi",
      created,
      removed: plan.remove,
      flagged: plan.flag,
      unknown: plan.unknown,
    };
  } catch (error) {
    console.error("[shoot-cost-sync]", recordId, error);
    return { code: 500, result: "error", msg: error instanceof Error ? error.message : "lỗi không xác định" };
  }
}
