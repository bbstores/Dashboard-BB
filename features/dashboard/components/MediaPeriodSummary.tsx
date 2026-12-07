import { inputDate } from "@/shared/date/dateUtils";
import {
  formatDate,
  formatDateRange,
  formatNumber,
} from "@/shared/formatting/format";
import {
  LONG_BACKLOG_DAYS,
  type PeriodComparison,
  type PeriodSummary,
} from "../analytics/calculatePeriodSummary";
import type { DateWindow, DetailView, Task } from "../model/types";
import { HelpButton } from "./HelpButton";

type Polarity = "higherIsBetter" | "lowerIsBetter" | "neutral";

function shortDate(value: Date) {
  return `${String(value.getDate()).padStart(2, "0")}/${String(value.getMonth() + 1).padStart(2, "0")}`;
}

function windowLabel(window: DateWindow) {
  return window.hasFilter
    ? formatDateRange(window.from, window.to)
    : "Toàn bộ dữ liệu";
}

const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function Delta({
  current,
  previous,
  polarity,
  unit = "",
}: {
  current: number | null;
  previous: number | null | undefined;
  polarity: Polarity;
  unit?: string;
}) {
  if (previous === undefined) return null;
  if (current === null || previous === null) {
    return <em className="summaryDelta flat">Kỳ trước: chưa có mẫu</em>;
  }
  const diff = current - previous;
  const tone =
    diff === 0 || polarity === "neutral"
      ? "flat"
      : (diff > 0) === (polarity === "higherIsBetter")
        ? "good"
        : "bad";
  const arrow = diff > 0 ? "▲" : diff < 0 ? "▼" : "=";
  return (
    <em className={`summaryDelta ${tone}`}>
      {arrow} {decimal.format(Math.abs(diff))}
      {unit} <span>so với kỳ trước ({decimal.format(previous)}{unit ? "%" : ""})</span>
    </em>
  );
}

export function MediaPeriodSummary({
  viewModel,
  taskByCode,
  backlogDate,
  backlogTasks,
  onOpenDetail,
}: {
  viewModel: PeriodComparison;
  taskByCode: Map<string, Task>;
  /** Mốc task tồn độc lập với bộ lọc ngày; hiện kèm để không lẫn với tồn cuối kỳ. */
  backlogDate: string;
  backlogTasks: Task[];
  onOpenDetail: (detail: DetailView) => void;
}) {
  const { current, previous } = viewModel;
  const range = windowLabel(current.window);
  const prev = (pick: (summary: PeriodSummary) => number | null) =>
    previous ? pick(previous) : undefined;
  const scope = `Task có Ngày Bắt Đầu trong ${current.window.hasFilter ? `kỳ ${range}` : "toàn bộ dữ liệu"}, đã loại Pending / Cancel và Archived`;
  const openTasks = (title: string, subtitle: string, tasks: Task[]) =>
    onOpenDetail({ title, subtitle, tasks });
  const handed = current.onTimeHandoffs.length + current.lateHandoffs.length;
  const asOfLabel = formatDate(current.asOf);
  const backlogDateLabel = formatDate(inputDate(backlogDate));

  const attention = [
    {
      key: "overdue",
      count: current.overdueHandoffs.length,
      text: "task bắt đầu trong kỳ đã quá hạn nhưng chưa bàn giao",
      open: () =>
        openTasks(
          "Quá hạn chưa bàn giao",
          `${scope} · đánh giá tại ${asOfLabel}`,
          current.overdueHandoffs,
        ),
    },
    {
      key: "late",
      count: current.lateHandoffs.length,
      text: "task bàn giao trễ hạn",
      open: () =>
        openTasks("Bàn giao trễ hạn", scope, current.lateHandoffs),
    },
    {
      key: "long",
      count: current.longBacklogTasks.length,
      text: `task tồn đã mở quá ${LONG_BACKLOG_DAYS} ngày tại ${asOfLabel}`,
      open: () =>
        openTasks(
          `Task tồn quá ${LONG_BACKLOG_DAYS} ngày`,
          `Tồn cuối ngày ${asOfLabel}, tính từ Ngày Bắt Đầu`,
          current.longBacklogTasks,
        ),
    },
    {
      key: "unassigned",
      count: current.unassignedTasks.length,
      text: "task bắt đầu trong kỳ chưa có assignee",
      open: () =>
        openTasks("Task chưa có assignee", scope, current.unassignedTasks),
    },
  ].filter((item) => item.count > 0);

  return (
    <section className="periodSummary" id="tom-tat">
      <header className="periodSummaryHeader">
        <div>
          <span className="chartKicker">TÓM TẮT KỲ</span>
          <h2>{range}</h2>
          <p>
            Số chính chỉ tính task <b>bắt đầu trong kỳ</b>, đã loại Pending /
            Cancel và Archived. Carry-in được đếm riêng bên dưới.{" "}
            {previous
              ? `Kỳ so sánh: ${windowLabel(previous.window)} (cùng số ngày, liền trước).`
              : "Chọn đủ Từ ngày và Đến ngày để so với kỳ liền trước."}
          </p>
        </div>
        <HelpButton
          help={{
            title: "Tóm tắt kỳ",
            purpose:
              "Sáu con số trả lời nhanh kỳ này ra sao trước khi đọc các biểu đồ chi tiết.",
            objective:
              "Người đọc biết ngay sản lượng, mức đúng hạn, số lần bị trả và lượng tồn, kèm chênh lệch so với kỳ liền trước.",
            calculation:
              "Task bắt đầu trong kỳ: Ngày Bắt Đầu nằm trong bộ lọc, loại Pending / Cancel và Archived. Ấn phẩm Video: công đoạn Edit có Format Type chứa video hoặc xào source. Ấn phẩm Graphic: công đoạn Graphic Design, Format Type không phải video. Bàn giao đúng hạn = task bàn giao lần đầu không quá hạn ÷ task đã bàn giao (đúng hạn + trễ hạn); task quá hạn chưa bàn giao được nêu riêng, không nằm trong mẫu số. Lần trả về: mỗi dòng sheet 2.9 có Thời Điểm trong kỳ là một lần, chỉ tính người trong luồng duyệt (Hiếu, lead, Kinh doanh) và dòng có Nguồn Trả = BOD. Tồn cuối kỳ: task nội bộ đã bắt đầu nhưng chưa kiểm duyệt tính đến cuối ngày cuối kỳ (cùng cách tính với đường Tồn cuối ngày). Kỳ trước là khoảng liền trước có cùng số ngày.",
            example:
              "Lọc 23/11–29/11 thì kỳ trước là 16/11–22/11. Kỳ này 59 video, kỳ trước 50 → ▲ 9.",
            note: "Carry-in (bắt đầu trước kỳ, bàn giao hoặc hoàn thành trong kỳ) chỉ đếm số task, không cộng vào bất kỳ số nào ở trên. Tỷ lệ đúng hạn của kỳ đang chạy có thể còn thay đổi khi các task chưa bàn giao được nộp.",
          }}
        />
      </header>

      <div className="summaryTiles">
        <button
          type="button"
          className="summaryTile interactive"
          onClick={() =>
            openTasks("Task bắt đầu trong kỳ", scope, current.startedTasks)
          }
        >
          <span>Task bắt đầu trong kỳ</span>
          <strong>{formatNumber(current.startedTasks.length)}</strong>
          <Delta
            current={current.startedTasks.length}
            previous={prev((item) => item.startedTasks.length)}
            polarity="neutral"
          />
          <small>Mọi công đoạn</small>
        </button>
        <button
          type="button"
          className="summaryTile interactive"
          onClick={() =>
            openTasks("Ấn phẩm Video", scope, current.videoTasks)
          }
        >
          <span>Ấn phẩm Video</span>
          <strong>{formatNumber(current.videoTasks.length)}</strong>
          <Delta
            current={current.videoTasks.length}
            previous={prev((item) => item.videoTasks.length)}
            polarity="neutral"
          />
          <small>Task Edit video bắt đầu trong kỳ</small>
        </button>
        <button
          type="button"
          className="summaryTile interactive"
          onClick={() =>
            openTasks("Ấn phẩm Graphic", scope, current.graphicTasks)
          }
        >
          <span>Ấn phẩm Graphic</span>
          <strong>{formatNumber(current.graphicTasks.length)}</strong>
          <Delta
            current={current.graphicTasks.length}
            previous={prev((item) => item.graphicTasks.length)}
            polarity="neutral"
          />
          <small>Task Graphic Design bắt đầu trong kỳ</small>
        </button>
        <button
          type="button"
          className="summaryTile interactive"
          onClick={() =>
            openTasks("Task đã bàn giao trong kỳ", scope, [
              ...current.onTimeHandoffs,
              ...current.lateHandoffs,
            ])
          }
        >
          <span>Bàn giao đúng hạn</span>
          <strong>
            {current.handoffOnTimeRate === null
              ? "—"
              : `${decimal.format(current.handoffOnTimeRate)}%`}
          </strong>
          <Delta
            current={current.handoffOnTimeRate}
            previous={prev((item) => item.handoffOnTimeRate)}
            polarity="higherIsBetter"
            unit=" điểm"
          />
          <small>
            {formatNumber(current.onTimeHandoffs.length)} / {formatNumber(handed)}{" "}
            task đã bàn giao · chưa gồm{" "}
            {formatNumber(current.overdueHandoffs.length)} quá hạn chưa bàn giao
          </small>
        </button>
        <button
          type="button"
          className="summaryTile interactive"
          onClick={() =>
            onOpenDetail({
              title: "Lần trả về trong kỳ",
              subtitle:
                "Dòng sheet 2.9 có Thời Điểm trong kỳ, đã loại người ngoài luồng duyệt",
              feedback: current.returns.map((item) => ({
                ...item,
                task: taskByCode.get(item.taskCode),
              })),
            })
          }
        >
          <span>Lần trả về</span>
          <strong>{formatNumber(current.returns.length)}</strong>
          <Delta
            current={current.returns.length}
            previous={prev((item) => item.returns.length)}
            polarity="lowerIsBetter"
          />
          <small>
            Hiếu {current.returnsBySource.hieu} · Lead{" "}
            {current.returnsBySource.lead} · Kinh doanh{" "}
            {current.returnsBySource.business} · BOD{" "}
            {current.returnsBySource.bod}
          </small>
        </button>
        <div className="summaryTile">
          <span>Tồn cuối kỳ · {shortDate(current.asOf)}</span>
          <button
            type="button"
            className="summaryTileValue"
            onClick={() =>
              openTasks(
                "Tồn cuối kỳ",
                `Task nội bộ đã bắt đầu, chưa kiểm duyệt tính đến cuối ngày ${asOfLabel}`,
                current.endBacklogTasks,
              )
            }
          >
            <strong>{formatNumber(current.endBacklogTasks.length)}</strong>
          </button>
          <Delta
            current={current.endBacklogTasks.length}
            previous={prev((item) => item.endBacklogTasks.length)}
            polarity="lowerIsBetter"
          />
          <button
            type="button"
            className="summaryTileLink"
            onClick={() =>
              openTasks(
                "Task tồn tại mốc chọn",
                `Các task tồn bắt đầu trước ${backlogDateLabel}`,
                backlogTasks,
              )
            }
          >
            Tại mốc tồn {backlogDateLabel}:{" "}
            <b>{formatNumber(backlogTasks.length)}</b> task
          </button>
        </div>
      </div>

      <div className="summaryFooter">
        <div className="summaryAttention">
          <b>Cần chú ý</b>
          {attention.length ? (
            <ul>
              {attention.map((item) => (
                <li key={item.key}>
                  <button type="button" onClick={item.open}>
                    <strong>{formatNumber(item.count)}</strong> {item.text}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>Không có task trễ, quá hạn hay tồn lâu trong kỳ này.</p>
          )}
        </div>
        {current.window.hasFilter && (
        <div className="summaryCarry">
          <b>Carry-in · chỉ đếm, không cộng vào số chính</b>
          <p>Task bắt đầu trước kỳ nhưng có mốc rơi vào kỳ này.</p>
          <div>
            <button
              type="button"
              onClick={() =>
                openTasks(
                  "Carry-in bàn giao",
                  "Bắt đầu trước kỳ, Ngày Kiểm Duyệt trong kỳ",
                  current.inspectionCarryTasks,
                )
              }
            >
              <strong>
                {formatNumber(current.inspectionCarryTasks.length)}
              </strong>{" "}
              bàn giao trong kỳ
            </button>
            <button
              type="button"
              onClick={() =>
                openTasks(
                  "Carry-in hoàn thành",
                  "Bắt đầu trước kỳ, Ngày Hoàn Thành trong kỳ",
                  current.completionCarryTasks,
                )
              }
            >
              <strong>
                {formatNumber(current.completionCarryTasks.length)}
              </strong>{" "}
              hoàn thành trong kỳ
            </button>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
