import assert from "node:assert/strict";
import test from "node:test";
import { costCodesIn } from "../features/shoot-cost/costTable";
import { buildCostOptions, filterByPayee, handleShootCostOptionsRequest } from "../features/shoot-cost/shootCostOptions";
import { handleShootCostSyncRequest, planShootCosts, selectedNames } from "../features/shoot-cost/shootCostSync";
import {
  costWarnings,
  handlePaymentSyncRequest,
  paidCostCodes,
  pickCostRow,
  readMediaFields,
} from "../features/outsource-payment/paymentTaskSync";

const staff = [
  { id: "recMaiChi", name: "Mai Chi", rate: null },
  { id: "recHongTham", name: "Hồng Thắm", rate: 1_200_000 },
  { id: "recKhanhQuynh", name: "Khánh Quỳnh", rate: null },
];

async function quiet<T>(run: () => Promise<T>): Promise<T> {
  const info = console.info;
  console.info = () => {};
  try {
    return await run();
  } finally {
    console.info = info;
  }
}

test("reads CP codes and multi-select names", () => {
  assert.deepEqual(costCodesIn("Hồng Thắm · CP00012 · Mẫu · 20/11 · 1.200.000đ, cp00013"), ["CP00012", "CP00013"]);
  assert.deepEqual(costCodesIn("CPU 12"), []);
  assert.deepEqual(selectedNames(["Mai Chi", "Hồng Thắm", "Mai Chi"]), ["Mai Chi", "Hồng Thắm"]);
  assert.deepEqual(selectedNames(null), []);
});

test("plans one model row per model, so a third model needs no new column", () => {
  const plan = planShootCosts(["Mai Chi", "Hong Tham", "Khánh Quỳnh", "Người Lạ"], staff, [
    { id: "row1", kind: "Mẫu", modelIds: ["recMaiChi"], amount: null, paymentIds: [], note: "" },
    { id: "row2", kind: "Makeup", modelIds: [], amount: 900_000, paymentIds: [], note: "" },
  ]);
  assert.deepEqual(
    plan.create.map((item) => [item.modelId, item.amount]),
    [
      ["recHongTham", 1_200_000],
      ["recKhanhQuynh", null],
    ],
  );
  assert.deepEqual(plan.remove, []);
  assert.deepEqual(plan.unknown, ["Người Lạ"]);
});

test("removes untouched rows of dropped models but keeps paid or priced ones", () => {
  const plan = planShootCosts(["Mai Chi"], staff, [
    { id: "keep", kind: "Mẫu", modelIds: ["recMaiChi"], amount: null, paymentIds: [], note: "" },
    { id: "empty", kind: "Mẫu", modelIds: ["recHongTham"], amount: 0, paymentIds: [], note: "" },
    { id: "paid", kind: "Mẫu", modelIds: ["recKhanhQuynh"], amount: 1_500_000, paymentIds: ["rec28"], note: "" },
    { id: "noModel", kind: "Mẫu", modelIds: [], amount: null, paymentIds: [], note: "" },
  ]);
  assert.deepEqual(plan.create, []);
  assert.deepEqual(plan.remove, ["empty"]);
  assert.deepEqual(plan.flag, ["paid"]);
});

test("lists only unpaid cost rows, grouped by payee, and filters by payee", () => {
  const items = [
    { code: "CP00003", payee: "Mai Chi", kind: "Mẫu", shootName: "20/11 Anh Rain Quận 1", amount: 15_000_000, status: "Chưa Thanh Toán" },
    { code: "CP00001", payee: "Hồng Thắm", kind: "Mẫu", shootName: "02/11 - Sale", amount: null, status: "Chưa Thanh Toán" },
    { code: "CP00002", payee: "Hồng Thắm", kind: "Mẫu", shootName: "09/11", amount: 1_200_000, status: "Đang Chờ Duyệt" },
    { code: "CP00004", payee: "", kind: "Makeup", shootName: "20/11", amount: 900_000, status: "Chưa Thanh Toán" },
  ];
  const options = buildCostOptions(items);
  assert.deepEqual(options.map((option) => option.id), ["CP00004", "CP00001", "CP00003"]);
  assert.equal(options[1].label, "Hồng Thắm · CP00001 · Mẫu · 02/11 - Sale · chưa nhập tiền");
  assert.match(options[2].label, /Mai Chi · CP00003 · Mẫu · 20\/11 Anh Rain Quận 1 · 15\.000\.000/);

  assert.deepEqual(filterByPayee(options, ["NGUYEN THI HONG THAM"]).map((option) => option.id), ["CP00001"]);
  assert.equal(filterByPayee(options, ["Không ai"]).length, 3);
});

test("answers Lark external options requests (V2 search by name)", async () => {
  const fetchImpl = async (url: string) => {
    const ok = (payload: unknown) => new Response(JSON.stringify({ code: 0, ...(payload as object) }));
    if (url.includes("tenant_access_token")) return ok({ tenant_access_token: "t", expire: 7200 });
    return ok({
      data: {
        has_more: false,
        items: [
          { record_id: "r1", fields: { "Mã Chi Phí": "CP00001", "Người Nhận": [{ text: "Hồng Thắm", type: "text" }], "Loại": "Mẫu", "Tên Ca Quay": [{ text: "02/11", type: "text" }], "Số Tiền": 1200000, "Trạng Thái Thanh Toán": [{ text: "Chưa Thanh Toán", type: "text" }] } },
          { record_id: "r2", fields: { "Mã Chi Phí": "CP00002", "Người Nhận": [{ text: "Mai Chi", type: "text" }], "Loại": "Mẫu", "Tên Ca Quay": [{ text: "04/11", type: "text" }], "Số Tiền": 18000000, "Trạng Thái Thanh Toán": [{ text: "Chưa Thanh Toán", type: "text" }] } },
        ],
      },
    });
  };
  const config = { appId: "app_options", appSecret: "s", baseToken: "base", costTableId: "tbl219", requestToken: "secret" };
  assert.equal((await handleShootCostOptionsRequest({ token: "nope" }, config, fetchImpl)).code, 401);

  const response = (await handleShootCostOptionsRequest({ token: "secret", query: "hong", page_token: "" }, config, fetchImpl)) as {
    data: { result: { options: { id: string }[]; i18nResources: { texts: Record<string, string> }[] } };
  };
  assert.deepEqual(response.data.result.options.map((option) => option.id), ["CP00001"]);
  assert.equal(response.data.result.i18nResources[0].texts.CP00001, "Hồng Thắm · CP00001 · Mẫu · 02/11 · 1.200.000đ");
});

test("creates 2.19 rows for the models chosen on a shoot", async () => {
  const created: Record<string, unknown>[] = [];
  const deleted: string[] = [];
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const ok = (payload: unknown = {}) => new Response(JSON.stringify({ code: 0, ...(payload as object) }));
    const method = init?.method ?? "GET";
    if (url.includes("tenant_access_token")) return ok({ tenant_access_token: "t", expire: 7200 });
    if (url.includes("/tables/tbl211/records/search")) {
      return ok({
        data: {
          has_more: false,
          items: [
            { record_id: "recOtherShoot", fields: { "Mẫu": ["Hồng Thắm"] } },
            { record_id: "recShoot", fields: { "Mẫu": ["Mai Chi", "Hồng Thắm", "Khánh Quỳnh"] } },
          ],
        },
      });
    }
    if (url.includes("/tables/tbl216/records/search")) {
      return ok({
        data: {
          has_more: false,
          items: [
            { record_id: "recMaiChi", fields: { "Tên Nhân Sự": "Mai Chi" } },
            { record_id: "recHongTham", fields: { "Tên Nhân Sự": "Hồng Thắm", "Tiền Công/Ca Quay": 1200000 } },
            { record_id: "recKhanhQuynh", fields: { "Tên Nhân Sự": "Khánh Quỳnh" } },
          ],
        },
      });
    }
    if (url.includes("/tables/tbl219/records/search")) {
      return ok({
        data: {
          has_more: false,
          items: [
            { record_id: "rowMai", fields: { "Ca Quay": { link_record_ids: ["recShoot"] }, "Loại": "Mẫu", "Mẫu": { link_record_ids: ["recMaiChi"] } } },
            { record_id: "rowOld", fields: { "Ca Quay": { link_record_ids: ["recShoot"] }, "Loại": "Mẫu", "Mẫu": { link_record_ids: ["recNgocNga"] } } },
            { record_id: "rowOther", fields: { "Ca Quay": { link_record_ids: ["recOtherShoot"] }, "Loại": "Mẫu", "Mẫu": { link_record_ids: ["recHongTham"] } } },
          ],
        },
      });
    }
    if (url.includes("/tables/tbl219/records/batch_create")) {
      const records = JSON.parse(String(init?.body)).records as { fields: Record<string, unknown> }[];
      created.push(...records.map((record) => record.fields));
      return ok({ data: { records: records.map((_, index) => ({ record_id: `new${index}` })) } });
    }
    if (url.includes("/tables/tbl219/records/") && method === "DELETE") {
      deleted.push(url.split("/").pop() ?? "");
      return ok({ data: {} });
    }
    throw new Error(`unexpected ${method} ${url}`);
  };
  const config = { appId: "app_shoot", appSecret: "s", requestToken: "secret" };
  const result = await quiet(() =>
    handleShootCostSyncRequest(
      { token: "secret", base_token: "base", table_id: "tbl211", record_id: "recShoot", cost_table_id: "tbl219", staff_table_id: "tbl216" },
      config,
      fetchImpl,
    ),
  );
  assert.equal(result.result, "updated");
  assert.deepEqual(created, [
    { "Ca Quay": ["recShoot"], "Loại": "Mẫu", "Mẫu": ["recHongTham"], "Số Tiền": 1200000 },
    { "Ca Quay": ["recShoot"], "Loại": "Mẫu", "Mẫu": ["recKhanhQuynh"] },
  ]);
  assert.deepEqual(deleted, ["rowOld"]);
});

// ---- Phiếu chi chọn nhiều khoản 2.19 ----

const costRows = [
  { id: "c1", code: "CP00001", shootIds: ["s1"], kind: "Mẫu", payee: "Hồng Thắm", amount: 1_200_000, status: "Chưa Thanh Toán" },
  { id: "c2", code: "CP00002", shootIds: ["s2"], kind: "Mẫu", payee: "Hồng Thắm", amount: 1_000_000, status: "Chưa Thanh Toán" },
  { id: "c3", code: "CP00003", shootIds: ["s2"], kind: "Mẫu", payee: "Mai Chi", amount: 15_000_000, status: "Chưa Thanh Toán" },
  { id: "c4", code: "CP00004", shootIds: ["s2"], kind: "Makeup", payee: "", amount: 900_000, status: "Đã Thanh Toán" },
];

test("reads the chosen CP codes from the synced payment form", () => {
  const fields = {
    "Nhóm Phiếu": "Phiếu Media",
    "Loại Chi Phí Media": "Chi Phí Ca Quay",
    "Chi Phí Theo Ca": ["Hồng Thắm · CP00001 · Mẫu · 02/11 · 1.200.000đ", "Hồng Thắm · CP00002 · Mẫu · 09/11 · 1.000.000đ"],
  };
  assert.deepEqual(paidCostCodes(fields), ["CP00001", "CP00002"]);
  assert.deepEqual(readMediaFields(fields), { status: "cost", costCodes: ["CP00001", "CP00002"] });
  // Không chọn khoản 2.19 thì giữ cách cũ (1 ca + khoản).
  assert.equal(readMediaFields({ ...fields, "Chi Phí Theo Ca": [], "Thanh Toán Khoản Ca Quay": "Mẫu 1", "Tên Ca Quay": "x" }).status, "ok");
});

test("picks the 2.19 row for a single-shoot payment, using the payee when a shoot has two models", () => {
  assert.equal(pickCostRow(costRows, "s1", "Mẫu", ""), "c1");
  assert.equal(pickCostRow(costRows, "s2", "Mẫu", ""), null);
  assert.equal(pickCostRow(costRows, "s2", "Mẫu", "NGUYEN THI MAI CHI"), "c3");
  assert.equal(pickCostRow(costRows, "s2", "Makeup", ""), null); // đã thanh toán
});

test("warns when a payment mixes payees or does not match the total", () => {
  assert.deepEqual(costWarnings(costRows.slice(0, 2), 2_200_000), []);
  assert.deepEqual(costWarnings(costRows.slice(0, 3), 2_200_000), [
    "các khoản thuộc nhiều người (Hồng Thắm, Mai Chi)",
    "tổng các khoản 17.200.000đ khác số tiền phiếu 2.200.000đ",
  ]);
});

test("links every chosen 2.19 row and its shoots to the 2.8 row", async () => {
  const puts: { id: string; fields: Record<string, unknown> }[] = [];
  const link = (tableId: string, ids: string[]) => [{ record_ids: ids, table_id: tableId, type: "text" }];
  const payment = {
    record_id: "rec28",
    fields: {
      "Link Approval": link("tbl217", ["sync1"]),
      "Thuộc Task Nào": link("tbl26", []),
      "Thuộc Ca Quay Nào": link("tbl211", []),
      "Thuộc Chi Phí Ca Nào": link("tbl219", []),
      "Số tiền đề xuất (VND)": 2200000,
    },
  };
  const sync = {
    record_id: "sync1",
    fields: {
      SourceID: Buffer.from("1:367BB361-463C-4912-A36A-A0589D362CA1-1:abc:1").toString("base64"),
      "Request No.": { text: "202612140001" },
      "2.8 Đề xuất chi phí": link("tbl28", ["rec28"]),
      "Nhóm Phiếu": "Phiếu Media",
      "Loại Chi Phí Media": "Chi Phí Ca Quay",
      "Chi Phí Theo Ca": ["Hồng Thắm · CP00001 · Mẫu · 02/11 · 1.200.000đ", "Hồng Thắm · CP00002 · Mẫu · 09/11 · 1.000.000đ"],
    },
  };
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const ok = (payload: unknown = {}) => new Response(JSON.stringify({ code: 0, ...(payload as object) }));
    const method = init?.method ?? "GET";
    if (url.includes("tenant_access_token")) return ok({ tenant_access_token: "t", expire: 7200 });
    if (url.includes("/tables/tbl28/records/rec28")) {
      if (method === "PUT") {
        puts.push({ id: "rec28", fields: JSON.parse(String(init?.body)).fields });
        return ok({ data: {} });
      }
      return ok({ data: { record: payment } });
    }
    if (url.includes("/tables/tbl217/records/search")) {
      return ok({ data: { has_more: false, items: [{ record_id: "sync1", fields: { ...sync.fields, "2.8 Đề xuất chi phí": { link_record_ids: ["rec28"] } } }] } });
    }
    if (url.includes("/tables/tbl217/records/sync1")) return ok({ data: { record: sync } });
    if (url.includes("/tables/tbl219/records/search")) {
      return ok({
        data: {
          has_more: false,
          items: costRows.map((row) => ({
            record_id: row.id,
            fields: {
              "Mã Chi Phí": row.code,
              "Ca Quay": { link_record_ids: row.shootIds },
              "Loại": row.kind,
              "Người Nhận": [{ text: row.payee, type: "text" }],
              "Số Tiền": row.amount,
              "Trạng Thái Thanh Toán": [{ text: row.status, type: "text" }],
            },
          })),
        },
      });
    }
    throw new Error(`unexpected ${method} ${url}`);
  };
  const result = await quiet(() =>
    handlePaymentSyncRequest({ token: "secret", base_token: "base", table_id: "tbl28", record_id: "rec28" }, { appId: "app_pay", appSecret: "s", requestToken: "secret" }, fetchImpl),
  );
  assert.equal(result.result, "updated");
  assert.equal(result.msg, "đã ghi");
  assert.deepEqual(puts, [
    { id: "rec28", fields: { "Thuộc Chi Phí Ca Nào": ["c1", "c2"], "Thuộc Ca Quay Nào": ["s1", "s2"], "Hạng mục chi phí": "Mẫu" } },
  ]);
});
