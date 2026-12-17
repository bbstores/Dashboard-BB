import { respondWithOptions } from "@/features/outsource-payment/optionsRoute";
import { handleExternalOptionsRequest } from "@/features/outsource-payment/pendingTaskOptions";

// Lark Approval gọi endpoint này (POST, chờ tối đa 3 giây) để lấy lựa chọn cho ô
// "Task Thanh Toán" (external options) của phiếu chi Media.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return respondWithOptions(request, (body, config) => handleExternalOptionsRequest(body, config));
}
