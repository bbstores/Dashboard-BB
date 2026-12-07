import { addDays, startOfDay } from "@/shared/date/dateUtils";
import { normalize, normalizedKey } from "../../model/taskUtils";
import type { PublicationPost } from "../../model/types";
import { publicationBelongsToPlatform } from "./platforms";

// ─── Bài không đăng ─────────────────────────────────────────────────────────
//
// "Không đăng" = dòng 2.7 có Ngày Đăng đã qua nhưng ô Đã Đăng chưa tích.
// "Đã qua" xét theo ngày lịch: Ngày Đăng phải nằm trước ngày mốc. Bài của
// chính ngày mốc chưa bị tính vì trong ngày vẫn còn có thể đăng.

export type MissedPostPlatformRow = {
  platform: string;
  /** Bài có Ngày Đăng trong kỳ, mọi trạng thái. */
  scheduled: number;
  /** Bài có Ngày Đăng trước ngày mốc: mẫu số của tỷ lệ không đăng. */
  due: number;
  /** Đã tích Đã Đăng, kể cả bài chưa tới ngày mà đã tích. */
  posted: number;
  /** Chưa tới ngày và chưa tích: chưa thể kết luận. */
  upcoming: number;
  missed: PublicationPost[];
};

export type MissedPostSummary = {
  /** Đầu ngày mốc. */
  asOf: Date;
  /** Ngày cuối cùng đã bị xét (hôm trước ngày mốc). */
  lastDueDate: Date;
  scheduled: number;
  due: number;
  posted: number;
  upcoming: number;
  /** Mỗi dòng 2.7 chỉ xuất hiện một lần, dù dòng đó thuộc hai nền tảng. */
  missed: PublicationPost[];
  rows: MissedPostPlatformRow[];
  /** Dòng có Nền Tảng = Không Đăng Social: không có nghĩa vụ đăng nên bị loại. */
  excludedNoSocial: number;
};

/**
 * Mốc xét bài không đăng: ngày của file dữ liệu, không vượt quá hôm nay.
 * File xuất hôm trước thì các ô Đã Đăng tích sau lúc xuất chưa có trong file,
 * nên không được lấy "hôm nay" làm mốc.
 */
export function postingEvaluationDate(
  fileModifiedAt: Date | null | undefined,
  now: Date = new Date(),
) {
  const dataDate =
    fileModifiedAt && fileModifiedAt < now ? fileModifiedAt : now;
  return startOfDay(dataDate);
}

function isNoSocialPost(post: PublicationPost) {
  return normalizedKey(post.platform) === "không đăng social";
}

/**
 * `posts` là tập bài đã qua bộ lọc nghiệp vụ (loại task Pending / Cancel,
 * task Không Đăng Social và giới hạn theo Ngày Đăng). Nền tảng gom theo cùng
 * quy ước với bảng định mức: Shopee gồm cả bài TikTok có tích cột Shopee.
 */
export function calculateMissedPosts(
  posts: PublicationPost[],
  asOf: Date,
): MissedPostSummary {
  const cutoff = startOfDay(asOf);
  const eligible = posts.filter(
    (post) => post.scheduledAt && !isNoSocialPost(post),
  );
  const rowMap = new Map<string, MissedPostPlatformRow>();
  const summary = { scheduled: 0, due: 0, posted: 0, upcoming: 0 };
  const missed: PublicationPost[] = [];

  for (const post of eligible) {
    const isDue = startOfDay(post.scheduledAt!) < cutoff;
    const isMissed = isDue && !post.posted;
    const isUpcoming = !isDue && !post.posted;
    summary.scheduled += 1;
    if (isDue) summary.due += 1;
    if (post.posted) summary.posted += 1;
    if (isUpcoming) summary.upcoming += 1;
    if (isMissed) missed.push(post);

    const baseLabel = normalize(post.platform) || "Chưa xác định";
    const labels =
      publicationBelongsToPlatform(post, "Shopee") &&
      normalizedKey(baseLabel) !== "shopee"
        ? [baseLabel, "Shopee"]
        : [baseLabel];
    for (const label of labels) {
      const row = rowMap.get(label) ?? {
        platform: label,
        scheduled: 0,
        due: 0,
        posted: 0,
        upcoming: 0,
        missed: [],
      };
      row.scheduled += 1;
      if (isDue) row.due += 1;
      if (post.posted) row.posted += 1;
      if (isUpcoming) row.upcoming += 1;
      if (isMissed) row.missed.push(post);
      rowMap.set(label, row);
    }
  }

  return {
    asOf: cutoff,
    lastDueDate: addDays(cutoff, -1),
    ...summary,
    missed,
    rows: Array.from(rowMap.values()).sort(
      (left, right) =>
        right.missed.length - left.missed.length ||
        right.scheduled - left.scheduled ||
        left.platform.localeCompare(right.platform, "vi"),
    ),
    excludedNoSocial: posts.filter(
      (post) => post.scheduledAt && isNoSocialPost(post),
    ).length,
  };
}
