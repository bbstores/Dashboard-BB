import { useState } from "react";
import { inputDate } from "@/shared/date/dateUtils";
import {
  holidayYears,
  registeredHolidayCount,
} from "@/shared/date/constants";
import {
  formatDate,
  formatNumber,
  formatSlaMinutes,
} from "@/shared/formatting/format";

import type { DashboardStats } from "../analytics/calculateDashboardStats";
import { HelpButton } from "../components/HelpButton";
import { HorizontalBars } from "../components/HorizontalBars";
import { PieChart } from "../components/PieChart";
import { SectionHeader } from "../components/SectionHeader";
import { SlaMetricCard } from "../components/SlaMetricCard";
import { StaffTimeOfDayChart } from "../components/StaffTimeOfDayChart";
import { dashboardHelp } from "../help/helpContent";
import { severityColor, statusColor } from "../model/semanticColors";
import {
  handoffLateMinutes,
  LATE_MINUTE_BUCKETS,
  lateMinuteBucket,
} from "../model/slaUtils";
import {
  AGING_BUCKETS,
  agingBucket,
  CYCLE_BUCKETS,
  cycleBucket,
  groupCount,
  matchesGroup,
  orderedBuckets,
} from "../model/taskUtils";
import type {
  DetailView,
  PercentileDetail,
} from "../model/types";

/** Phân vị không có mẫu phải hiện "—", không được hiện 0 như một thành tích. */
const NO_SAMPLE = "—";
const slaMinutes = (value: number | null) =>
  value === null ? NO_SAMPLE : formatSlaMinutes(value);
const slaDays = (value: number | null) =>
  value === null ? NO_SAMPLE : `${formatNumber(value)} ngày`;

type SlaViewModel = {
  sla: DashboardStats["sla"];
  reportingDate: DashboardStats["reportingDate"];
  backlog: DashboardStats["backlog"];
  backlogTasks: DashboardStats["backlogTasks"];
};

export type SlaSectionProps = {
  viewModel: SlaViewModel;
  backlogDate: string;
  /** Mục sâu: báo cáo chính mở ở trạng thái thu gọn, chỉ giữ dòng kết luận. */
  defaultCollapsed?: boolean;
  onOpenDetail: (detail: DetailView) => void;
  onOpenPercentile: (detail: PercentileDetail) => void;
};

export function SlaSection({
  viewModel,
  backlogDate,
  defaultCollapsed = false,
  onOpenDetail,
  onOpenPercentile,
}: SlaSectionProps) {
  const { sla, reportingDate, backlog, backlogTasks } = viewModel;
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const backlogDateLabel = formatDate(inputDate(backlogDate));

  return (
    <>
      <SectionHeader
        id="thoi-gian-xu-ly"
        number="05"
        kicker="THỜI GIAN XỬ LÝ & TỒN"
        title="Đúng hạn bàn giao, thời gian hoàn thành & task tồn"
        className="slaGroupHeader"
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        summary={
          <>
            Bàn giao đúng hạn{" "}
            <b>
              {sla.dueForKpi.length
                ? `${Math.round(sla.handoffOnTimeRate)}%`
                : NO_SAMPLE}
            </b>{" "}
            · <b>{formatNumber(sla.overdueHandoffs.length)}</b> task quá hạn
            chưa bàn giao · hoàn thành điển hình <b>{slaDays(sla.cycleP50)}</b>{" "}
            · <b>{formatNumber(backlogTasks.length)}</b> task tồn tại mốc{" "}
            {backlogDateLabel}
          </>
        }
      />

      {!collapsed && (
      <section className="slaSection fullWidth groupSla">
        <div className="slaHeader">
          <div>
            <span className="chartKicker">THỜI GIAN XỬ LÝ · THAM KHẢO</span>
            <h2>Thời gian xử lý &amp; định mức</h2>
            <p>
              Giờ làm việc: Thứ Hai–Thứ Bảy, 08:30–12:00 và 13:00–17:30.{" "}
              {registeredHolidayCount()
                ? `Ngày nghỉ lấy từ sheet Table của workbook: ${registeredHolidayCount()} ngày, phủ ${holidayYears().join(", ")}.`
                : "Workbook không có sheet Table nên đang dùng danh sách ngày nghỉ mặc định của 2026."}
            </p>
          </div>
          <span className="slaMode">CHƯA CÓ NGƯỠNG ĐẠT / KHÔNG ĐẠT</span>
        </div>

        <section className="handoffSlaBlock">
          <div className="handoffSlaHeader">
            <div>
              <span className="chartKicker">
                TASK BẮT ĐẦU TRONG KỲ · KHÔNG GỒM CARRY-IN
              </span>
              <h3>Bàn giao đúng hạn &amp; mức độ trễ</h3>
              <p>
                Quay/Chụp có hạn 14:00 của ngày thứ hai sau ngày bắt đầu; các
                công đoạn khác giữ hạn trong chính ngày bắt đầu.
              </p>
            </div>
            <HelpButton help={dashboardHelp("Tuân thủ ngày bàn giao")} />
          </div>
          <div className="handoffKpis">
            <SlaMetricCard
              kicker="TỶ LỆ ĐÚNG HẠN"
              title="Trên task đã tới hạn bàn giao"
              value={
                sla.dueForKpi.length
                  ? `${Math.round(sla.handoffOnTimeRate)}%`
                  : NO_SAMPLE
              }
              note={`${formatNumber(sla.onTimeHandoffs.length)} / ${formatNumber(sla.dueForKpi.length)} task đã tới hạn · gồm ${formatNumber(sla.overdueHandoffs.length)} task quá hạn chưa bàn giao`}
              help={dashboardHelp("Tuân thủ ngày bàn giao")}
              onClick={() =>
                onOpenDetail({
                  title: "Bàn giao đúng hạn",
                  subtitle: "Lần bàn giao đầu tiên không vượt quá hạn của công đoạn",
                  tasks: sla.onTimeHandoffs.map((row) => row.task),
                })
              }
            />
            <SlaMetricCard
              kicker="CHƯA BÀN GIAO"
              title="Quá hạn tại ngày báo cáo"
              value={formatNumber(sla.overdueHandoffs.length)}
              note={`Đánh giá tại ${formatDate(reportingDate)}`}
              help={dashboardHelp("Tuân thủ ngày bàn giao")}
              onClick={() =>
                onOpenDetail({
                  title: "Quá hạn chưa bàn giao",
                  subtitle:
                    "Đã qua hạn bàn giao nhưng chưa bàn giao lần nào",
                  tasks: sla.overdueHandoffs.map((row) => row.task),
                })
              }
            />
            <SlaMetricCard
              kicker="MỨC TRỄ ĐIỂN HÌNH"
              title="Mức trễ ở giữa (P50) của task bàn giao trễ"
              value={slaMinutes(sla.handoffLateP50)}
              note={`${formatNumber(sla.lateHandoffs.length)} task trễ hạn · chỉ tính giờ làm việc`}
              help={{
                title: "P50 phút trễ bàn giao",
                purpose:
                  "Mức phút trễ điển hình của riêng các task đã bàn giao sau hạn.",
                objective:
                  "Phân biệt task chỉ trễ qua ngày nhưng bàn giao trước ca với task chiếm nhiều giờ làm việc của ngày kế tiếp.",
                calculation:
                  "Công đoạn thường tính từ 08:30 ngày làm việc kế tiếp. Quay/Chụp tính từ hạn 14:00; loại ngoài giờ, nghỉ trưa, Chủ nhật và ngày lễ. P50 là trung vị.",
                example:
                  "Bàn giao 07:00 hôm sau → 0 phút làm việc. Bàn giao 09:30 → 60 phút.",
              }}
              onExpand={() =>
                onOpenPercentile({
                  title: "Mức trễ bàn giao",
                  subtitle:
                    "Phân vị số phút trễ của các task bàn giao sau hạn, chỉ tính trong giờ làm việc.",
                  metricLabel: "Số phút trễ",
                  observations: sla.lateHandoffs.map((row) => ({
                    task: row.task,
                    value: row.minutes,
                  })),
                  unit: "minutes",
                })
              }
              onClick={() =>
                onOpenDetail({
                  title: "Task bàn giao trễ hạn",
                  subtitle:
                    "Các task tạo nên P50 và phân bổ mức độ trễ",
                  tasks: sla.lateHandoffs.map((row) => row.task),
                  taskMetric: {
                    label: "Số phút trễ",
                    value: handoffLateMinutes,
                    format: formatSlaMinutes,
                    describe: lateMinuteBucket,
                  },
                })
              }
            />
          </div>
          <HorizontalBars
            title="Mức độ trễ bàn giao"
            subtitle="PHÚT TRỄ TRONG GIỜ LÀM VIỆC"
            rows={orderedBuckets(
              sla.handoffLateDistribution,
              LATE_MINUTE_BUCKETS,
            )}
            ordered
            colorFor={(_, index) =>
              severityColor(index, LATE_MINUTE_BUCKETS.length)
            }
            className="handoffLateChart"
            help={{
              title: "Mức độ trễ bàn giao",
              purpose:
                "Phân nhóm các task bàn giao sau hạn theo số phút làm việc bị trễ.",
              objective:
                "Nhận diện trễ chỉ mang tính qua ngày và các trường hợp thực sự chiếm thời gian của ca kế tiếp.",
              calculation:
                "Phút trễ tính từ hạn tương ứng của công đoạn, loại ngoài giờ, nghỉ trưa, Chủ nhật và ngày lễ.",
              example:
                "Task kiểm duyệt 07:00 hôm sau thuộc nhóm 0 phút; 10:00 thuộc nhóm 61–120 phút.",
            }}
            onSelect={(label) =>
              onOpenDetail({
                title: `Mức trễ · ${label}`,
                subtitle: "Task bàn giao trễ hạn trong cùng khoảng phút",
                tasks: sla.lateHandoffs
                  .filter(
                    (row) => lateMinuteBucket(row.minutes) === label,
                  )
                  .map((row) => row.task),
                taskMetric: {
                  label: "Số phút trễ",
                  value: handoffLateMinutes,
                  format: formatSlaMinutes,
                  describe: lateMinuteBucket,
                },
              })
            }
          />
        </section>

        <div className="slaMetrics">
          <SlaMetricCard
            kicker="THỜI GIAN HOÀN THÀNH · TASK XONG TRONG KỲ"
            title="Số ngày điển hình (P50) từ bắt đầu đến hoàn thành"
            help={dashboardHelp("P50 hoàn thành")}
            value={slaDays(sla.cycleP50)}
            note={`90% task xong trong ${slaDays(sla.cycleP90)} (P90) · ${formatNumber(sla.cycleRows.length)} task đủ ngày, gồm cả task bắt đầu trước kỳ`}
            onExpand={() =>
              onOpenPercentile({
                title: "Cycle time hoàn thành",
                subtitle:
                  "Phân vị số ngày lịch từ Ngày Bắt Đầu đến Ngày Hoàn Thành.",
                metricLabel: "Cycle time",
                observations: sla.cycleRows.map((row) => ({
                  task: row.task,
                  value: row.days,
                })),
                unit: "days",
              })
            }
            onClick={() =>
              onOpenDetail({
                title: "Task có dữ liệu Cycle time",
                subtitle: "Hoàn thành trong kỳ và có Ngày Bắt Đầu",
                tasks: sla.cycleRows.map((row) => row.task),
              })
            }
          />
          <SlaMetricCard
            kicker="ĐỊNH MỨC 1.7 · TASK BẮT ĐẦU TRONG KỲ"
            title="Độ phủ định mức tham chiếu"
            value={`${Math.round(sla.normCoverage)}%`}
            note={`${formatNumber(sla.normMapped)} / ${formatNumber(sla.normEligible)} task map được`}
            onClick={() =>
              onOpenDetail({
                title: "Task chưa có định mức",
                subtitle:
                  "Không tìm thấy Format Type/Công đoạn phù hợp trong sheet 1.7",
                tasks: sla.normRows
                  .filter((row) => row.normMinutes === null)
                  .map((row) => row.task),
              })
            }
          />
        </div>

        <div className="slaChartGrid cycleChartRow">
          <PieChart
            title="Số ngày để hoàn thành"
            kicker="TASK HOÀN THÀNH TRONG KỲ"
            help={{
              ...dashboardHelp("Cycle time theo ngày"),
              title: "Số ngày để hoàn thành (cycle time)",
            }}
            data={orderedBuckets(sla.cycleDistribution, CYCLE_BUCKETS)}
            layout="bars"
            colorFor={(_, index) => severityColor(index, CYCLE_BUCKETS.length)}
            compact
            onSelect={(label) =>
              onOpenDetail({
                title: `Cycle time · ${label}`,
                subtitle: "Task hoàn thành trong kỳ",
                tasks: sla.cycleRows
                  .filter((row) => cycleBucket(row.days) === label)
                  .map((row) => row.task),
              })
            }
          />
        </div>

        <div className="slaChartGrid agingBacklogRow">
          <PieChart
            title="Task tồn đã mở bao lâu"
            kicker={`TẠI MỐC TỒN ${backlogDateLabel} · KHÔNG THEO BỘ LỌC NGÀY`}
            help={{
              ...dashboardHelp("Aging task đang mở"),
              title: "Task tồn đã mở bao lâu (aging)",
            }}
            data={orderedBuckets(sla.agingDistribution, AGING_BUCKETS)}
            layout="bars"
            colorFor={(_, index) => severityColor(index, AGING_BUCKETS.length)}
            compact
            hoverBreakdown={(label) => {
              const rows = sla.openAgingRows.filter(
                (row) => agingBucket(row.days) === label,
              );
              return {
                title: `${label} · phân bổ theo trạng thái`,
                data: groupCount(rows, (row) => row.task.status),
              };
            }}
            onSelect={(label) =>
              onOpenDetail({
                title: `Aging · ${label}`,
                subtitle: `Task đang mở tính đến mốc ${formatDate(inputDate(backlogDate))}`,
                tasks: sla.openAgingRows
                  .filter((row) => agingBucket(row.days) === label)
                  .map((row) => row.task),
              })
            }
          />
          <PieChart
            title="Trạng thái task tồn"
            kicker={`TẠI MỐC TỒN ${backlogDateLabel} · KHÔNG THEO BỘ LỌC NGÀY`}
            data={backlog}
            colorFor={statusColor}
            compact
            hoverBreakdown={(label) => {
              const rows = sla.openAgingRows.filter((row) =>
                matchesGroup(row.task.status, label),
              );
              return {
                title: `${label} · phân bổ theo Aging`,
                data: groupCount(rows, (row) => agingBucket(row.days)),
              };
            }}
            help={{
              ...dashboardHelp("Trạng thái task tồn"),
              note: `Mốc task tồn đang chọn: ${formatDate(inputDate(backlogDate))}. Task chưa có ngày bắt đầu không nằm trong chỉ số này; trạng thái dùng là trạng thái hiện tại.`,
            }}
            onSelect={(label) =>
              onOpenDetail({
                title: `Task tồn · ${label}`,
                subtitle: `Task tồn trước mốc ${formatDate(inputDate(backlogDate))}`,
                tasks: backlogTasks.filter((task) =>
                  matchesGroup(task.status, label),
                ),
              })
            }
          />
        </div>

        <article className="checkingCard">
          <div className="checkingHeader">
            <div>
              <span className="chartKicker">
                KIỂM DUYỆT · TASK HOÀN THÀNH TRONG KỲ
              </span>
              <h3>Thời gian từ lúc bàn giao đến khi được duyệt xong</h3>
            </div>
            <small>
              Tính từ Ngày Kiểm Duyệt (chuyển Checking) đến Ngày Hoàn Thành,
              chỉ trong giờ làm việc. P50 là mức ở giữa; P90 là mức 90% task
              không vượt quá.
            </small>
            <HelpButton help={dashboardHelp("Checking → Done · P50")} />
          </div>
          <div className="checkingMetrics">
            <SlaMetricCard
              kicker="TOÀN BỘ THỜI GIAN KIỂM DUYỆT"
              title="Từ chuyển Checking đến hoàn thành"
              value={slaMinutes(sla.checkingToDoneP50)}
              note={`50% task không vượt quá mức trên · 90% không vượt quá ${slaMinutes(sla.checkingToDoneP90)} · Mẫu ${formatNumber(sla.checkingToDoneRows.length)} / ${formatNumber(sla.checkingToDoneEligible)} task có đủ hai mốc`}
              help={dashboardHelp("Checking → Done · P50")}
              onExpand={() =>
                onOpenPercentile({
                  title: "Checking → hoàn thành",
                  subtitle:
                    "Toàn bộ thời gian kiểm duyệt trong giờ làm việc.",
                  metricLabel: "Thời gian Checking → Done",
                  observations: sla.checkingToDoneRows.map((row) => ({
                    task: row.task,
                    value: row.minutes,
                  })),
                  unit: "minutes",
                })
              }
              onClick={() =>
                onOpenDetail({
                  title: "Checking → Done",
                  subtitle: "Task hoàn thành trong kỳ có đủ hai mốc",
                  tasks: sla.checkingToDoneRows.map((row) => row.task),
                })
              }
            />
          </div>
        </article>

        <StaffTimeOfDayChart
          rows={sla.staffTimeOfDayRows}
          onSelect={(row, metric, tasks, context) =>
            onOpenDetail({
              title: `${metric === "inspection" ? "Giờ bàn giao" : "Giờ hoàn thành"} · ${row.name}`,
              subtitle: `${context} · ${formatNumber(tasks.length)} task trong mẫu phân vị`,
              tasks,
            })
          }
        />
      </section>
      )}
    </>
  );
}
