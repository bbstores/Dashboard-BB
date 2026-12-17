// Danh sách khoản chi ca quay chưa thanh toán (bảng 2.19) cho ô "external options" chọn
// nhiều trên Phiếu Đề Xuất Chi (nhóm Phiếu Media, Loại = Chi Phí Ca Quay).
// Nhờ vậy một phiếu trả được cho một người nhiều ca: chọn nhiều dòng CP… của người đó.
// Chỉ liệt kê dòng "Chưa Thanh Toán": dòng đang nằm trong phiếu chờ duyệt bị ẩn để tránh
// trả hai lần; phiếu bị huỷ thì dòng tự hiện lại (công thức đọc trạng thái dòng 2.8).
//
// Lọc theo loại (user chốt 17/12/2026): form có ô chọn một Mẫu / Makeup / Địa Điểm, gắn làm
// Dependent parameter của ô này. Tài liệu Lark không nói `linkage_params` chứa chữ hay mã lựa
// chọn, nên nhận cả hai: chữ thì lọc luôn, mã thì tra lại mẫu phiếu để ra chữ.

import {
  getApprovalForm,
  getTenantAccessToken,
  searchBaseRecords,
  type FetchLike,
  type LarkRecord,
} from "@/shared/lark/larkClient";
import {
  cellText,
  linkageValues,
  paginateOptions,
  searchOptions,
  toExternalOptionsResponse,
} from "@/features/outsource-payment/pendingTaskOptions";
import { COST_FIELD, UNPAID_STATUS, normalizeName } from "@/features/shoot-cost/costTable";

export type ShootCostOptionsConfig = {
  appId: string;
  appSecret: string;
  baseToken: string;
  costTableId: string;
  requestToken: string;
  // Mẫu phiếu chứa ô chọn loại, dùng để đổi mã lựa chọn thành chữ.
  approvalCode?: string;
};

type ExternalOption = { id: string; value: string; label: string };

type CostItem = {
  code: string;
  payee: string;
  kind: string;
  shootName: string;
  amount: number | null;
  status: string;
};

const CACHE_MS = 30_000;
const FORM_CACHE_MS = 10 * 60_000;
const SHOOT_NAME_MAX = 45;
let cached: { key: string; items: CostItem[]; expiresAt: number } | null = null;

let cachedForm: { key: string; texts: Map<string, string>; expiresAt: number } | null = null;

const KINDS = new Map([
  ["mau", "mau"],
  ["makeup", "makeup"],
  ["make up", "makeup"],
  ["dia diem", "dia diem"],
]);

// Mã lựa chọn của Lark, ví dụ "mw92klev-tn8t12ocelh-0".
const OPTION_ID = /^[a-z0-9]{6,}-[a-z0-9]{6,}(-\d+)?$/i;

function kindKey(text: string): string | undefined {
  return KINDS.get(normalizeName(text));
}

// Mã lựa chọn → chữ, đọc từ mọi ô (kể cả ô trong nhóm) của mẫu phiếu.
function optionTexts(form: string): Map<string, string> {
  const texts = new Map<string, string>();
  const visit = (widgets: unknown) => {
    if (!Array.isArray(widgets)) return;
    for (const widget of widgets as { option?: unknown; children?: unknown }[]) {
      if (Array.isArray(widget.option)) {
        for (const option of widget.option as { value?: unknown; text?: unknown }[]) {
          if (typeof option.value === "string" && typeof option.text === "string") texts.set(option.value, option.text);
        }
      }
      visit(widget.children);
    }
  };
  visit(JSON.parse(form));
  return texts;
}

// Đổi mã lựa chọn thành chữ. Không tra được thì giữ nguyên mã (ô sẽ hiện toàn bộ danh sách).
async function resolveLinkage(values: string[], config: ShootCostOptionsConfig, fetchImpl: FetchLike, now: number): Promise<string[]> {
  if (!config.approvalCode || !values.some((value) => OPTION_ID.test(value))) return values;
  if (!cachedForm || cachedForm.key !== config.approvalCode || cachedForm.expiresAt <= now) {
    try {
      const accessToken = await getTenantAccessToken(config.appId, config.appSecret, fetchImpl);
      const form = await getApprovalForm({ fetchImpl, accessToken, approvalCode: config.approvalCode });
      cachedForm = { key: config.approvalCode, texts: optionTexts(form), expiresAt: now + FORM_CACHE_MS };
    } catch (error) {
      console.error("[shoot-cost-options] đọc mẫu phiếu", error);
      return values;
    }
  }
  const { texts } = cachedForm;
  return values.map((value) => texts.get(value) ?? value);
}

// Chỉ giữ khoản đúng loại đã chọn. Loại không còn khoản nào thì trả danh sách trống, không
// trả tất cả, để người lập phiếu không chọn nhầm loại khác.
function filterByKind(items: CostItem[], values: string[]): CostItem[] {
  const wanted = new Set(values.map(kindKey).filter(Boolean));
  return wanted.size === 0 ? items : items.filter((item) => wanted.has(kindKey(item.kind)));
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

function shorten(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > SHOOT_NAME_MAX ? `${clean.slice(0, SHOOT_NAME_MAX - 1)}…` : clean;
}

function toCostItem(record: LarkRecord): CostItem {
  const amountText = cellText(record.fields[COST_FIELD.amount]).trim();
  const amount = amountText ? Number(amountText.replace(/[^\d.-]/g, "")) : null;
  return {
    code: cellText(record.fields[COST_FIELD.code]).trim().toUpperCase(),
    payee: cellText(record.fields[COST_FIELD.payee]).trim(),
    kind: cellText(record.fields[COST_FIELD.kind]).trim(),
    shootName: cellText(record.fields[COST_FIELD.shootName]).trim(),
    amount: amount != null && Number.isFinite(amount) ? amount : null,
    status: cellText(record.fields[COST_FIELD.status]).trim(),
  };
}

// Nhãn: "Hồng Thắm · CP00012 · Mẫu · 20/11 Anh Rain Quận 1 · 1.200.000đ".
// Server thanh toán đọc lại mã CP… từ nhãn này, nên mã phải luôn có mặt.
export function buildCostOptions(items: CostItem[]): ExternalOption[] {
  return items
    .filter((item) => item.code && item.status === UNPAID_STATUS)
    .map((item) => {
      const parts = [
        item.payee || `(${item.kind || "chưa rõ"} chưa ghi người nhận)`,
        item.code,
        item.kind,
        shorten(item.shootName),
        item.amount ? formatVnd(item.amount) : "chưa nhập tiền",
      ].filter(Boolean);
      return { id: item.code, value: item.code, label: parts.join(" · "), payee: item.payee };
    })
    .sort(
      (a, b) =>
        a.payee.localeCompare(b.payee, "vi") || Number(a.id.slice(2)) - Number(b.id.slice(2)),
    )
    .map(({ id, value, label }) => ({ id, value, label }));
}

// Lọc theo người khi form gửi giá trị liên kết (ví dụ ô Tên Người Thụ Hưởng). Không khớp ai thì trả tất cả.
export function filterByPayee(options: ExternalOption[], values: string[]): ExternalOption[] {
  const wanted = values.map(normalizeName).filter(Boolean);
  if (wanted.length === 0) return options;
  const matched = options.filter((option) => {
    const payee = normalizeName(option.label.split(" · ")[0] ?? "");
    return payee && wanted.some((value) => value.includes(payee) || payee.includes(value));
  });
  return matched.length > 0 ? matched : options;
}

async function loadItems(config: ShootCostOptionsConfig, fetchImpl: FetchLike): Promise<CostItem[]> {
  const accessToken = await getTenantAccessToken(config.appId, config.appSecret, fetchImpl);
  const records = await searchBaseRecords({
    fetchImpl,
    accessToken,
    baseToken: config.baseToken,
    tableId: config.costTableId,
    fieldNames: [COST_FIELD.code, COST_FIELD.payee, COST_FIELD.kind, COST_FIELD.shootName, COST_FIELD.amount, COST_FIELD.status],
  });
  return records.map(toCostItem);
}

// Luôn trả HTTP 200: Lark chỉ đọc trường `code`.
export async function handleShootCostOptionsRequest(
  body: unknown,
  config: ShootCostOptionsConfig,
  fetchImpl: FetchLike = fetch,
  now: number = Date.now(),
) {
  const request = (body ?? {}) as Record<string, unknown>;
  if (!config.requestToken || cellText(request.token) !== config.requestToken) {
    return { code: 401, msg: "invalid token" };
  }

  const key = `${config.baseToken}:${config.costTableId}`;
  const readItems = async (): Promise<CostItem[]> => {
    if (cached && cached.key === key && cached.expiresAt > now) return cached.items;
    const items = await loadItems(config, fetchImpl);
    cached = { key, items, expiresAt: now + CACHE_MS };
    return items;
  };

  // Lark chỉ chờ 3 giây nên đọc song song.
  const rawLinkage = linkageValues(request.linkage_params);
  let items: CostItem[];
  let linkage: string[];
  try {
    [items, linkage] = await Promise.all([readItems(), resolveLinkage(rawLinkage, config, fetchImpl, now)]);
  } catch (error) {
    console.error("[shoot-cost-options]", error);
    return { code: 500, msg: "Không đọc được bảng 3.3 Chi Phí Theo Ca" };
  }
  if (rawLinkage.length > 0) {
    // Ghi lại dạng Lark gửi để chỉnh cách khớp nếu cần.
    console.info("[shoot-cost-options] linkage", JSON.stringify(request.linkage_params), "→", linkage.join(", "));
  }

  const payees = linkage.filter((value) => !kindKey(value));
  const options = filterByPayee(buildCostOptions(filterByKind(items, linkage)), payees);

  const isV2 = ["query", "page_token", "locale"].some((name) => name in request);
  if (!isV2) return toExternalOptionsResponse(options);

  const matched = searchOptions(options, cellText(request.query));
  const { options: pageOptions, page } = paginateOptions(matched, cellText(request.page_token));
  return toExternalOptionsResponse(pageOptions, page);
}
