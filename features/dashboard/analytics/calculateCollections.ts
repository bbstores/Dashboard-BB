import {
  collectionMonths,
  collectionNames,
  isCollectionDone,
  normalizedKey,
} from "../model/taskUtils";
import type { Task } from "../model/types";

/**
 * Tháng BST hiển thị khi người dùng chưa chọn: tháng của mốc báo cáo, nếu
 * không có thì tháng gần nhất trước đó, cuối cùng mới là tháng mới nhất trong
 * file. `months` có dạng "MM.YYYY" và đã sắp mới nhất trước.
 */
export function defaultCollectionMonth(
  months: string[],
  reportingDate: Date,
) {
  const reportingIndex =
    reportingDate.getFullYear() * 12 + reportingDate.getMonth() + 1;
  const monthIndex = (value: string) => {
    const [month, year] = value.split(".").map(Number);
    return year * 12 + month;
  };
  return (
    months.find((month) => monthIndex(month) <= reportingIndex) ??
    months.at(-1) ??
    ""
  );
}

export function calculateCollections(
  tasks: Task[],
  collectionMonth: string,
) {
  const eligibleTasks = tasks.filter(
    (task) =>
      normalizedKey(task.status).replace(/\s*\/\s*/g, "/") !==
      "pending/cancel",
  );
  const months = Array.from(
    new Set(eligibleTasks.flatMap(collectionMonths)),
  ).sort(
    (a, b) => {
      const [am, ay] = a.split(".").map(Number);
      const [bm, by] = b.split(".").map(Number);
      return by - ay || bm - am;
    },
  );
  const collectionTasks = collectionMonth
    ? eligibleTasks.filter((task) =>
        collectionMonths(task).includes(collectionMonth),
      )
    : [];
  const collectionDone = collectionTasks.filter(isCollectionDone);
  const childCollectionMap = new Map<string, Task[]>();
  for (const task of collectionTasks) {
    for (const name of collectionNames(task, collectionMonth)) {
      const rows = childCollectionMap.get(name) ?? [];
      rows.push(task);
      childCollectionMap.set(name, rows);
    }
  }
  const childCollections = Array.from(childCollectionMap.entries())
    .map(([name, childTasks]) => {
      const doneTasks = childTasks.filter(isCollectionDone);
      return {
        name,
        tasks: childTasks,
        doneTasks,
        taskTotal: childTasks.length,
        taskDone: doneTasks.length,
        minuteTotal: childTasks.reduce(
          (sum, task) => sum + task.expectedMinutes,
          0,
        ),
        minuteDone: doneTasks.reduce(
          (sum, task) => sum + task.expectedMinutes,
          0,
        ),
      };
    })
    .sort((a, b) => b.taskTotal - a.taskTotal);

  return {
    months,
    collectionTasks,
    collectionDone,
    childCollections,
    collection: {
      taskDone: collectionDone.length,
      taskTotal: collectionTasks.length,
      minuteDone: collectionDone.reduce(
        (sum, task) => sum + task.expectedMinutes,
        0,
      ),
      minuteTotal: collectionTasks.reduce(
        (sum, task) => sum + task.expectedMinutes,
        0,
      ),
    },
  };
}
