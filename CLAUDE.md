# BB Store Operations Dashboard — hướng dẫn cho Claude

Đọc file này trước khi làm việc. Nó tóm tắt bối cảnh dự án và các quy tắc nghiệp vụ
user đã chốt qua nhiều phiên làm việc (tháng 9–10/2026). Khi quy tắc ở đây mâu thuẫn
với giả định mặc định, **quy tắc ở đây thắng**.

## Làm việc với user

- Trả lời bằng **tiếng Việt**. Commit message viết tiếng Anh theo kiểu conventional
  commits (`feat:`, `refactor:`, `fix:`…), giống lịch sử git.
- User là back-office của BB Store, theo dõi vận hành team Media/Content trên Lark Base.
  Họ rất nhạy với "ảo tưởng số liệu": mọi con số phải nói rõ phạm vi, mốc ngày và
  những gì bị loại.
- Khi dùng proxy (ví dụ thiếu link thì ghép theo Mã sản phẩm), **ghi rõ là proxy**.
- Kết quả link Task Phụ Thuộc gửi qua chat, không cập nhật vào báo cáo Docs trừ khi
  user yêu cầu.
- Ca mơ hồ (tên task lệch, không rõ khâu trước) thì liệt kê ra để user duyệt, không tự đoán.

## Dự án

Next.js 16 + React 19 + TypeScript. Dashboard đọc file Excel export từ Lark Base
**ngay trong trình duyệt** (ExcelJS chạy trong Web Worker). Workbook không được tải lên
server và không được commit (thư mục `/excel/` đã gitignore, chứa dữ liệu nhân sự).
Neon PostgreSQL + Drizzle (`db/`, `drizzle/`) mới là hạ tầng chuẩn bị, chưa nhận dữ liệu.

```bash
npm run dev          # http://localhost:3000, chọn file .xlsx
npm test             # typecheck + build + toàn bộ test
npm run test:unit    # chỉ test đơn vị (node --test + tsx)
npm run lint
npm run check:unused # knip
```

Cấu trúc chính trong `features/dashboard/`:

- `data/excel/` — parse từng sheet (`parseTasks.ts`, `parseFeedback.ts`…), schema ở `workbookSchema.ts`.
- `model/` — kiểu dữ liệu và helper nghiệp vụ: `taskUtils.ts` (`isPendingCancelTask`,
  `feedbackReturnSource`…), `slaUtils.ts` (`handoffAt`…).
- `analytics/` — các hàm `calculate*` thuần, có test trong `tests/`.
- `sections/`, `components/`, `dialogs/` — UI. Mỗi chart có `calculation` mô tả cách tính
  hiển thị cho người dùng; khi đổi logic phải sửa luôn mô tả này.
- Helper ngày dùng chung ở `shared/date/dateUtils.ts`.

Tài liệu nghiệp vụ trong `docs/`:

- `quy-tac-link-task-phu-thuoc.md` — **bản đầy đủ** quy tắc link Task Phụ Thuộc. Đọc trước khi link.
- `quy-trinh-tao-task-bst.md` — quy trình tạo hàng loạt task cho BST mỗi tháng từ 1.7 Định Mức
  (script `scripts/bst-tasks/`). **Đọc trước khi tạo task BST.**
- `data-model.md` — mô hình dữ liệu dự kiến cho Postgres.
- `KIEM_TRA_SAU_*.txt`, `SE_LAM_SAU_*.txt` — việc để dành cho phase sau.

## Các sheet trong workbook

- **2.6 Tasklist** — bảng task chính.
- **2.9 Lịch sử phản hồi Task** — mỗi dòng là một lần trả về (Reject By, Thời Điểm, Nguồn Trả).
- **2.7 Đăng Bài** — bài đăng, nối với task qua `Book Task`.
- **1.7 Định Mức** — định mức phút theo định dạng. Ngoài ra dashboard đọc 1.9 Định Mức Đăng Bài,
  1.10 Ngày Nghỉ, 3.1 Đề xuất chi phí, 2.8 Lịch Quay (tên sheet cũ vẫn nhận, xem `DASHBOARD_SHEET_ALIASES`).
- Bảng cũ **9.2 Định Mức Nhân Sự (cũ)** (trước là 1.7 trùng số) đã lưu trữ; cột "Hiếu Duyệt" ở đó **sai**, không dùng.
- Base đã **đánh số lại ngày 15/12/2026** (2.8 → 3.1, 2.11 → 2.8…): bảng đối chiếu ở `CLAUDE.local.md`.

## Quy tắc nghiệp vụ đã chốt

### Lọc task
- Chỉ loại **Pending / Cancel** và **Archived**.
- **Skip** = task được bỏ qua bước kiểm duyệt của Hiếu, vẫn là task thật: vẫn tính sản
  lượng, vẫn phải nằm trong chuỗi Task Phụ Thuộc. Không được loại Skip.
- Tiến độ BST (chốt 01/12/2026): Skip + `BOD DUYỆT` = "DUYỆT" là **Done**; Skip với giá trị khác (trống,
  KHÔNG DUYỆT, ĐANG SỬA, ĐÃ SỬA…) là chưa Done. Code: `isCollectionDone()`.

### Luồng kiểm duyệt
Media làm → **Trung Hiếu (Producer)** duyệt → cấp lead (**Thùy An, Boss BB, Thu Trang**
— tài khoản "Thu Trang - Content MKT" và "Media Planner", **Thúy Sang - OM SOCIAL** tạm thời)
→ **BOD**.

- `Approval By` = người chuyển Checking → Done **gần nhất** (bị ghi đè mỗi lần Done lại).
  `Ngày Hoàn Thành` cũng bị ghi đè.
- Cột `Producer Pass` (thêm 12/10/2026) là nguồn thứ hai, chưa chính xác 100%.
- Reject từ người ngoài danh sách trên (TRÂMM, Bảo Ngân, Như Tâm, Phương Thuỳ, Hoàng Anh…)
  chủ yếu là thao tác nhầm → loại.
- Lead reject task do Hiếu đã duyệt = "bị trả sau duyệt". Hiếu reject sau lần Done mới nhất
  = "tự mở lại", tính riêng.

### Lần trả về (2.9)
- Đếm theo **số lần trả**, không đếm theo task.
- Nguồn trả (`feedbackReturnSource`): hieu / lead / business / bod / null (loại).
  BOD lấy từ cột **Nguồn Trả** (thêm 27/10/2026, có workflow tự gắn); còn lại xếp theo tên.
- Thùy An và Boss BB vừa là lead vừa bấm cổng BOD → **không tách BOD theo tên được**.
- Số BOD trông lạ → kiểm tra dòng 2.9 có Nguồn Trả trống, hoặc lần BOD trả không sinh dòng 2.9.

### Mốc chấm điểm
- **Đánh Giá Bàn Giao** neo theo **Ngày Bàn Giao Lần Đầu**, trống thì dùng Ngày Kiểm Duyệt
  (`handoffAt()` — chỉ dùng cho phần chấm bàn giao).
- **Đánh Giá Tổng** dùng **Ngày Hoàn Thành** mới nhất.
- Các thống kê khác (chart theo ngày, năng lực media, backlog, thời gian duyệt) vẫn dùng
  Ngày Kiểm Duyệt.
- Ngày Hoàn Thành Lần Đầu chỉ có từ khoảng 22/09/2026, chưa tin được.
- **Tỷ lệ bàn giao đúng hạn** (chốt 07/12/2026) = đúng hạn ÷ task **đã tới hạn** bàn giao
  (đúng hạn + trễ hạn + quá hạn chưa bàn giao). Không chia cho riêng task đã bàn giao: kỳ có
  nhiều task chưa nộp sẽ ra 100%. Task chưa tới hạn không nằm trong mẫu số.
- Mốc chấm quá hạn / tồn = cuối kỳ nhưng **không vượt quá thời điểm của dữ liệu** (giờ sửa đổi
  của file Excel đã nạp, là proxy cho lúc xuất file; thiếu thì hôm nay). Code: `resolveReportingDate()`.

### Carry-in
Task bắt đầu trước kỳ nhưng kiểm duyệt/hoàn thành trong kỳ **không được cộng** vào phút,
sản lượng (Video/Graphic) hay tỷ lệ đúng hạn. Báo cáo carry-in thành khối riêng, chỉ đếm số
task, ghi rõ trong phần phương pháp. Số chính dùng `startedInWindow` / `started`.

### Số phút dự kiến: đúng 1.7, bỏ luật +10 (chốt 19/11/2026)
Số phút lấy **đúng theo 1.7 Định Mức** cho mọi khâu. Giai đoạn hỗ trợ +10 đã qua: user tắt workflow
"TASK | Xóa phút dự kiến khi Sai Số Phút = True" (`wkfQvTLy7iqwiRk9`) trên UI ngày 19/11/2026. Dù tên là
"xoá", đây chính là luồng cộng +10 (chạy sau khi "TASK | Gán cờ Sai Số Phút…" `wkfsd7rsdQOfH0EK` bật cờ True
cho Edit video / Graphic / Content; workflow gắn cờ vẫn bật, chỉ gắn cờ). Task tạo trước 19/11 vẫn giữ +10 cũ,
không sửa ngược. Không còn cần `bst_tasks.py fix-minutes`.
- Luật cũ (30/10–19/11/2026): Edit video, Viết Content, Graphic +10; Edit ảnh, Quay, Chụp không cộng.
- **Viết Caption: luôn 5 phút**, mọi định dạng (user chốt 19/11/2026, thay mức 15 phút chốt 31/10). Đã đưa
  toàn bộ 180 task về 5 và cột `Thời Gian Viết Caption` ở 1.7 Định Mức về 5. Workflow 4.4.1 (20/11) và 4.4.2
  (28/11, bước "06.1 Ảnh POST" và "07.4 Video Sales") đều đã về 5 qua API.
- **Sửa 4.4.1 / 4.4.2 qua `+workflow-update` được**. Từ 28/11/2026 mọi bước tạo task ở cả hai workflow lấy
  Format Type bằng FindRecordAction (tìm dòng 1.7 theo `Tên Định Dạng`, khớp từng ký tự — "Video Tripod " có
  dấu cách cuối), nên PUT không còn làm mất gì. **Không chọn cứng link trên UI nữa**: link chọn cứng đọc qua API
  ra `[]`, PUT sẽ xoá. Trước khi PUT vẫn quét các ô `[]` trong field_values; nếu có thì báo user trước khi ghi.
  Quy trình: sao lưu GET vào `excel/backup/` → PUT → diff với bản cũ.
  Order Lại định dạng **Banner** = nhánh 8 của 4.4.1, chỉ 1 task Graphic 30 phút.
  **Ấn phẩm Event** (28/11/2026), 1.7 có dòng "Video Event" và "Ảnh Event":
  - Video (2.4 "Video Ấn Phẩm Event", 2.5 "Ấn Phẩm Event"; cùng option id): Content 20 → Caption 5 → Quay 30 → Edit 60.
  - Ảnh ("Ảnh Ấn Phẩm Event"): Chụp 30 → Graphic 30.
  - Nhánh 9–10 ở 4.4.1, 10–11 ở 4.4.2; Format Type lấy bằng FindRecordAction.
  - Order Lại Event **không cần mã SP** (khai trương, year end party…): trigger 4.4.1 có nhóm OR thứ hai
    "Đã Khởi Tạo + Định Dạng chứa Event". Workflow D-7 vẫn đòi mã SP → order Event không mã phải khởi tạo tay.

### Nền Tảng (task BST)
Luật đầy đủ ở `docs/quy-trinh-tao-task-bst.md` mục 5a, code ở `platforms_for()` trong script.
- Chỉ ấn phẩm cuối mới gắn Nền Tảng: Edit video, Graphic.
- **Cửa hàng (31 LVS, 25 NT…) = Không Đăng Social**, vì cửa hàng không phải kênh social.
- **Gracy**: TikTok nào cũng là Tiktok BB Store; Facebook là Facebook BBStore + Facebook Gracy.
- Ngày Đăng Dự Kiến chỉ ghi cho task có Nền Tảng. Gắn xong, workflow tự sinh bài ở 2.7
  (mỗi nền tảng một bài), nên phải được user đồng ý trước khi ghi.

### Task Phụ Thuộc là nguyên nhân gốc
Cột Task Phụ Thuộc (khâu sau → khâu trước) thiếu link rất nhiều (23/10/2026: 290/7.389 task
có link). Nó kéo theo Link Input, Deadline Cột Mốc Content và việc biết khâu sau đã sẵn sàng
chưa. **Khi nhận xét vận hành, tồn đọng hay trễ hạn, phân tích độ phủ Task Phụ Thuộc trước**
các chỉ số bề nổi. Quy tắc link: xem `docs/quy-tac-link-task-phu-thuoc.md`.

## Lark Base

Dự án làm việc trực tiếp với Lark Base qua `lark-cli` (có skill `lark-base-database`).
Token, ID bảng/cột và các bẫy API nằm trong `CLAUDE.local.md` (không commit). Nếu file
đó không có, hỏi user.

Lưu ý chung:
- API Lark **không kiểm tra cú pháp công thức**. Tham chiếu cột bảng khác:
  `bitable::$table[tbl].$column[fld]`; `$field[fld]` chỉ là ô của dòng hiện tại.
- Khi sửa công thức đang dùng, chép công thức vào cột cũ để **giữ field ID** (view,
  dashboard, automation đang trỏ vào).
- Lệnh `+record-list` ghi file ra thư mục hiện tại → chạy trong scratchpad.
- Ghi dữ liệu lên Base là thao tác ảnh hưởng thật tới cả team: xác nhận với user trước.
