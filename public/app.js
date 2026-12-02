// Nội dung đã dựng sẵn ở máy chủ. File này chỉ lo tương tác: phóng to ảnh, lọc căn hộ, gửi form.
(() => {
  const $ = id => document.getElementById(id), lb = $('lb');
  document.addEventListener('click', e => {
    const f = e.target.closest('.gal figure[data-full]'); if (!f) return;
    lb.querySelector('img').src = f.dataset.full; lb.querySelector('p').textContent = f.dataset.cap || ''; lb.hidden = false;
  });
  lb.addEventListener('click', () => { lb.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') lb.hidden = true; });

  // Tìm kiếm căn hộ: lọc ngay trên trang theo hình thức, loại căn, giá, tòa
  const find = $('find'), F = find.elements, pr = F.price;
  const R = { ban: [['Dưới 2 tỷ', 0, 2000], ['2 – 4 tỷ', 2000, 4000], ['4 – 6 tỷ', 4000, 6000], ['Trên 6 tỷ', 6000, 1e9]],
              thue: [['Dưới 10 triệu', 0, 10], ['10 – 20 triệu', 10, 20], ['Trên 20 triệu', 20, 1e9]] };
  F.mode.addEventListener('change', () => {
    pr.replaceChildren(new Option(F.mode.value ? 'Tất cả mức giá' : 'Chọn hình thức trước', ''));
    (R[F.mode.value] || []).forEach(([l, a, b]) => pr.add(new Option(l, a + '-' + b))); pr.disabled = !F.mode.value;
  });
  find.addEventListener('submit', e => {
    e.preventDefault(); const m = F.mode.value, [lo, hi] = pr.value ? pr.value.split('-').map(Number) : [0, 0]; let first = null;
    ['ban', 'thue'].forEach(id => {
      const sec = $(id), on = !m || m === id; let n = 0;
      sec.querySelectorAll('.lst').forEach(c => {
        const p = c.dataset.price;
        const ok = on && (!F.type.value || c.dataset.type === F.type.value) && (!F.tower.value || c.dataset.tower === F.tower.value) && (!pr.value || (p !== '' && +p >= lo && +p < hi));
        c.hidden = !ok; n += ok;
      });
      const ls = sec.querySelector('.list'), bt = sec.querySelector('.more'); ls.classList.remove('collapsed'); if (bt) bt.textContent = 'Thu gọn';
      sec.querySelector('.nores').hidden = n > 0 || !on; if (on && n && !first) first = sec;
    });
    ($(first ? first.id : m || 'ban')).scrollIntoView({ behavior: 'smooth' });
  });

  document.querySelectorAll('.more').forEach(b => b.addEventListener('click', () => {
    const c = b.parentNode.querySelector('.list').classList.toggle('collapsed'); b.textContent = c ? b.dataset.all : 'Thu gọn';
  }));

  // Form tư vấn / ký gửi
  let ft = ''; fetch('/api/site').then(r => r.json()).then(d => { ft = d.ft; }).catch(() => {});
  document.querySelectorAll('.lead-form').forEach(f => {
    const msg = f.querySelector('.msg');
    f.addEventListener('submit', async e => {
      e.preventDefault(); msg.className = 'msg'; msg.textContent = 'Đang gửi...';
      const b = Object.fromEntries(new FormData(f)); b.ft = ft; if (b.kind) { b.note = b.kind + '. ' + (b.note || ''); delete b.kind; }
      try {
        const r = await fetch('/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
        const j = await r.json(); if (!r.ok) throw new Error(j.e || 'Gửi không thành công');
        f.reset(); if (window.turnstile) { const w = f.querySelector('.cf-turnstile'); if (w) window.turnstile.reset(w); }
        msg.className = 'msg ok'; msg.textContent = 'Đã nhận thông tin. Chuyên viên sẽ liên hệ với bạn sớm.';
      } catch (x) { msg.className = 'msg bad'; msg.textContent = x.message; }
    });
  });
})();
