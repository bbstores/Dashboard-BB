import { inputDate } from "@/shared/date/dateUtils";
import {
  formatDate,
  formatDateRange,
  formatNumber,
} from "@/shared/formatting/format";
import type { DashboardStats } from "../analytics/calculateDashboardStats";
import { dashboardHelp } from "../help/helpContent";
import type { DateWindow, DetailView, Task } from "../model/types";
import { KpiCard } from "./KpiCard";

type DashboardKpisViewModel = Pick<
  DashboardStats,
  | "selectedTasks"
  | "startedInWindow"
  | "inspectionCarryIntoWindow"
  | "completionCarryIntoWindow"
  | "missingEither"
  | "missingStartOnly"
  | "missingAssigneeOnly"
  | "missingBoth"
  | "untitledTaskCount"
  | "backlogTasks"
  | "backlogAttentionTasks"
  | "backlogTotal"
>;

export type DashboardKpisProps = {
  viewModel: DashboardKpisViewModel;
  allTasks: Task[];
  backlogDate: string;
  /** Bộ lọc ngày đang áp dụng, để ghi phạm vi lên thẻ Task trong kỳ. */
  dateWindow?: DateWindow;
  onOpenDetail: (detail: DetailView) => void;
};

export function DashboardKpis({
  viewModel,
  allTasks,
  backlogDate,
  dateWindow,
  onOpenDetail,
}: DashboardKpisProps) {
  const backlogDateLabel = formatDate(inputDate(backlogDate));
  const periodLabel = dateWindow?.hasFilter
    ? formatDateRange(dateWindow.from, dateWindow.to)
    : "";
  return (
    <section className="kpiGrid" id="du-lieu">
      <header className="kpiGridHeader">
        <span className="chartKicker">PHẠM VI &amp; CHẤT LƯỢNG DỮ LIỆU</span>
        <p>
          Bốn con số này mô tả dữ liệu nguồn, không phải kết quả của kỳ. Mỗi
          thẻ ghi rõ phạm vi vì chúng không cùng một mốc.
        </p>
      </header>
      <KpiCard
        label="Task trong kỳ"
        scope={periodLabel ? `Trong kỳ ${periodLabel} · gồm carry-in` : "Toàn bộ dữ liệu"}
        value={formatNumber(viewModel.selectedTasks.length)}
        help={dashboardHelp("Task trong kỳ")}
        variant="dark"
        onClick={() =>
          onOpenDetail({
            title: "Task trong kỳ",
            subtitle:
              "Task bắt đầu trong kỳ cộng carry-in bàn giao và carry-in hoàn thành, mỗi task đếm một lần",
            tasks: viewModel.selectedTasks,
          })
        }
      >
        <b>{formatNumber(viewModel.startedInWindow.length)}</b> bắt đầu trong
        kỳ{" · "}
        <b>{formatNumber(viewModel.inspectionCarryIntoWindow.length)}</b>{" "}
        carry-in bàn giao{" · "}
        <b>{formatNumber(viewModel.completionCarryIntoWindow.length)}</b>{" "}
        carry-in hoàn thành
        <br />
        <em>
          Một task chạm cả hai mốc carry-in chỉ đếm một lần. Số chính của báo
          cáo chỉ dùng phần bắt đầu trong kỳ.
        </em>
      </KpiCard>

      <KpiCard
        label="Task chưa phân / thiếu thông tin"
        scope="Toàn bộ file · không theo bộ lọc ngày"
        value={formatNumber(viewModel.missingEither)}
        help={dashboardHelp("Task thiếu thông tin")}
        onClick={() =>
          onOpenDetail({
            title: "Task chưa phân / thiếu thông tin",
            subtitle:
              "Bốn nhóm loại trừ nhau: task rỗng, chỉ thiếu ngày, chỉ thiếu assignee hoặc thiếu cả hai",
            tasks: allTasks.filter(
              (task) =>
                !task.title.trim() ||
                !task.startDate ||
                !task.assignee,
            ),
          })
        }
      >
        <span className="missingKpiBreakdown">
          <span>
            <b>{viewModel.missingStartOnly}</b> chỉ thiếu ngày
          </span>
          <span>
            <b>{viewModel.missingAssigneeOnly}</b> chỉ thiếu assignee
          </span>
          <span>
            <b>{viewModel.missingBoth}</b> thiếu cả hai
          </span>
          <span>
            <b>{formatNumber(viewModel.untitledTaskCount)}</b> task rỗng
          </span>
        </span>
      </KpiCard>

      <KpiCard
        label="Task tồn tại mốc chọn"
        scope={`Tại mốc tồn ${backlogDateLabel} · không theo bộ lọc ngày`}
        value={formatNumber(viewModel.backlogTotal)}
        help={dashboardHelp("Task tồn tại mốc chọn")}
        variant="lime"
        onClick={() =>
          onOpenDetail({
            title: "Task tồn tại mốc chọn",
            subtitle: `Các task tồn bắt đầu trước ${formatDate(inputDate(backlogDate))}`,
            tasks: viewModel.backlogTasks,
          })
        }
      >
        Chưa kiểm duyệt tại mốc, hoặc đã kiểm duyệt nhưng vẫn In Progress
      </KpiCard>

      <KpiCard
        label="Dữ liệu cần lưu ý"
        scope={`Bắt đầu đến ${backlogDateLabel} · không theo bộ lọc ngày`}
        value={formatNumber(viewModel.backlogAttentionTasks.length)}
        help={dashboardHelp("Dữ liệu cần lưu ý")}
        variant="warning"
        onClick={() =>
          onOpenDetail({
            title: "Dữ liệu cần lưu ý",
            subtitle: `Task Done có Ngày Bắt Đầu sau Ngày Kiểm Duyệt tính đến ${formatDate(inputDate(backlogDate))}`,
            tasks: viewModel.backlogAttentionTasks,
          })
        }
      >
        Done có Ngày Bắt Đầu sau Ngày Kiểm Duyệt
      </KpiCard>
    </section>
  );
}
