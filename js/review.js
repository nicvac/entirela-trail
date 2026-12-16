/* EntiRelaTrail — reports: full solution, printable summary, PDF for a review made by an AI chatbot (LLM) */
(function () {
  'use strict';
  const { h } = UI;
  const steps = () => ERSteps.STEPS.filter((s) => s.group);
  const stepById = (id) => ERSteps.STEPS.find((s) => s.id === id);
  const CONCEPTUAL = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'];

  /* ---------------- text version of a piece of work (read by the LLM) ---------------- */
  const card = (a) => ERM.card(a.min, a.max);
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
      out.push('  ' + t('txt.readAs', { a: name(a.entity), ra: `${a.min}..${a.max}`, b: name(b.entity), rb: `${b.min}..${b.max}` }));
      r.attrs.forEach((x) => out.push(...attrLine(x, '    ')));
    });
    return out.join('\n');
  }
  function decisionsText(L, stepId) {
    const out = [];
    Object.entries((L && L.decisions) || {}).forEach(([k, v]) => {
      if (v && typeof v === 'object') {
        if (stepId === 'L2' || stepId === 'L3') out.push(`- ${v.label}: ${t('strategy.' + v.s)}`);
        else if (stepId === 'L4') out.push('- ' + t('l4.applied', { label: v.label, name: v.s }));
        else if (stepId === 'L5') { const e = L.model.entities.find((x) => x.name === v.label); out.push(`- ${v.label}: ${t('l5.key', { attrs: e ? e.attrs.filter((a) => a.ident === 1).map((a) => a.name).join(' + ') : v.s })}`); }
        else out.push(`- ${v.label}: ${v.s}`);
      } else if (v) {
        const f = ERM.findAttr(L.model, k); const o = !f && ERM.owners(L.model).find((x) => x.id === k);
        out.push(`- ${f ? f.owner.name + '.' + f.attr.name : o ? o.name : '?'}: ${v}`);
      }
    });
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
      ERM.entityTerms(w).forEach((x) => {
        const s = w.structured[x.id] || {};
        const l = (v) => (v || '').split('\n').map((z) => z.trim()).filter(Boolean).join('; ') || '—';
        out.push(`${x.name}`, `  ${t('c3.classifications')}: ${l(s.classifications)}`, `  ${t('c3.data')}: ${l(s.data)}`, `  ${t('c3.links')}: ${l(s.links)}`);
      });
      const sent = ERM.sentences(trace.text);
      out.push(t('txt.coverage', { done: sent.filter((x, i) => w.coverage[i]).length, n: sent.length }));
    } else if (id === 'C5') {
      ERSteps.attrData(w);
      out.push(t('txt.attrCatalog') + ':');
      ERSteps.orderedTerms(w).forEach((o) => {
        const list = w.attrCatalog.filter((a) => a.owner === o.id);
        if (!list.length) return;
        out.push(`- ${o.name} (${ERSteps.kindLabel(o.kind)}): ` + list.map((a) => {
          const forms = [...new Set(w.attrMarks.filter((m) => m.attr === a.id).map((m) => trace.text.slice(m.start, m.end).replace(/\s+/g, ' ')))];
          return a.name + (forms.length ? ' [' + forms.map((f) => '"' + f + '"').join(', ') + ']' : ' [' + t('txt.added') + ']') + (a.synonyms ? ' {' + a.synonyms + '}' : '');
        }).join('; '));
      });
      if (!w.attrCatalog.length) out.push(t('txt.none'));
      out.push('', modelText(w.conceptual));
    } else if (id === 'C4' || id === 'C6') {
      out.push(modelText(w.conceptual));
    } else if (ERM.LSTEPS.includes(id)) {
      const L = w.logical[id];
      if (!L) out.push(t('txt.notDone'));
      else out.push(t('txt.decisions') + ':', decisionsText(L, id), '', t('txt.schemaAfter') + ':', modelText(L.model));
    }
    return out.join('\n');
  }

  /* ---------------- diagram images ---------------- */
  async function diagramPNG(model) {
    const box = h('div', { style: { position: 'absolute', left: '-20000px', top: '0', width: '1300px', height: '860px' } });
    document.body.appendChild(box);
    const d = ERDiagram.create(box, { editable: false });
    d.setModel(model); d.fit();
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    d.render();
    const png = await d.toPNG(1.6);
    box.remove();
    return png;
  }

  /* ---------------- PDF for the AI review ---------------- */
  function latin1(s) {
    const map = { '→': '->', '←': '<-', '—': '-', '–': '-', '≡': '=', '✓': 'OK', '✕': 'x', '…': '...', '“': '"', '”': '"', '‘': "'", '’': "'", '•': '-', '├': '|-', '└': '`-', '▲': '^', '△': '^', '⊕': '+', '≤': '<=', '≥': '>=' };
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
    const image = async (model, label) => {
      const png = await diagramPNG(model); if (!png) return;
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
      if (id === 'C6' || (id === 'C4' && !stepIds.includes('C6')) || (id === 'C5' && !stepIds.includes('C6'))) await image(mine.conceptual, t('ai.studentDiagram'));
      if (ERM.LSTEPS.includes(id) && mine.logical[id]) await image(mine.logical[id].model, t('ai.studentDiagram'));
      heading(t('ai.reference'), 12);
      if ((sol.notes || {})[id]) para(t('ai.why') + ': ' + sol.notes[id], { size: 9, color: [18, 119, 95] });
      para(stepText(sol, trace, id), { size: 9, mono: true });
      if (id === 'C6' || (id === 'C4' && !stepIds.includes('C6')) || (id === 'C5' && !stepIds.includes('C6'))) await image(sol.conceptual, t('ai.referenceDiagram'));
      if (ERM.LSTEPS.includes(id) && sol.logical[id]) await image(sol.logical[id].model, t('ai.referenceDiagram'));
    }
    const name = `EntiRelaTrail_AI_${UI.slug(who.name || 'student')}_${UI.slug(trace.title)}${stepIds.length === 1 ? '_' + stepIds[0] : ''}.pdf`;
    doc.save(name);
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
      h('table.grid', h('thead', h('tr', h('th', t('c1.colTerm')), h('th', t('c1.colDescription')), h('th', t('c1.colSynonyms')), h('th', t('c1.colLinks')))),
        h('tbody', ERSteps.orderedTerms(work).map((x) => h('tr', h('td', ERSteps.termLabel(x)), h('td', x.description || ''), h('td', x.synonyms || ''),
          h('td', (x.links || []).map((l) => (work.terms.find((y) => y.id === l) || {}).name).filter(Boolean).join(', ')))))));
    sec('C2', h('ul', ERSteps.orderedTerms(work).map((x) => h('li', ERSteps.termLabel(x), ' → ', h('b', ERSteps.kindLabel(x.kind)), x.why ? ` (${x.why})` : ''))));
    sec('C3', ...ERM.entityTerms(work).map((x) => {
      const s = work.structured[x.id] || {};
      const l = (v) => (v || '').split('\n').filter((z) => z.trim()).join('; ');
      return h('p', h('b', x.name), h('br'), `${t('c3.classifications')}: ${l(s.classifications)}`, h('br'), `${t('c3.data')}: ${l(s.data)}`, h('br'), `${t('c3.links')}: ${l(s.links)}`);
    }));
    const diag = (m) => { const box = h('div.rdiag'); setTimeout(() => { const d = ERDiagram.create(box, { editable: false }); d.setModel(m); d.fit(); }, 0); return box; };
    const noteOnly = (id) => { const n = notes && (work.notes || {})[id]; if (n) root.append(h('section.rsec', h('h2', `${stepById(id).num} – ${stepById(id).title}`), h('div.solnote', h('b', t('sol.why') + ' '), n))); };
    noteOnly('C4');
    ERSteps.attrData(work);
    if (work.attrCatalog.length) sec('C5', ERSteps.attrText(trace.text, work, {}), h('pre.rdec', stepText(work, trace, 'C5').split('\n\n')[0]));
    else noteOnly('C5');
    sec('C6', diag(work.conceptual));
    ERM.LSTEPS.forEach((id) => {
      const L = work.logical[id]; if (!L) return;
      sec(id, h('pre.rdec', decisionsText(L, id)), diag(L.model));
    });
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

  window.ERReview = { aiReviewPDF, showFullSolution, printReport, stepText, modelText, CONCEPTUAL, steps };
})();
