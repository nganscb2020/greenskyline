require('dotenv').config();
const express = require('express'), helmet = require('helmet'), rl = require('express-rate-limit'),
  cookies = require('cookie-parser'), multer = require('multer'), bcrypt = require('bcryptjs'),
  DB = require('better-sqlite3'), crypto = require('crypto'), path = require('path'), fs = require('fs'),
  render = require('./src/render');

const PROD = process.env.NODE_ENV === 'production', SECRET = process.env.APP_SECRET || '',
  TS_SITE = process.env.TURNSTILE_SITE_KEY || '', TS_SEC = process.env.TURNSTILE_SECRET || '';
if (PROD && !process.env.DOMAIN) { console.error('Production cần DOMAIN trong .env'); process.exit(1); }
if (SECRET.length < 32) { console.error('Thiếu APP_SECRET (>= 32 ký tự), xem .env.example'); process.exit(1); }

const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const hm = s => crypto.createHmac('sha256', SECRET).update(String(s)).digest('hex');
const rnd = n => crypto.randomBytes(n).toString('hex');
const eq = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const UP = path.join(__dirname, 'uploads'); fs.mkdirSync(UP, { recursive: true });

/* ---------- Nội dung mặc định (admin sửa trong /admin) ---------- */
const F = [ // [khóa, nhãn, mặc định, kiểu i=1 dòng / t=nhiều dòng]
  ['name', 'Tên dự án', 'Tên dự án', 'i'],
  ['tagline', 'Câu giới thiệu ngắn (đầu trang)', 'Căn hộ cao cấp, vị trí thuận tiện, pháp lý rõ ràng.', 'i'],
  ['phone', 'Số điện thoại hotline', '', 'i'],
  ['zalo', 'Số Zalo', '', 'i'],
  ['email', 'Email', '', 'i'],
  ['address', 'Địa chỉ văn phòng bán hàng', '', 'i'],
  ['stats', 'Số liệu nổi bật (mỗi dòng: Giá trị|Nhãn)', '0|m² tổng diện tích\n0|tòa tháp\n0|sản phẩm\n0|m² diện tích căn hộ', 't'],
  ['intro', 'Giới thiệu dự án (mỗi dòng là một đoạn)', 'Nhập nội dung giới thiệu dự án trong trang quản trị.', 't'],
  ['highlights', 'Điểm nhấn (mỗi dòng: Tiêu đề|Mô tả)', 'Pháp lý|Nhập mô tả\nVị trí|Nhập mô tả\nTiện ích|Nhập mô tả', 't'],
  ['ban', 'Căn hộ đang bán (mỗi dòng: Tên căn|Loại căn|Diện tích|Giá|Tòa tháp|Mô tả)', 'Căn hộ Studio|Studio|0 m²|Liên hệ|Tòa A|Nhập mô tả\nCăn hộ 2PN|2PN|0 m²|Liên hệ|Tòa A|Nhập mô tả', 't'],
  ['thue', 'Căn hộ cho thuê (mỗi dòng: Tên căn|Loại căn|Diện tích|Giá thuê|Tòa tháp|Mô tả)', 'Studio cho thuê|Studio|0 m²|Liên hệ|Tòa A|Nhập mô tả\n1PN cho thuê|1PN|0 m²|Liên hệ|Tòa A|Nhập mô tả', 't'],
  ['news', 'Tin tức (mỗi dòng: Tiêu đề|Tóm tắt)', 'Tin tức bàn giao căn hộ|Nhập tóm tắt\nCập nhật chính sách bán hàng|Nhập tóm tắt', 't'],
  ['posts', 'Bài viết và góc tư vấn (mỗi dòng: Tiêu đề|Tóm tắt)', 'Kinh nghiệm mua căn hộ|Nhập tóm tắt\nNên mua hay thuê căn hộ?|Nhập tóm tắt', 't'],
  ['consign', 'Ký gửi: lời giới thiệu (mỗi dòng một đoạn)', 'Chủ nhà muốn bán hoặc cho thuê căn hộ có thể để lại thông tin, chuyên viên sẽ hỗ trợ đăng tin.', 't'],
  ['location', 'Vị trí và kết nối (mỗi dòng một ý)', 'Nhập thông tin vị trí', 't'],
  ['amenities', 'Tiện ích ngoại khu (mỗi dòng: Thời gian|Nội dung)', '5 phút|Siêu thị, bệnh viện, trường học\n10 phút|Trung tâm thương mại\n25 phút|Sân bay', 't'],
  ['policies', 'Chính sách bán hàng (mỗi dòng: Tiêu đề|Nổi bật|Mô tả)', 'Chiết khấu|0%|Nhập mô tả\nThanh toán|0%|Nhập mô tả\nHỗ trợ vay|0%|Nhập mô tả', 't'],
  ['investor', 'Chủ đầu tư (mỗi dòng là một đoạn)', 'Nhập giới thiệu chủ đầu tư.', 't'],
  ['partners', 'Đối tác (mỗi dòng: Vai trò|Tên)', 'Thiết kế|Tên đơn vị\nQuản lý|Tên đơn vị\nThi công|Tên đơn vị', 't'],
  ['faq', 'Hỏi đáp (mỗi dòng: Câu hỏi|Trả lời)', 'Dự án ở đâu?|Nhập câu trả lời', 't'],
];
const SLOTS = { hero: 'Ảnh bìa đầu trang (1 ảnh)', logo: 'Logo (1 ảnh)', vitri: 'Bản đồ vị trí (1 ảnh)', tienich: 'Tiện ích nội khu',
  muaban: 'Ảnh căn đang bán (chú thích = đúng Tên căn)', chothue: 'Ảnh căn cho thuê (chú thích = đúng Tên căn)', tintuc: 'Ảnh tin tức (chú thích = đúng Tiêu đề)', baiviet: 'Ảnh bài viết (chú thích = đúng Tiêu đề)', thucte: 'Hình ảnh thực tế', nhamau: 'Nhà mẫu / căn bàn giao', matbang: 'Mặt bằng tầng', canho: 'Mặt bằng căn hộ', chudautu: 'Ảnh chủ đầu tư (1 ảnh)' };
const SINGLE = new Set(['hero', 'logo', 'vitri', 'chudautu']);
const NEEDS = ['Mua', 'Thuê', 'Ký gửi'];
const PRODUCTS = ['Studio', '1 phòng ngủ', '2 phòng ngủ', '3 phòng ngủ', 'Penthouse', 'Shophouse'];

/* ---------- SQL (SQLite, mọi truy vấn dùng prepared statement) ---------- */
const db = new DB(process.env.DB_FILE || path.join(__dirname, 'data.db'));
db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS images(id INTEGER PRIMARY KEY, slot TEXT NOT NULL, file TEXT NOT NULL, caption TEXT DEFAULT '', pos INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY, name TEXT, phone TEXT, product TEXT, note TEXT, ip_hash TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS leads_phone ON leads(phone, created_at);
CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, hash TEXT NOT NULL, fails INTEGER DEFAULT 0, locked_until INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, csrf TEXT NOT NULL, exp INTEGER NOT NULL);`);
const seed = db.prepare('INSERT OR IGNORE INTO settings(k,v) VALUES(?,?)');
F.forEach(([k, , d]) => seed.run(k, d));
if (!db.prepare('SELECT 1 FROM admins').get()) {
  const { ADMIN_USER: u, ADMIN_PASSWORD: p } = process.env;
  if (u && p && p.length >= 12) { db.prepare('INSERT INTO admins(username,hash) VALUES(?,?)').run(u, bcrypt.hashSync(p, 12)); console.log('Đã tạo tài khoản admin:', u); }
  else console.warn('Chưa có admin: đặt ADMIN_USER và ADMIN_PASSWORD (>= 12 ký tự) trong .env rồi chạy lại.');
}
db.prepare('DELETE FROM sessions WHERE exp < ?').run(Date.now());
const settings = () => Object.fromEntries(db.prepare('SELECT k,v FROM settings').all().map(r => [r.k, r.v]));
const DUMMY = bcrypt.hashSync('khong-ton-tai', 12);

/* ---------- App + bảo mật ---------- */
const app = express();
app.set('trust proxy', 1); // đứng sau Nginx
app.disable('x-powered-by');
if (PROD) app.use((req, res, next) => (req.secure ? next() : res.redirect(301, 'https://' + (process.env.DOMAIN || req.hostname) + req.originalUrl)));
const TSH = 'https://challenges.cloudflare.com';
app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'", ...(TS_SITE ? [TSH] : [])], styleSrc: ["'self'"],
    imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"], frameSrc: TS_SITE ? [TSH] : ["'none'"],
    objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"],
    ...(PROD ? { upgradeInsecureRequests: [] } : {}) } },
  hsts: PROD ? { maxAge: 63072000, includeSubDomains: true, preload: true } : false,
  crossOriginResourcePolicy: { policy: 'same-origin' }, referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
app.use(express.json({ limit: '30kb' }));
app.use(cookies());
const lim = (windowMs, limit, e) => rl({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { e } });
app.use('/api', lim(15 * 60e3, 300, 'Quá nhiều yêu cầu, thử lại sau'));
app.use(express.static(path.join(__dirname, 'public'), { index: false, maxAge: PROD ? '1h' : 0 }));
app.use('/uploads', express.static(UP, { index: false, maxAge: '7d', setHeaders: r => r.setHeader('Content-Disposition', 'inline') }));
/* ---------- Trang chủ dựng sẵn ở máy chủ (SEO) + sitemap/robots ---------- */
const pages = new Map(), bust = () => pages.clear();
const baseUrl = req => (PROD ? 'https://' + process.env.DOMAIN : req.protocol + '://' + req.get('host'));
app.get('/', (req, res) => {
  const b = baseUrl(req); let h = pages.get(b);
  if (!h) { h = render(settings(), db.prepare('SELECT slot,file,caption FROM images ORDER BY pos,id').all().map(i => ({ slot: i.slot, url: '/uploads/' + i.file, cap: i.caption })), b, TS_SITE, PRODUCTS); if (pages.size < 5) pages.set(b, h); }
  res.set('Cache-Control', 'public, max-age=60').type('html').send(h);
});
app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl(req)}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${baseUrl(req)}/</loc><changefreq>weekly</changefreq></url></urlset>`));
app.get('/admin', (q, r) => r.sendFile(path.join(__dirname, 'public', 'admin.html')));

/* ---------- Chống bot cho form ---------- */
const ftMake = () => { const t = Date.now(); return t + '.' + hm('ft' + t); };
const ftOk = t => { const [ts, sig] = String(t || '').split('.'); if (!ts || !sig || !eq(sig, hm('ft' + ts))) return false; const age = Date.now() - +ts; return age > 3000 && age < 2 * 3600e3; };
const tsVerify = async (tok, ip) => { try {
  const r = await fetch(TSH + '/turnstile/v0/siteverify', { method: 'POST', body: new URLSearchParams({ secret: TS_SEC, response: String(tok || ''), remoteip: ip }) });
  return (await r.json()).success === true; } catch { return false; } };

app.get('/api/site', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ ft: ftMake() });
});

app.post('/api/lead', lim(3600e3, 5, 'Bạn gửi quá nhiều lần, vui lòng gọi hotline'), async (req, res) => {
  const b = req.body || {};
  if (b.website) return res.json({ ok: 1 });                                   // honeypot: bot điền ô ẩn -> giả vờ thành công
  if (!ftOk(b.ft)) return res.status(400).json({ e: 'Phiên đã hết hạn, vui lòng tải lại trang' }); // bot gửi quá nhanh/giả token
  if (TS_SEC && !(await tsVerify(b['cf-turnstile-response'], req.ip))) return res.status(400).json({ e: 'Xác minh chống bot chưa đạt' });
  const name = clean(b.name, 80), phone = String(b.phone || '').replace(/[\s.\-]/g, ''), note = (NEEDS.includes(b.need) ? '[' + b.need + '] ' : '') + clean(b.note, 500);
  if (name.length < 2 || !/^(0|\+84)\d{9,10}$/.test(phone)) return res.status(400).json({ e: 'Vui lòng nhập đúng họ tên và số điện thoại' });
  if (db.prepare("SELECT 1 FROM leads WHERE phone=? AND created_at > datetime('now','-10 minutes')").get(phone)) return res.json({ ok: 1 });
  db.prepare('INSERT INTO leads(name,phone,product,note,ip_hash) VALUES(?,?,?,?,?)').run(name, phone, PRODUCTS.includes(b.product) ? b.product : '', note, hm(req.ip));
  res.json({ ok: 1 });
});

/* ---------- Admin: đăng nhập, phiên, CSRF ---------- */
app.post('/api/admin/login', lim(15 * 60e3, 10, 'Thử đăng nhập quá nhiều, đợi 15 phút'), (req, res) => {
  const { u, p } = req.body || {}, now = Date.now();
  const a = db.prepare('SELECT * FROM admins WHERE username=?').get(String(u || '').slice(0, 60));
  if (a && a.locked_until > now) return res.status(429).json({ e: 'Tài khoản tạm khóa 15 phút' });
  const ok = bcrypt.compareSync(String(p || '').slice(0, 200), a ? a.hash : DUMMY); // luôn so sánh để tránh lộ thời gian
  if (!a || !ok) {
    if (a) { const f = a.fails + 1; db.prepare('UPDATE admins SET fails=?, locked_until=? WHERE id=?').run(f >= 5 ? 0 : f, f >= 5 ? now + 15 * 60e3 : 0, a.id); }
    return res.status(401).json({ e: 'Sai tài khoản hoặc mật khẩu' });
  }
  db.prepare('UPDATE admins SET fails=0, locked_until=0 WHERE id=?').run(a.id);
  const tok = rnd(32), csrf = rnd(16);
  db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(sha(tok), a.id, csrf, now + 8 * 3600e3);
  res.cookie('sid', tok, { httpOnly: true, secure: PROD, sameSite: 'strict', maxAge: 8 * 3600e3, path: '/' });
  res.json({ csrf });
});
const auth = (req, res, next) => {
  const t = req.cookies.sid, s = t && db.prepare('SELECT * FROM sessions WHERE token=? AND exp>?').get(sha(String(t)), Date.now());
  if (!s) return res.status(401).json({ e: 'Chưa đăng nhập' });
  if (req.method !== 'GET' && !eq(req.get('x-csrf') || '', s.csrf)) return res.status(403).json({ e: 'Phiên không hợp lệ' });
  req.s = s; next();
};
app.get('/api/admin/me', auth, (req, res) => res.json({ csrf: req.s.csrf }));
app.post('/api/admin/logout', auth, (req, res) => { db.prepare('DELETE FROM sessions WHERE token=?').run(req.s.token); res.clearCookie('sid'); res.json({ ok: 1 }); });

app.get('/api/admin/settings', auth, (q, r) => r.json({ fields: F.map(([k, l, , t]) => [k, l, t]), values: settings() }));
app.put('/api/admin/settings', auth, (req, res) => {
  const v = (req.body && req.body.values) || {}, st = db.prepare('INSERT OR REPLACE INTO settings(k,v) VALUES(?,?)');
  db.transaction(() => F.forEach(([k]) => { if (typeof v[k] === 'string') st.run(k, v[k].replace(/[\u0000-\u0009\u000b-\u001f]/g, '').slice(0, 6000)); }))(); bust();
  res.json({ ok: 1 });
});

/* ---------- Admin: tải ảnh (kiểm tra magic bytes, tên ngẫu nhiên, không cho SVG) ---------- */
const up = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 10 } });
const kind = b => b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : b.subarray(0, 4).toString('hex') === '89504e47' ? 'png'
  : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
const rmFile = f => fs.rm(path.join(UP, path.basename(f)), () => {});
app.get('/api/admin/images', auth, (q, r) => r.json({ slots: SLOTS, imgs: db.prepare('SELECT id,slot,file,caption FROM images ORDER BY pos,id').all() }));
app.post('/api/admin/images', auth, up.array('files', 10), (req, res) => {
  const slot = req.body.slot; if (!SLOTS[slot]) return res.status(400).json({ e: 'Vị trí ảnh không hợp lệ' });
  const cap = clean(req.body.caption, 120); let n = 0;
  for (const f of req.files || []) {
    const ext = kind(f.buffer); if (!ext) continue;
    if (SINGLE.has(slot)) { db.prepare('SELECT file FROM images WHERE slot=?').all(slot).forEach(o => rmFile(o.file)); db.prepare('DELETE FROM images WHERE slot=?').run(slot); }
    const name = rnd(12) + '.' + ext; fs.writeFileSync(path.join(UP, name), f.buffer);
    db.prepare('INSERT INTO images(slot,file,caption,pos) VALUES(?,?,?,?)').run(slot, name, cap, Date.now() % 1e9); n++;
  }
  n ? (bust(), res.json({ ok: n })) : res.status(400).json({ e: 'Chỉ nhận ảnh JPG, PNG, WEBP (tối đa 5MB)' });
});
app.delete('/api/admin/images/:id', auth, (req, res) => {
  const i = db.prepare('SELECT * FROM images WHERE id=?').get(+req.params.id);
  if (i) { rmFile(i.file); db.prepare('DELETE FROM images WHERE id=?').run(i.id); bust(); }
  res.json({ ok: 1 });
});

/* ---------- Admin: khách đăng ký, đổi mật khẩu ---------- */
app.get('/api/admin/leads', auth, (q, r) => r.json(db.prepare('SELECT id,name,phone,product,note,created_at FROM leads ORDER BY id DESC LIMIT 1000').all()));
app.delete('/api/admin/leads/:id', auth, (req, res) => { db.prepare('DELETE FROM leads WHERE id=?').run(+req.params.id); res.json({ ok: 1 }); });
app.get('/api/admin/leads.csv', auth, (req, res) => {
  const cell = v => '"' + (/^[=+\-@\t\r]/.test(String(v ?? '')) ? "'" : '') + String(v ?? '').replace(/"/g, '""') + '"'; // chống CSV injection
  const rows = db.prepare('SELECT name,phone,product,note,created_at FROM leads ORDER BY id DESC').all();
  res.type('text/csv; charset=utf-8').set('Content-Disposition', 'attachment; filename="khach-dang-ky.csv"');
  res.send('\ufeffHọ tên,Điện thoại,Sản phẩm,Ghi chú,Thời gian\n' + rows.map(r => Object.values(r).map(cell).join(',')).join('\n'));
});
app.post('/api/admin/password', auth, (req, res) => {
  const { cur, next } = req.body || {}, a = db.prepare('SELECT * FROM admins WHERE id=?').get(req.s.admin_id);
  if (!bcrypt.compareSync(String(cur || ''), a.hash)) return res.status(400).json({ e: 'Mật khẩu hiện tại sai' });
  if (String(next || '').length < 12) return res.status(400).json({ e: 'Mật khẩu mới cần ít nhất 12 ký tự' });
  db.prepare('UPDATE admins SET hash=? WHERE id=?').run(bcrypt.hashSync(String(next), 12), a.id);
  db.prepare('DELETE FROM sessions WHERE admin_id=? AND token<>?').run(a.id, req.s.token); // đăng xuất thiết bị khác
  res.json({ ok: 1 });
});

app.use('/api', (q, r) => r.status(404).json({ e: 'Không tìm thấy' }));
app.use((e, req, res, next) => { // không lộ stack trace
  const big = e.code === 'LIMIT_FILE_SIZE'; if (!big) console.error(e.message);
  res.status(big ? 413 : e.status || 500).json({ e: big ? 'Ảnh vượt quá 5MB' : 'Lỗi máy chủ' });
});
/*app.listen(process.env.PORT || 10000, PROD ? '0.0.0.0', () => console.log('Chạy tại cổng', process.env.PORT || 10000));*/
const PORT = process.env.PORT || 10000;
app.listen(PORT, '0.0.0.0', () => console.log('Chạy tại cổng', PORT));
