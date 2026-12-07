import { formatNumber } from "@/shared/formatting/format";
import type {
  DashboardData,
  ReportDepartment,
} from "../model/types";

export function DashboardHero({
  data,
  department,
}: {
  data: DashboardData | null;
  department: ReportDepartment;
}) {
  const isMedia = department === "media";

  // Đã có dữ liệu thì nhường chỗ cho số liệu: chỉ giữ tên báo cáo và file nguồn.
  if (data) {
    return (
      <section className="dashboardHero compact">
        <div>
          <p className="eyebrow">
            {isMedia ? "BÁO CÁO VẬN HÀNH MEDIA" : "KINH DOANH · ĐĂNG BÀI"}
          </p>
          <h1>{isMedia ? "Hiệu suất công việc Media" : "Hiệu suất đăng bài"}</h1>
        </div>
        <div className="dataBadge loaded">
          <span>ĐÃ NẠP</span>
          <strong title={data.fileName}>{data.fileName}</strong>
          <small>
            {isMedia
              ? `${formatNumber(data.tasks.length)} task · ${formatNumber(data.feedback.length)} phản hồi`
              : `${formatNumber(data.publications.length)} bài đăng`}
            {" · xử lý trên thiết bị, không tải lên máy chủ"}
          </small>
        </div>
      </section>
    );
  }

  return (
    <section className="dashboardHero">
      <div>
        <p className="eyebrow">
          {isMedia ? "BÁO CÁO VẬN HÀNH MEDIA" : "KINH DOANH · ĐĂNG BÀI"}
        </p>
        <h1>
          {isMedia ? "Hiệu suất công việc," : "Hiệu suất đăng bài,"}
          <br />
          tóm tắt trước, chi tiết sau.
        </h1>
        <p className="heroCopy">
          File được đọc và xử lý ngay trên thiết bị. Không có dữ liệu nhân sự
          nào được tải lên máy chủ hoặc lưu trong mã nguồn.
        </p>
      </div>
      <div className="dataBadge">
        <span>CHỜ FILE</span>
        <strong>BB Store Task Export</strong>
        <small>Hỗ trợ workbook .xlsx có đúng tên sheet Lark Base</small>
      </div>
    </section>
  );
}
