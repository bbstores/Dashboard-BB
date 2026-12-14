import assert from "node:assert/strict";
import test from "node:test";
import { buildOverdueMessage, handleOverduePostsRequest, toNotifyItem, vnDayKey } from "../features/business-notify/overduePostsNotify";

// 14/12/2026 02:30 UTC = 09:30 giờ Việt Nam.
const NOW = Date.UTC(2026, 11, 14, 2, 30);
// 00:00 giờ Việt Nam của một ngày = 17:00 UTC ngày hôm trước.
const vnMidnight = (day: number) => Date.UTC(2026, 11, day - 1, 17, 0);

function record(id: string, fields: Record<string, unknown>) {
  return {
    record_id: id,
    fields: {
      "ID Task": `POST-${id}`,
      "Tên Bài Đăng": `Bài ${id}`,
      "Khung Giờ": "19:00",
      "Nền Tảng": "Tiktok BB Store",
      "Ngày Đăng": vnMidnight(13),
      "Quá Hạn Chưa Đăng": "1",
      ...fields,
    },
  };
}

test("vnDayKey uses Vietnam time even when the server runs in UTC", () => {
  assert.equal(vnDayKey(vnMidnight(13)), "2026-12-13");
  assert.equal(vnDayKey(NOW), "2026-12-14");
});

test("only rows the Lark formula marks overdue become notification items", () => {
  assert.equal(toNotifyItem(record("a", { "Quá Hạn Chưa Đăng": "0" })), null);
  assert.equal(toNotifyItem(record("b", { "Ngày Đăng": null })), null);
  // API v1 trả công thức dạng mảng text.
  const item = toNotifyItem(
    record("c", { "Quá Hạn Chưa Đăng": [{ type: "text", text: "1" }] }),
  );
  assert.equal(item?.dayKey, "2026-12-13");
  assert.equal(item?.platform, "Tiktok BB Store");
});

test("message lists yesterday's posts grouped by platform and counts older ones", () => {
  const items = [
    record("1", { "Khung Giờ": "20:00" }),
    record("2", { "Khung Giờ": "08:00" }),
    record("3", { "Nền Tảng": "Facebook Gracy" }),
    record("4", { "Ngày Đăng": vnMidnight(10) }),
    record("5", { "Ngày Đăng": vnMidnight(1) }),
  ].map((row) => toNotifyItem(row)!);
  const message = buildOverdueMessage(items, NOW, (item) => `link/${item.recordId}`);

  assert.equal(
    message.title,
    "Danh Sách Bài Đăng Đã Lên Lịch Nhưng Chưa Đăng Ngày 13/12/2026",
  );
  assert.equal(message.count, 3);
  assert.equal(message.older, 2);
  assert.equal(
    message.text,
    [
      "**Tiktok BB Store** (2 bài):\n- [POST-2](link/2) - Bài 2 - 08:00\n- [POST-1](link/1) - Bài 1 - 20:00",
      "**Facebook Gracy** (1 bài):\n- [POST-3](link/3) - Bài 3 - 19:00",
      "Ngoài ra còn 2 bài quá hạn từ các ngày trước chưa xử lý. Nhấn nút bên dưới để xem toàn bộ.",
    ].join("\n\n"),
  );
});

test("message says so when yesterday had no missed posts", () => {
  const message = buildOverdueMessage([], NOW, () => "");
  assert.equal(message.count, 0);
  assert.match(message.text, /Không có bài nào của ngày 13\/12\/2026/);
  assert.match(message.text, /Không còn bài quá hạn/);
});

test("handler checks the token and reads only unposted past rows", async () => {
  const settings = { appId: "app", appSecret: "secret", requestToken: "shh" };
  let searchBody: { filter?: { conditions?: unknown[] } } = {};
  const fetchImpl = async (url: string, init?: RequestInit) => {
    const json = (payload: unknown) =>
      new Response(JSON.stringify({ code: 0, ...(payload as object) }));
    if (url.includes("tenant_access_token")) {
      return json({ tenant_access_token: "t", expire: 7200 });
    }
    searchBody = JSON.parse(String(init?.body));
    return json({ data: { items: [record("1", {}), record("2", { "Ngày Đăng": vnMidnight(5) })], has_more: false } });
  };
  const request = { token: "shh", base_token: "base", table_id: "tbl1", view_id: "vew1" };

  const denied = await handleOverduePostsRequest({ ...request, token: "x" }, settings, fetchImpl, NOW);
  assert.equal(denied.code, 401);

  const result = await handleOverduePostsRequest(request, settings, fetchImpl, NOW);
  assert.equal(result.code, 0);
  if (result.result !== "ok") throw new Error("expected ok");
  assert.equal(result.count, 1);
  assert.equal(result.older, 1);
  assert.match(
    result.text,
    /https:\/\/bbstores\.sg\.larksuite\.com\/base\/base\?table=tbl1&view=vew1&record=1/,
  );
  assert.equal(searchBody.filter?.conditions?.length, 2);
});
