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
      else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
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
  function modal(title, body, { narrow = false, actions = [] } = {}) {
    const close = () => { m.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const m = h('div.modal', { onclick: (e) => { if (e.target === m) close(); } },
      h('div.box' + (narrow ? '.narrow' : ''),
        h('div.mhead', h('h2', title), h('div.spacer'), ...actions, h('button.btn', { onclick: close }, t('ui.close') + ' ✕')),
        h('div.mbody', body)));
    document.body.appendChild(m);
    document.addEventListener('keydown', onKey);
    return { close, el: m };
  }
  // in-page dialogs instead of the browser's confirm() and alert()
  function confirmBox(msg, onYes, { yes, no } = {}) {
    let md = null;
    md = modal(t('ui.confirmTitle'), h('p', { style: { fontSize: '16px', margin: '4px 0 0' } }, msg), {
      narrow: true,
      actions: [h('button.btn', { onclick: () => md.close() }, no || t('ui.cancel')), h('button.btn.primary', { onclick: () => { md.close(); onYes(); } }, yes || t('ui.ok'))]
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

  // slide viewer: carousel + thumbnails + full screen
  function slideViewer(slides, { open = true } = {}) {
    let i = 0;
    const img = h('img', { alt: '' });
    const cap = h('div.slidecap');
    const count = h('div.count');
    const thumbs = h('div.thumbs');
    const show = (k) => {
      i = (k + slides.length) % slides.length;
      const c = slides[i].key ? t(slides[i].key) : (slides[i].caption || '');
      img.src = slides[i].src; img.alt = c || 'slide';
      cap.textContent = c;
      count.textContent = `${i + 1} / ${slides.length}`;
      [...thumbs.children].forEach((t, j) => t.classList.toggle('on', j === i));
    };
    slides.forEach((s, k) => thumbs.appendChild(h('img', { src: s.src, alt: s.key ? t(s.key) : '', loading: 'lazy', onclick: () => show(k) })));
    img.addEventListener('click', () => {
      const lb = h('div.lightbox', { onclick: () => lb.remove() }, h('img', { src: slides[i].src }));
      document.body.appendChild(lb);
    });
    const stage = h('div.slidestage', img,
      slides.length > 1 ? h('button.nav.prev', { onclick: () => show(i - 1), title: t('ui.previous') }, '‹') : null,
      slides.length > 1 ? h('button.nav.next', { onclick: () => show(i + 1), title: t('ui.next') }, '›') : null,
      count);
    const d = h('details.slides', { open }, h('summary', '📖 ' + t('slides.summary', { n: slides.length })),
      h('div.slideview', stage, cap, slides.length > 1 ? thumbs : null));
    show(0);
    return d;
  }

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

  window.UI = { h, esc, toast, modal, confirm: confirmBox, alert: alertBox, download, pickFile, slug, slideViewer, sha256 };
})();
