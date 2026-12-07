import {
  groupCount,
  isGraphicPublication,
  isStoppedTask,
  isVideoPublication,
  outsourceName,
} from "../model/taskUtils";
import {
  evaluateHandoff,
  evaluateOverall,
} from "../model/slaUtils";
import type { PieScope, Task } from "../model/types";
import type { PieMetricSet, PieMetrics } from "./types";

function calculateMetricSet(
  tasks: Task[],
  reportingDate: Date,
): PieMetricSet {
  // Sản lượng ấn phẩm không tính task đã hủy hoặc lưu trữ.
  const videoTasks = tasks.filter(
    (task) => isVideoPublication(task) && !isStoppedTask(task),
  );
  const graphicTasks = tasks.filter(
    (task) => isGraphicPublication(task) && !isStoppedTask(task),
  );
  return {
    tasks,
    status: groupCount(tasks, (task) => task.status),
    handoff: groupCount(
      tasks,
      (task) => evaluateHandoff(task, reportingDate).label,
    ),
    overall: groupCount(
      tasks,
      (task) => evaluateOverall(task, reportingDate).label,
    ),
    stages: groupCount(tasks, (task) => task.stage),
    types: groupCount(tasks, (task) => task.type),
    outsource: groupCount(
      tasks.filter((task) => Boolean(task.outsource)),
      outsourceName,
    ),
    videoFormats: groupCount(videoTasks, (task) => task.formatType),
    videoTypes: groupCount(videoTasks, (task) => task.type),
    graphicFormats: groupCount(graphicTasks, (task) => task.formatType),
    graphicTypes: groupCount(graphicTasks, (task) => task.type),
  };
}

export function calculatePieMetrics(
  taskSets: Record<PieScope, Task[]>,
  reportingDate: Date,
): PieMetrics {
  return Object.fromEntries(
    Object.entries(taskSets).map(([scope, tasks]) => [
      scope,
      {
        all: calculateMetricSet(tasks, reportingDate),
        withoutOutsource: calculateMetricSet(
          tasks.filter((task) => !task.outsource),
          reportingDate,
        ),
      },
    ]),
  ) as PieMetrics;
}
