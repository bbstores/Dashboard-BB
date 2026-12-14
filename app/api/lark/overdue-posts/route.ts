import { handleOverduePostsRequest } from "@/features/business-notify/overduePostsNotify";

// Workflow 9h trong Base gọi endpoint này để lấy nội dung thông báo bài 2.7 đã lên lịch
// nhưng chưa đăng của ngày hôm qua, rồi tự gửi tin nhắn cho team Kinh Doanh.
// Body: { token, base_token, table_id (2.7), view_id (view mở khi bấm vào mã bài) }.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const config = {
    appId: process.env.LARK_APP_ID ?? "",
    appSecret: process.env.LARK_APP_SECRET ?? "",
    // Dùng chung chuỗi bí mật với ô external options và payment-sync.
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

  return Response.json(await handleOverduePostsRequest(body, config));
}
