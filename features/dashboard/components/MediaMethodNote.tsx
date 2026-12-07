/** Phương pháp chung của báo cáo Media; mỗi biểu đồ còn có nút "?" riêng. */
export function MediaMethodNote() {
  return (
    <section className="logicNote">
      <span>PHƯƠNG PHÁP</span>
      <p>
        Số chính (tóm tắt kỳ, sản lượng Video/Graphic, tỷ lệ đúng hạn) chỉ
        tính task có Ngày Bắt Đầu trong kỳ. Carry-in là task bắt đầu trước kỳ
        nhưng có Ngày Kiểm Duyệt hoặc Ngày Hoàn Thành trong kỳ; phần này chỉ
        được đếm riêng, muốn xem trong biểu đồ phải chọn phạm vi “Gồm cả
        carry-in”. Chỉ loại task Pending / Cancel và Archived; Skip vẫn là
        task thật. Ngày Kiểm Duyệt phản ánh mốc người làm bàn giao; Ngày Hoàn
        Thành phản ánh toàn quy trình và chịu ảnh hưởng của người duyệt. Các
        thẻ ghi “tại mốc tồn” dùng ngày ở ô Mốc task tồn, không theo bộ lọc
        ngày.
      </p>
    </section>
  );
}
