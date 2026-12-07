/** Các mục của báo cáo Media theo đúng thứ tự hiển thị; dùng cho thanh mục lục. */
export const MEDIA_SECTIONS = [
  { id: "tom-tat", label: "Tóm tắt" },
  { id: "tong-quan", label: "01 Tổng quan" },
  { id: "nhan-su", label: "02 Nhân sự" },
  { id: "san-luong", label: "03 BST & sản lượng" },
  { id: "cong-suat", label: "04 Công suất" },
  { id: "thoi-gian-xu-ly", label: "05 Thời gian xử lý" },
  { id: "du-lieu", label: "Dữ liệu" },
] as const;

/** Các mục của báo cáo Kinh doanh (đăng bài) theo đúng thứ tự hiển thị. */
export const BUSINESS_SECTIONS = [
  { id: "kd-tom-tat", label: "Tóm tắt" },
  { id: "kd-ket-qua", label: "01 Kết quả đăng" },
  { id: "kd-nguon-bai", label: "02 Nguồn bài" },
  { id: "kd-bst", label: "03 Bộ sưu tập" },
  { id: "kd-an-pham", label: "04 Ấn phẩm chờ đăng" },
  { id: "kd-du-lieu", label: "Dữ liệu" },
] as const;
