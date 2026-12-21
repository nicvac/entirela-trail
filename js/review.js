/* EntiRelaTrail — reports: full solution, printable summary, PDF for a review made by an AI chatbot (LLM) */
(function () {
  'use strict';
  const { h } = UI;
  const steps = () => ERSteps.STEPS.filter((s) => s.group && !s.info);
  const stepById = (id) => ERSteps.STEPS.find((s) => s.id === id);
  const CONCEPTUAL = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];

  /* ---------------- text version of a piece of work (read by the LLM) ---------------- */
  // a cardinality not set yet (new relationships start without) is written as such, not as "(,)"
  const blank = (v) => v === '' || v === undefined || v === null;
  const card = (a) => (blank(a.min) || blank(a.max) ? t('txt.cardTodo') : ERM.card(a.min, a.max));
  function attrLine(a, indent) {
    const parts = [`${indent}- ${a.name}`];
    if ((a.sub || []).length) parts.push(t('txt.composite'));
    else if (a.type) parts.push(a.type);
    if (a.constraint) parts.push(t('txt.constraint', { c: a.constraint }));
    parts.push(card(a));
    if (a.ident) parts.push(t('txt.identifier', { n: a.ident }));
    if (a.unique) parts.push('UNIQUE');
    if (a.derived) parts.push(a.removed ? t('txt.derivedRemoved') : t('txt.derivedKept'));
    const out = [parts.join(' ')];
    (a.sub || []).forEach((s) => out.push(...attrLine(s, indent + '    ')));
    return out;
  }
  function modelText(m) {
    const out = [];
    const name = (id) => (ERM.entity(m, id) || { name: '?' }).name;
    out.push(t('txt.entities') + ':');
    m.entities.forEach((e) => {
      out.push(`${t('txt.entity')} ${e.name}${e.removed ? ' ' + t('txt.removed') : ''}`);
      e.attrs.forEach((a) => out.push(...attrLine(a, '  ')));
      if (!e.attrs.length) out.push('  ' + t('txt.noAttributes'));
    });
    if (m.generalizations.length) {
      out.push('', t('txt.hierarchies') + ':');
      m.generalizations.forEach((g) => out.push(`- ${name(g.parent)} -> ${g.children.map(name).join(', ')} (${g.total ? t('c4.total') : t('c4.partial')})`));
    }
    out.push('', t('txt.relationships') + ':');
    if (!m.relationships.length) out.push('- ' + t('txt.none'));
    m.relationships.forEach((r) => {
      const [a, b] = r.ends;
      out.push(`- ${r.name}: ${name(a.entity)} ${card(a)} — ${name(b.entity)} ${card(b)}${r.derived ? ' ' + (r.removed ? t('txt.derivedRemoved') : t('txt.derivedKept')) : ''}`);
      if (![a, b].some((x) => blank(x.min) || blank(x.max))) out.push('  ' + t('txt.readAs', { a: name(a.entity), ra: `${a.min}..${a.max}`, b: name(b.entity), rb: `${b.min}..${b.max}` }));
      r.attrs.forEach((x) => out.push(...attrLine(x, '    ')));
    });
    return out.join('\n');
  }
  // the decisions of a logical step, in words (the schema the step starts from gives the names)
  function decisionsText(w, id) {
    const out = [];
    const m = ERM.logicalInput(w, id), st = ERM.lstate(w, id), D = st.decisions;
    const ent = (eid) => (ERM.entity(m, eid) || { name: '?' }).name;
    const why = (d) => (d.why ? ` – ${d.why}` : '');
    const attrs = () => ERM.owners(m).flatMap((o) => o.attrs.map((a) => ({ o, a })));
    if (id === 'L1') {
      attrs().forEach(({ o, a }) => {
        const d = D[a.id]; if (!d || !d.derived) return;
        const act = d.action === 'remove' ? t('txt.actRemoved') : d.action === 'replace' ? t('txt.actReplaced', { name: (d.repl || {}).name || '?', type: (d.repl || {}).type || '' }) : t('txt.actKept');
        out.push(`- ${o.name}.${a.name}: ${t('txt.derivableW')}, ${act}${why(d)}`);
      });
    } else if (id === 'L2') {
      m.relationships.forEach((r) => {
        const d = D[r.id]; if (!d || !d.derived) return;
        const path = (d.path || []).map((x) => (m.relationships.find((z) => z.id === x) || { name: '?' }).name).join(' → ');
        out.push(`- ${r.name} (${r.ends.map((e) => ent(e.entity)).join(' – ')}): ${t('txt.fromPath', { path: path || '?' })}, ${d.action === 'remove' ? t('txt.actRemovedF') : t('txt.actKeptF')}${why(d)}`);
      });
    } else if (id === 'L3') {
      m.generalizations.forEach((g) => {
        const d = D[g.id] || {};
        out.push(`- ${ent(g.parent)} → ${g.children.map(ent).join(', ')}: ${d.s ? t('l3.' + (d.s === 'children-into-parent' ? 'childrenIntoParent' : 'parentIntoChildren')) : t('txt.undecided')}${why(d)}`);
      });
    } else if (id === 'L4') {
      attrs().filter(({ a }) => (a.sub || []).length).forEach(({ o, a }) => {
        const d = D[a.id] || {};
        out.push(`- ${o.name}.${a.name}: ${d.s === 'merge' ? t('txt.mergedInto', { name: d.name || a.name, type: d.type || '' }) : d.s === 'split' ? t('txt.splitPrefix', { p: d.prefix || '' }) : t('txt.undecided')}${why(d)}`);
      });
    } else if (id === 'L5') {
      m.entities.forEach((o) => o.attrs.filter((a) => ERM.isMulti(a)).forEach((a) => {
        const d = D[a.id] || {};
        out.push(`- ${o.name}.${a.name} ${ERM.card(a.min, a.max)}: ${d.on ? t('txt.toEntity', { entity: d.entity, attr: d.attr, rel: d.rel }) : t('txt.undecided')}${why(d)}`);
      }));
    } else if (id === 'L6') {
      m.entities.forEach((e) => {
        const c = ERM.keyChoice(st, e), g = ERM.identGroups(e);
        const auto = c && !(D[e.id] || {}).key ? ' ' + t('txt.pkAuto') : '';
        out.push(`- ${e.name}: ${!c ? t('txt.undecided') : c === 'ID' ? t('l6.artificial') : t('txt.pk', { attrs: (g[c] || []).map((a) => a.name).join(' + ') })}${auto}`);
      });
    }
    // the cardinalities defined again in this step
    const cm = ERM.logicalModel(w, id);
    Object.keys(st.cards).forEach((rid) => { const r = cm.relationships.find((z) => z.id === rid); if (r) out.push(`- ${r.name}: ${r.ends.map((e) => `${(ERM.entity(cm, e.entity) || {}).name} ${card(e)}`).join(' — ')}`); });
    return out.length ? out.join('\n') : t('txt.none');
  }
  function stepText(work, trace, id) {
    const w = work, out = [];
    if (id === 'C1') {
      ERSteps.orderedTerms(w).forEach((x) => {
        const forms = [...new Set(w.highlights.filter((y) => y.term === x.id).map((y) => trace.text.slice(y.start, y.end)))];
        out.push(`- ${x.name}${x.parent ? ' [' + t('txt.specOf', { name: (w.terms.find((y) => y.id === x.parent) || {}).name }) + ']' : ''}: ${t('txt.underlined')} ${forms.map((f) => '"' + f + '"').join(', ') || '—'}`);
        out.push(`  ${t('c1.colDescription')}: ${x.description || '—'} | ${t('c1.colSynonyms')}: ${x.synonyms || '—'} | ${t('c1.colLinks')}: ${(x.links || []).map((l) => (w.terms.find((y) => y.id === l) || {}).name).filter(Boolean).join(', ') || '—'}`);
      });
      if (!w.terms.length) out.push(t('txt.none'));
    } else if (id === 'C2') {
      ERSteps.orderedTerms(w).forEach((x) => out.push(`- ${x.name} -> ${ERSteps.kindLabel(x.kind)}${x.why ? ' (' + x.why + ')' : ''}`));
      if (!w.terms.length) out.push(t('txt.none'));
    } else if (id === 'C3') {
      ERM.entityTerms(w).filter((x) => !x.parent).forEach((x) => {
        const s = ERSteps.structView(w, x);
        const l = (v) => v.join('; ') || '—';
        out.push(`${x.name}`, `  ${t('c3.classifications')}: ${l(s.classifications)}`, `  ${t('c3.data')}: ${l(s.data)}`, `  ${t('c3.links')}: ${l(s.links)}`);
      });
      const sent = ERM.sentences(trace.text);
      out.push(t('txt.coverage', { done: sent.filter((x, i) => w.coverage[i]).length, n: sent.length }));
    } else if (id === 'C4') {
      // the hierarchies only: attributes and relationships come in the next steps
      const m = w.conceptual, name = (eid) => (ERM.entity(m, eid) || { name: '?' }).name;
      out.push(t('txt.entities') + ': ' + (m.entities.map((e) => e.name).join(', ') || t('txt.none')), '', t('txt.hierarchies') + ':');
      m.generalizations.forEach((g) => out.push(`- ${name(g.parent)} -> ${g.children.map(name).join(', ')} (${g.total ? t('c4.total') : t('c4.partial')})`));
      if (!m.generalizations.length) out.push('- ' + t('txt.none'));
    } else if (id === 'C5') {
      // the attributes of each entity (they come from step 3) and its keys
      const m = w.conceptual;
      ERSteps.entityTree(m).forEach(({ e, depth }) => {
        out.push(`${'  '.repeat(depth)}${t('txt.entity')} ${e.name}`);
        e.attrs.forEach((a) => out.push(...attrLine(a, '  '.repeat(depth + 1))));
        if (!e.attrs.length) out.push('  '.repeat(depth + 1) + t('txt.noAttributes'));
        const keys = Object.values(ERM.identGroups(e)).map((g) => g.map((a) => a.name).join(' + '));
        out.push('  '.repeat(depth + 1) + t('txt.keys') + ': ' + (keys.join('; ') || t('txt.none')));
      });
      if (!m.entities.length) out.push(t('txt.none'));
    } else if (id === 'C6') {
      out.push(modelText(w.conceptual));
    } else if (ERM.LSTEPS.includes(id)) {
      out.push(t('txt.decisions') + ':', decisionsText(w, id), '', t('txt.schemaAfter') + ':', modelText(ERM.logicalModel(w, id)));
    }
    return out.join('\n');
  }

  /* ---------------- diagram images ---------------- */
  async function diagramPNG(model, work) {
    const box = h('div', { style: { position: 'absolute', left: '-20000px', top: '0', width: '1300px', height: '860px' } });
    document.body.appendChild(box);
    const d = ERDiagram.create(box, { editable: false, colorOf: ERSteps.colorOf(work, model) });
    d.setModel(model); d.fit();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    d.render();
    const png = await d.toPNG(1.6);
    box.remove();
    return png;
  }

  /* ---------------- PDF for the AI review ---------------- */
  function latin1(s) {
    const map = { '→': '->', '←': '<-', '—': '-', '–': '-', '≡': '=', '✓': 'OK', '✕': 'x', '…': '...', '“': '"', '”': '"', '‘': "'", '’': "'", '•': '-', '├': '|-', '└': '`-', '▲': '^', '△': '^', '⊕': '+', '≈': '~', '★': '*', '≤': '<=', '≥': '>=' };
    return String(s).replace(/[^\x00-\xFF]/g, (c) => (c in map ? map[c] : '?'));
  }
  async function aiReviewPDF(ctx, stepIds) {
    if (!window.jspdf) { UI.alert(t('ai.noPdfLib')); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const W = 210, M = 16, TW = W - 2 * M, BOTTOM = 297 - 16;
    let y = M;
    const ensure = (hh) => { if (y + hh > BOTTOM) { doc.addPage(); y = M; } };
    const para = (txt, { size = 10, bold = false, gap = 2, color = [29, 42, 58], mono = false } = {}) => {
      doc.setFont(mono ? 'courier' : 'helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color);
      const lh = size * 0.42;
      String(txt).split('\n').forEach((line) => {
        const parts = doc.splitTextToSize(latin1(line) || ' ', TW);
        parts.forEach((p) => { ensure(lh); doc.text(p, M, y); y += lh; });
      });
      y += gap;
    };
    const heading = (txt, size = 14) => { ensure(14); y += 2; para(txt, { size, bold: true, gap: 1 }); doc.setDrawColor(228, 87, 46); doc.setLineWidth(0.6); doc.line(M, y - 1, M + 40, y - 1); y += 3; };
    const image = async (model, label, work) => {
      const png = await diagramPNG(model, work); if (!png) return;
      let iw = TW, ih = (png.h / png.w) * iw;
      if (ih > 200) { ih = 200; iw = (png.w / png.h) * ih; }
      ensure(ih + 8); para(label, { size: 9, bold: true, gap: 1, color: [74, 88, 105] });
      doc.addImage(png.data, 'JPEG', M, y, iw, ih); y += ih + 4;
    };
    const st = Store.student();
    const who = ctx.review ? (ctx.reviewMeta || {}) : st;
    const trace = ctx.trace, mine = ctx.work, sol = trace.solution;

    para(t('ai.pdfTitle'), { size: 18, bold: true, gap: 1 });
    para(`${trace.title} · ${who.name || '—'} ${who.className || ''} · ${new Date().toLocaleDateString(I18n.lang)}`, { size: 10, color: [123, 135, 150], gap: 4 });
    heading(t('ai.instructionsTitle'));
    para(t('ai.instructions', { language: (I18n.packs[I18n.lang] || {}).name || 'English' }));
    heading(t('ai.traceTitle'));
    para(trace.text);
    if ((trace.operations || []).length) { para(t('ops.title') + ':', { bold: true, gap: 1 }); para(trace.operations.map((o, i) => `${i + 1}. ${o}`).join('\n')); }

    for (const id of stepIds) {
      const s = stepById(id);
      doc.addPage(); y = M;
      heading(`${t('ai.step')} ${s.num} – ${s.title}`, 16);
      para(t('ai.taskTitle') + ':', { bold: true, gap: 1 });
      para(s.task.replace(/<li>/g, '\n- ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\n\s*\n/g, '\n').trim(), { size: 9, color: [74, 88, 105] });
      heading(t('ai.studentWork'), 12);
      para(stepText(mine, trace, id), { size: 9, mono: true });
      if (id === 'C6' || (id === 'C4' && !stepIds.includes('C6')) || (id === 'C5' && !stepIds.includes('C6'))) await image(mine.conceptual, t('ai.studentDiagram'), mine);
      if (ERM.LSTEPS.includes(id)) await image(ERM.logicalModel(mine, id), t('ai.studentDiagram'), mine);
      heading(t('ai.reference'), 12);
      if ((sol.notes || {})[id]) para(t('ai.why') + ': ' + sol.notes[id], { size: 9, color: [18, 119, 95] });
      para(stepText(sol, trace, id), { size: 9, mono: true });
      if (id === 'C6' || (id === 'C4' && !stepIds.includes('C6')) || (id === 'C5' && !stepIds.includes('C6'))) await image(sol.conceptual, t('ai.referenceDiagram'), sol);
      if (ERM.LSTEPS.includes(id)) await image(ERM.logicalModel(sol, id), t('ai.referenceDiagram'), sol);
    }
    const name = `EntiRelaTrail_AI_${UI.slug(who.name || 'student')}_${UI.slug(trace.title)}${stepIds.length === 1 ? '_' + stepIds[0] : ''}.pdf`;
    doc.save(name);
  }

  /* ---------------- all the slides with the explanations of the steps (PDF) ---------------- */
  // HTML of a task -> lines of plain text (numbered and bulleted lists kept)
  function htmlLines(html) {
    const box = document.createElement('div'); box.innerHTML = html;
    const out = []; let cur = '';
    const flush = () => { if (cur.trim()) out.push({ text: cur.replace(/\s+/g, ' ').trim(), prefix: '' }); cur = ''; };
    box.childNodes.forEach((n) => {
      const tag = n.nodeType === 1 ? n.tagName : '';
      if (tag === 'OL' || tag === 'UL') { flush(); [...n.children].forEach((li, k) => out.push({ text: li.textContent.replace(/\s+/g, ' ').trim(), prefix: tag === 'OL' ? `${k + 1}.` : '-' })); }
      else if (tag === 'P' || tag === 'DIV' || tag === 'BR') { flush(); cur = n.textContent; flush(); }
      else cur += n.textContent;
    });
    flush();
    return out.filter((o) => o.text);
  }
  function imageData(src) {
    return fetch(src).then((r) => { if (!r.ok) throw new Error(src + ': ' + r.status); return r.blob(); })
      .then((b) => new Promise((ok, ko) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = ko; fr.readAsDataURL(b); }))
      .then((data) => new Promise((ok, ko) => { const im = new Image(); im.onload = () => ok({ data, w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => ko(new Error(src)); im.src = data; }));
  }
  async function slidesPDF() {
    if (!window.jspdf) { UI.alert(t('ai.noPdfLib')); return; }
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: true });
    const W = 297, H = 210, M = 14, TW = W - 2 * M;
    const INK = [23, 34, 45], MUTED = [90, 104, 117], ACCENT = [12, 108, 128];
    const font = (size, bold, color = INK) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color); };
    const lh = (size) => size * 0.43;
    const steps = ERSteps.STEPS.filter((s) => s.slides && s.slides.length);
    const seen = new Set();
    const plan = steps.map((s) => ({ s, slides: s.slides.filter((x) => !seen.has(x.src) && seen.add(x.src)) }));
    const images = {};
    for (const p of plan) for (const sl of p.slides) images[sl.src] = await imageData(sl.src);
    const numOf = (s) => (/^[A-Za-z0-9]+$/.test(s.num || '') ? s.num + ' – ' : '');
    const stepLabel = (s) => (s.group ? `${t('group.' + s.group)} · ` : '') + numOf(s) + s.title;

    // cover with the contents (page numbers filled in at the end)
    font(26, true); doc.text('EntiRelaTrail', M, 34);
    font(16, false, ACCENT); doc.text(latin1(t('slides.pdfTitle')), M, 44);
    font(10.5, false, MUTED); doc.text(doc.splitTextToSize(latin1(t('slides.pdfSubtitle')), TW), M, 54);
    font(12, true); doc.text(latin1(t('slides.pdfContents')), M, 74);
    const tocY = 82, tocRow = 6.6;
    const tocPage = {};

    for (const p of plan) {
      const s = p.s;
      // the step: what to do
      doc.addPage(); tocPage[s.id] = doc.getNumberOfPages();
      let y = 24;
      font(9, true, MUTED); doc.text(latin1(s.group ? t('group.' + s.group).toUpperCase() : ''), M, y - 8);
      font(22, true); doc.text(latin1(numOf(s) + s.title), M, y + 2);
      doc.setDrawColor(...ACCENT); doc.setLineWidth(0.8); doc.line(M, y + 6, M + 50, y + 6);
      y += 16;
      font(12, true, ACCENT); doc.text(latin1(t('slides.pdfWhat')), M, y); y += 7;
      htmlLines(s.task).forEach((o) => {
        font(10.5, false);
        const ind = o.prefix ? 7 : 0;
        const parts = doc.splitTextToSize(latin1(o.text), TW - ind);
        if (y + parts.length * lh(10.5) > H - 16) { doc.addPage(); y = 20; }
        if (o.prefix) { font(10.5, true, ACCENT); doc.text(latin1(o.prefix), M, y); font(10.5, false); }
        parts.forEach((line) => { doc.text(line, M + ind, y); y += lh(10.5) + 0.6; });
        y += 2;
      });
      y += 3;
      if (y < H - 30) {
        font(10, true, MUTED); doc.text(latin1(t('slides.pdfList', { n: p.slides.length })), M, y); y += 6;
        p.slides.forEach((sl, k) => { font(10, false, MUTED); const parts = doc.splitTextToSize(latin1(`${k + 1}. ${t(sl.key)}`), TW); if (y + parts.length * 5 < H - 14) { doc.text(parts, M + 2, y); y += parts.length * 4.6 + 0.8; } });
      }
      // one slide per page, with its caption
      p.slides.forEach((sl, k) => {
        doc.addPage();
        font(9, false, MUTED); doc.text(latin1(`${stepLabel(s)}  ·  ${t('slides.pdfSlide', { i: k + 1, n: p.slides.length })}`), M, 11);
        const im = images[sl.src];
        const capH = 16, top = 15, maxW = TW, maxH = H - top - capH - 8;
        let iw = maxW, ih = (im.h / im.w) * iw;
        if (ih > maxH) { ih = maxH; iw = (im.w / im.h) * ih; }
        const x = (W - iw) / 2;
        doc.setDrawColor(207, 216, 225); doc.setLineWidth(0.3); doc.rect(x - 0.5, top - 0.5, iw + 1, ih + 1);
        doc.addImage(im.data, 'JPEG', x, top, iw, ih, sl.src, 'FAST');
        font(11.5, true); doc.text(doc.splitTextToSize(latin1(t(sl.key)), TW), W / 2, top + ih + 8, { align: 'center' });
      });
    }
    // contents and page numbers
    doc.setPage(1);
    plan.forEach((p, k) => {
      const y = tocY + k * tocRow;
      font(11, false); doc.text(latin1(stepLabel(p.s)), M + 2, y);
      font(10, false, MUTED); doc.text(String(tocPage[p.s.id]), W - M, y, { align: 'right' });
      doc.setDrawColor(225, 231, 237); doc.setLineWidth(0.2); doc.line(M + 2, y + 2, W - M, y + 2);
      doc.link(M, y - 4.5, TW, tocRow, { pageNumber: tocPage[p.s.id] });
    });
    const n = doc.getNumberOfPages();
    for (let i = 2; i <= n; i++) { doc.setPage(i); font(8, false, MUTED); doc.text(`EntiRelaTrail · ${i} / ${n}`, W - M, H - 7, { align: 'right' }); }
    doc.save(`EntiRelaTrail_slides_${I18n.lang}.pdf`);
  }
  function downloadSlides(btn) {
    if (btn) btn.disabled = true;
    UI.toast(t('slides.pdfPreparing'));
    return slidesPDF().catch((e) => { console.error(e); UI.alert(t('slides.pdfError', { message: e.message })); })
      .finally(() => { if (btn) btn.disabled = false; });
  }

  /* ---------------- report view: full solution and printable summary ---------------- */
  function reportView(work, trace, { notes = false, title } = {}) {
    const root = h('div.report');
    const sec = (id, ...kids) => {
      const s = stepById(id);
      const n = notes && (work.notes || {})[id];
      root.append(h('section.rsec', h('h2', `${s.num} – ${s.title}`), n ? h('div.solnote', h('b', t('sol.why') + ' '), n) : null, ...kids));
    };
    if (title) root.append(h('h1', title));
    sec('C1', ERSteps.highlightText(trace.text, work, {}),
      h('table.grid', h('thead', h('tr', h('th', t('c1.colTerm')), h('th', t('c1.colDescription')), h('th', t('c1.colSynonyms')), h('th', t('c1.colSpecial')), h('th', t('c1.colLinks')))),
        h('tbody', ERSteps.orderedTerms(work).map((x) => h('tr', h('td', ERSteps.termLabel(x)), h('td', x.description || ''), h('td', x.synonyms || ''),
          h('td', work.terms.filter((y) => y.parent === x.id).map((y) => y.name).join(', ')),
          h('td', (x.links || []).map((l) => (work.terms.find((y) => y.id === l) || {}).name).filter(Boolean).join(', ')))))));
    sec('C2', h('ul', ERSteps.orderedTerms(work).map((x) => h('li', ERSteps.termLabel(x), ' → ', h('b', ERSteps.kindLabel(x.kind)), x.why ? ` (${x.why})` : ''))));
    sec('C3', ...ERM.entityTerms(work).filter((x) => !x.parent).map((x) => {
      const s = ERSteps.structView(work, x);
      const l = (v) => v.join('; ');
      return h('p', h('b', x.name), h('br'), `${t('c3.classifications')}: ${l(s.classifications)}`, h('br'), `${t('c3.data')}: ${l(s.data)}`, h('br'), `${t('c3.links')}: ${l(s.links)}`);
    }));
    const diag = (m) => { const box = h('div.rdiag'); setTimeout(() => { const d = ERDiagram.create(box, { editable: false, colorOf: ERSteps.colorOf(work, m) }); d.setModel(m); d.fit(); }, 0); return box; };
    const noteOnly = (id) => { const n = notes && (work.notes || {})[id]; if (n) root.append(h('section.rsec', h('h2', `${stepById(id).num} – ${stepById(id).title}`), h('div.solnote', h('b', t('sol.why') + ' '), n))); };
    // step 4: the entities with their hierarchies, as the student placed them in that step
    if (work.conceptual.generalizations.length) sec('C4', diag(ERSteps.stepView(work, 'c4pos', false)), h('pre.rdec', stepText(work, trace, 'C4')));
    else noteOnly('C4');
    ERSteps.attrData(work);
    if (work.conceptual.entities.some((e) => e.attrs.length)) sec('C5', ERSteps.attrText(trace.text, work, {}), h('pre.rdec', stepText(work, trace, 'C5')));
    else noteOnly('C5');
    sec('C6', diag(work.conceptual));
    // step 7: the specification of every attribute, entity by entity
    if (work.conceptual.entities.length) sec('C7', ...ERSteps.specBlocks(work.conceptual));
    ERM.LSTEPS.forEach((id) => {
      if (!work.conceptual.entities.length) return;
      sec(id, h('pre.rdec', decisionsText(work, id)), diag(ERM.logicalModel(work, id)));
    });
    // step L7: the specification of the logical schema
    if (work.conceptual.entities.length) sec('L7', ...ERSteps.specBlocks(ERM.logicalModel(work, 'L6')));
    return root;
  }
  function showFullSolution(ctx) {
    const sol = JSON.parse(JSON.stringify(ctx.trace.solution));
    UI.modal([UI.icon('bulb'), t('end.fullSolution')], h('div', h('div.warnbox', { style: { marginBottom: '12px' } }, t('sol.notUnique')), reportView(sol, ctx.trace, { notes: true })),
      { actions: [h('button.btn', { onclick: () => printReport(sol, ctx.trace, t('end.fullSolution'), true) }, UI.icon('print'), t('end.print'))] });
  }
  function printReport(work, trace, title, notes = false, who = null) {
    let pr = document.getElementById('print');
    if (pr) pr.remove();
    pr = h('div', { id: 'print' });
    pr.style.cssText = 'display:block;position:absolute;left:-20000px;top:0;width:1000px';
    document.body.appendChild(pr);
    pr.append(h('h1', trace.title), title ? h('h2', title) : null,
      who ? h('p', h('b', t('print.student') + ': '), `${who.name || '—'}   `, h('b', t('print.class') + ': '), `${who.className || '—'}   `, h('b', t('print.date') + ': '), new Date().toLocaleDateString(I18n.lang)) : null,
      reportView(work, trace, { notes }));
    setTimeout(() => { pr.style.cssText = ''; window.print(); }, 500);
  }

  window.ERReview = { aiReviewPDF, showFullSolution, printReport, stepText, modelText, downloadSlides, CONCEPTUAL, steps };
})();
