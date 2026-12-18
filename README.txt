SIÊU TRÍ THỨC V21 ARENA
=========================

Bổ sung nút Trở về từ V20, chạy trên Node.js 18+; không cần cài thư viện ngoài.

GIAO DIỆN V21
- Nút Trở về ở đầu phòng: rời phòng và quay lại màn hình tạo/vào
  phòng, không tải lại trang. Biệt danh và avatar được giữ nguyên.
  Nếu chủ phòng rời đi, quyền chủ phòng chuyển cho người còn lại đầu tiên.
  Phòng trống được đóng; khi đang chơi sẽ hỏi xác nhận trước khi rời.
  Nếu mất mạng, vẫn trở về được nhưng máy chủ có thể chưa xác nhận rời phòng.
- Màn hình vào phòng, chọn avatar, bố cục responsive.
- Thanh tiến trình 30 câu, hai thanh điểm và thời gian, bảng xếp hạng
  trực tiếp và tổng kết có huy chương, giữ nguyên cơ chế V19.

CÁCH CHẠY
1. Giải nén toàn bộ ZIP.
2. Tại thư mục chứa package.json, chạy npm start.
3. Mở http://localhost:3000. Để kiểm tra tự động: npm test.

CẬP NHẬT GITHUB / RENDER ĐANG DÙNG
1. Mở repository game trên GitHub.
2. Thay index.html, server.js, bank.js, package.json bằng bản V21.
   Tải thêm README.txt, test.js và question-sources.csv nếu muốn lưu kèm.
   (Không tải nguyên ZIP vào làm mã nguồn; giải nén trước.)
3. Commit thay đổi lên nhánh đang được Render triển khai.
4. Trong dịch vụ Render hiện tại, dùng Start Command: npm start.
   Cấu hình PORT do máy chủ cung cấp được dùng tự động.
5. Triển khai commit mới; mở lại link game cũ sau khi triển khai xong.
   Game chỉ trực tuyến khi backend của dịch vụ đang hoạt động.

CÁCH CHƠI
- 2–50 người trong một phòng, chọn biệt danh, avatar, chia sẻ link mời.
- Mỗi ván 30 câu, 3 chủ đề (10 câu/chủ đề), 28 câu Việt Nam/kiến thức
  phổ thông và 2 câu thế giới. Chủ đề ván mới khác cả 3 chủ đề ván trước.
- 20 giây cho mỗi câu: 1000 điểm giảm dần đến 0, đúng nhận số điểm còn
  lại. Sai có thể thử lại không giới hạn; Enter gửi và tự xóa ô nhập.
- Chấp nhận chữ hoa/thường, có/không dấu, cách viết liền/cách và các
  biến thể phiên âm được bổ sung, ví dụ bazan/badan, oxi/oxy. Không
  chấp nhận tên viết thiếu hoặc đáp án sai chỉ vì gần giống.
- Khi hết giờ: hiện đáp án 3 giây, tự sang câu tiếp theo.
- Hết 30 câu: hiện bảng xếp hạng. Chủ phòng có thể bấm Chơi ván mới
  để bắt đầu ngay, hoặc Tạo lại phòng để giữ mã và người chơi, về sảnh,
  xóa điểm, bấm Bắt đầu khi sẵn sàng. Có thể tạo lại giữa ván.
- Không lặp câu trong cùng ván hoặc các ván tiếp theo trong cùng phòng.
  Các câu được dành cho ván đã hủy cũng không dùng lại. Nếu kho không
  còn đủ 30 câu mới theo quy tắc 3 chủ đề, hệ thống báo không đủ,
  thay vì tự dùng lại câu cũ. Phòng hoàn toàn mới có lịch sử riêng.
- Lịch sử câu dùng được ghi vào history.json. Không commit file này lên
  GitHub. Có thể đặt HISTORY_FILE thành đường dẫn trên ổ lưu trữ bền vững
  nếu máy chủ cung cấp. Khi máy chủ khởi động lại, phòng và điểm hiện
  tại (đang nằm trong bộ nhớ) mất; lịch sử cũng mất nếu ổ lưu trữ bị xóa.

KHO 4.000 CÂU HỎI
- 8 nhóm: Văn học và tiếng Việt (717), Lịch sử (657), Địa lý (568),
  Văn hóa và đời sống (438), Nghệ thuật và thể thao (438),
  Sinh học (437), Vật lý (373), Hóa học (372).
- 3700 câu Việt Nam/kiến thức phổ thông; 300 câu thế giới.
- 2713 câu lọc từ kho V18; 1287 câu bổ sung từ questions.csv mà người
  dùng đã cung cấp. Bảng question-sources.csv lưu mã nguồn gốc để rà soát.
- Đã lọc câu có nội dung chuẩn hóa trùng và một số câu gần trùng,
  hạn chế bài tính toán và câu phụ thuộc hình/âm thanh.
- Chưa thẩm định thủ công đủ 4000 đáp án hoặc tất cả cặp câu tương
  đồng về nghĩa. Nên rà soát thêm nếu dùng làm cuộc thi chính thức.
  Kiểm tra quyền sử dụng dữ liệu nguồn trước khi công bố.

KIỂM TRA
npm test: kiểm tra số lượng, câu không lặp qua 90 ván mô phỏng,
3 chủ đề khác, thời gian, điểm, gửi sai và thử lại, hai người qua HTTP,
tạo lại phòng, ván mới. Không cần chờ đủ 30 câu trong thời gian thực.
