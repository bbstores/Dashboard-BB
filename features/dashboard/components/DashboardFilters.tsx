import { addDays, dateKey, startOfWeek } from "@/shared/date/dateUtils";
import type { ReportDepartment } from "../model/types";

/** Kỳ báo cáo thường dùng, tính từ ngày hôm nay; tuần bắt đầu từ thứ Hai. */
const PERIOD_PRESETS: Array<{
  label: string;
  range: (today: Date) => [Date, Date];
}> = [
  {
    label: "Tuần trước",
    range: (today) => {
      const monday = addDays(startOfWeek(today), -7);
      return [monday, addDays(monday, 6)];
    },
  },
  {
    label: "Tuần này",
    range: (today) => {
      const monday = startOfWeek(today);
      return [monday, addDays(monday, 6)];
    },
  },
  {
    label: "Tháng này",
    range: (today) => [
      new Date(today.getFullYear(), today.getMonth(), 1),
      new Date(today.getFullYear(), today.getMonth() + 1, 0),
    ],
  },
];

export type DashboardFiltersProps = {
  dateFrom: string;
  dateTo: string;
  backlogDate: string;
  hasDateFilter: boolean;
  department: ReportDepartment;
  showBacklogDate?: boolean;
  /** Mục lục của báo cáo đang xem; mỗi mục trỏ tới `id` của tiêu đề mục. */
  sections?: ReadonlyArray<{ id: string; label: string }>;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onBacklogDateChange: (value: string) => void;
  onClearDateFilter: () => void;
  onOpenSaveReport: (department: ReportDepartment) => void;
};

export function DashboardFilters({
  dateFrom,
  dateTo,
  backlogDate,
  hasDateFilter,
  department,
  showBacklogDate = true,
  sections,
  onDateFromChange,
  onDateToChange,
  onBacklogDateChange,
  onClearDateFilter,
  onOpenSaveReport,
}: DashboardFiltersProps) {
  return (
    <section className="filterBar">
      <div className="filterIntro">
        <span className="chartKicker">
          KỲ BÁO CÁO ·{" "}
          {hasDateFilter
            ? department === "business"
              ? "THEO NGÀY ĐĂNG"
              : "THEO NGÀY BẮT ĐẦU"
            : "TOÀN BỘ DỮ LIỆU"}
        </span>
        <div className="filterPresets">
          {PERIOD_PRESETS.map((preset) => {
            const [from, to] = preset.range(new Date()).map(dateKey);
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={dateFrom === from && dateTo === to}
                onClick={() => {
                  onDateFromChange(from);
                  onDateToChange(to);
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
      <label>
        Từ ngày
        <input
          type="date"
          value={dateFrom}
          onChange={(event) => onDateFromChange(event.target.value)}
        />
      </label>
      <span className="filterArrow">→</span>
      <label>
        Đến ngày
        <input
          type="date"
          value={dateTo}
          onChange={(event) => onDateToChange(event.target.value)}
        />
      </label>
      {showBacklogDate && (
        <label className="backlogFilter">
          Mốc task tồn · không theo kỳ
          <input
            type="date"
            value={backlogDate}
            title="Mốc xét task tồn, không phụ thuộc kỳ báo cáo. Mặc định là hôm nay."
            onChange={(event) => onBacklogDateChange(event.target.value)}
          />
        </label>
      )}
      <button
        className="clearButton"
        disabled={!hasDateFilter}
        onClick={onClearDateFilter}
      >
        Xóa lọc
      </button>
      <button
        type="button"
        className="saveReportButton"
        onClick={() => onOpenSaveReport(department)}
      >
        <span>＋</span> Lưu báo cáo
      </button>
      {sections && (
        <nav className="sectionNav" aria-label="Mục lục báo cáo">
          <span>Đi tới</span>
          {sections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.label}
            </a>
          ))}
        </nav>
      )}
    </section>
  );
}
