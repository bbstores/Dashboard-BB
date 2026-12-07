import {
  addDays,
  calendarDaysBetween,
  endOfDay,
  startOfDay,
} from "@/shared/date/dateUtils";
import { evaluateHandoff } from "../model/slaUtils";
import {
  classifyTask,
  feedbackReturnSource,
  inWindow,
  isGraphicPublication,
  isStoppedTask,
  isVideoPublication,
} from "../model/taskUtils";
import type {
  DashboardData,
  DateWindow,
  Feedback,
  FeedbackReturnSource,
  Task,
} from "../model/types";
import { isEndOfDayBacklogTask } from "./calculateBacklog";

/** Task tồn lâu hơn mốc này (ngày lịch) được nêu riêng ở phần cần chú ý. */
export const LONG_BACKLOG_DAYS = 7;

export type PeriodSummary = {
  window: DateWindow;
  /** Mốc đánh giá quá hạn và tồn: cuối kỳ, hoặc hôm nay khi không lọc ngày. */
  asOf: Date;
  /** Task có Ngày Bắt Đầu trong kỳ, đã loại Pending / Cancel và Archived. */
  startedTasks: Task[];
  unassignedTasks: Task[];
  videoTasks: Task[];
  graphicTasks: Task[];
  onTimeHandoffs: Task[];
  lateHandoffs: Task[];
  overdueHandoffs: Task[];
  /** Chưa tới hạn bàn giao tại `asOf` (chưa bắt đầu hoặc đang trong hạn): chưa chấm được. */
  pendingHandoffs: Task[];
  /**
   * Đúng hạn ÷ task đã tới hạn bàn giao (đúng hạn + trễ hạn + quá hạn chưa
   * bàn giao). null khi chưa task nào tới hạn: không được hiện 0% như một kết quả.
   */
  handoffOnTimeRate: number | null;
  returns: Feedback[];
  returnsBySource: Record<FeedbackReturnSource, number>;
  endBacklogTasks: Task[];
  longBacklogTasks: Task[];
  /** Carry-in chỉ đếm số task, không cộng vào bất kỳ số nào ở trên. */
  inspectionCarryTasks: Task[];
  completionCarryTasks: Task[];
};

export type PeriodComparison = {
  current: PeriodSummary;
  /** null khi bộ lọc không đủ hai đầu ngày nên không xác định được kỳ liền trước. */
  previous: PeriodSummary | null;
};

/** Kỳ liền trước có cùng số ngày lịch; chỉ xác định khi bộ lọc có đủ hai đầu. */
export function previousDateWindow(window: DateWindow): DateWindow | null {
  if (!window.hasFilter || !window.from || !window.to) return null;
  const days = calendarDaysBetween(window.from, window.to);
  if (days === null) return null;
  return {
    from: startOfDay(addDays(window.from, -(days + 1))),
    to: endOfDay(addDays(window.from, -1)),
    hasFilter: true,
  };
}

function calculatePeriodSummary(
  data: DashboardData,
  window: DateWindow,
  asOf: Date,
): PeriodSummary {
  const startedTasks: Task[] = [];
  const inspectionCarryTasks: Task[] = [];
  const completionCarryTasks: Task[] = [];
  const endBacklogTasks: Task[] = [];
  for (const task of data.tasks) {
    if (isEndOfDayBacklogTask(task, asOf)) endBacklogTasks.push(task);
    if (isStoppedTask(task)) continue;
    const classified = classifyTask(task, window);
    if (classified.started) startedTasks.push(task);
    if (classified.inspectionCarry) inspectionCarryTasks.push(task);
    if (classified.completionCarry) completionCarryTasks.push(task);
  }

  const onTimeHandoffs: Task[] = [];
  const lateHandoffs: Task[] = [];
  const overdueHandoffs: Task[] = [];
  const pendingHandoffs: Task[] = [];
  for (const task of startedTasks) {
    const { code } = evaluateHandoff(task, asOf);
    if (code === "onTime") onTimeHandoffs.push(task);
    else if (code === "late") lateHandoffs.push(task);
    else if (code === "overdue") overdueHandoffs.push(task);
    else if (code === "ongoing" || code === "notStarted") {
      pendingHandoffs.push(task);
    }
  }
  const dueCount =
    onTimeHandoffs.length + lateHandoffs.length + overdueHandoffs.length;

  const returnsBySource: Record<FeedbackReturnSource, number> = {
    hieu: 0,
    lead: 0,
    business: 0,
    bod: 0,
  };
  const returns = data.feedback.filter((item) => {
    if (!inWindow(item.at, window)) return false;
    const source = feedbackReturnSource(item);
    if (!source) return false;
    returnsBySource[source] += 1;
    return true;
  });

  return {
    window,
    asOf,
    startedTasks,
    unassignedTasks: startedTasks.filter((task) => !task.assignee),
    videoTasks: startedTasks.filter(isVideoPublication),
    graphicTasks: startedTasks.filter(isGraphicPublication),
    onTimeHandoffs,
    lateHandoffs,
    overdueHandoffs,
    pendingHandoffs,
    handoffOnTimeRate: dueCount
      ? (onTimeHandoffs.length / dueCount) * 100
      : null,
    returns,
    returnsBySource,
    endBacklogTasks,
    longBacklogTasks: endBacklogTasks.filter(
      (task) =>
        (calendarDaysBetween(task.startDate, asOf) ?? 0) > LONG_BACKLOG_DAYS,
    ),
    inspectionCarryTasks,
    completionCarryTasks,
  };
}

export function calculatePeriodComparison(
  data: DashboardData,
  window: DateWindow,
  asOf: Date,
): PeriodComparison {
  const previousWindow = previousDateWindow(window);
  return {
    current: calculatePeriodSummary(data, window, asOf),
    // Kỳ trước cũng không được chấm tại mốc muộn hơn thời điểm của dữ liệu.
    previous: previousWindow
      ? calculatePeriodSummary(
          data,
          previousWindow,
          previousWindow.to! < asOf ? previousWindow.to! : asOf,
        )
      : null,
  };
}
