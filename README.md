# XE ÔM PTB · KROMA STUDIO

Ứng dụng **Web Photobooth 4-Cut & Chấm Công Đời Thường (Life Time-Card)** chuẩn studio, tối ưu **Mobile-First Auto-Fit 100%** (từ `320px` đến `2560px`) thiết kế đặc biệt cho chiến dịch dán decal QR sau lưng anh tài xế xe ôm công nghệ tại Việt Nam.

## Điểm nổi bật

- **100% Client-Side & Riêng tư tuyệt đối:** Toàn bộ camera WebRTC, lọc màu WebGL2 (tự động fallback Canvas2D nếu iOS Safari thu hồi context), ghép ảnh 300 DPI, xuất PDF/GIF/Video và mã QR VietQR đều chạy hoàn toàn trên thiết bị người dùng — **0 byte ảnh rời khỏi máy**, hoạt động mượt ngay cả khi **mất mạng (Offline)**.
- **Vibe Xe Ôm Công Nghệ × Studio 4-Cut đa dạng:** **25 kiểu khung** chia 4 nhóm (*Xe Ôm Phản Quang, Tài Xế Vàng Đen, Xanh Điện, Biên Lai Cuốc Xe, Sài Gòn Đêm, Cà Phê Sữa Đá, Thẻ Chấm Công, Hóa Đơn Nhiệt, Dây Đeo Thẻ Nhân Viên, Caro Đua Xe, Cherry Gingham, Phim 35mm đánh số 01A–04A, Giấy Retro...*) + **bộ chọn màu khung vô hạn + tải khung PNG/Idol Overlay**, **20 chất màu WebGL2** chia 5 nhóm + 8 thanh chỉnh chi tiết + Đèn vòng sáng ảo (Virtual Ring Light), **42 sticker & phụ kiện 300 DPI** vẽ vector sắc nét (*Mũ bảo hiểm 5★, Ly cà phê sữa đá, Kính râm Y2K, Vương miện, Tai mèo, Nơ ruy băng...*), **Crop/Pan/Zoom & Chụp lại từng ô**, Bút vẽ tay & Chèn chữ đa font.
- **Chế độ Chấm Công (11 trạng thái + Tự tạo nhãn):** *Vô làm, Đang làm, Nghỉ trưa/Cà phê, Tan ca, Đang trên xe ôm, Tới nơi rồi, Đi chơi, Đi chơi về, Tăng ca (OT), Nghỉ phép, Tự tạo nhãn* — kèm 4 kiểu mộc dấu không bao giờ bị lật gương (mộc hóa đơn Barcode lót nền giấy `#f8fafc` sắc nét trên cả khung tối lẫn sáng), **Nhật ký Chấm Công** tự tính tổng giờ làm/đi chơi (hỗ trợ ca đêm qua 00:00) và **Ghép Dải "Một Ngày Của Tôi"**.
- **Xuất file 8 định dạng:** PNG 300 DPI, JPEG 95%, WebP, Bản in 4×6 PDF, Bản in 4×6 PNG (ghép sẵn 2 dải có đường cắt), Card Story 9:16, Boomerang GIF (Web Worker) và Video Live Moment (WebCodecs MP4 / MediaRecorder WebM).
- **Thẻ Cảm Ơn & Mã QR Ngân Hàng VietQR (Napas 247):** Hiện tinh tế sau khi xuất ảnh xong (không chặn tải ảnh), sinh chuỗi EMVCo + CRC-16 chuẩn ngân hàng 100% offline, chọn mệnh giá tự cập nhật QR tức thì.
- **Trình tạo Decal QR Dán Lưng Tài Xế (300 DPI):** Xuất ngay poster decal tương phản cao sẵn sàng mang đi in dán lưng áo khoác tài xế.

## Cấu hình số tài khoản nhận Ủng hộ (VietQR)

Chỉnh trực tiếp tại [src/config/donateConfig.ts](src/config/donateConfig.ts) hoặc tạo tệp `.env.local`:

```env
VITE_DONATE_BANK_BIN=970422
VITE_DONATE_BANK_SHORT=MB Bank
VITE_DONATE_BANK_FULL=Ngân hàng TMCP Quân Đội (MB)
VITE_DONATE_ACCOUNT_NUMBER=YOUR_REAL_ACCOUNT_NUMBER
VITE_DONATE_ACCOUNT_HOLDER=TEN CHU TAI KHOAN
VITE_DONATE_NOTE=UNG HO XE OM PTB
```

(Ngoài ra chủ web cũng có thể bấm **"Đổi STK (Chủ web)"** ngay trên giao diện để lưu cục bộ tức thì).

## Lệnh chạy & Kiểm chứng 6 tầng

```bash
npm install
npm run dev           # Chạy phát triển cục bộ
npm run build         # Kiểm tra TypeScript strict & đóng gói production
npm run test          # Chạy Layer 1 (FSM 765 transitions) + Layer 2 (8.27 tỷ Pairwise 100%) + Layer 3 (15.000 chuỗi Fuzzing + 16.000 Domain Fuzz) + Layer 4 (Edge Cases, V2 Diversity & VietQR)
npm run test:e2e      # Chạy Layer 5 & 6 (Playwright Chromium/Mobile/Firefox/WebKit + Pixel/Binary + 7-Viewport Auto-Fit + 16-Screen Real-User Visual Audit + WCAG 2.2 AA axe-core)
npm run test:all      # Chạy trọn bộ từ đầu tới cuối
```
