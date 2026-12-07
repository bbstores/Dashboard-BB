// ─── Dashboard Help Content ─────────────────────────────────────────────────

import type { DashboardHelp } from "../model/types";

export function dashboardObjective(title: string) {
  const objectives: Record<string, string> = {
    "Task trong kỳ": "Giúp quản lý biết quy mô công việc thực sự phát sinh hoặc được hoàn tất trong kỳ, tránh bỏ sót task carry-in khi đánh giá khối lượng.",
    "Task thiếu thông tin": "Phát hiện dữ liệu chưa đủ để giao việc, quy trách nhiệm hoặc tính các chỉ số thời gian; từ đó yêu cầu đội ngũ bổ sung trước khi báo cáo.",
    "Task tồn tại mốc chọn": "Theo dõi lượng việc còn treo đến một mốc và ưu tiên xử lý backlog trước khi tiếp tục nhận thêm việc.",
    "Dữ liệu cần lưu ý": "Tách riêng các task Done có thứ tự ngày bất hợp lý để sửa dữ liệu mà không làm sai tổng Task tồn.",
    "Leaderboard thời gian": "So sánh tải công việc dự kiến giữa nhân sự, nhận diện người quá tải hoặc còn năng lực để điều phối lại task.",
    "Tiến độ hoàn thành": "Giúp quản lý biết BST nào có nguy cơ trễ theo cả số đầu việc lẫn khối lượng phút, thay vì chỉ nhìn số task.",
    "Số task thực hiện & số lần trả về": "Đối chiếu sản lượng với mức độ phải sửa lại; người có nhiều task nhưng cũng nhiều lần trả về cần được xem sâu về chất lượng hoặc quy trình giao nhận.",
    "Tình trạng task": "Nhìn nhanh cơ cấu tiến độ để phát hiện task đang dồn ở một trạng thái và điều phối bước xử lý tiếp theo.",
    "Đánh giá bàn giao": "Theo dõi chất lượng đầu ra tại thời điểm bàn giao và xác định nhóm task cần cải thiện tiêu chuẩn bàn giao.",
    "Đánh giá tổng": "Đánh giá chất lượng tổng thể của task sau toàn bộ quy trình, phục vụ nhìn nhận hiệu quả cuối cùng.",
    "Tuân thủ ngày bàn giao": "Đo tỷ lệ người thực hiện bàn giao task trong đúng ngày bắt đầu, đồng thời tách task trễ ngày và quá hạn chưa bàn giao.",
    "Tuân thủ hạn hoàn thành": "Theo dõi task có hoàn thành trước cuối ngày làm việc kế tiếp hay không và nhận diện phần trễ của toàn quy trình.",
    "Trạng thái task tồn": "Cho biết backlog đang mắc ở trạng thái nào để giao đúng người tháo gỡ thay vì chỉ biết tổng số task tồn.",
    "Task theo Type": "Hiểu cơ cấu loại công việc để phân bổ nguồn lực, kỹ năng và định mức phù hợp.",
    "Task theo công đoạn": "Phát hiện công đoạn đang tập trung nhiều đầu việc hoặc có nguy cơ trở thành nút thắt.",
    "Task Outsource": "Kiểm soát khối lượng giao ngoài, mức độ phụ thuộc và phân bổ công việc giữa từng đối tác outsource.",
    "Cycle time theo ngày": "Theo dõi tốc độ hoàn thành đầu-cuối và nhận diện tỷ lệ task có vòng đời dài bất thường.",
    "Aging task đang mở": "Ưu tiên các task đang mở quá lâu trước khi chúng trở thành backlog nghiêm trọng.",
    "Đối chiếu kế hoạch với định mức 1.7": "Đo mức độ thống nhất giữa phút dự kiến đang nhập trên Tasklist và bảng chuẩn tham chiếu, phục vụ chuẩn hóa cách lập kế hoạch — không đánh giá tốc độ làm việc thực tế.",
    "P50 hoàn thành": "Cung cấp mốc thời gian điển hình đáng tin cậy hơn số trung bình khi dữ liệu có một số task kéo dài bất thường.",
    "Task đang mở có ngày bắt đầu": "Đánh giá sức khỏe lượng việc đang chạy và phát hiện xu hướng công việc bị kéo dài.",
    "Độ phủ định mức tham chiếu": "Biết bao nhiêu task có thể tìm được phút chuẩn tham chiếu trước khi sử dụng phần đối chiếu kế hoạch.",
  };
  if (objectives[title]) return objectives[title];
  if (title.includes("Checking")) {
    return "Đo toàn bộ thời gian từ khi task chuyển sang Checking đến khi hoàn thành, giúp nhận diện nút thắt trong quy trình kiểm duyệt.";
  }
  if (title.includes("Format Type")) {
    return "Hiểu sản lượng theo định dạng đầu ra để lập kế hoạch năng lực sản xuất và phân bổ đúng nhóm chuyên môn.";
  }
  if (title.includes("Type")) {
    return "Hiểu cơ cấu loại công việc trong nhóm đang xem để phục vụ phân bổ nguồn lực và so sánh sản lượng.";
  }
  return "Biến dữ liệu task thành một cơ cấu dễ đọc, giúp quản lý phát hiện nhóm chiếm tỷ trọng lớn hoặc bất thường và mở dữ liệu dẫn chứng để kiểm tra.";
}

export function dashboardHelp(title: string): DashboardHelp {
  const exact: Record<string, Omit<DashboardHelp, "title">> = {
    "Task trong kỳ": {
      purpose: "Cho biết tổng khối lượng task thuộc khoảng ngày đang lọc.",
      calculation: "Hợp của task bắt đầu trong kỳ, carry-in bàn giao theo Ngày Kiểm Duyệt và carry-in hoàn thành theo Ngày Hoàn Thành. Một task chạm cả hai mốc trong kỳ chỉ được tính một lần vào tổng. Đây là con số mô tả phạm vi dữ liệu; số chính của báo cáo (tóm tắt kỳ, sản lượng, tỷ lệ đúng hạn) chỉ dùng phần bắt đầu trong kỳ.",
      example: "Có 200 task bắt đầu, 15 task cũ bàn giao và 12 task cũ hoàn thành; 5 task nằm trong cả hai nhóm carry-in → tổng duy nhất là 222 task.",
    },
    "Task thiếu thông tin": {
      purpose: "Phát hiện task chưa đủ dữ liệu để giao việc và theo dõi.",
      calculation: "Chia thành bốn nhóm loại trừ nhau. Task không có Tên Task được ưu tiên xếp vào nhóm Task rỗng và không xuất hiện trong ba nhóm còn lại. Các task có tên mới được phân thành chỉ thiếu Ngày Bắt Đầu, chỉ thiếu Assignee hoặc thiếu cả hai. Tổng lớn bằng tổng của bốn nhóm.",
      example: "100 task rỗng, 200 task chỉ thiếu ngày, 10 task chỉ thiếu assignee và 92 task thiếu cả hai → tổng task chưa phân là 402.",
    },
    "Task tồn tại mốc chọn": {
      purpose: "Cho biết lượng task còn tồn từ trước ngày mốc độc lập.",
      calculation: "Ngày Bắt Đầu phải trước ngày mốc và thỏa một trong hai điều kiện: chưa có Ngày Kiểm Duyệt tại mốc và trạng thái chưa Done; hoặc đã có Ngày Kiểm Duyệt nhưng trạng thái hiện tại vẫn là In Progress. Task bắt đầu đúng ngày mốc và mọi task Done được loại khỏi tổng tồn.",
      example: "Mốc 01/08: task bắt đầu 31/07 chưa kiểm duyệt được tính tồn; task bắt đầu đúng 01/08 không tính tồn tại mốc này.",
      note: "Archived, Pending/Cancel và task có Công đoạn Trainning không tính vào tồn. Task chưa có ngày bắt đầu không nằm trong chỉ số này.",
    },
    "Dữ liệu cần lưu ý": {
      purpose: "Đếm riêng task Done có thứ tự mốc thời gian bất hợp lý.",
      calculation: "Lấy task Done/Kinh Doanh Done có Ngày Bắt Đầu ≤ mốc đang chọn, có Ngày Kiểm Duyệt và Ngày Bắt Đầu sau Ngày Kiểm Duyệt. Công đoạn Trainning/Training được bỏ qua.",
      example: "Task bắt đầu 06/05 nhưng kiểm duyệt 04/05 và trạng thái Done → không tính Task tồn, nhưng tăng metric Dữ liệu cần lưu ý thêm 1.",
      note: "Bấm metric để mở danh sách riêng phục vụ kiểm tra và sửa dữ liệu nguồn.",
    },
    "Leaderboard thời gian": {
      purpose: "Xếp hạng tải công việc dự kiến theo nhân sự.",
      calculation: "Cộng Số phút dự kiến của task vào từng Assignee, đã loại Pending / Cancel. Thanh tách ba đoạn không đếm trùng: task bắt đầu trong kỳ đã làm, task bắt đầu trong kỳ còn To Do, và carry-in bàn giao (bắt đầu trước kỳ, Ngày Kiểm Duyệt trong kỳ). Số bên phải và thứ hạng chỉ tính hai đoạn đầu; phút carry-in ghi riêng dưới dạng “+… carry-in” và không cộng vào. Task nhiều người được cộng nguyên số phút cho từng người.",
      example: "Một người có 2.500 phút task trong kỳ đã làm, 500 phút còn To Do và 1.000 phút carry-in → số bên phải là 3.000 phút, kèm “+1.000 phút carry-in”.",
    },
    "Tiến độ hoàn thành": {
      purpose: "Theo dõi tiến độ từng Bộ Sưu Tập của tháng đã chọn.",
      calculation: "Tính cho cả tháng BST, không theo bộ lọc ngày. Khi chưa chọn, dashboard lấy tháng của ngày cuối kỳ báo cáo (không có thì tháng gần nhất trước đó). Chỉ lấy task có ô BST chứa tháng đã chọn và loại task có trạng thái Pending / Cancel. Done gồm Done, Kinh Doanh Done và Skip có BOD DUYỆT = Duyệt (Skip là bỏ qua bước Checking); Skip có BOD DUYỆT khác Duyệt, kể cả ô trống, là chưa Done. Vòng task = task Done ÷ tổng task hợp lệ; vòng phút = phút dự kiến của task Done ÷ tổng phút dự kiến hợp lệ. Bảng phân rã: phần chưa Done của từng BST được nhóm theo Trạng thái hiện tại × Công đoạn của chính task; mọi % chia cho tổng task (hoặc phút) của BST đang chọn nên Done + các trạng thái = 100%.",
      example: "BST 08.2026 có 100 task, 80 Done → 80%. Nếu 8.000/10.000 phút thuộc task Done → 80% theo phút. BST A 65% Done, 35% chưa Done có thể gồm Edit · To Do 20%, Graphic Design · To Do 10%, Edit · In Progress 5%.",
      note: "Task Pending / Cancel không xuất hiện trong tổng, phần Done, tổng phút, BST con, bảng phân rã hoặc bảng dẫn chứng. Skip vẫn là task thật: đã BOD Duyệt thì nằm trong Done, còn lại hiện thành trạng thái Skip · BOD chưa duyệt. Task thuộc nhiều BST được tính ở từng BST con nhưng chỉ một lần ở dòng cả tháng. Nhấn tên BST để đổi bảng phân rã; nhấn một đoạn trên thanh hoặc một ô trong bảng để mở danh sách task. Nhấn Chưa Done để xem các task còn lại (đã loại Done, Kinh Doanh Done và Skip được BOD Duyệt).",
    },
    "Số task thực hiện & số lần trả về": {
      purpose: "So sánh khối lượng thực hiện và phản hồi theo từng nhân sự.",
      calculation: "Tổng task gồm task bắt đầu trong kỳ, carry-in bàn giao theo Ngày Kiểm Duyệt và carry-in hoàn thành theo Ngày Hoàn Thành. Cột trả về đếm số lần trả (mỗi dòng sheet 2.9 có Thời Điểm trong kỳ là 1 lần). Dòng có Nguồn Trả = BOD là BOD Không Duyệt; các dòng còn lại xếp theo Reject By: Hiếu → Hiếu Trả Về; Thùy An, Boss BB, Thu Trang, Media Planner → Lead Trả Về; Thúy Sang → Kinh Doanh Reject. Reject do nhân sự tự bấm hoặc để trống bị loại. Task nhiều assignee được tính cho từng người.",
      example: "Task của An bị Hiếu trả 1 lần, Boss BB bấm BOD KHÔNG DUYỆT 1 lần rồi sau đó DUYỆT → An có 1 Hiếu Trả Về và 1 BOD Không Duyệt; lần BOD vẫn được giữ dù task đã được duyệt lại.",
    },
    "Tình trạng task": {
      purpose: "Biểu đồ cơ cấu task theo trạng thái hiện tại như In Progress, Checking, Reviewing hoặc Done.",
      calculation: "Mặc định chỉ lấy task bắt đầu trong kỳ. Có thể đổi sang chỉ carry-in bàn giao, chỉ carry-in hoàn thành, hoặc gồm cả carry-in (mỗi task đếm một lần). Tùy chọn Trừ Outsource áp dụng độc lập. Màu cố định theo trạng thái.",
      example: "Trong 200 task của phạm vi chọn có 80 Done → lát Done là 80 task, tương đương 40%.",
    },
    "Đánh giá bàn giao": {
      purpose: "Biểu đồ phân bổ kết quả ở cột Đánh giá bàn giao của các task thuộc phạm vi chọn.",
      calculation: "Nhóm từng task theo giá trị Đánh giá bàn giao; ô rỗng được gom thành Chưa xác định. Phạm vi task và Trừ Outsource được chọn độc lập.",
      example: "Có 60 Đạt trên tổng 100 task → lát Đạt hiển thị 60 và 60%.",
    },
    "Đánh giá tổng": {
      purpose: "Biểu đồ phân bổ kết quả ở cột Đánh giá tổng sau khi task đi qua toàn bộ quy trình.",
      calculation: "Nhóm mỗi task theo Đánh giá tổng; ô rỗng được gom thành Chưa xác định. Phạm vi task và Trừ Outsource được chọn độc lập.",
      example: "Có 75 Tốt trên tổng 120 task → lát Tốt hiển thị 75 và 62,5%.",
    },
    "Tuân thủ ngày bàn giao": {
      purpose: "Đánh giá task có được chuyển sang kiểm duyệt trước hoặc đúng hạn bàn giao hay không.",
      calculation: "Áp dụng từ 15/06/2026. Quay/Chụp có hạn 14:00 ngày thứ hai sau Ngày Bắt Đầu; nếu hạn rơi vào Chủ nhật hoặc ngày nghỉ lễ thì chuyển sang ngày làm việc kế tiếp. Công đoạn khác giữ hạn cuối Ngày Bắt Đầu. Mốc bàn giao là Ngày Bàn Giao Lần Đầu; task chưa có mốc này (trước 22/09/2026) dùng Ngày Kiểm Duyệt. Mẫu số là task đã tới hạn bàn giao: đúng hạn + trễ hạn + quá hạn chưa bàn giao; tử số là task bàn giao không vượt quá hạn. Task chưa tới hạn tại mốc đánh giá không nằm trong mẫu số. Mốc đánh giá là cuối kỳ, không vượt quá thời điểm của dữ liệu. Mặc định chỉ tính task bắt đầu trong kỳ, carry-in không nằm trong tỷ lệ.",
      example: "Task Chụp bắt đầu 01/03 có hạn bàn giao 14:00 ngày 03/03. Bàn giao lần đầu lúc 14:00 là đúng hạn; 14:01 là trễ hạn. Bị trả về rồi nộp lại sau hạn vẫn giữ kết quả đúng hạn.",
      note: "Task chưa bàn giao không nằm trong mẫu số tỷ lệ đúng/trễ nhưng sẽ được phân loại quá hạn ngay khi mốc đánh giá vượt quá hạn bàn giao. Task Pending/Cancel và Archived không được tính.",
    },
    "Tuân thủ hạn hoàn thành": {
      purpose: "Đánh giá toàn bộ task có hoàn thành trước hạn quy trình hay không.",
      calculation: "Quay/Chụp có hạn hoàn thành lúc 14:00 ngày thứ ba sau Ngày Bắt Đầu; nếu hạn rơi vào Chủ nhật hoặc ngày nghỉ lễ thì chuyển sang ngày làm việc kế tiếp. Công đoạn khác giữ hạn cuối ngày làm việc kế tiếp sau Ngày Bắt Đầu. Done/Kinh Doanh Done được so với Ngày Hoàn Thành. Mặc định chỉ tính task bắt đầu trong kỳ.",
      example: "Task Quay bắt đầu 01/03 có hạn bàn giao 14:00 ngày 03/03 và hạn hoàn thành 14:00 ngày 04/03.",
      note: "Kết quả toàn quy trình còn chịu ảnh hưởng của người kiểm duyệt; không dùng riêng để quy trách nhiệm cho người thực hiện.",
    },
    "Trạng thái task tồn": {
      purpose: "Cơ cấu các task tồn tại mốc theo trạng thái hiện tại.",
      calculation: "Lấy task có Ngày Bắt Đầu trước ngày mốc và chưa có Ngày Kiểm Duyệt tại thời điểm đó; hoặc đã kiểm duyệt nhưng trạng thái hiện tại vẫn In Progress. Task bắt đầu đúng ngày mốc bị loại. Sau đó nhóm theo trạng thái hiện tại.",
      example: "Có 40 task tồn theo điều kiện kiểm duyệt, trong đó 18 In Progress → lát In Progress là 18 và 45%.",
      note: "Không tính task có Outsource, công đoạn Trainning, trạng thái Pending/Cancel hoặc Archived. Trạng thái Done hiện tại không xóa ngược một task khỏi tồn lịch sử nếu Ngày Kiểm Duyệt nằm sau mốc đang xét. Done có Ngày Bắt Đầu sau Ngày Kiểm Duyệt được đếm ở metric Dữ liệu cần lưu ý riêng.",
    },
    "Task theo Type": {
      purpose: "Biểu đồ số lượng task được phân loại theo cột Type.",
      calculation: "Lấy task theo phạm vi chọn (mặc định bắt đầu trong kỳ) rồi nhóm theo Type; một task được tính một lần. Type rỗng được gom vào Chưa xác định.",
      example: "Type Social có 45 trong tổng 150 task → cột Social là 45 task.",
    },
    "Task theo công đoạn": {
      purpose: "Biểu đồ cơ cấu task theo công đoạn sản xuất hoặc xử lý.",
      calculation: "Lấy task theo phạm vi chọn (mặc định bắt đầu trong kỳ), có thể trừ outsource, rồi nhóm theo cột Công đoạn.",
      example: "Graphic Design có 80 trên 200 task → lát này là 80 và 40%.",
    },
    "Task Outsource": {
      purpose: "Cho biết bao nhiêu task được giao ra ngoài và giao cho ai.",
      calculation: "Lấy task có ô Outsource không rỗng; mỗi lát là một tên outsource. Giá trị chung 'Outsource' được xếp vào Chưa xác định người outsource.",
      example: "A có 12 task, B có 8 task → tổng 20, hai lát lần lượt 60% và 40%.",
    },
    "Cycle time theo ngày": {
      purpose: "Đo số ngày lịch từ Ngày Bắt Đầu đến Ngày Hoàn Thành.",
      calculation: "Chỉ lấy task có Ngày Hoàn Thành trong bộ lọc và có đủ hai ngày (gồm cả task bắt đầu trước kỳ); xếp vào năm khoảng ngày theo thứ tự tăng dần, nhóm trống vẫn hiện số 0.",
      example: "Bắt đầu 01/08, hoàn thành 04/08 → cycle time 3 ngày.",
    },
    "Aging task đang mở": {
      purpose: "Nhận diện task mở lâu tính đến Mốc task tồn đang chọn.",
      calculation: "Dùng đúng tập task tồn trước ngày mốc: chưa kiểm duyệt tại mốc hoặc đã kiểm duyệt nhưng hiện vẫn In Progress. Aging = Mốc task tồn − Ngày Bắt Đầu. Các nhóm xếp theo thứ tự tăng dần, nhóm trống vẫn hiện số 0.",
      example: "Chọn mốc 11/08, task bắt đầu 01/08 và đến hết 10/08 chưa kiểm duyệt → Aging 10 ngày.",
      note: "Không tính Outsource, Trainning, Pending/Cancel và Archived. Đây là tuổi task theo các mốc ngày trong file, không phải thời gian thực tế nhân sự thao tác.",
    },
    "Đối chiếu kế hoạch với định mức 1.7": {
      purpose: "Đối chiếu Số phút dự kiến được nhập trên Tasklist với số phút chuẩn tham chiếu trong bảng 1.7.",
      calculation: "Map Format Type + Công đoạn sang định mức rồi phân loại phút dự kiến bằng, thấp hoặc cao hơn phút chuẩn. Đây không phải thời gian làm việc thực tế.",
      example: "Chuẩn tham chiếu 60 phút, Tasklist nhập dự kiến 75 phút → kế hoạch đang cao hơn chuẩn 15 phút; không có nghĩa nhân sự thực tế làm chậm 15 phút.",
      note: "Không dùng biểu đồ này để kết luận nhân sự đạt hay không đạt định mức. Muốn đánh giá năng suất cần có timestamp bắt đầu làm thực tế, kết thúc thực tế và thời gian tạm dừng.",
    },
  };
  if (exact[title]) return { title, ...exact[title] };

  if (title.includes("Checking")) {
    return {
      title,
      purpose: "Đo thời gian xử lý ở bước kiểm duyệt trong giờ làm việc.",
      calculation: "Tính thời gian từ Ngày Kiểm Duyệt đến Ngày Hoàn Thành, chỉ trong Thứ 2–Thứ 7, 08:30–12:00 và 13:00–17:30, loại ngày nghỉ lễ Việt Nam đã cấu hình. P50 là trung vị; P90 là mốc 90% task không vượt quá.",
      example: "Checking 17:00, Done 09:30 hôm sau → tính 30 phút chiều + 60 phút sáng = 90 phút.",
      note: "Luồng hiện tại chỉ sử dụng hai mốc Checking và Done.",
    };
  }
  if (title === "P50 hoàn thành") {
    return {
      title,
      purpose: "Cho biết một task điển hình mất bao lâu để hoàn thành.",
      calculation: "Trung vị số ngày lịch từ Ngày Bắt Đầu đến Ngày Hoàn Thành của cohort hoàn thành trong kỳ.",
      example: "5 task có cycle time 1, 2, 3, 7, 10 ngày → P50 = 3 ngày.",
    };
  }
  if (title === "Task đang mở có ngày bắt đầu") {
    return {
      title,
      purpose: "Cho biết quy mô và tuổi trung vị của nhóm task đang mở.",
      calculation: "Lấy task chưa ở trạng thái hoàn tất và có Ngày Bắt Đầu; số lớn là lượng task, ghi chú P50 là aging trung vị.",
      example: "Aging 1, 3, 5 task → P50 = 3 ngày.",
    };
  }
  if (title === "Độ phủ định mức tham chiếu") {
    return {
      title,
      purpose: "Đánh giá tỷ lệ task map được với bảng định mức 1.7.",
      calculation: "Số task tìm được định mức theo Format Type + Công đoạn ÷ tổng task cần kiểm tra. Chỉ xét task bắt đầu trong kỳ.",
      example: "Map được 80 trên 100 task → coverage 80%.",
    };
  }
  if (title.includes("Format Type") || title.includes("Type")) {
    return {
      title,
      purpose: "Phân bổ số task theo nhóm dữ liệu được ghi trên card.",
      calculation: "Mỗi task phù hợp phạm vi lọc được đếm một lần vào giá trị trường tương ứng; biểu đồ hiển thị cả số lượng và tỷ lệ trên tổng.",
      example: "Video 30 trên tổng 100 task → lát Video hiển thị 30 và 30%.",
    };
  }
  return {
    title,
    purpose: "Giải thích cách hình thành số liệu của biểu đồ này.",
    calculation: "Lấy các task theo bộ lọc ngày và phạm vi đã chọn, sau đó nhóm theo trường thể hiện trên từng lát/cột. Tùy chọn Trừ Outsource được áp dụng độc lập.",
    example: "Có 100 task phù hợp, nhóm A có 25 task → nhóm A hiển thị 25 và 25%.",
  };
}
