import assert from "node:assert/strict";
import test from "node:test";
import { costCodesIn } from "../features/shoot-cost/costTable";
import { buildCostOptions, filterByPayee, handleShootCostOptionsRequest } from "../features/shoot-cost/shootCostOptions";
import { duplicateModelRows, handleShootCostSyncRequest, planCountedRows, planShootCosts, selectedNames } from "../features/shoot-cost/shootCostSync";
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

test("filters the payment options by the chosen kind, sent as text or as an option id", async () => {
  let formReads = 0;
  let formFails = false;
  const fetchImpl = async (url: string) => {
    const ok = (payload: unknown) => new Response(JSON.stringify({ code: 0, ...(payload as object) }));
    if (url.includes("tenant_access_token")) return ok({ tenant_access_token: "t", expire: 7200 });
    if (url.includes("/approval/v4/approvals/")) {
      formReads += 1;
      if (formFails) return new Response(JSON.stringify({ code: 1, msg: "no permission" }));
      const option = [
        { value: "mwzz0001-aaaaaaaaaaa-0", text: "Mẫu" },
        { value: "mwzz0001-bbbbbbbbbbb-0", text: "Makeup" },
        { value: "mwzz0001-ccccccccccc-0", text: "Địa Điểm" },
      ];
      return ok({ data: { form: JSON.stringify([{ type: "fieldList", children: [{ type: "radioV2", option }] }, { type: "date", option: {} }]) } });
    }
    const row = (code: string, kind: string, payee: string) => ({
      record_id: code,
      fields: { "Mã Chi Phí": code, "Người Nhận": payee, "Loại": kind, "Tên Ca Quay": "20/11", "Trạng Thái Thanh Toán": "Chưa Thanh Toán" },
    });
    return ok({ data: { has_more: false, items: [row("CP00001", "Mẫu", "Hồng Thắm"), row("CP00002", "Makeup", "Trâm Anh"), row("CP00003", "Mẫu", "Mai Chi")] } });
  };
  const config = { appId: "app_kind", appSecret: "s", baseToken: "base", costTableId: "tblKind", requestToken: "secret", approvalCode: "FORM-1" };
  const ids = async (linkage: unknown, overrides = {}) => {
    const response = (await quiet(() =>
      handleShootCostOptionsRequest({ token: "secret", linkage_params: linkage }, { ...config, ...overrides }, fetchImpl),
    )) as { data: { result: { options: { id: string }[] } } };
    return response.data.result.options.map((option) => option.id).sort();
  };

  assert.deepEqual(await ids(undefined), ["CP00001", "CP00002", "CP00003"]);
  assert.deepEqual(await ids({ loai: "Mẫu" }), ["CP00001", "CP00003"]);
  assert.deepEqual(await ids({ loai: "Makeup" }), ["CP00002"]);
  assert.deepEqual(await ids({ loai: "Địa Điểm" }), [], "loại hết khoản thì trống, không hiện loại khác");
  assert.equal(formReads, 0, "nhận chữ thì không cần đọc mẫu phiếu");

  assert.deepEqual(await ids({ loai: "mwzz0001-bbbbbbbbbbb-0" }), ["CP00002"]);
  assert.deepEqual(await ids({ loai: '["mwzz0001-aaaaaaaaaaa-0"]' }), ["CP00001", "CP00003"]);
  assert.equal(formReads, 1, "mẫu phiếu được nhớ lại");
  assert.deepEqual(await ids({ loai: "Mẫu", ten: "MAI CHI" }), ["CP00003"], "lọc kèm được theo người");

  // Không đọc được mẫu phiếu thì hiện tất cả, phiếu vẫn làm được.
  formFails = true;
  const error = console.error;
  console.error = () => {};
  try {
    assert.equal((await ids({ loai: "mwzz0001-bbbbbbbbbbb-0" }, { approvalCode: "FORM-2" })).length, 3);
  } finally {
    console.error = error;
  }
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
  const config = { appId: "app_shoot", appSecret: "s", requestToken: "secret", recheckDelayMs: 0 };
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

test("finds duplicate model rows and keeps the lowest code or the priced row", () => {
  const row = (id: string, code: string, modelId: string, amount: number | null = null, paymentIds: string[] = []) => ({
    id,
    code,
    kind: "Mẫu",
    modelIds: [modelId],
    amount,
    paymentIds,
    note: "",
  });
  // OST145, 15/12/2026: chọn 2 mẫu liền tay ra 4 dòng.
  assert.deepEqual(
    duplicateModelRows([
      row("r26", "CP00026", "recHongTham"),
      row("r27", "CP00027", "recKhanhQuynh"),
      row("r28", "CP00028", "recHongTham"),
      row("r29", "CP00029", "recKhanhQuynh"),
    ]),
    ["r28", "r29"],
  );
  // Dòng đã có tiền được giữ, dòng trống cùng mẫu bị xoá; hai dòng có tiền thì giữ cả hai.
  assert.deepEqual(duplicateModelRows([row("a", "CP00030", "recMaiChi"), row("b", "CP00031", "recMaiChi", 1_500_000)]), ["a"]);
  assert.deepEqual(duplicateModelRows([row("c", "CP00032", "recMaiChi", 1), row("d", "CP00033", "recMaiChi", 0, ["rec28"])]), []);
  // Plan cũng dọn dòng trùng còn sót.
  assert.deepEqual(planShootCosts(["Hồng Thắm"], staff, [row("r26", "CP00026", "recHongTham"), row("r28", "CP00028", "recHongTham")]).remove, ["r28"]);
});

test("removes rows created twice when the workflow runs two times at once", async () => {
  // Lần đọc đầu chưa có dòng nào; lần đọc lại thấy cả dòng của lần chạy song song.
  let costReads = 0;
  const deleted: string[] = [];
  const link = (id: string) => ({ link_record_ids: [id] });
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const ok = (payload: unknown = {}) => new Response(JSON.stringify({ code: 0, ...(payload as object) }));
    const method = init?.method ?? "GET";
    if (url.includes("tenant_access_token")) return ok({ tenant_access_token: "t", expire: 7200 });
    if (url.includes("/tables/tbl211/records/search")) {
      return ok({ data: { has_more: false, items: [{ record_id: "recShoot", fields: { "Mẫu": ["Hồng Thắm", "Khánh Quỳnh"] } }] } });
    }
    if (url.includes("/tables/tbl216/records/search")) {
      return ok({
        data: {
          has_more: false,
          items: [
            { record_id: "recHongTham", fields: { "Tên Nhân Sự": "Hồng Thắm" } },
            { record_id: "recKhanhQuynh", fields: { "Tên Nhân Sự": "Khánh Quỳnh" } },
          ],
        },
      });
    }
    if (url.includes("/tables/tbl219/records/search")) {
      costReads += 1;
      const items =
        costReads === 1
          ? []
          : [
              { record_id: "other26", fields: { "Mã Chi Phí": "CP00026", "Ca Quay": link("recShoot"), "Loại": "Mẫu", "Mẫu": link("recHongTham") } },
              { record_id: "other27", fields: { "Mã Chi Phí": "CP00027", "Ca Quay": link("recShoot"), "Loại": "Mẫu", "Mẫu": link("recKhanhQuynh") } },
              { record_id: "new0", fields: { "Mã Chi Phí": "CP00028", "Ca Quay": link("recShoot"), "Loại": "Mẫu", "Mẫu": link("recHongTham") } },
              { record_id: "new1", fields: { "Mã Chi Phí": "CP00029", "Ca Quay": link("recShoot"), "Loại": "Mẫu", "Mẫu": link("recKhanhQuynh") } },
            ];
      return ok({ data: { has_more: false, items } });
    }
    if (url.includes("/tables/tbl219/records/batch_create")) {
      const records = JSON.parse(String(init?.body)).records as unknown[];
      return ok({ data: { records: records.map((_, index) => ({ record_id: `new${index}` })) } });
    }
    if (url.includes("/tables/tbl219/records/") && method === "DELETE") {
      deleted.push(url.split("/").pop() ?? "");
      return ok({ data: {} });
    }
    throw new Error(`unexpected ${method} ${url}`);
  };
  const result = await quiet(() =>
    handleShootCostSyncRequest(
      { token: "secret", base_token: "base", table_id: "tbl211", record_id: "recShoot", cost_table_id: "tbl219", staff_table_id: "tbl216" },
      { appId: "app_dedupe", appSecret: "s", requestToken: "secret", recheckDelayMs: 0 },
      fetchImpl,
    ),
  );
  assert.equal(result.result, "updated");
  assert.deepEqual(deleted, ["new0", "new1"]);
  assert.ok(result.code === 0 && result.deduped.length === 2);
});

test("plans Makeup and location rows from the counts typed on the shoot", () => {
  const row = (id: string, code: string, extra: Record<string, unknown> = {}) => ({
    id,
    code,
    kind: "Makeup",
    modelIds: [],
    amount: null,
    paymentIds: [],
    note: "",
    ...extra,
  });
  assert.deepEqual(planCountedRows("Makeup", 2, []), { create: 2, remove: [] });
  // Dòng tự thêm tay được tính vào số lượng; loại khác thì không.
  assert.deepEqual(planCountedRows("Makeup", 2, [row("a", "CP00001", { amount: 900_000 })]), { create: 1, remove: [] });
  assert.deepEqual(planCountedRows("Địa Điểm", 1, [row("a", "CP00001")]), { create: 1, remove: [] });
  // Ô trống hoặc gõ nhầm số tiền thì không làm gì.
  for (const count of [null, 1_300_000, 1.5, -1]) {
    assert.deepEqual(planCountedRows("Makeup", count, [row("a", "CP00001")]), { create: 0, remove: [] });
  }
  // Giảm số: xoá dòng trống mới nhất, giữ dòng đã có thông tin.
  assert.deepEqual(planCountedRows("Makeup", 1, [row("a", "CP00001"), row("b", "CP00002")]).remove, ["b"]);
  assert.deepEqual(
    planCountedRows("Makeup", 0, [
      row("paid", "CP00001", { paymentIds: ["rec31"] }),
      row("named", "CP00002", { payeeText: "Trâm Anh" }),
      row("noted", "CP00003", { note: "chờ báo giá" }),
      row("blank", "CP00004"),
    ]).remove,
    ["blank"],
  );
});

test("creates counted rows once even when two workflow runs overlap", async () => {
  // Kho 3.3 giả, dùng chung cho hai lần chạy song song.
  type Row = { record_id: string; fields: Record<string, unknown> };
  let store: Row[] = [];
  let next = 1;
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const ok = (payload: unknown = {}) => new Response(JSON.stringify({ code: 0, ...(payload as object) }));
    const method = init?.method ?? "GET";
    if (url.includes("tenant_access_token")) return ok({ tenant_access_token: "t", expire: 7200 });
    if (url.includes("/tables/tbl28/records/search")) {
      return ok({ data: { has_more: false, items: [{ record_id: "recShoot", fields: { "Số Makeup": 2, "Số Địa Điểm": 1 } }] } });
    }
    if (url.includes("/tables/tbl34/records/search")) return ok({ data: { has_more: false, items: [] } });
    if (url.includes("/tables/tbl33/records/search")) return ok({ data: { has_more: false, items: [...store] } });
    if (url.includes("/tables/tbl33/records/batch_create")) {
      const records = JSON.parse(String(init?.body)).records as { fields: Record<string, unknown> }[];
      const added = records.map(({ fields }) => {
        const n = next++;
        return {
          record_id: `row${n}`,
          fields: { ...fields, "Mã Chi Phí": `CP0000${n}`, "Ca Quay": { link_record_ids: fields["Ca Quay"] } },
        };
      });
      store = [...store, ...added];
      return ok({ data: { records: added.map(({ record_id }) => ({ record_id })) } });
    }
    if (url.includes("/tables/tbl33/records/") && method === "DELETE") {
      const id = url.split("/").pop();
      if (!store.some((row) => row.record_id === id)) return new Response(JSON.stringify({ code: 1254043, msg: "RecordIdNotFound" }));
      store = store.filter((row) => row.record_id !== id);
      return ok({ data: {} });
    }
    throw new Error(`unexpected ${method} ${url}`);
  };
  const run = () =>
    handleShootCostSyncRequest(
      { token: "secret", base_token: "base", table_id: "tbl28", record_id: "recShoot", cost_table_id: "tbl33", staff_table_id: "tbl34" },
      { appId: "app_counts", appSecret: "s", requestToken: "secret", recheckDelayMs: 20 },
      fetchImpl,
    );
  const warn = console.warn;
  console.warn = () => {};
  try {
    const results = await quiet(() => Promise.all([run(), run()]));
    assert.ok(results.every((result) => result.code === 0));
  } finally {
    console.warn = warn;
  }
  assert.equal(next - 1, 6, "cả hai lần chạy đều đã tạo dòng");
  assert.deepEqual(
    store.map((row) => [row.record_id, row.fields["Loại"]]),
    [
      ["row1", "Makeup"],
      ["row2", "Makeup"],
      ["row3", "Địa Điểm"],
    ],
  );
  assert.equal((await quiet(run)).result, "skipped");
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
