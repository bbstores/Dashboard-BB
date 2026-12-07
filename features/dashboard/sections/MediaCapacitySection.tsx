import { useState } from "react";
import { formatDate, formatHours, formatNumber } from "@/shared/formatting/format";
import type { MediaCapacityStats } from "../analytics/calculateMediaCapacity";
import { SectionHeader } from "../components/SectionHeader";
import type { DashboardData, DetailView, Task } from "../model/types";
import { capacityHelp } from "./capacity/capacityHelp";
import { detailWithStandardMinutes, formatRate, formatMetric, granularityLabel, uniqueTasks } from "./capacity/capacityFormat";
import { FlowBreakdownButton, CapacityFlowCard } from "./capacity/CapacityFlowCard";
import { ShootTypeBaselineChart } from "./capacity/ShootTypeBaselineChart";
import { StaffParticipationChart } from "./capacity/StaffParticipationChart";
import { CapacityTrend } from "./capacity/CapacityTrend";
import {
  useFlowRange,
  useShootTypeRange,
  useTrendRange,
} from "./capacity/useCapacityRanges";

type MediaCapacitySectionProps = {
  data: DashboardData;
  viewModel: MediaCapacityStats;
  globalDateFrom: string;
  globalDateTo: string;
  /** Mục sâu: báo cáo chính mở ở trạng thái thu gọn. */
  defaultCollapsed?: boolean;
  onOpenDetail: (detail: DetailView) => void;
};

export function MediaCapacitySection({
  defaultCollapsed = false,
  ...props
}: MediaCapacitySectionProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  return (
    <>
      <SectionHeader
        id="cong-suat"
        number="04"
        kicker="CÔNG SUẤT MEDIA"
        title="Khả năng quay/chụp & đầu ra ấn phẩm"
        className="capacityGroupHeader"
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
        summary="Hàng chờ quay, số buổi quay và ấn phẩm bàn giao của kỳ, đặt cạnh mức thường gặp (P50) của 12 tuần trước. Khoảng dưới một tuần thường chỉ có vài ca quay nên xem theo tuần hoặc tháng."
      />
      {!collapsed && <MediaCapacityBody {...props} />}
    </>
  );
}

function MediaCapacityBody({
  data,
  viewModel,
  globalDateFrom,
  globalDateTo,
  onOpenDetail,
}: Omit<MediaCapacitySectionProps, "defaultCollapsed">) {
  const flow = useFlowRange(data, viewModel, globalDateFrom, globalDateTo);
  const {
    focusWeek,
    focusFullWeek,
    officialBaseline,
    forecastOutputCount,
    isCompleteWeek,
    standardMinutes,
  } = flow.viewModel;
  const shootType = useShootTypeRange(
    viewModel,
    officialBaseline,
    globalDateFrom,
    globalDateTo,
  );
  const trend = useTrendRange(viewModel, globalDateFrom, globalDateTo);
  const shootCoverage = focusWeek.shootTasks.length
    ? (focusWeek.linkedShootTasks.length / focusWeek.shootTasks.length) *
      100
    : 0;
  const shootWorkPool =
    focusWeek.shootOpeningBacklogTasks.length +
    focusWeek.shootTasks.length;
  const outputWorkPool =
    focusWeek.outputOpeningBacklogTasks.length +
    focusWeek.outputStartedTasks.length;
  const openStandardTasks = (
    title: string,
    subtitle: string,
    tasks: Task[],
  ) =>
    onOpenDetail(
      detailWithStandardMinutes(
        title,
        subtitle,
        tasks,
        standardMinutes,
      ),
    );
  return (
    <>
      <section className="mediaCapacitySection fullWidth groupCapacity">
        <div className="mediaCapacityHeader">
          <div>
            <span className="chartKicker">
              KHOẢNG {focusWeek.label}
            </span>
            <h2>Baseline Media v1 · nhịp sản xuất theo kỳ</h2>
            <p>
              Chuẩn P50 được khóa theo tháng từ 12 tuần hoàn chỉnh trước
              đó. Ba lớp bên dưới tính theo khoảng riêng đang chọn; nếu
              khoảng còn đang chạy, hệ thống tách thực tế đến hôm nay và
              dự báo đến cuối khoảng để tránh kết luận sớm.
            </p>
          </div>
          <div className="capacityFlowHeaderTools">
            <div className="capacityTypeDateFilters">
              <label>
                Từ ngày
                <input
                  type="date"
                  value={flow.range.from}
                  max={flow.range.to || undefined}
                  onChange={(event) => flow.range.setFrom(event.target.value)}
                />
              </label>
              <span>→</span>
              <label>
                Đến ngày
                <input
                  type="date"
                  value={flow.range.to}
                  min={flow.range.from || undefined}
                  onChange={(event) => flow.range.setTo(event.target.value)}
                />
              </label>
              <button
                type="button"
                onClick={flow.range.reset}
              >
                Theo bộ lọc tổng
              </button>
            </div>
            <div className="capacityLockSummary">
              <span>BASELINE {officialBaseline.versionLabel}</span>
              <strong>P50 khóa theo tháng</strong>
              <small>
                {officialBaseline.windowLabel} ·{" "}
                {formatNumber(officialBaseline.sessionWeekCount)} tuần lịch
                quay · {formatNumber(officialBaseline.outputWeekCount)} tuần
                đầu ra
              </small>
            </div>
          </div>
        </div>
        {flow.invalid && (
          <p className="capacityFlowRangeError">
            Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc.
          </p>
        )}

        <div className="capacityFlowIntro">
          <div>
            <span className="chartKicker">MẪU SỐ CHUNG THEO KỲ</span>
            <h3>Luồng công việc &amp; nguồn lực trong kỳ</h3>
          </div>
          <p>
            Hai đầu theo dõi tồn đầu kỳ, phát sinh, bàn giao và tồn cuối
            kỳ. Card giữa thể hiện nguồn lực quay thực tế, không phải bước
            chuyển đổi trực tiếp.
          </p>
        </div>
        <div className="capacityFlowGrid">
          <CapacityFlowCard
            type="demand"
            kicker="01 · HÀNG CHỜ QUAY"
            title="Tổng task cần xử lý"
            primaryValue={shootWorkPool}
            primaryUnit="task"
            reference={officialBaseline.demandReference}
            forecastValue={
              focusWeek.shootOpeningBacklogTasks.length +
              focusFullWeek.shootTasks.length
            }
            completeWeek={isCompleteWeek}
            baselineLabel={`baseline ${officialBaseline.versionLabel}`}
            onOpenBaseline={() =>
              openStandardTasks(
                `Task Quay/Chụp tạo baseline ${officialBaseline.versionLabel}`,
                `${officialBaseline.windowLabel} · tồn đầu tuần cộng task mới trong tuần`,
                uniqueTasks(
                  officialBaseline.weeks.flatMap((week) => [
                    ...week.shootOpeningBacklogTasks,
                    ...week.shootTasks,
                  ]),
                ),
              )
            }
            help={capacityHelp.demand}
            onClick={() =>
              openStandardTasks(
                `Tổng task Quay/Chụp cần xử lý · ${focusWeek.label}`,
                "Tồn đầu kỳ cộng task có Ngày Bắt Đầu trong kỳ",
                [
                  ...focusWeek.shootOpeningBacklogTasks,
                  ...focusWeek.shootTasks,
                ],
              )
            }
          >
            <FlowBreakdownButton
              className="flowOpening"
              onClick={() =>
                openStandardTasks(
                  `Task Quay/Chụp tồn đầu kỳ · ${focusWeek.label}`,
                  "Đã bắt đầu trước kỳ và chưa được kiểm duyệt trước đầu kỳ",
                  focusWeek.shootOpeningBacklogTasks,
                )
              }
            >
              <b>{formatNumber(focusWeek.shootOpeningBacklogTasks.length)}</b>
              tồn đầu kỳ
            </FlowBreakdownButton>
            <FlowBreakdownButton
              className="flowAdded"
              onClick={() =>
                openStandardTasks(
                  `Task Quay/Chụp mới trong kỳ · ${focusWeek.label}`,
                  "Task có Ngày Bắt Đầu nằm trong khoảng đang chọn",
                  focusWeek.shootTasks,
                )
              }
            >
              <b>+{formatNumber(focusWeek.shootTasks.length)}</b>
              task mới trong kỳ
            </FlowBreakdownButton>
            <FlowBreakdownButton
              className="flowRemoved"
              onClick={() =>
                openStandardTasks(
                  `Task Quay/Chụp đã bàn giao · ${focusWeek.label}`,
                  "Task có Ngày Kiểm Duyệt trong kỳ, gồm task tồn và task mới",
                  focusWeek.shootHandedTasks,
                )
              }
            >
              <b>−{formatNumber(focusWeek.shootHandedTasks.length)}</b>
              đã bàn giao · {formatNumber(focusWeek.shootHandedCarryTasks.length)} tồn + {formatNumber(focusWeek.shootHandedNewTasks.length)} mới
            </FlowBreakdownButton>
            <FlowBreakdownButton
              className="flowClosing"
              onClick={() =>
                openStandardTasks(
                  `Task Quay/Chụp còn tồn cuối kỳ · ${focusWeek.label}`,
                  "Tồn đầu kỳ cộng task mới nhưng chưa được kiểm duyệt tại cuối kỳ",
                  focusWeek.shootClosingBacklogTasks,
                )
              }
            >
              <b>{formatNumber(focusWeek.shootClosingBacklogTasks.length)}</b>
              còn tồn tại cuối kỳ
            </FlowBreakdownButton>
            <FlowBreakdownButton
              onClick={() =>
                openStandardTasks(
                  `Task mới đã có Ca Quay · ${focusWeek.label}`,
                  "Task Quay/Chụp mới trong kỳ có giá trị tại cột Ca Quay",
                  focusWeek.linkedShootTasks,
                )
              }
            >
              <b>{formatRate(shootCoverage)}</b>
              task mới đã có Ca Quay
            </FlowBreakdownButton>
          </CapacityFlowCard>

          <CapacityFlowCard
            type="sessions"
            kicker="02 · NĂNG LỰC QUAY"
            title="Buổi quay 4 giờ"
            primaryValue={focusWeek.sessionUnits}
            primaryUnit="buổi"
            reference={officialBaseline.sessionReference}
            forecastValue={focusFullWeek.sessionUnits}
            completeWeek={isCompleteWeek}
            baselineLabel={`baseline ${officialBaseline.versionLabel}`}
            onOpenBaseline={() =>
              onOpenDetail({
                title: `Ca quay tạo baseline ${officialBaseline.versionLabel}`,
                subtitle: `${officialBaseline.windowLabel} · chỉ các tuần hoàn chỉnh trước tháng báo cáo`,
                shootSessions: officialBaseline.weeks.flatMap(
                  (week) => week.shootSessions,
                ),
              })
            }
            help={capacityHelp.sessions}
            onClick={() =>
              onOpenDetail({
                title: `Lịch quay · ${focusWeek.label}`,
                subtitle:
                  "Ca có Ngày Quay trong tuần; Một buổi = 4 giờ, Một ngày = 2 buổi",
                shootSessions: focusWeek.shootSessions,
              })
            }
          >
            <FlowBreakdownButton
              onClick={() =>
                onOpenDetail({
                  title: `Task đã xếp ca · ${focusWeek.label}`,
                  subtitle:
                    "Các ca quay trong kỳ; ảnh và video manocanh cùng mã trong cùng ca được tính chung 1 task, bảng vẫn giữ đủ hai dòng dẫn chứng",
                  shootSessions: focusFullWeek.shootSessions,
                })
              }
            >
              <b>{formatNumber(focusFullWeek.scheduledTaskCount)}</b>
              task đã xếp cả tuần · P50{" "}
              {formatMetric(officialBaseline.scheduledTaskReference.p50)}
            </FlowBreakdownButton>
            <FlowBreakdownButton
              onClick={() =>
                onOpenDetail({
                  title: `Mã sản phẩm đã xếp ca · ${focusWeek.label}`,
                  subtitle:
                    "Hợp mã sản phẩm không trùng từ các ca quay trong kỳ",
                  shootSessions: focusFullWeek.shootSessions,
                })
              }
            >
              <b>{formatNumber(focusFullWeek.uniqueProductCount)}</b>
              mã đã xếp cả tuần · P50{" "}
              {formatMetric(officialBaseline.productReference.p50)}
            </FlowBreakdownButton>
            <FlowBreakdownButton
              onClick={() =>
                onOpenDetail({
                  title: `Nhân sự tham gia ca quay · ${focusWeek.label}`,
                  subtitle:
                    "Danh sách nhân sự không trùng từ các ca quay trong kỳ",
                  shootSessions: focusFullWeek.shootSessions,
                })
              }
            >
              <b>{formatNumber(focusFullWeek.uniqueStaffCount)}</b>
              {focusFullWeek.uniqueStaffCount
                ? ` nhân sự · P50 ${formatMetric(officialBaseline.uniqueStaffReference.p50)}`
                : " chưa có dữ liệu nhân sự ca quay"}
            </FlowBreakdownButton>
          </CapacityFlowCard>

          <CapacityFlowCard
            type="outputs"
            kicker="03 · ĐẦU RA"
            title="Ấn phẩm đã bàn giao"
            primaryValue={focusWeek.outputTasks.length}
            primaryUnit={`trên ${formatNumber(outputWorkPool)} cần xử lý`}
            reference={officialBaseline.outputReference}
            forecastValue={forecastOutputCount}
            completeWeek={isCompleteWeek}
            baselineLabel={`baseline ${officialBaseline.versionLabel}`}
            onOpenBaseline={() =>
              openStandardTasks(
                `Ấn phẩm tạo baseline ${officialBaseline.versionLabel}`,
                `${officialBaseline.windowLabel} · chỉ các tuần hoàn chỉnh trước tháng báo cáo`,
                officialBaseline.weeks.flatMap(
                  (week) => week.outputTasks,
                ),
              )
            }
            help={capacityHelp.outputCount}
            onClick={() =>
              openStandardTasks(
                `Ấn phẩm bàn giao · ${focusWeek.label}`,
                "Task ấn phẩm có Ngày Kiểm Duyệt trong tuần",
                focusWeek.outputTasks,
              )
            }
          >
            <FlowBreakdownButton
              className="flowOpening"
              onClick={() =>
                openStandardTasks(
                  `Ấn phẩm tồn đầu kỳ · ${focusWeek.label}`,
                  "Task ấn phẩm bắt đầu trước kỳ và chưa được kiểm duyệt trước đầu kỳ",
                  focusWeek.outputOpeningBacklogTasks,
                )
              }
            >
              <b>{formatNumber(focusWeek.outputOpeningBacklogTasks.length)}</b>
              tồn đầu kỳ
            </FlowBreakdownButton>
            <FlowBreakdownButton
              className="flowAdded"
              onClick={() =>
                openStandardTasks(
                  `Task ấn phẩm mới trong kỳ · ${focusWeek.label}`,
                  "Task Video–Edit hoặc Graphic–Graphic Design có Ngày Bắt Đầu trong kỳ",
                  focusWeek.outputStartedTasks,
                )
              }
            >
              <b>+{formatNumber(focusWeek.outputStartedTasks.length)}</b>
              task ấn phẩm mới trong kỳ
            </FlowBreakdownButton>
            <FlowBreakdownButton
              className="flowRemoved"
              onClick={() =>
                openStandardTasks(
                  `Ấn phẩm đã bàn giao · ${focusWeek.label}`,
                  "Task ấn phẩm có Ngày Kiểm Duyệt trong kỳ",
                  focusWeek.outputTasks,
                )
              }
            >
              <b>−{formatNumber(focusWeek.outputTasks.length)}</b>
              đã bàn giao · {formatNumber(focusWeek.outputHandedCarryTasks.length)} tồn + {formatNumber(focusWeek.outputHandedNewTasks.length)} mới
            </FlowBreakdownButton>
            <FlowBreakdownButton
              className="flowClosing"
              onClick={() =>
                openStandardTasks(
                  `Ấn phẩm còn tồn cuối kỳ · ${focusWeek.label}`,
                  "Tồn đầu kỳ cộng task mới nhưng chưa được kiểm duyệt tại cuối kỳ",
                  focusWeek.outputClosingBacklogTasks,
                )
              }
            >
              <b>{formatNumber(focusWeek.outputClosingBacklogTasks.length)}</b>
              còn tồn tại cuối kỳ
            </FlowBreakdownButton>
            <div className="capacityFlowBreakdownCluster">
              <FlowBreakdownButton
                onClick={() =>
                  openStandardTasks(
                    `Video đã bàn giao · ${focusWeek.label}`,
                    "Task Video–Edit có Ngày Kiểm Duyệt trong kỳ",
                    focusWeek.videoTasks,
                  )
                }
              >
                <b>{formatNumber(focusWeek.videoTasks.length)}</b> Video
              </FlowBreakdownButton>
              <FlowBreakdownButton
                onClick={() =>
                  openStandardTasks(
                    `Graphic đã bàn giao · ${focusWeek.label}`,
                    "Task Graphic–Graphic Design có Ngày Kiểm Duyệt trong kỳ",
                    focusWeek.graphicTasks,
                  )
                }
              >
                <b>{formatNumber(focusWeek.graphicTasks.length)}</b> Graphic
              </FlowBreakdownButton>
              <FlowBreakdownButton
                onClick={() =>
                  openStandardTasks(
                    `Tải chuẩn ấn phẩm bàn giao · ${focusWeek.label}`,
                    "Tổng phút định mức của các ấn phẩm có Ngày Kiểm Duyệt trong kỳ",
                    focusWeek.outputTasks,
                  )
                }
              >
                {formatHours(focusWeek.outputMinutes)} tải chuẩn
              </FlowBreakdownButton>
            </div>
          </CapacityFlowCard>
        </div>

        <ShootTypeBaselineChart
          plan={shootType.plan}
          dateFrom={shootType.range.from}
          dateTo={shootType.range.to}
          sessionCount={shootType.plan.sessions.length}
          sessionUnits={shootType.sessionUnits}
          invalidRange={shootType.invalid}
          onDateFromChange={shootType.range.setFrom}
          onDateToChange={shootType.range.setTo}
          onResetRange={shootType.range.reset}
          onSelectAll={() =>
            onOpenDetail({
              title: "Dữ liệu tạo baseline tổng hợp",
              subtitle: `${formatDate(shootType.start)}–${formatDate(shootType.end)} · P50 chung ${formatMetric(shootType.plan.overallTaskPerSessionP50)} task/buổi · ${formatMetric(shootType.plan.overallTaskPerStaffSessionP50)} task/người/buổi · baseline tuần ${formatMetric(shootType.plan.weeklyTaskBaseline)} task`,
              shootSessions: shootType.plan.sessions,
            })
          }
          onSelect={(row) =>
            onOpenDetail({
              title: `${row.type} · baseline linh động`,
              subtitle: `${formatDate(shootType.start)}–${formatDate(shootType.end)} · ${formatMetric(row.sessionUnits)} buổi mẫu · P50 ${formatMetric(row.taskPerSessionP50)} task/buổi · ${formatMetric(row.productPerSessionP50)} mã/buổi · ${formatMetric(row.taskPerStaffSessionP50)} task/người/buổi`,
              shootSessions: row.sessions,
            })
          }
        />

        <StaffParticipationChart
          sessions={shootType.plan.sessions}
          tasks={data.tasks}
          dateFrom={shootType.start}
          dateTo={shootType.end}
          onSelectPoint={(staffName, session, staffTasks, minutes) => {
            onOpenDetail({
              title:
                "Task " + staffName + " thực hiện · " + session.id,
              subtitle:
                formatDate(session.date) +
                " · " +
                (session.type || "Chưa phân loại") +
                " · " +
                formatNumber(staffTasks.length) +
                " task · " +
                formatMetric(minutes) +
                " phút dự kiến",
              tasks: staffTasks,
            });
          }}
        />

        <CapacityTrend
          rows={trend.series.rows}
          shootReference={trend.series.shootReference}
          outputReference={trend.series.outputReference}
          totalReference={trend.series.totalReference}
          preset={trend.preset}
          dateFrom={trend.range.from}
          dateTo={trend.range.to}
          granularity={trend.granularity}
          invalidRange={trend.invalid}
          onPresetChange={trend.setPreset}
          onDateFromChange={trend.setCustomFrom}
          onDateToChange={trend.setCustomTo}
          onSelect={(bucket, metric) =>
            openStandardTasks(
              `${metric === "shoot" ? "Quay/Chụp" : metric === "output" ? "Bàn giao" : "Tổng tải chuẩn"} · ${bucket.label}`,
              metric === "shoot"
                ? `Task Quay/Chụp phân theo ${granularityLabel(trend.granularity)} bằng Ngày Bắt Đầu`
                : metric === "output"
                  ? `Task ấn phẩm phân theo ${granularityLabel(trend.granularity)} bằng Ngày Kiểm Duyệt`
                  : `Hợp không trùng của task Quay/Chụp và Bàn giao trong ${granularityLabel(trend.granularity)}; giá trị trên chart vẫn là tổng giờ chuẩn của hai công đoạn`,
              metric === "shoot"
                ? bucket.shootTasks
                : metric === "output"
                  ? bucket.outputTasks
                  : uniqueTasks([
                      ...bucket.shootTasks,
                      ...bucket.outputTasks,
                    ]),
            )
          }
        />

        <div className="capacityMethodNote">
          <span>MỐC ĐANG DÙNG</span>
          <p>
            Baseline {officialBaseline.versionLabel} dùng 12 tuần hoàn
            chỉnh {officialBaseline.windowLabel}, yêu cầu tối thiểu 8 tuần
            hợp lệ và được chuẩn hóa theo số ngày làm việc Thứ Hai–Thứ
            Bảy, trừ ngày lễ Việt Nam. Nhu cầu dùng Ngày Bắt Đầu; lịch
            quay dùng sheet 2.11; đầu ra dùng Ngày Kiểm Duyệt.
          </p>
          <small>
            Dữ liệu đến {formatDate(viewModel.asOfDate)}
          </small>
        </div>
      </section>
    </>
  );
}
