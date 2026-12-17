import { respondWithOptions } from "@/features/outsource-payment/optionsRoute";
import { handleEditorOptionsRequest } from "@/features/outsource-payment/pendingTaskOptions";

// Lark Approval gọi endpoint này (POST, chờ tối đa 3 giây) để lấy danh sách editor đang có
// task chờ thanh toán, cho ô chọn một dùng để lọc ô "Task Thanh Toán".
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return respondWithOptions(request, (body, config) => handleEditorOptionsRequest(body, config));
}
