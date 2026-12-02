// Dựng sẵn toàn bộ HTML trang chủ ở máy chủ (SEO): mọi dữ liệu đều được escape.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const L = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => x.split('|').map(y => y.trim()));
const P = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
const cut = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
// "3,2 tỷ" -> 3200, "12 triệu" -> 12 (đơn vị: triệu đồng), "Liên hệ" -> ''
const pv = p => { const m = String(p).replace(/\./g, '').match(/([\d,]+)\s*(t[ỷy]|tr(iệu)?)?/i); if (!m) return ''; let n = parseFloat(m[1].replace(',', '.')); if (isNaN(n)) return ''; if (n >= 1e6) n /= 1e6; else if (/^t/i.test(m[2] || '') && !/^tr/i.test(m[2])) n *= 1000; return Math.round(n); };

module.exports = (s, imgs, base, tsKey, PRODUCTS) => {
  const tel = (s.phone || '').replace(/[^\d+]/g, ''), zl = (s.zalo || '').replace(/\D/g, '');
  const one = slot => imgs.find(i => i.slot === slot), hero = one('hero'), logo = one('logo');
  const title = cut(`${s.name}: ${s.tagline}`, 62), desc = cut(`${s.name}. ${s.tagline} Xem mặt bằng, tiện ích, căn hộ đang bán, cho thuê và nhận bảng giá mới nhất.`, 158);
  const gal = (slot, single) => {
    const l = imgs.filter(i => i.slot === slot);
    return `<div class="gal${single ? ' one' : ''}">` + (l.length
      ? l.map((i, n) => `<figure data-full="${esc(i.url)}" data-cap="${esc(i.cap)}"><img src="${esc(i.url)}" alt="${esc(i.cap || `${s.name} - hình ${n + 1}`)}" loading="lazy" decoding="async">${i.cap ? `<figcaption>${esc(i.cap)}</figcaption>` : ''}</figure>`).join('')
      : Array(single ? 1 : 3).fill('<div class="ph">Ảnh sẽ được cập nhật</div>').join('')) + '</div>';
  };
  // Ảnh của thẻ căn hộ / tin: lấy ảnh cùng vị trí có chú thích trùng tên mục
  const thumb = (slot, name) => { const i = imgs.find(x => x.slot === slot && (x.cap || '').trim().toLowerCase() === name.trim().toLowerCase());
    return i ? `<div class="thumb"><img src="${esc(i.url)}" alt="${esc(name)}" loading="lazy" decoding="async"></div>` : '<div class="thumb"><svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="Chưa có ảnh"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="15.5" cy="8.5" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg></div>'; };
  const ban = L(s.ban), thue = L(s.thue), uniq = a => [...new Set(a.filter(Boolean))];
  const types = uniq([...ban, ...thue].map(r => r[1])), towers = uniq([...ban, ...thue].map(r => r[4]));
  const listing = (slot, rows, all) => `<div class="list${rows.length > 6 ? ' collapsed' : ''}">${rows.map(([a, type, area, price, tower, d]) => `<article class="lst" data-type="${esc(type)}" data-tower="${esc(tower)}" data-price="${pv(price)}">${thumb(slot, a)}<div class="lst-b"><h3>${esc(a)}</h3><p class="meta">${esc([area, price, tower].filter(Boolean).join(' · '))}</p><details><summary>Xem chi tiết</summary>${d ? `<p>${esc(d)}</p>` : ''}<a class="btn sm" href="#tuvan">Nhận tư vấn</a></details></div></article>`).join('')}</div><p class="nores" hidden>Chưa có căn phù hợp với bộ lọc. Hãy thử điều kiện khác hoặc để lại thông tin để được tư vấn.</p>${rows.length > 6 ? `<button class="more" type="button" data-all="${all}">${all}</button>` : ''}`;
  const items = (slot, t) => `<div class="news">${L(t).map(([a, d]) => `<article>${thumb(slot, a)}<div><h3>${esc(a)}</h3><p>${esc(d)}</p></div></article>`).join('')}</div>`;
  const tabs = [['gioithieu', 'Giới thiệu'], ['vitri', 'Vị trí'], ['tienich', 'Tiện ích'], ['thucte', 'Hình ảnh'], ['matbang', 'Mặt bằng'], ['chinhsach', 'Chính sách']];
  const nav = [['top', 'Trang chủ'], ['gioithieu', 'Dự án'], ['ban', 'Bán'], ['thue', 'Cho thuê'], ['tintuc', 'Tin tức'], ['baiviet', 'Bài viết'], ['kygui', 'Ký gửi'], ['tuvan', 'Tư vấn'], ['lienhe', 'Liên hệ']];
  const faq = L(s.faq).filter(x => x[1]);
  const ts = tsKey ? `<div class="cf-turnstile" data-sitekey="${esc(tsKey)}"></div>` : '';
  const sel = (name, label, opts, first) => `<label>${label}<select name="${name}"><option value="">${first}</option>${opts.map(o => `<option>${esc(o)}</option>`).join('')}</select></label>`;
  const common = `<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>${ts}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'RealEstateAgent', name: s.name, url: base + '/', description: s.tagline,
    ...(tel && { telephone: s.phone }), ...(s.email && { email: s.email }), ...(hero && { image: base + hero.url }),
    ...(s.address && { address: { '@type': 'PostalAddress', streetAddress: s.address } }) }];
  if (faq.length) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#193d30">
<link rel="canonical" href="${esc(base)}/">
<meta property="og:type" content="website"><meta property="og:locale" content="vi_VN">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(base)}/"><meta property="og:site_name" content="${esc(s.name)}">
${hero ? `<meta property="og:image" content="${esc(base + hero.url)}"><meta name="twitter:card" content="summary_large_image"><link rel="preload" as="image" href="${esc(hero.url)}">` : ''}
<link rel="stylesheet" href="/style.css">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<script src="/app.js" defer></script>
${tsKey ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : ''}
</head>
<body>
<header class="nav">
  <a href="#top" class="brand">${logo ? `<img src="${esc(logo.url)}" alt="${esc(s.name)}" height="36">` : esc(s.name)}</a>
  <nav class="topmenu" aria-label="Menu chính">${nav.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</nav>
  ${tel ? `<a class="btn sm" href="tel:${esc(tel)}">Hotline: ${esc(s.phone)}</a>` : '<a class="btn sm" href="#tuvan">Nhận bảng giá</a>'}
</header>
<main id="top">
  <section class="hero${hero ? ' has-img' : ''}" id="hero">
    ${hero ? `<img class="hero-bg" src="${esc(hero.url)}" alt="${esc(s.name)}" fetchpriority="high">` : ''}
    <div class="wrap">
      <h1>${esc(s.name)}</h1>
      <p class="lead">${esc(s.tagline)}</p>
      <div class="cta"><a class="btn" href="#gioithieu">Khám phá dự án</a><a class="btn ghost" href="#tuvan">Nhận bảng giá</a></div>
    </div>
  </section>
  <nav class="menu" aria-label="Thông tin dự án"><div class="wrap">${tabs.map(([id, t]) => `<a href="#${id}">${t}</a>`).join('')}</div></nav>

  <section class="search"><div class="wrap"><form id="find">
    <h2>Tìm kiếm căn hộ</h2>
    <div class="fgrid">
      <label>Hình thức<select name="mode"><option value="">Bán / Cho thuê</option><option value="ban">Bán</option><option value="thue">Cho thuê</option></select></label>
      ${sel('type', 'Loại căn hộ', types, 'Tất cả loại căn')}
      <label>Khoảng giá<select name="price" disabled><option value="">Chọn hình thức trước</option></select></label>
      ${sel('tower', 'Tòa tháp', towers, 'Tất cả tòa')}
    </div>
    <button class="btn" type="submit">Tìm kiếm căn hộ</button>
  </form></div></section>

  <section id="gioithieu" class="sec"><div class="wrap">
    <h2>Giới thiệu ${esc(s.name)}</h2>
    <div class="statbox">${L(s.stats).map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>
    <div class="cols"><div class="prose">${P(s.intro).map(p => `<p>${esc(p)}</p>`).join('')}</div>
    <div class="cards">${L(s.highlights).map(([t, d]) => `<div class="card"><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div></div>
  </div></section>

  <section id="vitri" class="sec alt"><div class="wrap">
    <h2>Vị trí và kết nối</h2>
    <div class="cols"><ul class="ticks">${L(s.location).map(([t]) => `<li>${esc(t)}</li>`).join('')}</ul>${gal('vitri', true)}</div>
    <h3>Tiện ích ngoại khu</h3>
    <div class="tl">${L(s.amenities).map(([t, d]) => `<div class="tl-row"><b>${esc(t)}</b><span>${esc(d)}</span></div>`).join('')}</div>
  </div></section>

  <section id="tienich" class="sec"><div class="wrap"><h2>Tiện ích nội khu</h2>${gal('tienich')}</div></section>

  <section id="thucte" class="sec alt"><div class="wrap">
    <h2>Hình ảnh thực tế</h2>${gal('thucte')}
    <h3>Nhà mẫu và căn bàn giao</h3>${gal('nhamau')}
  </div></section>

  <section id="matbang" class="sec"><div class="wrap">
    <h2>Mặt bằng</h2>
    <h3>Mặt bằng từng tầng</h3>${gal('matbang')}
    <h3>Mặt bằng căn hộ</h3>${gal('canho')}
  </div></section>

  <section id="chinhsach" class="sec alt"><div class="wrap">
    <h2>Chính sách bán hàng</h2>
    <div class="pol">${L(s.policies).map(([t, big, d]) => `<article><h3>${esc(t)}</h3><p class="big">${esc(big)}</p><p>${esc(d)}</p></article>`).join('')}</div>
  </div></section>

  <section id="chudautu" class="sec"><div class="wrap">
    <h2>Chủ đầu tư và đối tác</h2>
    <div class="cols"><div class="prose">${P(s.investor).map(p => `<p>${esc(p)}</p>`).join('')}</div>${gal('chudautu', true)}</div>
    <dl class="partners">${L(s.partners).map(([r, n]) => `<div><dt>${esc(r)}</dt><dd>${esc(n)}</dd></div>`).join('')}</dl>
  </div></section>

  <section id="hoidap" class="sec alt"><div class="wrap narrow">
    <h2>Hỏi đáp</h2>
    ${faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
  </div></section>

  <section id="ban" class="sec"><div class="wrap"><h2>Căn hộ ${esc(s.name)} đang bán</h2>${listing('muaban', ban, 'Xem tất cả căn hộ đang bán')}</div></section>
  <section id="thue" class="sec alt"><div class="wrap"><h2>Căn hộ ${esc(s.name)} cho thuê</h2>${listing('chothue', thue, 'Xem tất cả căn hộ cho thuê')}</div></section>
  <section id="tintuc" class="sec"><div class="wrap"><h2>Tin tức ${esc(s.name)}</h2>${items('tintuc', s.news)}</div></section>
  <section id="baiviet" class="sec alt"><div class="wrap"><h2>Bài viết và góc tư vấn</h2>${items('baiviet', s.posts)}</div></section>

  <section id="kygui" class="sec form-sec"><div class="wrap cols">
    <div><h2>Ký gửi bán và cho thuê căn hộ</h2>${P(s.consign).map(p => `<p class="lead">${esc(p)}</p>`).join('')}</div>
    <form class="lead-form" novalidate>
      <input type="hidden" name="need" value="Ký gửi">
      <label>Họ và tên<input name="name" autocomplete="name" maxlength="80" required></label>
      <label>Số điện thoại<input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="14" required></label>
      <label>Bạn muốn<select name="kind"><option>Bán căn hộ</option><option>Cho thuê căn hộ</option></select></label>
      <label>Thông tin căn hộ (tòa, diện tích, giá mong muốn)<textarea name="note" rows="3" maxlength="400"></textarea></label>
      ${common}
      <button class="btn" type="submit">Đăng ký ký gửi</button><p class="msg" role="status"></p>
    </form>
  </div></section>

  <section id="tuvan" class="sec alt"><div class="wrap cols">
    <div><h2>Đăng ký tư vấn</h2><p class="lead">Để lại thông tin, chuyên viên sẽ gọi lại gửi bảng giá, mặt bằng và chính sách mới nhất.</p></div>
    <form class="lead-form" novalidate>
      <label>Họ và tên<input name="name" autocomplete="name" maxlength="80" required></label>
      <label>Số điện thoại<input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="14" required></label>
      <label>Nhu cầu<select name="need"><option>Mua</option><option>Thuê</option><option>Ký gửi</option></select></label>
      ${sel('product', 'Loại căn hộ quan tâm', PRODUCTS, 'Chưa chọn')}
      <label>Nội dung cần tư vấn<textarea name="note" rows="3" maxlength="400"></textarea></label>
      ${common}
      <button class="btn" type="submit">Đăng ký tư vấn</button><p class="msg" role="status"></p>
      <small>Khi gửi thông tin, bạn đồng ý để chúng tôi liên hệ tư vấn.</small>
    </form>
  </div></section>
</main>

<footer class="foot" id="lienhe"><div class="wrap">
  <strong>${esc(s.name)}</strong>
  <ul>${tel ? `<li>Hotline: <a href="tel:${esc(tel)}">${esc(s.phone)}</a></li>` : ''}${zl ? `<li>Zalo: <a href="https://zalo.me/${esc(zl)}" target="_blank" rel="noopener">${esc(s.zalo)}</a></li>` : ''}${s.email ? `<li>Email: <a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li>` : ''}${s.address ? `<li>Địa chỉ: ${esc(s.address)}</li>` : ''}</ul>
  <small>Thông tin đơn vị môi giới và tư vấn. Hình ảnh và thông tin mang tính chất tham khảo, có thể thay đổi theo quyết định của chủ đầu tư.</small>
</div></footer>
<div class="float">${zl ? `<a class="zalo" href="https://zalo.me/${esc(zl)}" target="_blank" rel="noopener">Zalo</a>` : ''}${tel ? `<a class="call" href="tel:${esc(tel)}">Gọi ngay</a>` : ''}</div>
<div class="lb" id="lb" hidden><button type="button" aria-label="Đóng">×</button><img alt=""><p></p></div>
</body>
</html>`;
};
