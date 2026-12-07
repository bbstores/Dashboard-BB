import type { MissedPostPlatformRow, MissedPostSummary } from "../../analytics/calculatePublicationStats";
import { HelpButton } from "../../components/HelpButton";
import { formatDate, formatNumber, formatPercent } from "@/shared/formatting/format";
import { dateKey } from "@/shared/date/dateUtils";

/**
 * Bài không đăng theo nền tảng: Ngày Đăng đã qua nhưng ô Đã Đăng chưa tích.
 * Mỗi dòng là một nền tảng, chiều dài thanh là số bài có lịch trong kỳ.
 */
export function MissedPostsChart({
  summary,
  defaultLastDueDate,
  isDefaultDate,
  onLastDueDateChange,
  onSelect,
}: {
  summary: MissedPostSummary;
  /** Ngày cuối bị xét theo mặc định (hôm trước ngày của file dữ liệu). */
  defaultLastDueDate: Date;
  isDefaultDate: boolean;
  /** Chuỗi YYYY-MM-DD; chuỗi rỗng nghĩa là quay về mặc định. */
  onLastDueDateChange: (value: string) => void;
  /** `platform` bỏ trống nghĩa là mở toàn bộ bài không đăng của kỳ. */
  onSelect: (row?: MissedPostPlatformRow) => void;
}) {
  const peak = Math.max(1, ...summary.rows.map((row) => row.scheduled));
  const lastDue = formatDate(summary.lastDueDate);
  const width = (value: number) => `${(value / peak) * 100}%`;

  return (
    <article className="postingMissedPanel">
      <div className="postingSubchartTitle">
        <div>
          <span className="chartKicker">
            BÀI CÓ NGÀY ĐĂNG TRONG KỲ · XÉT ĐẾN HẾT {lastDue}
          </span>
          <h3>Bài không đăng theo nền tảng</h3>
          <p className="postingChartNote">
            Không đăng = Ngày Đăng đã qua nhưng ô Đã Đăng chưa tích. Bài
            của ngày {formatDate(summary.asOf)} trở đi chưa bị tính vì còn
            có thể đăng.
          </p>
        </div>
        <HelpButton
          help={{
            title: "Bài không đăng theo nền tảng",
            purpose:
              "Chỉ ra kênh nào có bài đã lên lịch nhưng tới ngày vẫn chưa được đánh dấu đã đăng.",
            objective:
              "Người phụ trách kênh biết ngay còn bao nhiêu bài bị bỏ lỡ và mở được danh sách từng bài để xử lý.",
            calculation:
              "Lấy các dòng 2.7 Đăng Bài có Ngày Đăng trong kỳ đang lọc, sau khi loại dòng liên kết với task Pending / Cancel, task có Nền Tảng = Không Đăng Social và dòng có Nền Tảng = Không Đăng Social. Một bài là Không đăng khi Ngày Đăng nằm trước ngày mốc và cột Đã Đăng khác 1. Ngày mốc mặc định là ngày của file dữ liệu (thời điểm sửa đổi của file Excel, không vượt quá hôm nay) — đây là proxy cho thời điểm xuất dữ liệu; có thể chỉnh tay ở ô Xét đến hết ngày. Tỷ lệ không đăng = số bài không đăng ÷ số bài đã qua ngày. Bài chưa tới ngày và chưa tích được tách riêng, không nằm trong tử số lẫn mẫu số. Nền tảng gom giống bảng định mức: Shopee gồm bài có Nền Tảng = Shopee và bài TikTok có tích cột Shopee.",
            example:
              "Facebook BBStore có 84 bài trong kỳ, cả 84 đã qua ngày, 82 đã tích Đã Đăng → 2 bài không đăng, tỷ lệ 2,4%.",
            note:
              "Bài TikTok tích cột Shopee nằm ở cả dòng TikTok và dòng Shopee, nên cộng các dòng có thể lớn hơn tổng ở trên; tổng ở trên đếm mỗi dòng 2.7 một lần. Bài đã đăng thật nhưng quên tích vẫn hiện là Không đăng — chỉ số này đo theo ô Đã Đăng. Nếu file được sao chép hoặc lưu lại sau khi xuất, ngày mốc có thể muộn hơn thời điểm xuất thật.",
          }}
        />
      </div>

      <div className="postingMissedAsOf">
        <label>
          Xét đến hết ngày
          <input
            type="date"
            value={dateKey(summary.lastDueDate)}
            onChange={(event) => onLastDueDateChange(event.target.value)}
          />
        </label>
        <p>
          {isDefaultDate ? (
            <>
              Mặc định là hôm trước ngày của file dữ liệu (proxy cho lúc
              xuất file). Nếu file được xuất sớm hơn ngày này, hãy lùi mốc
              về hôm trước ngày xuất để không đếm oan bài chưa kịp tích.
            </>
          ) : (
            <>
              Đang dùng mốc tự chọn.{" "}
              <button type="button" onClick={() => onLastDueDateChange("")}>
                Về mặc định ({formatDate(defaultLastDueDate)})
              </button>
            </>
          )}
        </p>
      </div>

      <div className="postingMissedHeadline">
        <button
          type="button"
          className={`postingMissedTotal ${summary.missed.length ? "hasMissed" : ""}`}
          disabled={!summary.missed.length}
          aria-label={`Bài không đăng trong kỳ: ${formatNumber(summary.missed.length)} bài`}
          onClick={() => onSelect()}
        >
          <strong>{formatNumber(summary.missed.length)}</strong>
          <span>
            bài không đăng
            <small>
              {formatPercent(summary.missed.length, summary.due)} của{" "}
              {formatNumber(summary.due)} bài đã qua ngày
            </small>
          </span>
        </button>
        <div className="postingLegend">
          <span><i className="missedPosted" />Đã tích Đã Đăng · {formatNumber(summary.posted)}</span>
          <span><i className="missedMissed" />Không đăng · {formatNumber(summary.missed.length)}</span>
          <span><i className="missedUpcoming" />Chưa tới ngày · {formatNumber(summary.upcoming)}</span>
        </div>
      </div>

      {summary.rows.length ? (
        <div className="postingMissedRows">
          <div className="postingMissedRow header" aria-hidden="true">
            <span>Nền tảng</span>
            <span>Bài có lịch trong kỳ</span>
            <span>Không đăng</span>
            <span>Trên bài đã qua ngày</span>
          </div>
          {summary.rows.map((row) => {
            const missed = row.missed.length;
            const content = (
              <>
                <span className="postingMissedPlatform" title={row.platform}>
                  {row.platform}
                </span>
                <span className="postingMissedBar">
                  <i
                    className="missedPosted"
                    style={{ width: width(row.posted) }}
                  />
                  <i
                    className="missedMissed"
                    style={{ width: width(missed) }}
                  />
                  <i
                    className="missedUpcoming"
                    style={{ width: width(row.upcoming) }}
                  />
                  <em>{formatNumber(row.scheduled)}</em>
                </span>
                <strong className={missed ? "hasMissed" : ""}>
                  {formatNumber(missed)}
                </strong>
                <small>
                  {row.due
                    ? `${formatPercent(missed, row.due)} của ${formatNumber(row.due)} bài`
                    : "Chưa có bài nào tới ngày"}
                </small>
              </>
            );
            return missed ? (
              <button
                type="button"
                className="postingMissedRow interactive"
                key={row.platform}
                aria-label={`Không đăng · ${row.platform}: ${formatNumber(missed)} bài`}
                onClick={() => onSelect(row)}
              >
                {content}
              </button>
            ) : (
              <div className="postingMissedRow" key={row.platform}>
                {content}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="emptyText">Không có bài đăng nào trong kỳ đang lọc.</p>
      )}
      <p className="postingChartNote">
        Bài TikTok có tích cột Shopee được tính ở cả dòng TikTok và dòng
        Shopee (giống bảng định mức bên dưới), nên cộng các dòng có thể lớn
        hơn tổng
        {summary.excludedNoSocial
          ? `; đã loại ${formatNumber(summary.excludedNoSocial)} dòng có Nền Tảng = Không Đăng Social.`
          : "."}
      </p>
    </article>
  );
}
