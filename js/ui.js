/* EntiRelaTrail — small user-interface helpers */
(function () {
  'use strict';
  // append() would write "null" for empty optional parts: skip null, undefined and false everywhere
  const nativeAppend = Element.prototype.append;
  Element.prototype.append = function (...kids) { return nativeAppend.apply(this, kids.filter((k) => k !== null && k !== undefined && k !== false)); };
  function h(tag, attrs, ...kids) {
    const [t, ...cls] = tag.split('.');
    const n = document.createElement(t || 'div');
    if (cls.length) n.className = cls.join(' ');
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') Object.entries(v).forEach(([p, x]) => { if (p.startsWith('--')) n.style.setProperty(p, x); else n.style[p] = x; });
      else if (k === 'html') n.innerHTML = v;
      else if (k === 'value') n.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected') n[k] = !!v;
      else if (k === 'class') n.className += (n.className ? ' ' : '') + v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    const add = (c) => {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else n.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    };
    kids.forEach(add);
    return n;
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function toast(msg, ms = 2200) {
    const t = h('div.toast', msg); document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }
  function modal(title, body, { narrow = false, actions = [], onClose = null } = {}) {
    const close = () => { m.remove(); document.removeEventListener('keydown', onKey); if (onClose) onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const m = h('div.modal', { onclick: (e) => { if (e.target === m) close(); } },
      h('div.box' + (narrow ? '.narrow' : ''),
        h('div.mhead', h('h2', title), h('div.spacer'), ...actions, h('button.btn', { onclick: close }, t('ui.close'))),
        h('div.mbody', body)));
    document.body.appendChild(m);
    document.addEventListener('keydown', onKey);
    return { close, el: m };
  }
  // in-page dialogs instead of the browser's confirm() and alert()
  function confirmBox(msg, onYes, { yes, no, onNo } = {}) {
    let md = null;
    md = modal(t('ui.confirmTitle'), h('p', { style: { fontSize: '16px', margin: '4px 0 0' } }, msg), {
      narrow: true,
      actions: [h('button.btn', { onclick: () => { md.close(); if (onNo) onNo(); } }, no || t('ui.cancel')), h('button.btn.primary', { onclick: () => { md.close(); onYes(); } }, yes || t('ui.ok'))]
    });
    return md;
  }
  function alertBox(msg) { return modal(t('ui.notice'), h('p', { style: { fontSize: '16px', margin: '4px 0 0' } }, msg), { narrow: true }); }
  function download(name, content, type = 'application/json') {
    const blob = new Blob([content], { type });
    const a = h('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function pickFile(accept) {
    return new Promise((resolve) => {
      const i = h('input', { type: 'file', accept, style: { display: 'none' } });
      i.addEventListener('change', () => {
        const f = i.files[0]; if (!f) return resolve(null);
        const r = new FileReader(); r.onload = () => resolve({ name: f.name, text: r.result }); r.readAsText(f);
      });
      document.body.appendChild(i); i.click(); setTimeout(() => i.remove(), 60000);
    });
  }
  function slug(s) { return (s || 'trace').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'trace'; }

  // line icons (as in FlowLab): UI.icon('book')
  const ICONS = {
    book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5zM4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    ai: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2-2.2-.8 2.2-.8z"/>',
    print: '<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/>',
    download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    pencil: '<path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3"/>',
    save: '<path d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 3v5h7M8 21v-7h8v7"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    exam: '<path d="M9 4h6v3H9zM8 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 12h6M9 16h4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    circle: '<circle cx="12" cy="12" r="8"/>',
    pop: '<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    dock: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16M11 9l-3 3 3 3"/>',
    min: '<path d="M5 12h14"/>',
    chevdown: '<path d="M6 9l6 6 6-6"/>',
    chevup: '<path d="M6 15l6-6 6 6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    restore: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    slides: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8M7 8h6M7 11h10"/>'
  };
  function icon(name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico ico-' + name); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name] || '';
    return s;
  }

  // light / dark theme: kept on <html data-theme>, remembered in localStorage (index.html applies it before drawing)
  const THEME_KEY = 'entirelatrail:theme';
  const theme = {
    get: () => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'),
    set(v) {
      document.documentElement.setAttribute('data-theme', v);
      try { localStorage.setItem(THEME_KEY, v); } catch (e) { /* private mode */ }
    },
    toggle() { theme.set(theme.get() === 'dark' ? 'light' : 'dark'); return theme.get(); }
  };

  // full screen viewer of a set of slides, with its own navigation (onGo: the slide shown, to keep the viewers in step)
  function lightbox(slides, start, onGo) {
    let i = start || 0;
    const capOf = (k) => (slides[k].key ? t(slides[k].key) : (slides[k].caption || ''));
    const many = slides.length > 1;
    const big = h('img', { alt: '' });
    const bcap = h('div.cap'), bcnt = h('div.cnt');
    const dots = h('div.dots');
    const go = (k) => {
      i = (k + slides.length) % slides.length;
      big.src = slides[i].src; big.alt = capOf(i) || 'slide';
      bcap.textContent = capOf(i); bcnt.textContent = `${i + 1} / ${slides.length}`;
      [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i));
      if (onGo) onGo(i);
    };
    if (many) slides.forEach((s, k) => dots.appendChild(h('button', { type: 'button', title: `${k + 1}`, 'aria-label': `${k + 1} / ${slides.length}`, onclick: () => go(k) })));
    const close = () => { lb.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = (e) => {
      if (!lb.isConnected) { document.removeEventListener('keydown', onKey, true); return; }
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(i + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); e.stopPropagation(); go(i - 1); }
      else if (e.key === 'Home') go(0); else if (e.key === 'End') go(slides.length - 1);
    };
    const stage = h('div.lbstage', big,
      many ? h('button.lbnav.prev', { type: 'button', title: t('ui.previous'), 'aria-label': t('ui.previous'), onclick: () => go(i - 1) }, '‹') : null,
      many ? h('button.lbnav.next', { type: 'button', title: t('ui.next'), 'aria-label': t('ui.next'), onclick: () => go(i + 1) }, '›') : null);
    // swipe on touch screens
    let sx = null;
    stage.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    stage.addEventListener('pointerup', (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 50) go(i + (e.clientX < sx ? 1 : -1)); sx = null; });
    stage.addEventListener('click', (e) => { if (e.target === stage) close(); });
    const lb = h('div.lightbox', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('slides.fullscreen') },
      h('div.lbtop', bcap, bcnt, h('button.lbclose', { type: 'button', title: t('ui.close'), 'aria-label': t('ui.close'), onclick: close }, '×')),
      stage,
      h('div.lbbottom', dots, h('div.keys', many ? t('slides.fsKeys') : t('slides.fsClose'))));
    document.body.appendChild(lb);
    document.addEventListener('keydown', onKey, true);
    go(i);
  }

  // slide viewer in the page: carousel + thumbnails + full screen, download, detach into a window
  function slideViewer(slides, { open = true, onDownload = null, onDetach = null } = {}) {
    let i = 0;
    const capOf = (k) => (slides[k].key ? t(slides[k].key) : (slides[k].caption || ''));
    const img = h('img', { alt: '' });
    const cap = h('div.slidecap');
    const count = h('div.count');
    const thumbs = h('div.thumbs');
    const show = (k) => {
      i = (k + slides.length) % slides.length;
      const c = capOf(i);
      img.src = slides[i].src; img.alt = c || 'slide';
      cap.textContent = c;
      count.textContent = `${i + 1} / ${slides.length}`;
      [...thumbs.children].forEach((x, j) => x.classList.toggle('on', j === i));
    };
    slides.forEach((s, k) => thumbs.appendChild(h('img', { src: s.src, alt: s.key ? t(s.key) : '', loading: 'lazy', onclick: () => show(k) })));
    const fullScreen = () => lightbox(slides, i, show);
    img.addEventListener('click', fullScreen);
    const stage = h('div.slidestage', img,
      slides.length > 1 ? h('button.nav.prev', { type: 'button', onclick: () => show(i - 1), title: t('ui.previous') }, '‹') : null,
      slides.length > 1 ? h('button.nav.next', { type: 'button', onclick: () => show(i + 1), title: t('ui.next') }, '›') : null,
      h('button.full', { type: 'button', onclick: fullScreen, title: t('slides.fullscreen') }, icon('expand'), t('slides.fullscreen')),
      count);
    const tools = h('span.slidetools',
      onDownload ? h('button.btn.small.ghost', { type: 'button', title: t('slides.download'), onclick: (e) => onDownload(e.currentTarget) }, icon('download'), t('slides.downloadShort')) : null);
    // two clear buttons on the bar: expand / collapse, and open the slides in a new (floating) window
    const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
    const toggleBtn = h('button.btn.small.sumbtn', { type: 'button', onclick: (e) => { stop(e); d.open = !d.open; } });
    const sumActs = h('span.sumacts', toggleBtn,
      onDetach ? h('button.btn.small.primary', { type: 'button', title: t('slides.detachTitle'), onclick: (e) => { stop(e); onDetach(i); } }, icon('pop'), t('slides.detach')) : null);
    const d = h('details.slides', { open }, h('summary', h('span', t('slides.summary', { n: slides.length })), sumActs),
      h('div.slideview', stage, cap, h('div.slidefoot', slides.length > 1 ? thumbs : h('span'), tools)));
    const drawToggle = () => { toggleBtn.innerHTML = ''; toggleBtn.append(icon(d.open ? 'chevup' : 'chevdown'), d.open ? t('slides.collapse') : t('slides.expand')); toggleBtn.setAttribute('aria-expanded', String(d.open)); };
    d.addEventListener('toggle', drawToggle);
    drawToggle();
    show(0);
    return d;
  }

  // floating window (as the detached panels of FlowLab): moved by the title bar, resized from every edge and corner,
  // reduced to the title bar and restored; it may go past the left, right and bottom edges of the page, but a piece
  // of its title bar always stays visible. Position and size are remembered under its key.
  const wins = {};
  let zTop = 45;
  function floatWin(key, { title = '', iconName = null, buttons = [], body, className = '', label = '', onDblTitle = null, size } = {}) {
    const KEY = 'entirelatrail:win:' + key;
    let g = {};
    try { g = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { g = {}; }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch (e) { /* private mode */ } };
    const W0 = window.innerWidth, H0 = window.innerHeight;
    if (!g.w) { const d = size ? size(W0, H0) : {}; Object.assign(g, { w: 520, h: 420, x: W0 - 540, y: 120 }, d); }
    const titleEl = h('span.fwin-title', title);
    const minBtn = h('button.iconbtn', { type: 'button' });
    const head = h('div.fwin-head', iconName ? icon(iconName) : null, titleEl, h('span.fwin-extra'), h('span.grow'), ...buttons, minBtn);
    const bodyEl = h('div.fwin-body', body);
    const grips = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((ed) => h('div.grip.g-' + ed, { 'data-ed': ed }));
    const win = h('div.fwin' + (className ? '.' + className : ''), { role: 'dialog', 'aria-label': label || title, tabindex: '-1' }, head, bodyEl, ...grips);
    const KEEP = 80;
    const clamp = () => {
      const W = window.innerWidth, H = window.innerHeight, hh = head.offsetHeight || 36;
      if (win.offsetWidth > W) win.style.width = W + 'px';
      if (!g.min && win.offsetHeight > H) win.style.height = H + 'px';
      // past the left edge the visible piece is the right end of the title bar: the buttons plus KEEP px to grab it
      const btn = head.querySelector('button');
      const tools = btn ? head.getBoundingClientRect().right - btn.getBoundingClientRect().left : 0;
      win.style.left = Math.max(KEEP + tools - win.offsetWidth, Math.min(win.offsetLeft, W - KEEP)) + 'px';
      win.style.top = Math.max(0, Math.min(win.offsetTop, H - hh)) + 'px';
    };
    const keep = () => { g.x = win.offsetLeft; g.y = win.offsetTop; g.w = win.offsetWidth; if (!g.min) g.h = win.offsetHeight; save(); };
    const setMin = (min) => {
      g.min = min; save();
      win.classList.toggle('min', min);
      minBtn.innerHTML = ''; minBtn.append(icon(min ? 'restore' : 'min'));
      minBtn.title = min ? t('slides.restore') : t('slides.minimize');
      minBtn.setAttribute('aria-label', minBtn.title);
      minBtn.setAttribute('aria-expanded', String(!min));
      win.style.height = min ? '' : g.h + 'px';
      clamp();
    };
    minBtn.addEventListener('click', () => setMin(!g.min));
    const raise = () => { win.style.zIndex = ++zTop; };
    document.body.appendChild(win);
    Object.assign(win.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' });
    setMin(!!g.min); raise();
    // a double click on the title bar reduces the window to the bar, a second one restores it (detected here,
    // because the drag below takes the pointer and the browser's dblclick does not always arrive; works on touch too)
    let lastDown = 0;
    head.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const now = Date.now();
      if (now - lastDown < 400) { lastDown = 0; e.preventDefault(); if (onDblTitle) onDblTitle(); else setMin(!g.min); return; }
      lastDown = now;
      e.preventDefault(); head.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, ox = win.offsetLeft, oy = win.offsetTop;
      win.classList.add('moving');
      const mv = (ev) => { win.style.left = ox + ev.clientX - sx + 'px'; win.style.top = oy + ev.clientY - sy + 'px'; clamp(); };
      const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); head.removeEventListener('pointercancel', up); win.classList.remove('moving'); keep(); };
      head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up); head.addEventListener('pointercancel', up);
    });
    // a double click on the title bar runs the window's own action (the slides go back into the page) or reduces / expands it
    grips.forEach((gr) => gr.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const ed = gr.dataset.ed;
      if (g.min && !/[ew]/.test(ed)) return;
      e.preventDefault(); e.stopPropagation(); gr.setPointerCapture(e.pointerId); raise();
      const d = { sx: e.clientX, sy: e.clientY, x: win.offsetLeft, y: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight };
      const MW = 260, MH = 200;
      document.body.classList.add('resizing');
      const mv = (ev) => {
        const dx = ev.clientX - d.sx, dy = ev.clientY - d.sy, st = win.style;
        if (ed.includes('e')) st.width = Math.max(MW, d.w + dx) + 'px';
        if (ed.includes('w')) { const w = Math.max(MW, d.w - dx); st.width = w + 'px'; st.left = d.x + d.w - w + 'px'; }
        if (!g.min && ed.includes('s')) st.height = Math.max(MH, d.h + dy) + 'px';
        if (!g.min && ed.includes('n')) { const hh = Math.max(MH, Math.min(d.h - dy, d.y + d.h)); st.height = hh + 'px'; st.top = d.y + d.h - hh + 'px'; }
      };
      const up = () => { gr.removeEventListener('pointermove', mv); gr.removeEventListener('pointerup', up); gr.removeEventListener('pointercancel', up); document.body.classList.remove('resizing'); clamp(); keep(); };
      gr.addEventListener('pointermove', mv); gr.addEventListener('pointerup', up); gr.addEventListener('pointercancel', up);
    }));
    win.addEventListener('pointerdown', () => { raise(); if (!win.contains(document.activeElement)) win.focus({ preventScroll: true }); }, true);
    if (window.ResizeObserver) { let tm = null; new ResizeObserver(() => { clearTimeout(tm); tm = setTimeout(() => { if (win.isConnected && !document.body.classList.contains('resizing')) keep(); }, 250); }).observe(win); }
    const onResize = () => { if (!win.isConnected) { window.removeEventListener('resize', onResize); return; } clamp(); };
    window.addEventListener('resize', onResize);
    const api = {
      el: win, head, body: bodyEl,
      setTitle(x) { titleEl.textContent = x; titleEl.title = x; },
      setExtra(x) { const ex = head.querySelector('.fwin-extra'); ex.innerHTML = ''; if (x != null) ex.append(x); },
      setBody(x) { bodyEl.innerHTML = ''; bodyEl.append(x); },
      restore() { if (g.min) setMin(false); raise(); win.focus({ preventScroll: true }); },
      isMin: () => !!g.min,
      close() { win.remove(); delete wins[key]; }
    };
    api.setTitle(title);
    if (wins[key]) wins[key].close();
    wins[key] = api;
    return api;
  }

  // the slides of the step in a floating window, kept while the student moves between the steps
  const slideWin = (() => {
    const KEY = 'entirelatrail:slidewin';
    let st = {};
    try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { st = {}; }
    // geometry of the first versions -> the generic window
    if (st.w && !localStorage.getItem('entirelatrail:win:slides')) { try { localStorage.setItem('entirelatrail:win:slides', JSON.stringify({ x: st.x, y: st.y, w: st.w, h: st.h, min: st.min })); } catch (e) { /* */ } }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ float: !!st.float })); } catch (e) { /* private mode */ } };
    let fw = null, cur = null, i = 0, els = null;
    const capOf = (k) => (cur.slides[k].key ? t(cur.slides[k].key) : (cur.slides[k].caption || ''));
    const go = (k) => {
      if (!cur || !els) return;
      i = (k + cur.slides.length) % cur.slides.length;
      const c = capOf(i);
      els.img.src = cur.slides[i].src; els.img.alt = c || 'slide';
      els.scroll.scrollTop = 0;
      els.cap.textContent = c; els.cap.title = c;
      els.count.textContent = `${i + 1} / ${cur.slides.length}`;
      [...els.thumbs.children].forEach((x, j) => x.classList.toggle('on', j === i));
      cur.i = i;
    };
    function build() {
      els = { img: h('img', { alt: '' }), cap: h('div.sw-cap'), count: h('span.sw-count'), thumbs: h('div.thumbs') };
      const many = cur.slides.length > 1;
      cur.slides.forEach((s, k) => els.thumbs.appendChild(h('img', { src: s.src, alt: s.key ? t(s.key) : '', loading: 'lazy', onclick: () => go(k) })));
      // the slide takes the width of the window (page width); if it is taller than the window it scrolls
      els.scroll = h('div.sw-scroll', els.img);
      const stage = h('div.sw-stage', els.scroll,
        many ? h('button.nav.prev', { type: 'button', onclick: () => go(i - 1), title: t('ui.previous'), 'aria-label': t('ui.previous') }, '‹') : null,
        many ? h('button.nav.next', { type: 'button', onclick: () => go(i + 1), title: t('ui.next'), 'aria-label': t('ui.next') }, '›') : null);
      els.img.addEventListener('dblclick', () => lightbox(cur.slides, i, go));
      const W = window.innerWidth, H = window.innerHeight;
      fw = floatWin('slides', {
        title: cur.title, iconName: 'slides', className: 'slidewin', label: t('slides.winLabel'),
        body: h('div.sw-body', stage, els.cap, many ? els.thumbs : null),
        buttons: [
          cur.onDownload ? h('button.iconbtn', { type: 'button', title: t('slides.download'), 'aria-label': t('slides.download'), onclick: (e) => cur.onDownload(e.currentTarget) }, icon('download')) : null,
          h('button.iconbtn', { type: 'button', title: t('slides.fullscreen'), 'aria-label': t('slides.fullscreen'), onclick: () => lightbox(cur.slides, i, go) }, icon('expand')),
          h('button.iconbtn', { type: 'button', title: t('slides.dockTitle'), 'aria-label': t('slides.dockTitle'), onclick: () => api.dock() }, icon('dock'))].filter(Boolean),
        size: () => { const w = Math.min(560, Math.max(320, Math.round(W * 0.38))); const hh = Math.min(H - 80, Math.round(w * 0.62) + 110); return { w, h: hh, x: W - w - 16, y: Math.min(120, Math.max(8, H - hh - 8)) }; }
      });
      fw.setExtra(els.count);
      // arrows change slide while the window has the focus
      fw.el.addEventListener('keydown', (e) => {
        if (e.target.closest('input, textarea, select')) return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go(i + 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(i - 1); }
      });
    }
    const same = (a, b) => a && b && a.length === b.length && a.every((x, k) => x.src === b[k].src);
    const api = {
      isFloat: () => !!st.float,
      onDock: null,
      // shows the slides of a step in the window (keeps the slide shown when the step does not change)
      show(slides, title, onDownload) {
        const keepI = cur && same(cur.slides, slides) ? (cur.i || 0) : 0;
        if (fw && !(cur && same(cur.slides, slides))) api.hide();
        cur = { slides, title, onDownload, i: keepI };
        if (!fw || !fw.el.isConnected) build();
        fw.setTitle(title);
        go(keepI);
      },
      detach(slides, title, onDownload, start = 0) {
        st.float = true; save();
        api.hide();
        cur = null;
        api.show(slides, title, onDownload);
        go(start);
        fw.restore();
      },
      dock() { st.float = false; save(); api.hide(); if (api.onDock) api.onDock(); },
      restore() { if (fw) fw.restore(); },
      hide() { if (fw) { fw.close(); fw = null; } }
    };
    return api;
  })();

  // SHA-256 (fallback when crypto.subtle is not available, e.g. when the page is opened from disk)
  function sha256js(ascii) {
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = 2 ** 32; let result = '';
    const words = []; const asciiBitLength = ascii.length * 8;
    const hash = []; const k = [];
    let primeCounter = 0; const isComposite = {};
    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (candidate ** 0.5 * maxWord) | 0;
        k[primeCounter++] = (candidate ** (1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (let i = 0; i < ascii.length; i++) { const j = ascii.charCodeAt(i); words[i >> 2] |= j << ((3 - i) % 4) * 8; }
    words[words.length] = (asciiBitLength / maxWord) | 0; words[words.length] = asciiBitLength;
    let H = hash.slice(0, 8);
    for (let j = 0; j < words.length;) {
      const w = words.slice(j, j += 16); const old = H;
      H = H.slice(0, 8);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = H[0], e = H[4];
        const t1 = H[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & H[5]) ^ (~e & H[6])) + k[i] +
          (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & H[1]) ^ (a & H[2]) ^ (H[1] & H[2]));
        H = [(t1 + t2) | 0].concat(H); H[4] = (H[4] + t1) | 0; H.length = 8;
      }
      for (let i = 0; i < 8; i++) H[i] = (H[i] + old[i]) | 0;
    }
    for (let i = 0; i < 8; i++) for (let j = 3; j + 1; j--) { const b = (H[i] >> (j * 8)) & 255; result += (b < 16 ? '0' : '') + b.toString(16); }
    return result;
  }
  async function sha256(text) {
    const utf8 = unescape(encodeURIComponent(text));
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* use the fallback */ }
    return sha256js(utf8);
  }

  window.UI = { h, esc, toast, modal, confirm: confirmBox, alert: alertBox, download, pickFile, slug, slideViewer, slideWin, floatWin, lightbox, sha256, icon, theme };
})();
