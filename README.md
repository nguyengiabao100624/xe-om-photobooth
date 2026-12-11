# XE ÔM PTB · KROMA STUDIO (V3)

Ứng dụng **Web Photobooth 4-Cut · AI Face AR 478 điểm mốc & Chấm Công Đời Thường (Life Time-Card)** chuẩn studio thương mại, tối ưu **Mobile-First Auto-Fit 100%** (từ `320px` đến `2560px` + xoay ngang) thiết kế đặc biệt cho chiến dịch dán decal QR sau lưng anh tài xế xe ôm công nghệ tại Việt Nam.

Live demo: https://nguyengiabao100624.github.io/xe-om-photobooth/

## Điểm nổi bật V3

- **100% Client-Side & Riêng tư tuyệt đối:** Toàn bộ camera WebRTC, nhận diện khuôn mặt AI 478 điểm mốc (MediaPipe WASM đóng gói sẵn cục bộ), lọc màu WebGL2 (tự động fallback Canvas2D nếu iOS Safari thu hồi context), ghép ảnh 300 DPI, xuất PDF/GIF/Video và mã QR VietQR đều chạy 100% trên thiết bị người dùng — **0 byte ảnh rời khỏi máy**, hoạt động mượt ngay cả khi **mất mạng (Offline)**.
- **Nhận diện khuôn mặt AI 478 điểm mốc (Real-Time AR & 1-Chạm Studio):**
  - Theo dõi đa khuôn mặt (tối đa 3 người cùng lúc) và góc nghiêng đầu thời gian thực ngay trong Buồng chụp (`Mũ Bảo Hiểm 5★`, `Kính Râm Y2K`, `Tai Mèo Cute`, `Vương Miện Vàng`, `Nơ Ruy Băng`, `Hào Quang`, `Má Hồng K-Idol`) và in trực tiếp vào ảnh khi bấm chụp.
  - Tính năng **1 chạm "AI Tự gắn phụ kiện đúng mắt / đầu"** trong Studio tự quét mọi khuôn mặt trên cả 4 ô ảnh và gắn khớp mắt/đầu theo đúng góc nghiêng.
- **Studio Chỉnh Sửa Trực Quan Chuyên Nghiệp:**
  - **Khung biến đổi tương tác trực tiếp trên ảnh (On-Canvas Transform Gizmo):** Kéo thả có đường hít tâm từ tính, xoay trực tiếp bằng núm `↻`, phóng to/thu nhỏ góc `⤢`, nhân đôi `⧉` và xóa `✕` ngay trên dải ảnh.
  - **25 kiểu khung** (xem trước bằng mini-strip thu nhỏ) + chọn màu vô hạn + tải khung PNG/Idol Overlay.
  - **20 chất màu WebGL2** (xem trước trực tiếp trên chính ảnh vừa chụp) + 8 thanh chỉnh chi tiết + **Phòng thử màu Kéo So Sánh Trước/Sau** ngay trên trang chủ.
  - **42 sticker & phụ kiện 300 DPI** vẽ vector sắc nét, **Crop/Pan/Zoom & Chụp lại từng ô**, Bút vẽ tay, Chèn chữ đa font & nút **Phối nhanh** 1 chạm.
- **Trải nghiệm Nhả Ảnh Máy Photobooth & Thẻ VietQR Chính Chủ Cố Định:**
  - Hiệu ứng **Khe nhả ảnh 300 DPI (Photo Dispenser)** kèm tráng phim phát sáng khi xuất xong (hỗ trợ 8 định dạng: PNG 300 DPI, JPEG 95%, WebP, Bản in 4×6 PDF, 4×6 PNG, Story 9:16, Boomerang GIF, Video Live Moment).
  - Thẻ QR Ngân hàng **MB Bank chính chủ cố định** (`NGUYEN GIA BAO · 0986002210`, khóa cứng không cho khách sửa đổi) hiện tinh tế sau khi xuất ảnh xong (không bao giờ chặn tải ảnh), hỗ trợ chọn mệnh giá sinh VietQR EMVCo Napas 247 chuẩn CRC-16 tức thì.
- **Chế độ Chấm Công (11 trạng thái + Tự tạo nhãn):** *Vô làm, Đang làm, Nghỉ trưa/Cà phê, Tan ca, Đang trên xe ôm, Tới nơi rồi, Đi chơi, Đi chơi về, Tăng ca (OT), Nghỉ phép, Tự tạo nhãn* — kèm 4 kiểu mộc dấu, **Nhật ký Chấm Công** tự tính tổng giờ làm/đi chơi (hỗ trợ ca đêm qua 00:00) và **Ghép Dải "Một Ngày Của Tôi"**.
- **Trình tạo Decal QR Dán Lưng Tài Xế (5 Mẫu Xưởng In A5 · 300 DPI):** Xuất ngay file PNG `1480×2100px` (`Hi-Vis 5★`, `Racing Vàng`, `Poster Sài Gòn`, `Phản Quang Đêm`, `Tối Giản Studio`) với QR ECC Level-H sẵn sàng mang đi in dán lưng áo khoác tài xế.

## Lệnh chạy & Kiểm chứng 6 tầng

```bash
npm install
npm run dev           # Chạy phát triển cục bộ
npm run build         # Kiểm tra TypeScript strict & đóng gói production
npm run test          # Chạy Layer 1 (FSM 765 transitions) + Layer 2 (8.27 tỷ Pairwise 100%) + Layer 3 (15.000+ Fuzzing) + Layer 4 (Edge Cases, Diversity & VietQR)
npm run test:e2e      # Chạy Layer 5 & 6 (Playwright Chromium/Mobile/Firefox/WebKit + Pixel/Binary + 7-Viewport Auto-Fit + 17-Screen Visual Audit + WCAG 2.2 AA axe-core)
npm run test:all      # Chạy trọn bộ từ đầu tới cuối
```
