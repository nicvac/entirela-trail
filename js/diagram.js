/* EntiRelaTrail — graphical E-R schema editor (SVG, crow's foot notation as in the slides). */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const FONT = '"Atkinson Hyperlegible", system-ui, -apple-system, "Segoe UI", sans-serif';
  const LH = 17, PAD = 8, TITLE_H = 25, FS = 13, FT = 13; // compact sizes: line height, padding, title bar, font sizes
  const KEY_RED = '#d62828'; // key attributes, as in the slides
  // colours come from CSS variables (--d-*), so the schema follows the light/dark theme and printing;
  // an exported image always uses the light values below
  const LIGHT = { paper: '#fdfefe', ink: '#17222d', ink2: '#4c5b69', sel: '#0c6c80', label: '#fdfefe', rlabel: '#9c2c6b', type: '#13806a', from: '#2e6fb0', art: '#7b52ae', derived: '#b8540b', removed: '#c23a3a', tint: '.16' };
  const CSS = (v) => `
.d-box{fill:${v('paper')};stroke-width:1.8}
.d-tint{fill-opacity:${v('tint')};stroke:none}
.er-ent.sel .d-ring{stroke:${v('sel')};stroke-width:3;fill:none}
.er-ent:not(.sel) .d-ring{display:none}
.d-title{fill:${v('ink')}}
.d-line{stroke:${v('ink')}}
.d-txt{fill:${v('ink')}}
.d-o{fill:${v('paper')};stroke:${v('ink')}}
.d-tri{fill:${v('paper')};stroke:${v('ink')}}
.d-tri.total{fill:${v('ink')}}
.er-rel.sel .d-line,.er-gen.sel .d-line,.er-gen.sel .d-tri,.er-rel.sel .d-o{stroke:${v('sel')}}
.er-rel.sel .d-txt,.er-gen.sel .d-tri.total,.er-rlabel.sel .d-ltitle{fill:${v('sel')}}
.er-rel.removed .d-line,.er-rel.removed .d-o{stroke:${v('removed')}}
.er-rel.removed .d-txt,.er-rlabel.removed .d-ltitle{fill:${v('removed')}}
.er-rel.added .d-line,.er-rel.added .d-o{stroke:${v('type')}}.er-rlabel.added .d-ltitle{fill:${v('type')}}.er-rlabel.added .d-lbg{stroke:${v('type')}}
.er-rlabel.derived:not(.removed) .d-ltitle{fill:${v('derived')}}.er-rlabel.derived:not(.removed) .d-lbg{stroke:${v('derived')}}
.er-ent.added .d-box{stroke:${v('type')};stroke-width:2.5}
.d-lbg{fill:${v('label')};stroke:${v('rlabel')};stroke-width:1.2}
.er-rlabel.sel .d-lbg{stroke:${v('sel')};stroke-width:2}
.d-ltitle{fill:${v('rlabel')}}
.d-ltxt{fill:${v('ink2')}}
.d-a{fill:${v('ink')}}.d-a-type{fill:${v('type')}}.d-a-from{fill:${v('from')}}.d-a-art{fill:${v('art')}}.d-a-der{fill:${v('derived')}}.d-a-rem{fill:${v('removed')}}
.er-svg text{font-family:${FONT}}`;
  const TINTS = ['#e4572e', '#2e86de', '#17a589', '#8e44ad', '#d4a017', '#c0392b', '#16a085', '#d35400', '#e84393', '#6d4c41', '#0097a7'];
  const tintOf = (name) => { let k = 0; for (const c of String(name || '').toLowerCase()) k = (k * 31 + c.charCodeAt(0)) >>> 0; return TINTS[k % TINTS.length]; };
  function injectCSS() {
    if (document.getElementById('er-style')) return;
    const st = document.createElement('style'); st.id = 'er-style';
    st.textContent = CSS((k) => `var(--d-${k})`);
    document.head.appendChild(st);
  }
  let ctx;
  const measure = (t, size = 16, bold = false) => {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    return ctx.measureText(t).width;
  };
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const card = (a) => (String(a.min) === '1' && String(a.max) === '1') ? '' : ` (${a.min},${a.max})`;

  function attrLines(attrs, o) {
    const lines = [];
    attrs.forEach((a) => {
      let t = '- ' + a.name + card(a);
      if (o.showTypes && a.type && !(a.sub || []).length) t += ' : ' + a.type;
      if (a.unique) t += ' [U]';
      lines.push({ a, text: t, indent: 0 });
      (a.sub || []).forEach((s, i) => {
        let st = (i === a.sub.length - 1 ? '└ ' : '├ ') + s.name + card(s);
        if (o.showTypes && s.type) st += ' : ' + s.type;
        lines.push({ a: s, text: st, indent: 1, parent: a });
      });
    });
    return lines;
  }
  function boxSize(e, o) {
    const lines = attrLines(e.attrs, o);
    let w = measure(e.name.toUpperCase(), FT, true) + 2 * PAD;
    lines.forEach((l) => { w = Math.max(w, measure(l.text, FS) + 2 * PAD + l.indent * 14); });
    w = Math.max(96, Math.ceil(w));
    const h = TITLE_H + Math.max(1, lines.length) * LH + (lines.length ? 6 : 0);
    return { w, h, lines };
  }
  function clip(b, cx, cy, tx, ty) { // point on the border of box b towards (tx,ty)
    const dx = tx - cx, dy = ty - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    const sx = dx ? (b.w / 2) / Math.abs(dx) : Infinity, sy = dy ? (b.h / 2) / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy);
    return { x: cx + dx * s, y: cy + dy * s };
  }
  function drawEnd(g, P, u, min, max, color) {
    const n = { x: -u.y, y: u.x };
    const at = (d, k = 0) => ({ x: P.x + u.x * d + n.x * k, y: P.y + u.y * d + n.y * k });
    const line = (a, b) => el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: 'd-line', 'stroke-width': 2 }, g);
    // a cardinality not defined yet ('' : step 6 starts so) draws no symbol: just the line
    const noMax = max === '' || max === undefined, noMin = min === '' || min === undefined;
    if (noMax && noMin) return;
    const many = !noMax && String(max) !== '1';
    if (noMax) { /* only the minimum */ } else if (many) {
      const q = at(16);
      line(q, at(0, 9)); line(q, at(0, -9)); line(q, at(0));
      if (String(max) !== 'N') { const t = at(14, 14); el('text', { x: t.x, y: t.y + 5, 'font-size': 12, class: 'd-txt', 'text-anchor': 'middle' }, g).textContent = max; }
    } else line(at(9, 8), at(9, -8));
    const d = many ? 26 : 22;
    if (noMin) return;
    if (String(min) === '0') el('circle', { cx: at(d).x, cy: at(d).y, r: 5, class: 'd-o', 'stroke-width': 2 }, g);
    else line(at(d - 2, 8), at(d - 2, -8));
  }

  function create(container, opts = {}) {
    const st = { model: null, view: null, sel: null, multi: new Set(), opts: Object.assign({ editable: true, showTypes: false, showRemoved: true }, opts) };
    injectCSS();
    container.classList.add('er-wrap');
    const svg = el('svg', { class: 'er-svg', tabindex: 0 });
    container.innerHTML = '';
    container.appendChild(svg);
    const tools = document.createElement('div');
    tools.className = 'er-tools';
    tools.innerHTML = `<button type="button" data-z="in" title="${t('er.zoomIn')}">+</button><button type="button" data-z="out" title="${t('er.zoomOut')}">−</button><button type="button" data-z="fit" title="${t('er.fit')}">⤢</button><label title="${t('er.showTypesTitle')}"><input type="checkbox" data-z="types"> ${t('er.types')}</label>`;
    container.appendChild(tools);
    tools.addEventListener('click', (ev) => {
      const z = ev.target.getAttribute('data-z');
      if (z === 'in') zoom(0.8); else if (z === 'out') zoom(1.25); else if (z === 'fit') fit();
    });
    tools.querySelector('[data-z=types]').addEventListener('change', (ev) => { st.opts.showTypes = ev.target.checked; render(); });

    function zoom(f, cx, cy) {
      const v = st.view; if (!v) return;
      cx = cx === undefined ? v.x + v.w / 2 : cx; cy = cy === undefined ? v.y + v.h / 2 : cy;
      st.view = { x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f, w: v.w * f, h: v.h * f };
      applyView();
    }
    function applyView() { const v = st.view; svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`); }
    function bounds() {
      const m = st.model; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      (m ? m.entities : []).forEach((e) => { const b = boxSize(e, st.opts); x0 = Math.min(x0, e.x); y0 = Math.min(y0, e.y); x1 = Math.max(x1, e.x + b.w + 110); y1 = Math.max(y1, e.y + b.h + 40); });
      if (x0 === Infinity) return { x: 0, y: 0, w: 900, h: 500 };
      return { x: x0 - 40, y: y0 - 40, w: Math.max(400, x1 - x0 + 80), h: Math.max(300, y1 - y0 + 80) };
    }
    function fit() {
      const b = bounds();
      const r = container.clientWidth / Math.max(1, container.clientHeight);
      // spare room goes to the sides, or below the schema: a short schema starts at the top of a tall area
      if (b.w / b.h < r) { const nw = b.h * r; b.x -= (nw - b.w) / 2; b.w = nw; } else { const nh = b.w / r; b.y -= Math.min((nh - b.h) / 2, 30); b.h = nh; }
      st.view = b; applyView();
    }
    const toSvg = (ev) => { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
    // the mouse wheel (and two fingers on the trackpad) scrolls the main page; the schema moves by dragging it;
    // the zoom is the trackpad pinch (a wheel event with ctrlKey, also Ctrl + wheel)
    const at = (ev) => { try { return svg.getScreenCTM() ? toSvg(ev) : null; } catch (e) { return null; } };
    container.addEventListener('wheel', (ev) => {
      if (!st.view || !ev.ctrlKey || !ev.deltaY) return;
      ev.preventDefault(); ev.stopPropagation();
      
      const p = at(ev);
      zoom(Math.min(1.25, Math.max(0.8, Math.exp(ev.deltaY * 0.01))), p ? p.x : undefined, p ? p.y : undefined);
    }, { passive: false });
    // Safari on the Mac sends the pinch as gesture events
    let gScale = 1;
    container.addEventListener('gesturestart', (ev) => { ev.preventDefault(); gScale = 1; });
    container.addEventListener('gesturechange', (ev) => {
      ev.preventDefault();
      const p = at(ev);
      zoom(gScale / ev.scale, p ? p.x : undefined, p ? p.y : undefined); gScale = ev.scale;
    });

    let drag = null;
    // an entity moves with all its children (and their children); several selected entities move together
    const isSel = (id) => st.sel === id || st.multi.has(id);
    const movingGroup = (ent) => {
      const m = st.model, out = new Set();
      const start = st.multi.has(ent.id) && st.multi.size > 1 ? m.entities.filter((e) => st.multi.has(e.id)) : [ent];
      const add = (e) => {
        if (!e || out.has(e)) return;
        out.add(e);
        m.generalizations.filter((g) => g.parent === e.id).forEach((g) => g.children.forEach((c) => add(m.entities.find((x) => x.id === c))));
      };
      start.forEach(add);
      return [...out].map((e) => ({ e, ox: e.x, oy: e.y }));
    };
    svg.addEventListener('pointerdown', (ev) => {
      const hit = ev.target.closest('[data-id]');
      const p = toSvg(ev);
      if (hit) {
        const id = hit.getAttribute('data-id'), kind = hit.getAttribute('data-kind');
        const ent = kind === 'entity' ? st.model.entities.find((e) => e.id === id) : null;
        drag = { id, kind, ent, group: ent ? movingGroup(ent) : [], toggle: ev.ctrlKey || ev.metaKey, sx: p.x, sy: p.y, moved: false };
      } else drag = { pan: true, sx: ev.clientX, sy: ev.clientY, v: Object.assign({}, st.view), moved: false };
      svg.setPointerCapture(ev.pointerId);
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      if (drag.pan) {
        const k = st.view.w / svg.clientWidth;
        const dx = (ev.clientX - drag.sx) * k, dy = (ev.clientY - drag.sy) * k;
        if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
        st.view = Object.assign({}, drag.v, { x: drag.v.x - dx, y: drag.v.y - dy }); applyView();
      } else if (drag.ent && st.opts.editable !== false) {
        const p = toSvg(ev);
        const dx = p.x - drag.sx, dy = p.y - drag.sy;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        if (drag.moved) { drag.group.forEach((o) => { o.e.x = Math.round(o.ox + dx); o.e.y = Math.round(o.oy + dy); }); render(); }
      }
    });
    svg.addEventListener('pointerup', () => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.pan) { if (!d.moved) { st.sel = null; st.multi.clear(); render(); st.opts.onSelect && st.opts.onSelect(null); } return; }
      if (d.moved) { st.opts.onChange && st.opts.onChange('move'); return; }
      if (d.toggle) {
        // Ctrl / Cmd + click adds the element to the selection, or takes it out
        if (st.sel) st.multi.add(st.sel);
        if (st.multi.has(d.id)) st.multi.delete(d.id); else st.multi.add(d.id);
        const last = [...st.multi].pop() || null;
        st.sel = last; if (st.multi.size < 2) st.multi.clear();
        render();
        const kindOf = (id) => { const n = svg.querySelector(`[data-id="${id}"]`); return n ? n.getAttribute('data-kind') : null; };
        st.opts.onSelect && st.opts.onSelect(last ? { kind: kindOf(last), id: last } : null);
        return;
      }
      st.sel = d.id; st.multi.clear(); render();
      st.opts.onSelect && st.opts.onSelect({ kind: d.kind, id: d.id });
    });

    function render() {
      const m = st.model; svg.innerHTML = '';
      if (!st.view) fit(); else applyView();
      if (!m) return;
      el('defs', {}, svg).innerHTML = '<filter id="er-sh" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".12"/></filter>';
      const boxes = {};
      m.entities.forEach((e) => { boxes[e.id] = Object.assign(boxSize(e, st.opts), { x: e.x, y: e.y }); });
      // children of a hierarchy always stay below their parent: when the parent grows (a new attribute) the children
      // move down together, so the triangle and the arcs never cross the boxes
      const GEN_GAP = 56;
      for (let pass = 0; pass < 5; pass++) {
        let shifted = false;
        m.generalizations.forEach((g) => {
          const pb = boxes[g.parent]; if (!pb) return;
          const kids = g.children.filter((c) => c !== g.parent && boxes[c]);
          if (!kids.length) return;
          const need = pb.y + pb.h + GEN_GAP;
          const top = Math.min(...kids.map((c) => boxes[c].y));
          if (top >= need) return;
          const dy = Math.ceil(need - top);
          kids.forEach((c) => { const e = m.entities.find((x) => x.id === c); boxes[c].y += dy; if (e) e.y = boxes[c].y; });
          shifted = true;
        });
        if (!shifted) break;
      }
      m.entities.forEach((e) => { if (boxes[e.id]) e.y = boxes[e.id].y; });
      const gLines = el('g', {}, svg), gBoxes = el('g', {}, svg), gLabels = el('g', {}, svg);
      // hierarchies
      m.generalizations.forEach((g) => {
        const pb = boxes[g.parent]; if (!pb) return;
        const kids = g.children.map((c) => boxes[c]).filter(Boolean); if (!kids.length) return;
        const ax = pb.x + pb.w / 2, ay = pb.y + pb.h;
        const top = Math.min(...kids.map((k) => k.y));
        const gg = el('g', { 'data-id': g.id, 'data-kind': 'gen', class: 'er-gen' + (isSel(g.id) ? ' sel' : '') }, gLines);
        const col = null;
        el('polygon', { points: `${ax},${ay} ${ax - 11},${ay + 16} ${ax + 11},${ay + 16}`, class: 'd-tri' + (g.total ? ' total' : ''), 'stroke-width': 2 }, gg);
        if (top > ay + 40) {
          const bus = Math.max(ay + 30, top - 24);
          el('line', { x1: ax, y1: ay + 16, x2: ax, y2: bus, class: 'd-line', 'stroke-width': 2 }, gg);
          const xs = kids.map((k) => k.x + k.w / 2).concat([ax]);
          el('line', { x1: Math.min(...xs), y1: bus, x2: Math.max(...xs), y2: bus, class: 'd-line', 'stroke-width': 2 }, gg);
          kids.forEach((k) => el('line', { x1: k.x + k.w / 2, y1: bus, x2: k.x + k.w / 2, y2: k.y, class: 'd-line', 'stroke-width': 2 }, gg));
        } else kids.forEach((k) => el('line', { x1: ax, y1: ay + 16, x2: k.x + k.w / 2, y2: k.y, class: 'd-line', 'stroke-width': 2 }, gg));
        el('rect', { x: ax - 14, y: ay - 2, width: 28, height: 22, fill: 'transparent' }, gg);
      });
      // relationships
      const pairCount = {};
      m.relationships.forEach((r) => {
        const [a, b] = r.ends.map((e) => boxes[e.entity]);
        if (!a || !b) return;
        const key = [r.ends[0].entity, r.ends[1].entity].sort().join('|');
        const idx = pairCount[key] = (pairCount[key] || 0) + 1;
        const sel = isSel(r.id); const col = null;
        const gr = el('g', { 'data-id': r.id, 'data-kind': 'rel', class: 'er-rel' + (sel ? ' sel' : '') + (r.removed ? ' removed' : '') + (r.isNew ? ' added' : '') }, gLines);
        let lx, ly;
        if (a === b) {
          // recursive relationship: a loop over the top-right corner
          const k = idx - 1;
          const A = { x: a.x + a.w - 26 - k * 30, y: a.y }, B = { x: a.x + a.w, y: a.y + 24 + k * 22 };
          const top = a.y - 48 - k * 24, right = a.x + a.w + 48 + k * 24;
          el('path', { d: `M${A.x},${A.y} V${top} H${right} V${B.y} H${B.x}`, fill: 'none', class: 'd-line', 'stroke-width': 2, 'stroke-dasharray': r.removed ? '6 5' : null }, gr);
          el('path', { d: `M${A.x},${A.y} V${top} H${right} V${B.y} H${B.x}`, fill: 'none', stroke: 'transparent', 'stroke-width': 14 }, gr);
          drawEnd(gr, A, { x: 0, y: -1 }, r.ends[1].min, r.ends[1].max, col);
          drawEnd(gr, B, { x: 1, y: 0 }, r.ends[0].min, r.ends[0].max, col);
          labelRel(r, right + 6, top + 4, col, 'start');
          return;
        }
        const ca = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, cb = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
        const len = Math.hypot(cb.x - ca.x, cb.y - ca.y) || 1;
        const nrm = { x: -(cb.y - ca.y) / len, y: (cb.x - ca.x) / len };
        const sign = [r.ends[0].entity, r.ends[1].entity].sort()[0] === r.ends[0].entity ? 1 : -1;
        const off = (idx - 1) * 34 * (idx % 2 ? 1 : -1) * sign;
        const sa = { x: ca.x + nrm.x * off, y: ca.y + nrm.y * off }, sb = { x: cb.x + nrm.x * off, y: cb.y + nrm.y * off };
        const pa = clip(a, ca.x, ca.y, ca.x + (sb.x - sa.x), ca.y + (sb.y - sa.y));
        const pb = clip(b, cb.x, cb.y, cb.x + (sa.x - sb.x), cb.y + (sa.y - sb.y));
        pa.x += nrm.x * off; pa.y += nrm.y * off; pb.x += nrm.x * off; pb.y += nrm.y * off;
        el('line', { x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, class: 'd-line', 'stroke-width': 2, 'stroke-dasharray': r.removed ? '6 5' : null }, gr);
        el('line', { x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y, stroke: 'transparent', 'stroke-width': 14 }, gr);
        const u = { x: (pb.x - pa.x) / len, y: (pb.y - pa.y) / len }; const ul = Math.hypot(u.x, u.y) || 1; u.x /= ul; u.y /= ul;
        // next to an entity we draw the participation of the OTHER entity
        drawEnd(gr, pa, u, r.ends[1].min, r.ends[1].max, col);
        drawEnd(gr, pb, { x: -u.x, y: -u.y }, r.ends[0].min, r.ends[0].max, col);
        // the label sits on the middle of the line (opaque background, own colour, not bold) and turns with the line,
        // always readable left to right
        let ang = Math.atan2(pb.y - pa.y, pb.x - pa.x) * 180 / Math.PI;
        if (ang > 90) ang -= 180; else if (ang < -90) ang += 180;
        labelRel(r, (pa.x + pb.x) / 2, (pa.y + pb.y) / 2, col, 'middle', null, Math.round(ang * 10) / 10, Math.hypot(pb.x - pa.x, pb.y - pa.y));
      });
      function labelRel(r, x, y, col, anchor, side, ang, segLen) {
        const rot = typeof ang === 'number';
        const g = el('g', { 'data-id': r.id, 'data-kind': 'rel', class: 'er-rlabel' + (isSel(r.id) ? ' sel' : '') + (r.removed ? ' removed' : '') + (r.isNew ? ' added' : '') + (r.derived ? ' derived' : ''), transform: rot ? `translate(${x},${y}) rotate(${ang})` : null }, gLabels);
        if (rot) { x = 0; y = 0; }
        const lines = [r.name.toUpperCase()].concat(r.attrs.map((a) => '- ' + a.name + card(a) + (st.opts.showTypes && a.type ? ' : ' + a.type : '')));
        const w = Math.max(...lines.map((t, i) => measure(t, i ? 10.5 : 10, false))) + 8;
        const h = lines.length * 12 + 4;
        if (side) {
          // distance that keeps the whole box clear of the line and of the symbols drawn across it
          const ext = (w / 2) * Math.abs(side.x) + (h / 2) * Math.abs(side.y) + 14;
          x += side.x * ext; y += side.y * ext - h / 2 + 9;
        } else if (anchor === 'middle') y += 9 - h / 2;
        // a line too short to hold the label between the cardinality symbols (about 34 px at each end):
        // the label moves beside the line, so the cardinalities stay visible
        if (rot && segLen && segLen < w + 2 * 36) y -= h / 2 + 12;
        const x0 = anchor === 'middle' ? x - w / 2 : x;
        el('rect', { x: x0, y: y - 9, width: w, height: h, rx: 4, class: 'd-lbg' }, g);
        lines.forEach((t, i) => {
          const tx = el('text', { x: x0 + 4, y: y + 1 + i * 12, 'font-size': i ? 10.5 : 10, class: i ? 'd-ltxt' : 'd-ltitle', 'font-weight': 'normal', 'letter-spacing': 0 }, g);
          tx.textContent = t;
          if (r.removed) tx.setAttribute('text-decoration', 'line-through');
          const ra = i ? r.attrs[i - 1] : null;
          if (ra && ra.removed) { tx.setAttribute('text-decoration', 'line-through'); tx.setAttribute('class', 'd-a-rem'); }
        });
      }
      // entities
      m.entities.forEach((e) => {
        const b = boxes[e.id];
        const sel = isSel(e.id);
        const g = el('g', { 'data-id': e.id, 'data-kind': 'entity', class: 'er-ent' + (sel ? ' sel' : '') + (e.removed ? ' removed' : '') + (e.isNew ? ' added' : ''), transform: `translate(${e.x},${e.y})` }, gBoxes);
        const tint = (st.opts.colorOf && st.opts.colorOf(e)) || tintOf(e.name);
        el('rect', { x: -4, y: -4, width: b.w + 8, height: b.h + 8, rx: 7, class: 'd-ring' }, g);
        el('rect', { x: 0, y: 0, width: b.w, height: b.h, rx: 5, class: 'd-box', stroke: tint, filter: 'url(#er-sh)' }, g);
        el('rect', { x: 0, y: 0, width: b.w, height: b.h, rx: 5, class: 'd-tint', fill: tint }, g);
        const t = el('text', { x: b.w / 2, y: 17, 'text-anchor': 'middle', 'font-size': FT, 'font-weight': 'bold', class: 'd-title', 'letter-spacing': 0.6 }, g);
        t.textContent = e.name.toUpperCase();
        if (b.lines.length) el('line', { x1: 0, y1: TITLE_H, x2: b.w, y2: TITLE_H, stroke: tint, 'stroke-width': 1.2 }, g);
        const keyRows = {};
        b.lines.forEach((l, i) => {
          const y = TITLE_H + 15 + i * LH;
          const a = l.a;
          let cls = 'd-a';
          if (a.artificial) cls = 'd-a-art'; else if (a.isType || a.isTipo || a.isNew) cls = 'd-a-type'; else if (a.from) cls = 'd-a-from';
          if (a.derived) cls = 'd-a-der';
          if (a.removed || (l.parent && l.parent.removed)) cls = 'd-a-rem';
          const tx = el('text', { x: PAD + l.indent * 14, y, 'font-size': FS, class: cls }, g);
          tx.textContent = l.text;
          if (a.removed) tx.setAttribute('text-decoration', 'line-through');
          // identifiers, as in the slides: every key attribute underlined in red; a key of several attributes also
          // gets a red bracket on the left that spans them
          const id = a.ident || (l.parent && l.parent.ident);
          if (id) {
            const nameStart = PAD + l.indent * 14 + measure(l.indent ? l.text.slice(0, 2) : '- ', FS);
            const nw = measure(a.name, FS);
            el('line', { x1: nameStart, y1: y + 4, x2: nameStart + nw, y2: y + 4, stroke: KEY_RED, 'stroke-width': 2 }, g);
            if (!l.indent) (keyRows[id] = keyRows[id] || []).push(y);
          }
          if (a.derived) { const k = el('text', { x: b.w - 8, y, 'font-size': 12, 'text-anchor': 'end', class: 'd-a-der' }, g); k.textContent = a.removed ? '✕' : '≡'; }
        });
        Object.values(keyRows).filter((ys) => ys.length > 1).forEach((ys, k) => {
          const x = 3 - k * 4, y1 = Math.min(...ys) - 11, y2 = Math.max(...ys) + 5;
          el('path', { d: `M${x + 4},${y1} H${x} V${y2} H${x + 4}`, fill: 'none', stroke: KEY_RED, 'stroke-width': 1.8 }, g);
        });
      });
    }
    // JPEG image of the whole schema in light colours, with the font embedded (for PDFs)
    function toPNG(scale = 2) {
      return new Promise((resolve) => {
        const b = bounds();
        const clone = svg.cloneNode(true);
        clone.setAttribute('xmlns', NS);
        clone.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`);
        clone.setAttribute('width', b.w); clone.setAttribute('height', b.h);
        const style = document.createElementNS(NS, 'style');
        const F = window.ERT_FONTS || {};
        style.textContent = (F.regular ? `@font-face{font-family:"Atkinson Hyperlegible";font-weight:400;src:url(data:font/woff2;base64,${F.regular}) format("woff2");}` : '') +
          (F.bold ? `@font-face{font-family:"Atkinson Hyperlegible";font-weight:700;src:url(data:font/woff2;base64,${F.bold}) format("woff2");}` : '') +
          CSS((k) => LIGHT[k]);
        clone.insertBefore(style, clone.firstChild);
        const bg = document.createElementNS(NS, 'rect');
        Object.entries({ x: b.x, y: b.y, width: b.w, height: b.h, fill: '#ffffff' }).forEach(([k, v]) => bg.setAttribute(k, v));
        clone.insertBefore(bg, style.nextSibling);
        const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
        const img = new Image();
        img.onload = () => {
          setTimeout(() => {
            const c = document.createElement('canvas'); c.width = Math.round(b.w * scale); c.height = Math.round(b.h * scale);
            const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
            resolve({ data: c.toDataURL('image/jpeg', 0.86), w: b.w, h: b.h });
          }, 60);
        };
        img.onerror = () => resolve(null);
        img.src = url;
      });
    }
    st.api = {
      toPNG,
      setModel(m, o = {}) { st.model = m; Object.assign(st.opts, o); render(); return st.api; },
      render, fit: () => { fit(); render(); },
      select(id) { st.sel = id; if (!st.multi.has(id)) st.multi.clear(); render(); },
      get selected() { return st.sel; },
      svg
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (st.model) render(); });
    return st.api;
  }
  window.ERDiagram = { create, boxSize, measure };
})();
