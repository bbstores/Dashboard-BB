import { DEFAULT_COST_TABLE_ID, PAYMENT_APPROVAL_CODE } from "@/features/shoot-cost/costTable";
import { handleShootCostOptionsRequest } from "@/features/shoot-cost/shootCostOptions";

// Lark Approval gọi endpoint này (POST, chờ tối đa 3 giây) để lấy các khoản chi ca quay
// chưa thanh toán cho ô "Use external options" chọn nhiều trên Phiếu Đề Xuất Chi.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = {
    appId: process.env.LARK_APP_ID ?? "",
    appSecret: process.env.LARK_APP_SECRET ?? "",
    baseToken: process.env.LARK_BASE_TOKEN ?? "",
    costTableId: process.env.LARK_SHOOT_COST_TABLE_ID || DEFAULT_COST_TABLE_ID,
    requestToken: process.env.LARK_APPROVAL_OPTIONS_TOKEN ?? "",
    approvalCode: PAYMENT_APPROVAL_CODE,
  };
  if (!Object.values(config).every(Boolean)) {
    return Response.json({ code: 500, msg: "Server chưa cấu hình biến môi trường Lark" });
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    return Response.json({ code: 400, msg: "invalid json" });
  }

  return Response.json(await handleShootCostOptionsRequest(body, config));
}
