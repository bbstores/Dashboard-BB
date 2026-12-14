import { handleShootCostSyncRequest } from "@/features/shoot-cost/shootCostSync";

// Workflow ở 2.11 Lịch Quay gọi endpoint này khi cột Mẫu của một ca thay đổi, để tạo / dọn
// các dòng Mẫu ở 2.19 Chi Phí Theo Ca.
// Body: { token, base_token, table_id (2.11), record_id (ca), cost_table_id?, staff_table_id? }.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = {
    appId: process.env.LARK_APP_ID ?? "",
    appSecret: process.env.LARK_APP_SECRET ?? "",
    requestToken: process.env.LARK_APPROVAL_OPTIONS_TOKEN ?? "",
  };
  if (!Object.values(config).every(Boolean)) {
    return Response.json({ code: 500, result: "error", msg: "Server chưa cấu hình biến môi trường Lark" });
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    return Response.json({ code: 400, result: "error", msg: "invalid json" });
  }

  return Response.json(await handleShootCostSyncRequest(body, config));
}
