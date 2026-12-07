import type { DashboardStats } from "../analytics/calculateDashboardStats";
import { CollectionBreakdownPanel } from "../components/CollectionBreakdownPanel";
import { HelpButton } from "../components/HelpButton";
import { ProgressDonut } from "../components/ProgressDonut";
import { SectionHeader } from "../components/SectionHeader";
import { dashboardHelp } from "../help/helpContent";
import type { DetailView } from "../model/types";
import { isCollectionDone } from "../model/taskUtils";

type CollectionViewModel = Pick<
  DashboardStats,
  | "months"
  | "collection"
  | "collectionDone"
  | "collectionTasks"
  | "childCollections"
>;

export type CollectionSectionProps = {
  viewModel: CollectionViewModel;
  collectionMonth: string;
  onCollectionMonthChange: (month: string) => void;
  onOpenDetail: (detail: DetailView) => void;
};

export function CollectionSection({
  viewModel,
  collectionMonth,
  onCollectionMonthChange,
  onOpenDetail,
}: CollectionSectionProps) {
  return (
    <>
      <SectionHeader
        id="san-luong"
        number="03"
        kicker="BỘ SƯU TẬP & SẢN LƯỢNG"
        title="Tiến độ BST, Video & Graphic"
        className="productionHeader"
      />

      <article className="chartCard collectionCard fullWidth groupProduction">
        <div className="chartTitle">
          <div>
            <span className="chartKicker">
              BỘ SƯU TẬP · CẢ THÁNG {collectionMonth || "—"} · KHÔNG THEO BỘ LỌC NGÀY
            </span>
            <h3>Tiến độ hoàn thành</h3>
          </div>
          <div className="chartHeaderTools">
            <select
              value={collectionMonth}
              onChange={(event) =>
                onCollectionMonthChange(event.target.value)
              }
              aria-label="Chọn tháng bộ sưu tập"
            >
              {!collectionMonth && <option value="">Chưa có BST theo tháng</option>}
              {viewModel.months.map((month) => (
                <option key={month} value={month}>
                  {month}
                </option>
              ))}
            </select>
            <HelpButton help={dashboardHelp("Tiến độ hoàn thành")} />
          </div>
        </div>
        {collectionMonth ? (
          <div className="collectionProgressArea">
            <div className="progressGrid">
              <ProgressDonut
                title="THEO SỐ TASK"
                done={viewModel.collection.taskDone}
                total={viewModel.collection.taskTotal}
                unit="task"
                onSelect={(scope) =>
                  onOpenDetail({
                    title:
                      scope === "done"
                        ? `Task Done · ${collectionMonth}`
                        : scope === "remaining"
                          ? `Task chưa Done · ${collectionMonth}`
                          : `Tất cả task · ${collectionMonth}`,
                    subtitle: "Tiến độ Bộ Sưu Tập theo số lượng task",
                    tasks:
                      scope === "done"
                        ? viewModel.collectionDone
                        : scope === "remaining"
                          ? viewModel.collectionTasks.filter(
                              (task) => !isCollectionDone(task),
                            )
                          : viewModel.collectionTasks,
                  })
                }
              />
              <ProgressDonut
                title="THEO TỔNG PHÚT"
                done={viewModel.collection.minuteDone}
                total={viewModel.collection.minuteTotal}
                unit="phút"
                onSelect={(scope) =>
                  onOpenDetail({
                    title:
                      scope === "done"
                        ? `Phút đã Done · ${collectionMonth}`
                        : scope === "remaining"
                          ? `Phút chưa Done · ${collectionMonth}`
                          : `Tổng phút · ${collectionMonth}`,
                    subtitle:
                      "Danh sách task tạo nên tổng số phút dự kiến",
                    tasks:
                      scope === "done"
                        ? viewModel.collectionDone
                        : scope === "remaining"
                          ? viewModel.collectionTasks.filter(
                              (task) => !isCollectionDone(task),
                            )
                          : viewModel.collectionTasks,
                  })
                }
              />
            </div>
            <CollectionBreakdownPanel
              month={collectionMonth}
              tasks={viewModel.collectionTasks}
              rows={viewModel.childCollections}
              onOpenDetail={onOpenDetail}
            />
          </div>
        ) : (
          <div className="selectPrompt">
            <p>
              File chưa có task nào gắn Bộ Sưu Tập theo tháng (tên BST dạng
              MM.YYYY), nên chưa tính được tiến độ.
            </p>
          </div>
        )}
      </article>
    </>
  );
}
