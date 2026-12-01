import { isCollectionDone, normalize, normalizedKey } from "../model/taskUtils";
import type { Task } from "../model/types";

export type CollectionGroup = {
  /** Khoá không phân biệt hoa thường, dùng để tra màu và thứ tự. */
  key: string;
  label: string;
  tasks: Task[];
  minutes: number;
};

type CollectionStageRow = CollectionGroup & {
  doneTasks: Task[];
  doneMinutes: number;
  remaining: CollectionGroup;
  /** Song song với `statuses` của breakdown; nhóm rỗng có `tasks` là mảng rỗng. */
  cells: CollectionGroup[];
};

export type CollectionBreakdown = {
  all: CollectionGroup;
  done: CollectionGroup;
  remaining: CollectionGroup;
  /** Trạng thái của phần chưa Done, theo thứ tự luồng xử lý. */
  statuses: CollectionGroup[];
  /** Mọi công đoạn của BST theo thứ tự sản xuất, kể cả công đoạn đã Done hết. */
  stages: CollectionStageRow[];
};

const UNKNOWN_LABEL = "Chưa xác định";

const STATUS_ORDER = [
  "to do",
  "in progress",
  "thực hiện lại",
  "checking",
  "reviewing",
  "skip",
];

/** Skip đã BOD Duyệt nằm trong Done, nên Skip còn lại là Skip chưa được BOD duyệt. */
const STATUS_LABELS: Record<string, string> = { skip: "Skip · BOD chưa duyệt" };

const STAGE_ORDER = [
  "viết content",
  "viết caption",
  "quay",
  "chụp",
  "edit",
  "graphic design",
];

function groupOf(key: string, label: string, tasks: Task[]): CollectionGroup {
  return {
    key,
    label,
    tasks,
    minutes: tasks.reduce((sum, task) => sum + task.expectedMinutes, 0),
  };
}

function rank(order: string[], key: string) {
  const index = order.indexOf(key);
  if (index >= 0) return index;
  // Giá trị lạ đứng sau luồng chuẩn, ô trống đứng cuối cùng.
  return key ? order.length : order.length + 1;
}

function groupBy(
  tasks: Task[],
  read: (task: Task) => string,
  order: string[],
): CollectionGroup[] {
  const groups = new Map<string, Task[]>();
  for (const task of tasks) {
    const key = normalizedKey(read(task));
    const rows = groups.get(key) ?? [];
    rows.push(task);
    groups.set(key, rows);
  }
  return Array.from(groups.entries())
    .map(([key, rows]) =>
      groupOf(key, normalize(read(rows[0])) || UNKNOWN_LABEL, rows),
    )
    .sort(
      (a, b) =>
        rank(order, a.key) - rank(order, b.key) ||
        b.tasks.length - a.tasks.length,
    );
}

/**
 * Phân rã task của một BST: phần Done, và phần chưa Done theo trạng thái ×
 * công đoạn. Nhận tập task đã lọc sẵn của `calculateCollections`, không lọc thêm,
 * nên Done + mọi ô luôn cộng đúng bằng tổng task của BST.
 */
export function calculateCollectionBreakdown(
  tasks: Task[],
): CollectionBreakdown {
  const done = tasks.filter(isCollectionDone);
  const remaining = tasks.filter((task) => !isCollectionDone(task));
  const statuses = groupBy(remaining, (task) => task.status, STATUS_ORDER).map(
    (status) => ({ ...status, label: STATUS_LABELS[status.key] ?? status.label }),
  );

  const stages = groupBy(tasks, (task) => task.stage, STAGE_ORDER).map(
    (stage): CollectionStageRow => {
      const doneTasks = stage.tasks.filter(isCollectionDone);
      const open = stage.tasks.filter((task) => !isCollectionDone(task));
      return {
        ...stage,
        doneTasks,
        doneMinutes: groupOf("done", "Done", doneTasks).minutes,
        remaining: groupOf("remaining", "Chưa Done", open),
        cells: statuses.map((status) =>
          groupOf(
            status.key,
            status.label,
            open.filter((task) => normalizedKey(task.status) === status.key),
          ),
        ),
      };
    },
  );

  return {
    all: groupOf("all", "Tổng", tasks),
    done: groupOf("done", "Done", done),
    remaining: groupOf("remaining", "Chưa Done", remaining),
    statuses,
    stages,
  };
}
