export const DASHBOARD_SHEETS = {
  tasks: "2.6 Tasklist",
  publications: "2.7 Đăng Bài",
  postingNorms: "1.9 Định Mức Đăng Bài",
  feedback: "2.9 Lịch sử phản hồi Task",
  norms: "1.7 Định Mức",
  costs: "3.1 Đề xuất chi phí",
  collections: "2.1 Bộ Sưu Tập",
  products: "2.3 Product.SKU",
  shoots: "2.8 Lịch Quay",
  holidays: "1.10 Ngày Nghỉ",
} as const;

/** Tên sheet trước khi đánh số lại Base (15/12/2026), để file Excel xuất trước đó vẫn đọc được. */
export const DASHBOARD_SHEET_ALIASES: Partial<
  Record<keyof typeof DASHBOARD_SHEETS, readonly string[]>
> = {
  postingNorms: ["Định Mức Đăng Bài"],
  costs: ["2.8 Đề xuất chi phí"],
  shoots: ["2.11 Lịch Quay"],
  holidays: ["Table"],
};

export const COST_COLUMNS = {
  id: "Tên khoản chi",
  approvalLink: "Link Approval",
  title: "Tên Khoản Chi",
  collections: "Bộ Sưu Tập",
  shoots: "Thuộc Ca Quay Nào",
  products: "Thuộc SKU nào",
  tasks: "Thuộc Task Nào",
  totalAmount: "Số tiền đề xuất (VND)",
  unitAmount: "Thành Tiền / Đơn vị",
  status: "Trạng thái thanh toán",
} as const;

export const COST_LINK_COLUMNS = {
  collectionId: "ID",
  shootId: "Mã Ca Quay",
  productId: "Mã SP",
  tasks: "2.6 Tasklist",
} as const;

export const TASK_COLUMNS = {
  code: "Công việc",
  title: "Tên Task",
  stage: "Công đoạn",
  formatType: "Format Type",
  productCode: "Mã sản phẩm",
  collection: "Bộ Sưu Tập",
  expectedMinutes: "Số phút dự kiến",
  status: "Trạng thái",
  assignee: "Assignee",
  startDate: "Ngày Bắt Đầu",
  completedDate: "Ngày Hoàn Thành",
  approvalBy: "Approval By",
  producerPass: "Producer Pass",
  bodApprovalDate: "Ngày BOD Duyệt",
  inspectionDate: "Ngày Kiểm Duyệt",
  firstHandoffDate: "Ngày Bàn Giao Lần Đầu",
  receivedStartDate: "Thời Gian Bắt Đầu Nhận Task",
  businessApprovalDate: "Ngày Kinh Doanh Duyệt",
  handoffRating: "Đánh Giá Bàn Giao",
  overallRating: "Đánh Giá Tổng",
  type: "Type",
  outsource: "Outsource",
  shootSession: "Ca Quay",
  publicationIds: "2.7 Đăng Bài",
  platform: "Nền Tảng",
  bodApproval: "BOD DUYỆT",
  plannedPublishDate: "Ngày Đăng Dự Kiến",
} as const;

export const SHOOT_SESSION_COLUMNS = {
  id: "Mã Ca Quay",
  productCodes: "Danh Sách Mã SP",
  productCount: "Tổng Số Mã Sản Phẩm",
  taskCount: "Tổng Số Task",
  type: "Định Dạng",
  duration: "Thời Lượng",
  timeWindow: "Khung Giờ",
  date: "Ngày Quay",
  model: "Mẫu",
  staff: "Nhân Sự",
  staffCount: "Tổng Số Nhân Sự",
  status: "Status",
  taskCodes: "2.6 Tasklist",
} as const;

export const FEEDBACK_COLUMNS = {
  id: "ID",
  taskCode: "Task",
  at: "Thời Điểm",
  assignee: "Người Làm Task",
  rejectedBy: "Reject By",
  error: "Lỗi",
  source: "Nguồn Trả",
} as const;

export const PUBLICATION_COLUMNS = {
  id: "ID Task",
  scheduledAt: "Ngày Đăng",
  platform: "Nền Tảng",
  shopee: "Shopee",
  posted: "Đã Đăng",
  postType: "Loại Bài Đăng",
  postCategory: "Loại Post",
  title: "Tên Bài Đăng",
  bookTaskCode: "Book Task",
} as const;

export const POSTING_NORM_COLUMNS = {
  platform: "Kênh",
  target: "Số Bài Đăng",
  unit: "Đơn Vị",
  note: "Chú Thích",
} as const;

export const NORM_COLUMNS = {
  formatType: "Tên Định Dạng",
  recordMinutes: "Thời gian Record (Phút)",
  editMinutes: "Thời gian Edit (Phút)",
  graphicMinutes: "Thời gian Graphic",
  contentMinutes: "Thời gian Viết Content",
} as const;

export const HOLIDAY_COLUMNS = {
  date: "Ngày Nghỉ",
} as const;

export const TASK_REQUIRED_HEADERS = Object.values(TASK_COLUMNS).filter(
  (header) =>
    header !== TASK_COLUMNS.receivedStartDate &&
    header !== TASK_COLUMNS.approvalBy &&
    header !== TASK_COLUMNS.producerPass &&
    header !== TASK_COLUMNS.bodApprovalDate &&
    header !== TASK_COLUMNS.firstHandoffDate &&
    header !== TASK_COLUMNS.shootSession &&
    header !== TASK_COLUMNS.bodApproval &&
    header !== TASK_COLUMNS.plannedPublishDate,
);
export const FEEDBACK_REQUIRED_HEADERS = Object.values(
  FEEDBACK_COLUMNS,
).filter((header) =>
  header !== FEEDBACK_COLUMNS.rejectedBy &&
  header !== FEEDBACK_COLUMNS.id &&
  header !== FEEDBACK_COLUMNS.error &&
  header !== FEEDBACK_COLUMNS.source,
);
export const PUBLICATION_REQUIRED_HEADERS = Object.values(
  PUBLICATION_COLUMNS,
).filter(
  (header) =>
    header !== PUBLICATION_COLUMNS.shopee &&
    header !== PUBLICATION_COLUMNS.postCategory,
);
export const POSTING_NORM_REQUIRED_HEADERS = Object.values(
  POSTING_NORM_COLUMNS,
);
export const NORM_REQUIRED_HEADERS = Object.values(NORM_COLUMNS);
export const SHOOT_SESSION_REQUIRED_HEADERS = Object.values(
  SHOOT_SESSION_COLUMNS,
).filter(
  (header) =>
    header !== SHOOT_SESSION_COLUMNS.staff &&
    header !== SHOOT_SESSION_COLUMNS.staffCount,
);
