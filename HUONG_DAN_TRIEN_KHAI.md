# 🎬 Hướng dẫn sử dụng & đưa **AI Live Studio** lên toàn cầu (Vercel)

Dự án này là **Ứng dụng thứ 5 hoàn toàn độc lập** nằm trong thư mục `podcast-ai-studio/`, **không đụng chạm 0% nào** tới CSDL Dân cư, Văn bản Hành chính, Word Add-in hay App điện thoại.

---

## 1. Các chế độ có sẵn
- **Podcast & Talkshow:** Host (Camera + Micro) trò chuyện 2 chiều với MC AI trực tiếp, tự ngắt lời khi Host nói chen.
- **Bản tin Thời sự:** Giao diện trường quay TV (Live badge, Lower-third, chữ chạy Ticker) + **Google Search trực tuyến** tự cập nhật tin nóng hôm nay.
- **Phóng sự & Chuyên đề:** Kèm khung phát ảnh/video **B-roll** ngay bên cạnh MC.
- **Livestream Bán hàng:** Nạp bảng sản phẩm/giá/khuyến mãi — MC gọi đúng tên khách và tư vấn chính xác 100%, không bịa giá; ghim thẻ sản phẩm nổi ngay trên màn hình.
- **Tự động 100% (Auto-Pilot):** Bấm **`Bắt đầu lên sóng`** 1 lần duy nhất → MC tự đọc bình luận, tự lọc spam/trùng, tự dẫn chuyện chống chết sóng khi vắng khách, và **tự chuyển dự phòng mượt từ Simli HD → 2 Video Nghe/Nói** nếu hết phút hoặc rớt mạng!

---

## 2. Chạy thử ngay trên máy tính (1 bấm)
Nháy đúp file **`CHAY_THU_PODCAST_STUDIO.bat`** → trình duyệt mở `http://localhost:5180`.
Vào tab **`MC & Key`** dán `Gemini API Key` (và `Simli Key + Face ID` hoặc link 2 video Nghe/Nói miễn phí) rồi bấm **`Bắt đầu lên sóng`**.

---

## 3. Đưa lên toàn cầu bằng Vercel (2 phút, giấu kín Key 100%)
1. Tạo 1 repo mới trống trên GitHub (ví dụ `podcast-ai-studio`).
2. Mở cửa sổ lệnh tại thư mục `podcast-ai-studio/` và chạy 1 lần:
   ```bash
   git init
   git branch -M main
   git remote add origin https://github.com/TEN_CUA_BAN/podcast-ai-studio.git
   git add .
   git commit -m "Initial AI Live Studio"
   git push -u origin main
   ```
3. Vào **https://vercel.com → Add New Project → chọn repo `podcast-ai-studio` → Deploy**.
4. Vào **Vercel Project → Settings → Environment Variables**, thêm các biến ẩn (xem `.env.example`):
   - `SIMLI_API_KEY`, `SIMLI_FACE_ID` *(giấu kín Key Simli)*
   - `HOST_PIN` *(mã khóa riêng để chỉ bạn bật được Simli)*
   - `YOUTUBE_API_KEY` *(tự hút bình luận YouTube Live)*
   - `FB_PAGE_ACCESS_TOKEN` *(tự hút bình luận Facebook Fanpage Live)*
   - Bấm **Redeploy** là xong!
5. Từ lần sau cập nhật code chỉ cần nháy đúp **`push-podcast.bat`**.

---

## 4. Kết nối đọc bình luận tự động từ các nền tảng
- **YouTube Live:** Dán link buổi live vào tab **`MC & Key` → YouTube Live**.
- **Facebook Fanpage Live:** Dán `Live Video ID` của Fanpage vào tab **`MC & Key` → Facebook Fanpage Live**.
- **TikTok Live:** Nháy đúp file **`bridges/CHAY_CAU_NOI_TIKTOK.bat`**, gõ tên kênh TikTok đang Live (không cần `@`), rồi bật mục **TikTok Live** trong tab **`MC & Key`**.
- **Link dự phòng (cho Facebook cá nhân / Podcast nội bộ):** Copy link `/?view=audience&room=main` ở tab **`Hàng đợi`**.

---

## 5. Phát lên YouTube / Facebook / TikTok bằng OBS Studio
1. Chọn khung **`16:9`** (YouTube/Facebook) hoặc **`9:16`** (TikTok).
2. Bấm **`Lên sóng sạch`** để ẩn toàn bộ thanh điều khiển (nháy đúp vào màn hình khi muốn hiện lại).
3. Trong OBS Studio, thêm nguồn **Browser / Window Capture** bắt đúng khung hình đó và bấm **Start Streaming**!
