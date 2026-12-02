(() => {
  const root = document.getElementById('root'); let csrf = '';
  const E = (t, a = {}, ...k) => { const e = document.createElement(t);
    for (const [x, v] of Object.entries(a)) x === 'on' ? Object.entries(v).forEach(([n, f]) => e.addEventListener(n, f)) : x in e ? e[x] = v : e.setAttribute(x, v);
    k.flat().forEach(c => e.append(c)); return e; };
  const api = async (p, o = {}) => {
    o.headers = { ...(o.headers || {}), 'x-csrf': csrf }; o.credentials = 'same-origin';
    if (o.json) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(o.json); }
    const r = await fetch('/api/admin' + p, o); const d = await r.json().catch(() => ({}));
    if (r.status === 401 && p !== '/login') { login(); throw new Error('Hết phiên đăng nhập'); }
    if (!r.ok) throw new Error(d.e || 'Có lỗi xảy ra'); return d; };
  const note = (el, t, bad) => { el.textContent = t; el.className = bad ? 'bad' : 'ok'; };

  function login() {
    let u, p, m;
    root.replaceChildren(E('form', { className: 'box', on: { submit: async e => { e.preventDefault();
      try { csrf = (await api('/login', { method: 'POST', json: { u: u.value, p: p.value } })).csrf; shell(); } catch (x) { note(m, x.message, 1); } } } },
      E('h1', {}, 'Đăng nhập quản trị'),
      u = E('input', { placeholder: 'Tài khoản', autocomplete: 'username', required: true }),
      p = E('input', { type: 'password', placeholder: 'Mật khẩu', autocomplete: 'current-password', required: true }),
      E('button', { className: 'btn' }, 'Đăng nhập'), m = E('p')));
  }

  function shell() {
    const body = E('div', { className: 'panel' });
    const tabs = { 'Nội dung': content, 'Hình ảnh': images, 'Khách đăng ký': leads, 'Đổi mật khẩu': password };
    const bar = E('div', { className: 'tabs' }, Object.entries(tabs).map(([n, f]) => E('button', { type: 'button', on: { click: () => { body.replaceChildren(); f(body); } } }, n)),
      E('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Xem trang'),
      E('button', { type: 'button', on: { click: async () => { await api('/logout', { method: 'POST' }); login(); } } }, 'Đăng xuất'));
    root.replaceChildren(bar, body); content(body);
  }

  async function content(box) {
    const d = await api('/settings'), v = {}, m = E('p');
    const form = E('form', { className: 'stack', on: { submit: async e => { e.preventDefault();
      try { await api('/settings', { method: 'PUT', json: { values: v } }); note(m, 'Đã lưu'); } catch (x) { note(m, x.message, 1); } } } },
      d.fields.map(([k, l, t]) => { v[k] = d.values[k] || '';
        const inp = E(t === 't' ? 'textarea' : 'input', { value: v[k], rows: 5, maxLength: 6000, on: { input: e => { v[k] = e.target.value; } } });
        return E('label', {}, l, inp); }),
      E('button', { className: 'btn' }, 'Lưu thay đổi'), m);
    box.replaceChildren(E('h2', {}, 'Nội dung trang'), E('p', { className: 'hint' }, 'Số điện thoại, Zalo, email để trống thì trang sẽ tự ẩn nút gọi.'), form);
  }

  async function images(box) {
    const d = await api('/images'); box.replaceChildren(E('h2', {}, 'Hình ảnh'));
    Object.entries(d.slots).forEach(([slot, label]) => {
      const m = E('p'), file = E('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', multiple: true }), cap = E('input', { placeholder: 'Chú thích (tùy chọn)', maxLength: 120 });
      const up = E('form', { className: 'row', on: { submit: async e => { e.preventDefault(); if (!file.files.length) return;
        const fd = new FormData(); fd.append('slot', slot); fd.append('caption', cap.value); [...file.files].forEach(f => fd.append('files', f));
        try { await api('/images', { method: 'POST', body: fd }); images(box); } catch (x) { note(m, x.message, 1); } } } }, file, cap, E('button', { className: 'btn sm' }, 'Tải lên'));
      const th = E('div', { className: 'thumbs' }, d.imgs.filter(i => i.slot === slot).map(i => E('figure', {},
        E('img', { src: '/uploads/' + i.file, alt: '' }), E('figcaption', {}, i.caption || ''),
        E('button', { type: 'button', on: { click: async () => { if (confirm('Xóa ảnh này?')) { await api('/images/' + i.id, { method: 'DELETE' }); images(box); } } } }, 'Xóa'))));
      box.append(E('section', { className: 'slot' }, E('h3', {}, label), up, m, th));
    });
  }

  async function leads(box) {
    const d = await api('/leads');
    box.replaceChildren(E('h2', {}, 'Khách đăng ký (' + d.length + ')'), E('a', { className: 'btn sm', href: '/api/admin/leads.csv' }, 'Tải CSV'),
      E('div', { className: 'scroll' }, E('table', {}, E('thead', {}, E('tr', {}, ['Thời gian', 'Họ tên', 'Điện thoại', 'Sản phẩm', 'Ghi chú', ''].map(h => E('th', {}, h)))),
        E('tbody', {}, d.map(r => E('tr', {}, [r.created_at, r.name, r.phone, r.product, r.note].map(x => E('td', {}, x || '')),
          E('td', {}, E('button', { type: 'button', on: { click: async () => { if (confirm('Xóa khách này?')) { await api('/leads/' + r.id, { method: 'DELETE' }); leads(box); } } } }, 'Xóa'))))))));
  }

  function password(box) {
    let c, n, m;
    box.replaceChildren(E('h2', {}, 'Đổi mật khẩu'), E('form', { className: 'stack', on: { submit: async e => { e.preventDefault();
      try { await api('/password', { method: 'POST', json: { cur: c.value, next: n.value } }); note(m, 'Đã đổi mật khẩu'); e.target.reset(); } catch (x) { note(m, x.message, 1); } } } },
      E('label', {}, 'Mật khẩu hiện tại', c = E('input', { type: 'password', autocomplete: 'current-password', required: true })),
      E('label', {}, 'Mật khẩu mới (ít nhất 12 ký tự)', n = E('input', { type: 'password', autocomplete: 'new-password', minLength: 12, required: true })),
      E('button', { className: 'btn' }, 'Đổi mật khẩu'), m = E('p')));
  }

  fetch('/api/admin/me', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : Promise.reject()).then(d => { csrf = d.csrf; shell(); }).catch(login);
})();
