import { useMemo, useState } from "react";
import {
  calculateCollectionBreakdown,
  type CollectionBreakdown,
  type CollectionGroup,
} from "../analytics/calculateCollectionBreakdown";
import type { ChildCollection, DetailView, Task } from "../model/types";
import { formatNumber, formatPercent } from "@/shared/formatting/format";

type Metric = "tasks" | "minutes";

const DONE_COLOR = "var(--lime)";

/** Màu gắn với trạng thái, không gắn với thứ hạng, nên đổi BST không đổi màu. */
const STATUS_COLORS: Record<string, string> = {
  "to do": "#a9bdb4",
  "in progress": "#338ced",
  "thực hiện lại": "#e76624",
  checking: "#9887ef",
  reviewing: "#d28e05",
  skip: "#e24d8b",
};
const OTHER_STATUS_COLOR = "#6f8a7f";

function statusColor(key: string) {
  return STATUS_COLORS[key] ?? OTHER_STATUS_COLOR;
}

/** Đoạn hẹp hơn mức này không đủ chỗ in phần trăm; số vẫn có ở bảng và tooltip. */
const MIN_LABEL_SHARE = 0.12;

export function CollectionBreakdownPanel({
  month,
  tasks,
  rows,
  onOpenDetail,
}: {
  month: string;
  tasks: Task[];
  rows: ChildCollection[];
  onOpenDetail: (detail: DetailView) => void;
}) {
  const [metric, setMetric] = useState<Metric>("tasks");
  const [selectedName, setSelectedName] = useState("");

  const collections = useMemo(
    () => [
      {
        name: `Cả tháng ${month}`,
        breakdown: calculateCollectionBreakdown(tasks),
      },
      ...rows.map((row) => ({
        name: row.name,
        breakdown: calculateCollectionBreakdown(row.tasks),
      })),
    ],
    [month, rows, tasks],
  );
  // Đổi tháng thì BST con đang chọn không còn tồn tại → quay về cả tháng.
  const selected =
    collections.find((item) => item.name === selectedName) ?? collections[0];

  const legend = useMemo(() => {
    const seen = new Map<string, string>();
    for (const status of collections[0].breakdown.statuses) {
      seen.set(status.key, status.label);
    }
    return Array.from(seen.entries());
  }, [collections]);

  if (!tasks.length) return null;

  const unit = metric === "tasks" ? "task" : "phút";
  const valueOf = (group: Pick<CollectionGroup, "tasks" | "minutes">) =>
    metric === "tasks" ? group.tasks.length : group.minutes;
  const describe = (
    group: Pick<CollectionGroup, "tasks" | "minutes">,
    breakdown: CollectionBreakdown,
  ) =>
    `${formatNumber(valueOf(group))} ${unit} · ${formatPercent(
      valueOf(group),
      valueOf(breakdown.all),
    )} của BST`;
  const open = (name: string, label: string, detailTasks: Task[]) =>
    onOpenDetail({
      title: `${name} · ${label}`,
      subtitle: `${formatNumber(detailTasks.length)} task · BST tháng ${month}, đã loại Pending / Cancel`,
      tasks: detailTasks,
    });

  return (
    <section className="bstBreakdown" aria-label="Phân rã trạng thái và công đoạn">
      <div className="bstBreakdownHeader">
        <div>
          <span className="chartKicker">PHẦN CHƯA DONE ĐANG Ở ĐÂU</span>
          <h4>Theo trạng thái &amp; công đoạn</h4>
        </div>
        <div className="bstMetricToggle" role="group" aria-label="Đơn vị tính">
          {(["tasks", "minutes"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={metric === value}
              onClick={() => setMetric(value)}
            >
              {value === "tasks" ? "Số task" : "Số phút"}
            </button>
          ))}
        </div>
      </div>

      <div className="bstLegend">
        <span><i style={{ background: DONE_COLOR }} />Done</span>
        {legend.map(([key, label]) => (
          <span key={key}><i style={{ background: statusColor(key) }} />{label}</span>
        ))}
      </div>

      <div className="bstBreakdownBody">
        <div className="bstRows">
          {collections.map(({ name, breakdown }) => {
            const total = valueOf(breakdown.all);
            const segments = [
              { ...breakdown.done, color: DONE_COLOR },
              ...breakdown.statuses.map((status) => ({
                ...status,
                color: statusColor(status.key),
              })),
            ].filter((segment) => valueOf(segment) > 0);
            return (
              <div
                key={name}
                className={`bstRow ${name === selected.name ? "active" : ""}`}
              >
                <button
                  type="button"
                  className="bstRowSelect"
                  aria-pressed={name === selected.name}
                  onClick={() => setSelectedName(name)}
                >
                  <strong>{name}</strong>
                  <span>
                    {formatPercent(valueOf(breakdown.done), total)} Done
                    <small>
                      {formatNumber(valueOf(breakdown.done))} / {formatNumber(total)} {unit}
                    </small>
                  </span>
                </button>
                <div className="bstBar">
                  {segments.map((segment) => (
                    <button
                      key={segment.key}
                      type="button"
                      style={{
                        flexGrow: valueOf(segment),
                        backgroundColor: segment.color,
                      }}
                      title={`${segment.label}: ${describe(segment, breakdown)}`}
                      aria-label={`${name} · ${segment.label}: ${describe(segment, breakdown)}`}
                      onClick={() => open(name, segment.label, segment.tasks)}
                    >
                      {valueOf(segment) / total >= MIN_LABEL_SHARE &&
                        formatPercent(valueOf(segment), total)}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <BreakdownMatrix
          name={selected.name}
          breakdown={selected.breakdown}
          unit={unit}
          valueOf={valueOf}
          onOpen={(label, detailTasks) => open(selected.name, label, detailTasks)}
        />
      </div>

      <p className="bstFootnote">
        Mọi % trong bảng chia cho tổng {unit} của BST đang chọn, nên Done + các
        trạng thái = 100%. Công đoạn là cột Công đoạn của chính task. Task thuộc nhiều BST được tính ở từng BST con nhưng chỉ một lần ở
        dòng cả tháng.
      </p>
    </section>
  );
}

function BreakdownMatrix({
  name,
  breakdown,
  unit,
  valueOf,
  onOpen,
}: {
  name: string;
  breakdown: CollectionBreakdown;
  unit: string;
  valueOf: (group: Pick<CollectionGroup, "tasks" | "minutes">) => number;
  onOpen: (label: string, tasks: Task[]) => void;
}) {
  const total = valueOf(breakdown.all);
  const peak = Math.max(
    1,
    ...breakdown.stages.flatMap((stage) => stage.cells.map(valueOf)),
  );

  const cellButton = (group: CollectionGroup, label: string) =>
    group.tasks.length ? (
      <button
        type="button"
        aria-label={`${label}: ${formatNumber(valueOf(group))} ${unit}`}
        onClick={() => onOpen(label, group.tasks)}
      >
        <b>{formatNumber(valueOf(group))}</b>
        <small>{formatPercent(valueOf(group), total)}</small>
      </button>
    ) : (
      <span className="bstEmptyCell" aria-label="0">–</span>
    );

  return (
    <div className="bstMatrix">
      <div className="bstMatrixTitle">
        <div>
          <strong>{name}</strong>
          <p>
            <b>{formatPercent(valueOf(breakdown.done), total)}</b> Done ·{" "}
            <b>{formatPercent(valueOf(breakdown.remaining), total)}</b> chưa Done
            {" "}({formatNumber(valueOf(breakdown.remaining))} {unit})
          </p>
        </div>
        <button
          type="button"
          className="bstOpenAll"
          onClick={() => onOpen("Tất cả task", breakdown.all.tasks)}
        >
          Xem {formatNumber(breakdown.all.tasks.length)} task
        </button>
      </div>

      {breakdown.remaining.tasks.length === 0 ? (
        <p className="bstAllDone">BST này đã Done toàn bộ, không còn task mở.</p>
      ) : (
        <div className="bstMatrixScroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Công đoạn</th>
                {breakdown.statuses.map((status) => (
                  <th scope="col" key={status.key}>
                    <i style={{ background: statusColor(status.key) }} />
                    {status.label}
                  </th>
                ))}
                <th scope="col" className="bstSum">Chưa Done</th>
                <th scope="col">Done / tổng công đoạn</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.stages.map((stage) => (
                <tr key={stage.key}>
                  <th scope="row">{stage.label}</th>
                  {stage.cells.map((cell) => (
                    <td
                      key={cell.key}
                      style={{
                        // Một sắc độ theo độ lớn: ô càng sáng càng nhiều việc.
                        backgroundColor: valueOf(cell)
                          ? `rgba(217,255,114,${(0.05 + 0.27 * (valueOf(cell) / peak)).toFixed(3)})`
                          : undefined,
                      }}
                    >
                      {cellButton(cell, `${stage.label} · ${cell.label}`)}
                    </td>
                  ))}
                  <td className="bstSum">
                    {cellButton(stage.remaining, `${stage.label} · Chưa Done`)}
                  </td>
                  <td className="bstStageDone">
                    {formatNumber(
                      valueOf({ tasks: stage.doneTasks, minutes: stage.doneMinutes }),
                    )}
                    {" / "}
                    {formatNumber(valueOf(stage))}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Tổng</th>
                {breakdown.statuses.map((status) => (
                  <td key={status.key}>{cellButton(status, `Mọi công đoạn · ${status.label}`)}</td>
                ))}
                <td className="bstSum">{cellButton(breakdown.remaining, "Tổng chưa Done")}</td>
                <td className="bstStageDone">
                  {formatNumber(valueOf(breakdown.done))} / {formatNumber(total)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
