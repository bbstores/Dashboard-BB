import { formatDate } from "@/shared/formatting/format";
import type { DashboardStats } from "../analytics/calculateDashboardStats";
import type { PieMetricSet } from "../analytics/types";
import { HorizontalBars } from "../components/HorizontalBars";
import { CostMetricCard } from "../components/CostMetricCard";
import { PieChart } from "../components/PieChart";
import { ScopeSelect } from "../components/ScopeSelect";
import { SectionHeader } from "../components/SectionHeader";
import {
  evaluateHandoff,
  evaluateOverall,
} from "../model/slaUtils";
import { milestoneColor, statusColor } from "../model/semanticColors";
import {
  matchesGroup,
  outsourceName,
} from "../model/taskUtils";
import type {
  DetailView,
  PieScope,
} from "../model/types";

type OverviewViewModel = {
  reportingDate: Date;
  costs: DashboardStats["costs"];
  metrics: {
    types: PieMetricSet;
    status: PieMetricSet;
    handoff: PieMetricSet;
    overall: PieMetricSet;
    stages: PieMetricSet;
    outsource: PieMetricSet;
  };
};

export type OverviewSectionProps = {
  viewModel: OverviewViewModel;
  scopes: Record<string, PieScope>;
  excludeOutsource: Record<string, boolean>;
  onScopeChange: (key: string, scope: PieScope) => void;
  onExcludeOutsourceChange: (key: string, checked: boolean) => void;
  onOpenDetail: (detail: DetailView) => void;
};

export function OverviewSection({
  viewModel,
  scopes,
  excludeOutsource,
  onScopeChange,
  onExcludeOutsourceChange,
  onOpenDetail,
}: OverviewSectionProps) {
  const { costs, metrics, reportingDate } = viewModel;

  return (
    <>
      <SectionHeader
        id="tong-quan"
        number="01"
        kicker="TỔNG QUAN VẬN HÀNH"
        title="Trạng thái, đúng hạn & phân bổ task"
        className="overviewHeader"
      />

      <div className="triplePie fullWidth groupOverview">
        <PieChart
          title="Tình trạng task"
          data={metrics.status.status}
          colorFor={statusColor}
          compact
          scope={scopes.status}
          onScopeChange={(scope) => onScopeChange("status", scope)}
          excludeOutsource={Boolean(excludeOutsource.status)}
          onExcludeOutsourceChange={(checked) =>
            onExcludeOutsourceChange("status", checked)
          }
          onSelect={(label) =>
            onOpenDetail({
              title: `Tình trạng · ${label}`,
              subtitle: "Task trong bộ lọc có cùng trạng thái",
              tasks: metrics.status.tasks.filter((task) =>
                matchesGroup(task.status, label),
              ),
            })
          }
        />
        <PieChart
          title="Tuân thủ hạn bàn giao"
          data={metrics.handoff.handoff}
          colorFor={milestoneColor}
          compact
          scope={scopes.handoff}
          onScopeChange={(scope) => onScopeChange("handoff", scope)}
          excludeOutsource={Boolean(excludeOutsource.handoff)}
          onExcludeOutsourceChange={(checked) =>
            onExcludeOutsourceChange("handoff", checked)
          }
          onSelect={(label) =>
            onOpenDetail({
              title: `Tuân thủ bàn giao · ${label}`,
              subtitle: `Đánh giá tại mốc ${formatDate(reportingDate)}`,
              tasks: metrics.handoff.tasks.filter(
                (task) =>
                  evaluateHandoff(task, reportingDate).label === label,
              ),
            })
          }
        />
        <PieChart
          title="Tuân thủ hạn hoàn thành"
          data={metrics.overall.overall}
          colorFor={milestoneColor}
          compact
          scope={scopes.overall}
          onScopeChange={(scope) => onScopeChange("overall", scope)}
          excludeOutsource={Boolean(excludeOutsource.overall)}
          onExcludeOutsourceChange={(checked) =>
            onExcludeOutsourceChange("overall", checked)
          }
          onSelect={(label) =>
            onOpenDetail({
              title: `Tuân thủ hoàn thành · ${label}`,
              subtitle: `Hạn theo công đoạn · đánh giá tại ${formatDate(reportingDate)}`,
              tasks: metrics.overall.tasks.filter(
                (task) =>
                  evaluateOverall(task, reportingDate).label === label,
              ),
            })
          }
        />
      </div>

      <HorizontalBars
        title="Task theo Type"
        subtitle="THEO CỘT TYPE"
        rows={metrics.types.types}
        className="groupOverview"
        headerAction={
          <ScopeSelect
            value={scopes.types}
            onChange={(scope) => onScopeChange("types", scope)}
            label="Phạm vi dữ liệu của biểu đồ Task theo Type"
          />
        }
        onSelect={(label) =>
          onOpenDetail({
            title: `Type · ${label}`,
            subtitle: "Task trong phạm vi đang chọn có cùng Type",
            tasks: metrics.types.tasks.filter((task) =>
              matchesGroup(task.type, label),
            ),
          })
        }
      />
      <PieChart
        title="Task theo công đoạn"
        className="groupOverview"
        data={metrics.stages.stages}
        scope={scopes.stages}
        onScopeChange={(scope) => onScopeChange("stages", scope)}
        excludeOutsource={Boolean(excludeOutsource.stages)}
        onExcludeOutsourceChange={(checked) =>
          onExcludeOutsourceChange("stages", checked)
        }
        onSelect={(label) =>
          onOpenDetail({
            title: `Công đoạn · ${label}`,
            subtitle: "Task trong bộ lọc có cùng công đoạn",
            tasks: metrics.stages.tasks.filter((task) =>
              matchesGroup(task.stage, label),
            ),
          })
        }
      />
      <PieChart
        title="Task Outsource"
        className="groupOverview"
        data={metrics.outsource.outsource}
        layout="bars"
        scope={scopes.outsource}
        onScopeChange={(scope) => onScopeChange("outsource", scope)}
        onSelect={(label) =>
          onOpenDetail({
            title: `Outsource · ${label}`,
            subtitle: "Các task có cùng tên trong cột Outsource",
            tasks: metrics.outsource.tasks.filter((task) =>
              matchesGroup(outsourceName(task), label),
            ),
          })
        }
      />
      <CostMetricCard
        costs={costs}
        onClick={() =>
          onOpenDetail({
            title: "Chi phí task trong khoảng lọc",
            subtitle: "Mỗi dòng là một task; các bill liên quan đã được gộp và cộng tổng tiền phân bổ",
            costTaskSummaries: costs.selectedTaskCosts,
          })
        }
      />
    </>
  );
}
