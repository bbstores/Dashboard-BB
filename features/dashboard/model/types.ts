// ─── Dashboard Domain Types ─────────────────────────────────────────────────

export type Task = {
  code: string;
  title: string;
  stage: string;
  formatType: string;
  productCode: string;
  collection: string;
  expectedMinutes: number;
  status: string;
  assignee: string;
  startDate: Date | null;
  receivedStartDate?: Date | null;
  completedDate: Date | null;
  /** Approval By là người chuyển Checking sang Done gần nhất; mỗi lần Done lại sẽ ghi đè. */
  approvalBy?: string;
  /** Producer Pass = true khi task từng được Producer chuyển Done; không bị ghi đè như Approval By. */
  producerPass?: boolean;
  bodApprovalDate?: Date | null;
  inspectionDate: Date | null;
  /** Ngày Bàn Giao Lần Đầu — không bị ghi đè khi nộp lại; chỉ có dữ liệu từ 22/09/2026. */
  firstHandoffDate?: Date | null;
  businessApprovalDate: Date | null;
  handoffRating: string;
  overallRating: string;
  type: string;
  outsource: string;
  shootSession?: string;
  publicationIds?: string[];
  platform?: string;
  bodApproval?: string;
  /** Ngày Đăng Dự Kiến — mốc để xếp ấn phẩm vào kỳ báo cáo. */
  plannedPublishDate?: Date | null;
};

export type ShootSession = {
  id: string;
  date: Date | null;
  duration: string;
  sessionUnits: number;
  taskCount: number;
  productCount: number;
  productCodes: string[];
  taskCodes: string[];
  type: string;
  timeWindow: string;
  model: string;
  staffNames?: string[];
  staffCount?: number;
  status: string;
  /** Giá trị gốc từ cột Tổng Số Task trước khi gộp cặp mannequin. */
  rawTaskCount?: number;
  /** Số cặp ảnh + video mannequin cùng mã được tính chung thành một task. */
  mannequinPairCount?: number;
  /** Task thực tế liên kết với ca, đã gom để trình bày trong bảng dẫn chứng. */
  taskGroups?: ShootSessionTaskGroup[];
};

export type ShootSessionTaskGroup = {
  id: string;
  label: string;
  productCode: string;
  countedTaskCount: number;
  isMannequinPair: boolean;
  tasks: Task[];
};

export type WorkNorm = {
  formatType: string;
  recordMinutes: number;
  editMinutes: number;
  graphicMinutes: number;
  contentMinutes: number;
};

export type Feedback = {
  id?: string;
  taskCode: string;
  at: Date | null;
  assignee: string;
  rejectedBy?: string;
  error?: string;
  /** Cột Nguồn Trả: "BOD" khi dòng sinh ra từ BOD KHÔNG DUYỆT, còn lại "Kiểm Duyệt". */
  source?: string;
};

/** Các cấp duyệt sau Hiếu; `hieu` là Hiếu tự mở lại task đã Done, không cộng vào tổng bị trả. */
export type ReviewerReturnSource = "thuyAn" | "boss" | "thuTrang" | "thuySang" | "bod" | "hieu";

export type ReviewerReturnEvent = {
  source: ReviewerReturnSource;
  at: Date | null;
  by: string;
  error: string;
};

export type ReviewerReturnEvidence = {
  task: Task;
  approvedAt: Date | null;
  events: ReviewerReturnEvent[];
  ignoredFeedback: Feedback[];
};

export type FeedbackReturnSource = "hieu" | "lead" | "business" | "bod";

export type PublicationPost = {
  id: string;
  scheduledAt: Date | null;
  platform: string;
  shopeeSelected?: boolean;
  posted: boolean;
  /** Loại Bài Đăng: Reels / Video / Ảnh Post / Ảnh Lướt. */
  postType: string;
  /** Loại Post: Bộ Sưu Tập / Marketing Plan / Order Lại / Khác. */
  postCategory?: string;
  title: string;
  bookTaskCode?: string;
};

export type PostingNorm = {
  platform: string;
  target: number | null;
  unit: string;
  note: string;
};

export type CostProposal = {
  id: string;
  approvalLink: string;
  title: string;
  collections: string[];
  shoots: string[];
  products: string[];
  tasks: string[];
  totalAmount: number;
  unitAmount: number;
  status: string;
};

export type CostEntityLinks = {
  collections: Record<string, string[]>;
  shoots: Record<string, string[]>;
  products: Record<string, string[]>;
};

export type CostData = {
  proposals: CostProposal[];
  links: CostEntityLinks;
};

export type DashboardData = {
  tasks: Task[];
  feedback: Feedback[];
  norms: WorkNorm[];
  publications: PublicationPost[];
  postingNorms?: PostingNorm[];
  shootSessions?: ShootSession[];
  costs?: CostData;
  fileName: string;
  /** Thời điểm sửa đổi của file đã nạp: proxy cho thời điểm xuất dữ liệu. */
  fileModifiedAt?: Date;
};

export type DateWindow = {
  from: Date | null;
  to: Date | null;
  hasFilter: boolean;
};

export type PieDatum = { label: string; value: number };
export type PieScope = "started" | "inspectionCarry" | "completionCarry" | "combined";
export type ReportDepartment = "media" | "business";
export type LeaderboardUnit = "minutes" | "hours" | "days";

export type DailyTaskDatum = {
  date: Date;
  assigned: number;
  handedSameDay: number;
  handedBacklog: number;
  /** Kiểm duyệt trong ngày nhưng Ngày Bắt Đầu lại sau đó — lỗi thứ tự dữ liệu. */
  handedOutOfOrder: number;
  backlog: number;
  assignedTasks: Task[];
  handedSameDayTasks: Task[];
  handedBacklogTasks: Task[];
  handedOutOfOrderTasks: Task[];
  backlogTasks: Task[];
};

export type StaffTimeOfDayRow = {
  name: string;
  inspectionTimes: number[];
  completionTimes: number[];
  inspectionTasks: Task[];
  completionTasks: Task[];
};

export type SavedReport = {
  id: string;
  name: string;
  department: ReportDepartment;
  createdAt: string;
  filters: SavedReportFilters;
  mediaCapacitySnapshot?: MediaCapacitySnapshot;
};

export type MediaCapacitySnapshot = {
  version: 1;
  weekKey: string;
  weekLabel: string;
  savedAt: string;
  baselineWeekCount: number;
  workingDays: number;
  elapsedWorkingDays: number;
  shootActualMinutes: number;
  shootReferenceMinutes: number;
  outputActualMinutes: number;
  outputReferenceMinutes: number;
  shootTaskCount: number;
  outputTaskCount: number;
  shootLinkCoverage?: number;
  sessionUnits?: number;
  sessionReferenceUnits?: number;
  scheduledTaskCount?: number;
  scheduledTaskReferenceCount?: number;
  uniqueProductCount?: number;
  productReferenceCount?: number;
  outputCountReference?: number;
  videoTaskCount?: number;
  videoReferenceCount?: number;
  graphicTaskCount?: number;
  graphicReferenceCount?: number;
  baselineVersion?: string;
  forecastSessionUnits?: number;
  forecastScheduledTaskCount?: number;
  forecastUniqueProductCount?: number;
  uniqueStaffCount?: number;
  uniqueStaffReferenceCount?: number;
  /** @deprecated Saved reports created before unique staff counting. */
  staffSessionUnits?: number;
  /** @deprecated Saved reports created before unique staff counting. */
  staffSessionReferenceUnits?: number;
  forecastOutputTaskCount?: number;
};

export type SavedReportFilters = {
  dateFrom: string;
  dateTo: string;
  backlogDate: string;
  collectionMonth: string;
  leaderboardUnit: LeaderboardUnit;
  pieScopes: Record<string, PieScope>;
  pieExcludeOutsource: Record<string, boolean>;
};

export type PercentileDetail = {
  title: string;
  subtitle: string;
  metricLabel: string;
  observations: Array<{ task: Task; value: number }>;
  unit: "minutes" | "days";
};

export type DetailView = {
  title: string;
  subtitle: string;
  tasks?: Task[];
  feedback?: Array<Feedback & { task?: Task }>;
  reviewerReturnEvidence?: ReviewerReturnEvidence[];
  publicationEvidence?: Array<{
    post: PublicationPost;
    task?: Task;
    reason: string;
  }>;
  publicationEvidenceLabel?: string;
  costAllocations?: CostAllocation[];
  costTaskSummaries?: CostTaskSummary[];
  shootSessions?: ShootSession[];
  shootContribution?: {
    staffName: string;
    metric: "time" | "tasks" | "products";
  };
  taskMetric?: {
    label: string;
    value: (task: Task) => number;
    format: (value: number) => string;
    describe?: (value: number) => string;
  };
};

export type CostAllocation = {
  proposalId: string;
  proposalTitle: string;
  classification: "Bộ Sưu Tập" | "Ca Quay" | "Mã Sản Phẩm" | "Task";
  entity: string;
  unitAmount: number;
  linkedTaskCount: number;
  allocatedAmount: number;
  task: Task;
};

export type CostTaskSummary = {
  task: Task;
  bills: Array<{
    id: string;
    title: string;
    allocatedAmount: number;
  }>;
  totalAmount: number;
};

export type DashboardHelp = {
  title: string;
  purpose: string;
  objective?: string;
  calculation: string;
  example: string;
  note?: string;
};

export type MilestoneEvaluation = {
  label: string;
  code:
    | "onTime"
    | "late"
    | "overdue"
    | "ongoing"
    | "notStarted"
    | "excluded"
    | "invalid";
};

export type ChildCollection = {
  name: string;
  tasks: Task[];
  doneTasks: Task[];
  taskTotal: number;
  taskDone: number;
  minuteTotal: number;
  minuteDone: number;
};
