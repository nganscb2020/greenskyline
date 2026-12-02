# Trang landing một trang cho dự án bất động sản

Node.js (Express) + SQLite + giao diện thuần HTML/CSS/JS. Ảnh và số điện thoại để trống, quản trị viên nhập tại `/admin`.

## Chạy thử
```bash
npm install
cp .env.example .env      # điền APP_SECRET, ADMIN_PASSWORD; đổi NODE_ENV=development khi chạy máy cá nhân
npm start                 # http://localhost:3000   quản trị: http://localhost:3000/admin
```
Sau lần chạy đầu, xóa `ADMIN_USER` và `ADMIN_PASSWORD` khỏi `.env`.

## Triển khai có SSL (Ubuntu)
```bash
sudo apt install nginx certbot python3-certbot-nginx ufw fail2ban
sudo npm i -g pm2 && pm2 start deploy/ecosystem.config.js && pm2 save && pm2 startup
sudo cp deploy/nginx.conf /etc/nginx/sites-available/duan.conf   # sửa tên miền
sudo ln -s /etc/nginx/sites-available/duan.conf /etc/nginx/sites-enabled/
sudo certbot --nginx -d example.com -d www.example.com           # cấp SSL, tự gia hạn
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```
Nếu Nginx báo thiếu file chứng chỉ khi chưa chạy certbot, tạm bỏ khối `server 443`, chạy certbot, rồi thêm lại.

## Lớp bảo mật đã có
- **SSL/HTTPS**: Nginx + Let's Encrypt (TLS 1.2/1.3), chuyển hướng 80 → 443, HSTS, cookie `Secure`.
- **SQL injection**: toàn bộ truy vấn dùng prepared statement.
- **XSS**: giao diện chỉ dùng `textContent`; CSP chặn script/style nội tuyến; không nhận SVG.
- **Chống bot ở form**: ô bẫy ẩn, token ký HMAC phải đủ 3 giây đến 2 giờ, giới hạn 5 lượt/giờ/IP, chặn trùng số điện thoại, hỗ trợ Cloudflare Turnstile (điền 2 khóa trong `.env`).
- **Chống dò mật khẩu**: bcrypt cost 12, khóa tài khoản 15 phút sau 5 lần sai, giới hạn 10 lần/15 phút/IP.
- **Phiên admin**: cookie HttpOnly + SameSite=Strict, token lưu dạng băm SHA-256 trong DB, CSRF token cho mọi thao tác ghi.
- **Tải ảnh**: kiểm tra magic bytes (JPG/PNG/WEBP), tối đa 5MB, đổi tên ngẫu nhiên.
- **Khác**: Helmet, rate limit toàn API, CSV chống formula injection, app chỉ lắng nghe 127.0.0.1 khi chạy production, không lộ stack trace.

## SEO
- Trang chủ được dựng sẵn HTML ở máy chủ (`src/render.js`), Google đọc đủ nội dung mà không cần chạy JavaScript.
- Có sẵn thẻ title/description, canonical, Open Graph, dữ liệu có cấu trúc (JSON-LD, FAQPage), `robots.txt` và `sitemap.xml`.
- Trong `.env` phải đặt `DOMAIN` đúng tên miền (không có https://). Sau khi lên mạng, gửi `https://tên-miền/sitemap.xml` vào Google Search Console.
- Nhớ thay hết chữ mẫu như "Nhập mô tả" trong `/admin` trước khi để Google thu thập.

## Sao lưu
Sao lưu định kỳ `data.db` và thư mục `uploads/`. Thông tin khách để lại là dữ liệu cá nhân, hãy chỉ cho người cần thiết truy cập.
