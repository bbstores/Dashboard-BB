import {
  formatDate,
  formatHours,
  formatMinutes,
  formatWorkDays,
} from "@/shared/formatting/format";
import type { DashboardStats } from "../analytics/calculateDashboardStats";
import type { calculateDailyTaskChart } from "../analytics/calculateDailyTaskChart";
import { DailyTaskChart } from "../components/DailyTaskChart";
import { AssigneeStageMix } from "../components/AssigneeStageMix";
import { HorizontalBars } from "../components/HorizontalBars";
import { SectionHeader } from "../components/SectionHeader";
import { StaffColumns } from "../components/StaffColumns";
import {
  assigneeNames,
  feedbackReturnSource,
} from "../model/taskUtils";
import type {
  DetailView,
  LeaderboardUnit,
} from "../model/types";

type PeopleViewModel = {
  leaderboard: DashboardStats["leaderboard"];
  staffRows: DashboardStats["staffRows"];
  selectedFeedback: DashboardStats["selectedFeedback"];
  taskByCode: DashboardStats["taskByCode"];
  dailyTaskChart: ReturnType<typeof calculateDailyTaskChart>;
  assigneeStageProfiles: DashboardStats["assigneeStageProfiles"];
};

export type PeopleSectionProps = {
  viewModel: PeopleViewModel;
  leaderboardUnit: LeaderboardUnit;
  dailyAssignee: string;
  onLeaderboardUnitChange: (unit: LeaderboardUnit) => void;
  onDailyAssigneeChange: (assignee: string) => void;
  onOpenDetail: (detail: DetailView) => void;
};

export function PeopleSection({
  viewModel,
  leaderboardUnit,
  dailyAssignee,
  onLeaderboardUnitChange,
  onDailyAssigneeChange,
  onOpenDetail,
}: PeopleSectionProps) {
  // Xếp hạng theo phút của task bắt đầu trong kỳ; carry-in chỉ hiện thành một
  // đoạn riêng trên thanh và không được đẩy thứ hạng lên.
  const leaderboardRows = [...viewModel.leaderboard].sort(
    (a, b) => b.value - b.carried - (a.value - a.carried),
  );
  return (
    <>
      <SectionHeader
        id="nhan-su"
        number="02"
        kicker="NHÂN SỰ & KHỐI LƯỢNG"
        title="Thời gian, số task & lần trả về"
        className="peopleHeader"
      />

      <HorizontalBars
        title="Leaderboard thời gian"
        subtitle="PHÚT DỰ KIẾN THEO ASSIGNEE · XẾP THEO TASK BẮT ĐẦU TRONG KỲ"
        rows={leaderboardRows}
        className="groupPeople leaderboardCard"
        format={
          leaderboardUnit === "minutes"
            ? formatMinutes
            : leaderboardUnit === "hours"
              ? formatHours
              : formatWorkDays
        }
        headerAction={
          <label className="unitSelector">
            Đơn vị
            <select
              value={leaderboardUnit}
              onChange={(event) =>
                onLeaderboardUnitChange(
                  event.target.value as LeaderboardUnit,
                )
              }
              aria-label="Đơn vị thời gian leaderboard"
            >
              <option value="minutes">Phút</option>
              <option value="hours">Giờ</option>
              <option value="days">Ngày công (8 giờ)</option>
            </select>
          </label>
        }
        onSelect={(label, metric = "total") => {
          const row = viewModel.leaderboard.find(
            (item) => item.label === label,
          );
          if (!row) return;
          const titleMap = {
            total: "Tổng thời gian (gồm carry-in)",
            started: "Bắt đầu trong kỳ, đã làm",
            carried: "Carry-in bàn giao",
            waiting: "Bắt đầu trong kỳ, còn To Do",
          };
          const taskMap = {
            total: row.tasks,
            started: row.startedTasks,
            carried: row.carriedTasks,
            waiting: row.waitingTasks,
          };
          onOpenDetail({
            title: `${titleMap[metric]} · ${label}`,
            subtitle: "Các task tạo nên thời gian đã chọn",
            tasks: taskMap[metric],
          });
        }}
      />

      <AssigneeStageMix
        profiles={viewModel.assigneeStageProfiles}
        onSelect={(assignee, stage) =>
          onOpenDetail({
            title: `${stage.label} · ${assignee}`,
            subtitle: `${stage.value} task thuộc công đoạn đã chọn`,
            tasks: stage.tasks,
          })
        }
      />

      <DailyTaskChart
        rows={viewModel.dailyTaskChart.rows}
        assignees={viewModel.dailyTaskChart.assignees}
        assignee={dailyAssignee}
        onAssigneeChange={onDailyAssigneeChange}
        onSelect={(type, row) => {
          const titleMap = {
            assigned: "Được giao",
            handedSameDay: "Bàn giao · Task trong ngày",
            handedBacklog: "Bàn giao · Xử lý task tồn",
            backlog: "Tồn cuối ngày",
          };
          const taskMap = {
            assigned: row.assignedTasks,
            handedSameDay: row.handedSameDayTasks,
            handedBacklog: row.handedBacklogTasks,
            backlog: row.backlogTasks,
          };
          onOpenDetail({
            title: titleMap[type],
            subtitle: formatDate(row.date),
            tasks: taskMap[type],
          });
        }}
      />

      <StaffColumns
        rows={viewModel.staffRows}
        className="groupPeople"
        onSelect={(name, metric) => {
          const feedbackSources = {
            feedbackHieu: { source: "hieu", label: "Hiếu Trả Về" },
            feedbackLead: { source: "lead", label: "Lead Trả Về" },
            feedbackBusiness: { source: "business", label: "Kinh Doanh Reject" },
            feedbackBod: { source: "bod", label: "BOD Không Duyệt" },
          } as const;
          if (
            metric === "feedbackHieu" ||
            metric === "feedbackLead" ||
            metric === "feedbackBusiness" ||
            metric === "feedbackBod"
          ) {
            const { source, label: sourceLabel } = feedbackSources[metric];
            onOpenDetail({
              title: `${sourceLabel} · ${name}`,
              subtitle:
                "Dữ liệu từ sheet 2.9 Lịch sử phản hồi Task trong bộ lọc",
              feedback: viewModel.selectedFeedback
                .filter((item) =>
                  feedbackReturnSource(item) === source &&
                  assigneeNames(
                    item.assignee ||
                      viewModel.taskByCode.get(item.taskCode)?.assignee ||
                      "",
                  ).includes(name),
                )
                .map((item) => ({
                  ...item,
                  task: viewModel.taskByCode.get(item.taskCode),
                })),
            });
            return;
          }
          const row = viewModel.staffRows.find(
            (item) => item.name === name,
          );
          if (!row) return;
          const labels = {
            total: "Tổng task",
            started: "Bắt đầu trong kỳ",
            inspectionCarry: "Carry-in bàn giao",
            completionCarry: "Carry-in hoàn thành",
          };
          const taskMap = {
            total: row.totalTasks,
            started: row.startedTasks,
            inspectionCarry: row.inspectionCarryTasks,
            completionCarry: row.completionCarryTasks,
          };
          onOpenDetail({
            title: `${labels[metric]} · ${name}`,
            subtitle: "Các task tạo nên cột đã chọn",
            tasks: taskMap[metric],
          });
        }}
      />
    </>
  );
}
