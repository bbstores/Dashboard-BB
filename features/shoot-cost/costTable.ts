// Tên cột và id mặc định của bảng 2.19 Chi Phí Theo Ca (tạo 14/12/2026).
// Mỗi dòng = một khoản chi (Mẫu / Makeup / Địa Điểm) của một ca ở 2.11 Lịch Quay.

export const DEFAULT_COST_TABLE_ID = "tbl0Zobf4wIJBxNs";
export const DEFAULT_STAFF_TABLE_ID = "tblSbPzD3NMmbNxu";
// Mẫu phiếu "Phiếu Đề Xuất Chi" trên Lark Approval.
export const PAYMENT_APPROVAL_CODE = "E9749A34-DF2A-499B-A279-6B22BADFD0B7";

export const COST_FIELD = {
  code: "Mã Chi Phí",
  shoot: "Ca Quay",
  kind: "Loại",
  model: "Mẫu",
  amount: "Số Tiền",
  payments: "Phiếu Chi",
  note: "Ghi Chú",
  payee: "Người Nhận",
  payeeText: "Người / Nơi Nhận",
  shootCode: "Mã Ca Quay",
  shootName: "Tên Ca Quay",
  status: "Trạng Thái Thanh Toán",
} as const;

// Trạng thái công thức: Chưa Thanh Toán / Đang Chờ Duyệt / Đã Thanh Toán.
export const UNPAID_STATUS = "Chưa Thanh Toán";

// Mã Chi Phí dạng CP00012 (auto number: "CP" + 5 chữ số).
export function costCodesIn(text: string): string[] {
  return [...new Set((text.toUpperCase().match(/\bCP\d{5,}\b/g) ?? []))];
}

export function normalizeName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}
