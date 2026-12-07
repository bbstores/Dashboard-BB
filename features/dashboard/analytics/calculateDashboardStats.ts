import {
  endOfDay,
  inputDate,
} from "@/shared/date/dateUtils";
import {
  groupCount,
  outsourceName,
} from "../model/taskUtils";
import type {
  DashboardData,
  DateWindow,
  PieScope,
} from "../model/types";
import { calculateBacklogBreakdown } from "./calculateBacklog";
import { calculateAssigneeStageProfiles } from "./calculateAssigneeStageProfiles";
import {
  calculateCollections,
  defaultCollectionMonth,
} from "./calculateCollections";
import { calculateCosts } from "./calculateCosts";
import { calculateLeaderboard } from "./calculateLeaderboard";
import {
  calculateMediaCapacity,
  type MediaCapacityStats,
} from "./calculateMediaCapacity";
import { calculatePeriodComparison } from "./calculatePeriodSummary";
import { calculatePieMetrics } from "./calculatePieMetrics";
import { calculateSla } from "./calculateSla";
import { calculateStaffStats } from "./calculateStaffStats";
import { calculateTaskSelection } from "./classifyTasks";

export type DashboardStatsFilters = {
  dateWindow: DateWindow;
  collectionMonth: string;
  backlogDate: string;
};

/**
 * Mốc đánh giá quá hạn và tồn: cuối kỳ, nhưng không vượt quá thời điểm của dữ
 * liệu. File chỉ biết những gì xảy ra trước lúc xuất, nên chấm "quá hạn" tại
 * một mốc muộn hơn sẽ đếm oan mọi task được bàn giao sau lúc xuất file.
 * `dataDate` lấy theo thời điểm sửa đổi của file (proxy cho lúc xuất), thiếu
 * thì dùng cuối ngày hôm nay.
 */
export function resolveReportingDate(
  data: Pick<DashboardData, "fileModifiedAt">,
  dateWindow: DateWindow,
  now: Date = new Date(),
) {
  const today = endOfDay(now);
  const dataDate =
    data.fileModifiedAt && data.fileModifiedAt < today
      ? data.fileModifiedAt
      : today;
  return {
    dataDate,
    reportingDate:
      dateWindow.to && dateWindow.to < dataDate ? dateWindow.to : dataDate,
  };
}

export function calculateDashboardStats(
  data: DashboardData,
  {
    dateWindow,
    collectionMonth,
    backlogDate,
  }: DashboardStatsFilters,
  mediaCapacityOverride?: MediaCapacityStats,
) {
  const selection = calculateTaskSelection(data.tasks, dateWindow);
  const staff = calculateStaffStats(
    data,
    selection.classified,
    dateWindow,
  );
  const backlogCutoff =
    inputDate(backlogDate, true) ?? endOfDay(new Date());
  const { backlogTasks, attentionTasks: backlogAttentionTasks } =
    calculateBacklogBreakdown(data.tasks, backlogCutoff);
  const { reportingDate, dataDate } = resolveReportingDate(data, dateWindow);
  // Chưa chọn tháng thì lấy tháng của kỳ báo cáo, để khối BST không trống.
  const selectedCollections = calculateCollections(
    data.tasks,
    collectionMonth,
  );
  const effectiveCollectionMonth =
    collectionMonth ||
    defaultCollectionMonth(selectedCollections.months, reportingDate);
  const collections =
    effectiveCollectionMonth === collectionMonth
      ? selectedCollections
      : calculateCollections(data.tasks, effectiveCollectionMonth);
  const pieTaskSets: Record<PieScope, typeof data.tasks> = {
    started: selection.startedInWindow.map((item) => item.task),
    inspectionCarry: selection.inspectionCarryIntoWindow.map(
      (item) => item.task,
    ),
    completionCarry: selection.completionCarryIntoWindow.map(
      (item) => item.task,
    ),
    combined: selection.selectedTasks,
  };

  return {
    ...selection,
    reportingDate,
    dataDate,
    ...staff,
    ...collections,
    collectionMonth: effectiveCollectionMonth,
    costs: calculateCosts(data.tasks, data.costs, dateWindow),
    mediaCapacity:
      mediaCapacityOverride ?? calculateMediaCapacity(data, reportingDate),
    backlogTasks,
    backlogAttentionTasks,
    pieMetrics: calculatePieMetrics(pieTaskSets, reportingDate),
    periodSummary: calculatePeriodComparison(
      data,
      dateWindow,
      reportingDate,
    ),
    // Tỷ lệ đúng hạn và độ phủ định mức chỉ tính task bắt đầu trong kỳ;
    // carry-in được báo riêng nên không được lẫn vào mẫu số.
    sla: calculateSla(
      data,
      pieTaskSets.started,
      dateWindow,
      backlogCutoff,
      reportingDate,
    ),
    leaderboard: calculateLeaderboard(selection.classified),
    assigneeStageProfiles: calculateAssigneeStageProfiles(
      selection.classified,
    ),
    missingStartOnly: data.tasks.filter(
      (task) =>
        Boolean(task.title.trim()) &&
        !task.startDate &&
        Boolean(task.assignee),
    ).length,
    missingAssigneeOnly: data.tasks.filter(
      (task) =>
        Boolean(task.title.trim()) &&
        Boolean(task.startDate) &&
        !task.assignee,
    ).length,
    missingBoth: data.tasks.filter(
      (task) =>
        Boolean(task.title.trim()) &&
        !task.startDate &&
        !task.assignee,
    ).length,
    missingEither: data.tasks.filter(
      (task) =>
        !task.title.trim() || !task.startDate || !task.assignee,
    ).length,
    untitledTaskCount: data.tasks.filter(
      (task) => !task.title.trim(),
    ).length,
    status: groupCount(selection.selectedTasks, (task) => task.status),
    handoff: groupCount(
      selection.selectedTasks,
      (task) => task.handoffRating,
    ),
    overall: groupCount(
      selection.selectedTasks,
      (task) => task.overallRating,
    ),
    types: groupCount(selection.selectedTasks, (task) => task.type),
    stages: groupCount(selection.selectedTasks, (task) => task.stage),
    outsource: groupCount(
      selection.selectedTasks.filter((task) => Boolean(task.outsource)),
      outsourceName,
    ),
    backlog: groupCount(backlogTasks, (task) => task.status),
    backlogTotal: backlogTasks.length,
  };
}

export type DashboardStats = ReturnType<typeof calculateDashboardStats>;
