# AQUAVERSE — Ranh giới mô hình khoa học (05/12/2026)

## Độ tin cậy hiện tại

AquaSim **chưa phải** mô hình dự báo sinh học đã được hiệu chuẩn. Đây là công cụ *what-if* dựa trên giả định người nhập. Mô hình thời gian nằm trong `backend/app/sim_game_engine.py`, gắn nhãn `assumption_timeline_v1`. Mô hình không quy định mật độ nuôi, liều hóa chất hoặc phác đồ bệnh.

### Công thức và quy ước

- Ngày tham chiếu `T_ref`; trọng lượng giả định đầu `w0` và trọng lượng tại T_ref là `w_ref` (g/con).
- Tăng trọng giả định/ngày: `(w_ref - w0) / T_ref`.
- Số con sống kỳ vọng là nội suy tuyến tính từ số thả và tỷ lệ sống tại mốc T_ref. **Đây là số kỳ vọng, không phải số cá thể đếm thực tế.**
- Sinh khối kỳ vọng ngày `t`: `population(t) * weight(t) / 1000` kg.
- Thức ăn mô hình hóa bằng tăng trọng trung bình ngày nhân FCR giả định và số con sống trung bình; thức ăn bổ sung do người dùng thử được cộng riêng, không tự tạo sinh khối.
- Chi phí thức ăn = tổng lượng thức ăn từng ngày × giá của ngày đó. Giá có thể thay đổi theo sự kiện thử nghiệm; **đổi giá không làm thay đổi tăng trọng**.
- Chi phí vận hành được nội suy theo mốc tham chiếu. Doanh thu dự kiến = sinh khối giả định × đơn giá giả định. Thu–chi = doanh thu giả định − tổng chi phí giả định.

Hạn chế: chưa mô hình hóa thức ăn duy trì, hao hụt thức ăn, biến đổi sinh lý theo tuổi, phân bố kích cỡ, ảnh hưởng phức tạp của chất lượng nước, hay thời điểm chết riêng từng cá thể. Các tham số **không được sử dụng như mức khuyến nghị nuôi thật**.

## Cần làm để được xem là mô hình khoa học thực nghiệm

1. Thu thập dữ liệu đo có nguồn gốc: cân mẫu, số lượng/mật độ, thức ăn thực tế, nhiệt độ, DO, pH, ammonia, tỷ lệ chết và thông tin chế độ nuôi.
2. Xác minh loài, giống, giai đoạn, hệ thống nuôi và đơn vị đo.
3. Kiểm tra sai số đo và thiết kế tập huấn luyện/kiểm định độc lập (không dùng lặp lại cùng vụ nuôi để tạo vẻ chính xác).
4. Ước lượng hệ số trên dữ liệu thực; công bố khoảng tin cậy và giới hạn sử dụng.
5. So sánh dự báo ngoài mẫu với số đo thật, báo cáo MAE/RMSE hoặc các chỉ tiêu được chuyên gia thống nhất.
6. Có chuyên gia sinh học thủy sản đánh giá trước khi phát hành lời khuyên ra quyết định.

## RAG

AquaMentor dùng tóm tắt nguồn có URL và kiểm tra phạm vi loài. Bộ `other_species_sources.json` mới chỉ bổ sung **hướng dẫn nền tảng theo nguồn FAO** cho tôm thẻ và cá tra; không có ngưỡng an toàn nước, khẩu phần, chẩn đoán bệnh hay khuyến nghị nuôi tại địa phương.

`python -m app.mentor_evaluation` đo đúng **nguồn được chọn** và **trường hợp cần từ chối**, không đo tính đúng về chuyên môn của câu trả lời LLM. Trước khi mở rộng sử dụng thực tế cần bộ câu hỏi do chuyên gia gán nhãn, kiểm tra trích dẫn tới từng đoạn nguồn, tình huống thiếu bằng chứng và kiểm thử bảo mật prompt injection.

## Tài liệu nguồn cho các bản tóm tắt vừa thêm

- FAO, *Cultured Aquatic Species Information Programme — Penaeus vannamei*: https://www.fao.org/fishery/docs/DOCUMENT/aquaculture/CulturedSpecies/file/en/en_whitelegshrimp.htm (tổng quan công bố khoảng năm 2009, không phải giá trị hiện hành).
- FAO, *Capture-based aquaculture of Pangasiid catfishes and snakeheads in the Mekong River Basin* (2008), mục “Culture systems for tra and basa catfish in Viet Nam”, trang in 80: https://www.fao.org/fishery/docs/DOCUMENT/aquaculture/aq2008_09/root/i0254e.pdf .

Việc có dẫn nguồn **không** thay thế bước đọc, thẩm định và hiệu chuẩn bởi chuyên gia.
