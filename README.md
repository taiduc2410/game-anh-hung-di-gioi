# Rift Sovereign: Bóng Thôn Phệ

Game Action-Roguelite 3D (Three.js WebGL + dự phòng Canvas 2D) thiết kế ưu tiên cho Mobile (1 ngón tay, ván chơi ngắn) và Web offline 100%, đóng gói sẵn cấu hình **Capacitor** cho Android / iOS.

## Chạy và kiểm thử

```bash
npm install
npm run dev      # chạy môi trường phát triển
npm test         # kiểm tra logic cốt lõi, 3D rigs, kinh tế & không dính IP bên thứ ba
npm run build    # xuất bản bundle 100% offline vào dist/
```

## Tính năng chính

- **Vũ trụ & cốt truyện gốc (8 Chương + Vòng lặp vô tận):** Theo chân **Kaelen Voss** — thợ săn mang *Ấn Ký Thôn Phệ* đi qua 8 vết nứt xếp theo độ khó tăng dần từ **E-Rank → S-Rank** (có hội thoại mở/kết chương và nút chọn lại chương đã vượt để cày nguyên liệu).
- **Đồ họa 3D Stylized (Three.js):** 7 quần xã ánh sáng/sương mù riêng, vật cản & tài nguyên 3D, mô hình nhân vật/quái/Trùm có khớp hoạt ảnh, hạt `InstancedMesh` 1 draw-call và lớp phủ HUD sắc nét.
- **Lối chơi Mobile 1 ngón + Roguelite:**
  - Chạm bất kỳ đâu trên màn hình để hiện **joystick nổi**, tự động đánh, tự động khai thác tài nguyên khi lại gần, tự động dùng kỹ năng phụ trên thiết bị cảm ứng và dùng nhanh **Thuốc `[1]`** ngay trong trận.
  - Cứ mỗi 5 quái hạ gục được chọn **1 trong 3 Thẻ Cường Hóa Roguelite** (tăng sát thương, tốc đánh, hút máu, +slot gọi lính, từ trường hút mỏ...).
  - **Ghép Sao Quân Đoàn (1★ → 5★):** Gom 3 lính cùng loài, cùng số sao để tiến hóa (+25% chỉ số mỗi sao).
- **Kinh tế, Xưởng & Điểm chạm Kiếm tiền (`src/game/monetization.js`):**
  - **Tuần tra Offline (AFK Patrol):** Tích lũy tối đa 8 giờ vàng, quặng, thảo dược và tinh thạch (nhận thường hoặc xem quảng cáo ×2).
  - **Chế tạo & Cường hóa:** Dùng thảo dược + tinh thể chế thuốc; bán di vật lấy vàng; dùng quặng và nguyên liệu hiếm cường hóa trang bị lên `+5`.
  - **Quảng cáo thưởng (Rewarded Ads) & Cửa hàng IAP:** Hồi sinh 1 lần/trận, thử lại Thu phục 100% khi hụt, đổi lại 3 thẻ kỹ năng; gói *Thẻ Bỏ Quảng Cáo*, *Gói Khởi Đầu* và 3 *Hào Quang 3D*.

## Đóng gói Android / iOS với Capacitor

Toàn bộ CSS (Tailwind), icon (FontAwesome) và font (`Orbitron`, `Rajdhani`) đã được đóng gói nội bộ, không gọi bất kỳ CDN ngoài nào.

```bash
npm install @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
npm run cap:sync
npx cap open android
```

Khi tích hợp SDK thật trên mobile (AdMob / Google Play Billing / StoreKit / RevenueCat), chỉ cần gắn bridge trước khi nạp `main.js`:

```js
window.RiftAds = {
  showRewarded: async () => { /* gọi AdMob rewarded, trả true nếu xem xong */ }
};
window.RiftIAP = {
  purchase: async (productId) => { /* gọi thanh toán IAP cho productId, trả true nếu thành công */ }
};
```
