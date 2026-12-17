/* EntiRelaTrail — the steps of the path: slides, task and work tools */
(function () {
  'use strict';
  const { h } = UI;
  const S = (f) => ({ src: 'slides/' + f, key: 'slide.' + f.replace(/\.jpg$/, '') });
  const ui = {}; // interface state (selections) per step

  /* ======================================================================
     SHARED COMPONENTS
     ====================================================================== */
  const termById = (w, id) => w.terms.find((x) => x.id === id);
  const cssStyle = (s) => s || 'solid';
  const ulStyle = (x) => ({ textDecorationColor: x.color, textDecorationStyle: cssStyle(x.style) });
  // text boxes that grow with their text, so that all of it can be read (in the solution too)
  const fitsByCss = window.CSS && CSS.supports && CSS.supports('field-sizing', 'content');
  const fit = (ta) => { if (fitsByCss || !ta.isConnected) return; ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; };
  function grow(ta) {
    ta.classList.add('autogrow');
    ta.addEventListener('input', () => fit(ta));
    requestAnimationFrame(() => fit(ta));
    return ta;
  }
  // a list on one logical line (synonyms): it wraps to show everything, Enter does not add a new line
  const oneLine = (ta) => {
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ta.blur(); } });
    ta.addEventListener('input', () => { if (/\n/.test(ta.value)) { ta.value = ta.value.replace(/\s*\n+\s*/g, ', '); ta.dispatchEvent(new Event('input')); } });
    return grow(ta);
  };
  // links saved by earlier versions in one direction only are completed in the other one
  function symmetricLinks(w) {
    const ids = new Set(w.terms.map((x) => x.id));
    w.terms.forEach((x) => (x.links || []).forEach((id) => {
      const y = w.terms.find((z) => z.id === id);
      if (y && ids.has(x.id) && !(y.links || []).includes(x.id)) y.links = [...(y.links || []), x.id];
    }));
  }
  const termLabel = (x, tag = 'span') => h(tag + '.uline', { class: 's-' + x.style, style: ulStyle(x) }, x.name);
  const kindLabel = (k) => (k ? t('kind.' + k) : t('kind.none'));

  function highlightText(text, work, { editable, onChange, compact, range } = {}) {
    const box = h('div.htext' + (compact ? '.compact' : ''));
    const [r0, r1] = range || [0, text.length];
    const hs = work.highlights.filter((x) => x.end > r0 && x.start < r1).sort((a, b) => a.start - b.start);
    let pos = r0;
    const seg = (s, e) => { if (e > s) box.appendChild(h('span', { 'data-start': s }, text.slice(s, e))); };
    hs.forEach((hl) => {
      const s = Math.max(hl.start, r0), e = Math.min(hl.end, r1);
      if (s < pos) return;
      seg(pos, s);
      const x = termById(work, hl.term);
      box.appendChild(h('span.hl', { 'data-start': s, 'data-h': hl.id, class: 's-' + (x ? x.style : 'solid'), title: x ? x.name : '', style: x ? ulStyle(x) : {} }, text.slice(s, e)));
      pos = e;
    });
    seg(pos, r1);
    if (!editable) return box;

    const offsetOf = (node, off) => {
      const elx = node.nodeType === 3 ? node.parentElement : node;
      const sp = elx.closest('[data-start]');
      if (!sp || !box.contains(sp)) return null;
      if (node.nodeType !== 3) return +sp.dataset.start + (off ? sp.textContent.length : 0);
      return +sp.dataset.start + off;
    };
    const onUp = () => setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const rg = sel.getRangeAt(0);
      if (!box.contains(rg.commonAncestorContainer)) return;
      let s = offsetOf(rg.startContainer, rg.startOffset), e = offsetOf(rg.endContainer, rg.endOffset);
      if (s === null || e === null) return;
      if (s > e) [s, e] = [e, s];
      while (s < e && /\s|[.,;:()"'«»]/.test(text[s])) s++;
      while (e > s && /\s|[.,;:()"'«»]/.test(text[e - 1])) e--;
      if (e - s < 2) return;
      assignPopover(rg.getBoundingClientRect(), text.slice(s, e), (termId) => {
        work.highlights = work.highlights.filter((x) => x.end <= s || x.start >= e);
        work.highlights.push({ id: ERM.uid('h'), start: s, end: e, term: termId });
        sel.removeAllRanges(); onChange();
      });
    }, 10);
    box.addEventListener('mouseup', onUp);
    box.addEventListener('touchend', onUp);
    box.addEventListener('click', (ev) => {
      const sp = ev.target.closest('.hl'); if (!sp) return;
      const sel = window.getSelection(); if (sel && !sel.isCollapsed) return;
      const hl = work.highlights.find((x) => x.id === sp.dataset.h); if (!hl) return;
      assignPopover(sp.getBoundingClientRect(), text.slice(hl.start, hl.end), (termId) => {
        if (termId === '__remove') work.highlights = work.highlights.filter((x) => x !== hl); else hl.term = termId;
        onChange();
      }, true);
    });

    function assignPopover(rect, sample, done, existing) {
      closePop();
      const pop = h('div.pop');
      pop.style.left = Math.min(window.innerWidth - 320, Math.max(8, rect.left + window.scrollX)) + 'px';
      pop.style.top = (rect.bottom + window.scrollY + 8) + 'px';
      const chips = h('div.chips');
      orderedTerms(work).forEach((x) => chips.appendChild(h('span.chip', { onclick: () => { closePop(); done(x.id); } },
        h('span', { class: 'uline s-' + x.style, style: ulStyle(x) }, (x.parent ? '↳ ' : '') + x.name))));
      const nameIn = h('input', { type: 'text', value: cap(sample), placeholder: t('c1.termName') });
      const parentSel = h('select', h('option', { value: '' }, t('c1.mainTerm')), ...work.terms.filter((x) => !x.parent).map((x) => h('option', { value: x.id }, t('c1.specOf', { name: x.name }))));
      const create = h('button.btn.small.primary', {
        onclick: () => {
          const nm = nameIn.value.trim(); if (!nm) return;
          const x = newTerm(work, nm, parentSel.value || null);
          closePop(); done(x.id);
        }
      }, t('ui.create'));
      pop.append(
        h('h5', existing ? t('c1.changeTerm', { text: sample }) : t('c1.assignTerm', { text: sample })),
        work.terms.length ? chips : h('div.muted.small', t('c1.noTermsYet')),
        h('div.sep'),
        h('h5', t('c1.newTerm')),
        h('div.row', nameIn), h('div.row', { style: { marginTop: '6px' } }, parentSel, create),
        existing ? h('div', { style: { marginTop: '8px' } }, h('button.btn.small.danger', { onclick: () => { closePop(); done('__remove'); } }, t('c1.removeHighlight'))) : null
      );
      document.body.appendChild(pop);
      setTimeout(() => document.addEventListener('mousedown', outside), 0);
      function outside(ev) { if (!pop.contains(ev.target)) closePop(); }
      pop._off = () => document.removeEventListener('mousedown', outside);
      nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') create.click(); });
    }
    return box;
  }
  function closePop() { document.querySelectorAll('.pop').forEach((p) => { if (p._off) p._off(); p.remove(); }); }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function orderedTerms(work) {
    const out = [];
    work.terms.filter((x) => !x.parent || !termById(work, x.parent)).forEach((x) => {
      out.push(x); work.terms.filter((c) => c.parent === x.id).forEach((c) => out.push(c));
    });
    return out;
  }
  function newTerm(work, name, parent) {
    let color, style = 'solid';
    if (parent) {
      const p = termById(work, parent); color = p.color;
      style = p.style === 'wavy' ? 'dashed' : 'wavy';
    } else {
      const used = work.terms.filter((x) => !x.parent).map((x) => x.color);
      color = ERM.COLORS.find((c) => !used.includes(c)) || ERM.COLORS[work.terms.length % ERM.COLORS.length];
    }
    const x = { id: ERM.uid('t'), name, color, style, parent, description: '', synonyms: '', links: [], kind: '' };
    work.terms.push(x);
    return x;
  }
  function deleteTerm(work, id) {
    work.highlights = work.highlights.filter((x) => x.term !== id);
    work.terms.forEach((x) => { if (x.parent === id) x.parent = null; x.links = (x.links || []).filter((l) => l !== id); });
    work.terms = work.terms.filter((x) => x.id !== id);
    delete work.structured[id];
    (work.attrCatalog || []).filter((a) => a.owner === id).forEach((a) => deleteAttrTerm(work, a.id));
  }

  /* ---------- attributes found in the text (step 5): catalogue + marks ---------- */
  // work.attrCatalog: {id, name, owner (term id of an entity or relationship), synonyms}
  // work.attrMarks:   {id, start, end, attr}  — text passages that name an attribute
  // an attribute of a relationship has the owner REL: "to be assigned to a relationship" (the relationships are found in step 6)
  const REL = '__rel';
  function attrData(w) {
    w.attrCatalog = w.attrCatalog || []; w.attrMarks = w.attrMarks || [];
    // older works: links between two entities -> attributes to be assigned to a relationship
    if (w.attrRels && w.attrRels.length) { const ids = w.attrRels.map((r) => r.id); w.attrCatalog.forEach((a) => { if (ids.includes(a.owner)) a.owner = REL; }); }
    delete w.attrRels;
    return w;
  }
  const entityOwners = (w) => orderedTerms(w).filter((x) => x.kind === 'entity' || x.kind === 'relationship');
  const relPending = () => ({ id: REL, name: t('c5.relPending'), color: '#7a8691', style: 'dotted', parent: null, kind: 'relationship', isRel: true });
  // owners of attributes: entities (and relationship terms, if any) of the glossary, then "to be assigned to a relationship"
  const ownerTerms = (w) => entityOwners(w).concat([relPending()]);
  const ownerById = (w, id) => (id === REL ? relPending() : termById(w, id));
  const attrsOf = (w, ownerId) => attrData(w).attrCatalog.filter((a) => a.owner === ownerId);
  const markForms = (w, text, a) => [...new Set(attrData(w).attrMarks.filter((m) => m.attr === a.id).map((m) => text.slice(m.start, m.end).replace(/\s+/g, ' ')))];
  // the glossary term of an entity of the schema (two child entities may have the same name, e.g. Esterno: the parent decides)
  function termOfEntity(w, m, e) {
    const cand = w.terms.filter((x) => ERM.sameName(x.name, e.name));
    if (cand.length < 2) return cand[0] || null;
    const g = (m.generalizations || []).find((x) => x.children.includes(e.id));
    const par = g ? ERM.entity(m, g.parent) : null;
    const pname = par ? par.name : e.hint;
    return cand.find((x) => x.parent && pname && ERM.sameName((termById(w, x.parent) || {}).name || '', pname)) || cand[0];
  }
  // colour of an entity in the schema: that of its term in the glossary (same colour as the underlines)
  const colorOf = (w, m) => (e) => { const x = w && w.terms ? termOfEntity(w, m, e) : null; return x ? x.color : null; };
  // catalogue attributes of an entity of the schema
  function catalogFor(w, m, e) {
    attrData(w);
    const x = termOfEntity(w, m, e);
    return x ? w.attrCatalog.filter((a) => a.owner === x.id) : [];
  }
  // attributes to be assigned to a relationship (and those of a relationship term with the same name, if any)
  function catalogForRel(w, m, r) {
    attrData(w);
    const terms = w.terms.filter((x) => x.kind === 'relationship' && ERM.sameName(x.name, r.name));
    return w.attrCatalog.filter((a) => a.owner === REL || terms.some((x) => x.id === a.owner));
  }
  // the relationships of the schema that hold an attribute of the catalogue (by name or synonym)
  function relsHolding(m, a) {
    const names = [a.name].concat((a.synonyms || '').split(/[,;]/).map((x) => ERM.ident(x)).filter(Boolean));
    return m.relationships.filter((r) => r.attrs.some((x) => names.some((nm) => ERM.attrMatch(x.name, nm))));
  }
  function newAttrTerm(w, name, owner) {
    const a = { id: ERM.uid('c'), name: ERM.ident(name) || name, owner, synonyms: '' };
    attrData(w).attrCatalog.push(a); return a;
  }
  function deleteAttrTerm(w, id) {
    w.attrCatalog = w.attrCatalog.filter((a) => a.id !== id);
    w.attrMarks = w.attrMarks.filter((m) => m.attr !== id);
  }
  // b becomes a synonym of a: its passages move to a, its name joins a's synonyms
  function mergeAttrTerms(w, aId, bId) {
    const a = w.attrCatalog.find((x) => x.id === aId), b = w.attrCatalog.find((x) => x.id === bId);
    if (!a || !b || a === b) return;
    w.attrMarks.forEach((m) => { if (m.attr === b.id) m.attr = a.id; });
    const syn = [a.synonyms, b.name, b.synonyms].map((x) => (x || '').trim()).filter(Boolean);
    a.synonyms = [...new Set(syn.join(', ').split(/\s*[,;]\s*/).filter(Boolean))].join(', ');
    w.attrCatalog = w.attrCatalog.filter((x) => x !== b);
  }
  // the trace with two layers: glossary terms (plain underline) and attribute passages (colour of their entity/relationship)
  function attrText(text, w, { editable, onChange } = {}) {
    attrData(w);
    const box = h('div.htext.attrtext');
    const termAt = new Array(text.length).fill(null), markAt = new Array(text.length).fill(null);
    w.highlights.forEach((x) => { for (let i = x.start; i < x.end; i++) termAt[i] = x; });
    w.attrMarks.forEach((x) => { for (let i = x.start; i < x.end; i++) markAt[i] = x; });
    let i = 0;
    while (i < text.length) {
      let j = i + 1;
      while (j < text.length && termAt[j] === termAt[i] && markAt[j] === markAt[i]) j++;
      const mk = markAt[i], tm = termAt[i];
      if (mk) {
        const a = w.attrCatalog.find((x) => x.id === mk.attr), o = a && ownerById(w, a.owner);
        box.appendChild(h('span.am', { 'data-start': i, 'data-m': mk.id, class: 's-' + (o ? o.style : 'solid'), title: a ? `${o ? o.name + '.' : ''}${a.name}` : '', style: { '--c': o ? o.color : 'var(--muted)' } }, text.slice(i, j)));
      } else if (tm) {
        const x = termById(w, tm.term);
        box.appendChild(h('span.tm', { 'data-start': i, class: 's-' + (x ? x.style : 'solid'), title: x ? x.name : '', style: { '--c': x ? x.color : 'var(--muted)' } }, text.slice(i, j)));
      } else box.appendChild(h('span', { 'data-start': i }, text.slice(i, j)));
      i = j;
    }
    if (!editable) return box;
    const offsetOf = (node, off) => {
      const elx = node.nodeType === 3 ? node.parentElement : node;
      const sp = elx.closest('[data-start]');
      if (!sp || !box.contains(sp)) return null;
      if (node.nodeType !== 3) return +sp.dataset.start + (off ? sp.textContent.length : 0);
      return +sp.dataset.start + off;
    };
    const onUp = () => setTimeout(() => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const rg = sel.getRangeAt(0);
      if (!box.contains(rg.commonAncestorContainer)) return;
      let st = offsetOf(rg.startContainer, rg.startOffset), en = offsetOf(rg.endContainer, rg.endOffset);
      if (st === null || en === null) return;
      if (st > en) [st, en] = [en, st];
      while (st < en && /\s|[.,;:()"'«»]/.test(text[st])) st++;
      while (en > st && /\s|[.,;:()"'«»]/.test(text[en - 1])) en--;
      if (en - st < 2) return;
      attrPopover(rg.getBoundingClientRect(), text.slice(st, en), null, (attrId) => {
        w.attrMarks = w.attrMarks.filter((x) => x.end <= st || x.start >= en);
        w.attrMarks.push({ id: ERM.uid('m'), start: st, end: en, attr: attrId });
        sel.removeAllRanges(); onChange();
      });
    }, 10);
    box.addEventListener('mouseup', onUp);
    box.addEventListener('touchend', onUp);
    box.addEventListener('click', (ev) => {
      const sp = ev.target.closest('.am'); if (!sp) return;
      const sel = window.getSelection(); if (sel && !sel.isCollapsed) return;
      const mk = w.attrMarks.find((x) => x.id === sp.dataset.m); if (!mk) return;
      attrPopover(sp.getBoundingClientRect(), text.slice(mk.start, mk.end), mk, (attrId) => {
        if (attrId === '__remove') w.attrMarks = w.attrMarks.filter((x) => x !== mk); else mk.attr = attrId;
        onChange();
      });
    });

    // 1) which entity or relationship? 2) which attribute (an existing one = same attribute, a synonym)
    function attrPopover(rect, sample, mark, done) {
      closePop();
      const cur = mark ? w.attrCatalog.find((x) => x.id === mark.attr) : null;
      let owner = cur ? cur.owner : null;
      const pop = h('div.pop.attrpop');
      pop.style.left = Math.min(window.innerWidth - 340, Math.max(8, rect.left + window.scrollX)) + 'px';
      pop.style.top = (rect.bottom + window.scrollY + 8) + 'px';
      const body = h('div');
      pop.append(h('h5', t('c5.markWhat', { text: sample })), body);
      const draw = () => {
        body.innerHTML = '';
        const owners = ownerTerms(w);
        body.append(h('div.small.muted', t('c5.markOwner')),
          owners.length ? h('div.chips', owners.map((x) => h('span.chip' + (x.id === owner ? '.on' : ''), { onclick: () => { owner = x.id; draw(); } },
            h('span', { class: 'uline s-' + x.style, style: ulStyle(x) }, (x.parent ? '↳ ' : '') + x.name), x.isRel ? null : h('span.kind', x.kind === 'relationship' ? t('c5.rel') : t('c5.ent')))))
            : h('div.warnbox', t('c5.noOwners')));
        if (!owner) return;
        const o = ownerById(w, owner);
        const same = attrsOf(w, owner);
        body.append(h('div.sep'), h('div.small.muted', t('c5.markAttr', { name: o.name })));
        if (same.length) body.append(h('div.chips', same.map((a) => h('span.chip' + (cur && cur.id === a.id ? '.on' : ''), { onclick: () => { closePop(); done(a.id); }, title: t('c5.sameAttr') }, a.name))));
        const nameIn = h('input', { type: 'text', value: ERM.ident(sample), placeholder: t('attr.name') });
        const create = () => { const v = nameIn.value.trim(); if (!v) return; const a = newAttrTerm(w, v, owner); closePop(); done(a.id); };
        nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') create(); });
        body.append(h('div.row', { style: { marginTop: '6px' } }, nameIn, h('button.btn.small.primary', { onclick: create }, t('c5.newAttr'))));
        if (mark) body.append(h('div', { style: { marginTop: '8px' } }, h('button.btn.small.danger', { onclick: () => { closePop(); done('__remove'); } }, t('c1.removeHighlight'))));
      };
      draw();
      document.body.appendChild(pop);
      setTimeout(() => document.addEventListener('mousedown', outside), 0);
      function outside(ev) { if (!pop.contains(ev.target)) closePop(); }
      pop._off = () => document.removeEventListener('mousedown', outside);
    }
    return box;
  }

  // catalogue of the attributes, grouped by entity / relationship
  function attrCatalogView(w, text, { ro, changed, save }) {
    attrData(w);
    const wrap = h('div.acat');
    const owners = ownerTerms(w);
    const ownerSel = (val, onPick) => h('select', { onchange: (e) => onPick(e.target.value), title: t('c5.owner') },
      val ? null : h('option', { value: '' }, t('c5.ownerPh')),
      owners.map((x) => h('option', { value: x.id, selected: x.id === val }, (x.parent ? '↳ ' : '') + x.name)));
    const groups = owners.filter((x) => attrsOf(w, x.id).length);
    if (!groups.length) wrap.appendChild(h('p.muted.small', t('c5.catalogEmpty')));
    groups.forEach((o) => {
      wrap.appendChild(h('div.agroup', h('span', { class: 'uline s-' + o.style, style: ulStyle(o) }, o.name), o.isRel ? h('span.kind', t('c5.relPendingHint')) : h('span.kind', o.kind === 'relationship' ? t('c5.rel') : t('c5.ent'))));
      attrsOf(w, o.id).forEach((a) => {
        const n = w.attrMarks.filter((m) => m.attr === a.id).length;
        const forms = markForms(w, text, a).filter((f) => !ERM.attrMatch(ERM.ident(f), a.name) && !(a.synonyms || '').split(/[,;]/).some((x) => x.trim() && ERM.sameName(x, f)));
        const others = w.attrCatalog.filter((x) => x !== a);
        const synRow = h('div.asyn' + (a.synonyms || forms.length ? '' : '.hidden'),
          oneLine(h('textarea', { rows: 1, value: a.synonyms || '', placeholder: t('c5.synonymsPh'), oninput: (e) => { a.synonyms = e.target.value; save(); } })),
          forms.length ? h('div.suggest', forms.map((f) => h('span.chip', { title: t('c1.addSynonym'), onclick: () => { a.synonyms = (a.synonyms ? a.synonyms + ', ' : '') + f; changed(); } }, '+ ' + f))) : null);
        wrap.appendChild(h('div.arow',
          h('input.name', { value: a.name, title: a.name, oninput: (e) => { a.name = e.target.value; save(); } }),
          n ? h('span.cnt', { title: t('c5.inText', { forms: markForms(w, text, a).join(', ') }) }, n + '×') : h('span.badge-s.extra', { title: t('c5.extraTitle') }, t('c5.extra')),
          ownerSel(a.owner, (v) => { a.owner = v; changed(); }),
          h('select.merge', { title: t('c5.mergeTitle'), onchange: (e) => { const v = e.target.value; if (!v) return; const to = w.attrCatalog.find((x) => x.id === v); UI.confirm(t('c5.mergeQ', { a: a.name, b: to.name }), () => { mergeAttrTerms(w, v, a.id); changed(); }, {}); e.target.value = ''; } },
            h('option', { value: '' }, '≈'), others.map((x) => h('option', { value: x.id }, `${t('c5.synonymOf')} ${(ownerById(w, x.owner) || {}).name || '?'}.${x.name}`))),
          h('button.iconbtn', { title: t('c5.synonymsTitle'), onclick: () => synRow.classList.toggle('hidden') }, '…'),
          h('button.iconbtn.danger', { title: t('ui.delete'), onclick: () => { deleteAttrTerm(w, a.id); changed(); } }, '✕')), synRow);
      });
    });
    if (!ro) {
      const nm = h('input', { placeholder: t('c5.extraNamePh') });
      let own = '';
      const os = ownerSel('', (v) => { own = v; });
      const add = () => { const v = nm.value.trim(); if (!v || !own) { UI.toast(t('c5.extraNeed')); return; } newAttrTerm(w, v, own); changed(); };
      nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
      wrap.appendChild(h('div.aadd', h('div.small.muted', t('c5.extraHelp')), h('div.row', nm, os, h('button.btn.small', { onclick: add }, '+'))));
    }
    return wrap;
  }
  // chips that copy catalogue attributes into an entity or relationship of the schema
  function catalogChips(w, owner, api, cat) {
    if (!cat.length) return null;
    const have = (a) => owner.attrs.some((x) => ERM.attrMatch(x.name, a.name) || (a.synonyms || '').split(/[,;]/).some((s) => s.trim() && ERM.attrMatch(x.name, ERM.ident(s))));
    return h('div.card', h('h3', t('c5.fromText')), h('div.small.muted', t('c5.clickToAddText')),
      h('div.suggest', { style: { marginTop: '5px' } }, cat.map((a) => h('span.chip' + (have(a) ? '.on' : ''), { title: a.synonyms ? t('c5.synonymsShort', { s: a.synonyms }) : '', onclick: () => { if (!have(a)) { owner.attrs.push(ERM.newAttr(a.name)); api.refresh(); } } }, a.name))),
      cat.length > 1 && !cat.every(have) ? h('button.btn.small', { style: { marginTop: '6px' }, onclick: () => { cat.filter((a) => !have(a)).forEach((a) => owner.attrs.push(ERM.newAttr(a.name))); api.refresh(); } }, t('c5.addAll')) : null);
  }

  // attribute editor (entities, relationships, sub-attributes): one compact row per attribute
  function attrEditor(list, { onStruct, onEdit, allowSub = true, ro }) {
    const wrap = h('div.attrs');
    if (!document.getElementById('sqltypes')) document.body.appendChild(h('datalist', { id: 'sqltypes' }, ERM.SQL_TYPES.map((x) => h('option', { value: x }))));
    if (list.length) wrap.appendChild(h('div.ahead', h('span', t('attr.name')), h('span', t('attr.colDomain')), h('span', t('attr.constraint')), h('span', 'min'), h('span', 'max'), h('span', { title: t('attr.identifierTitle') }, t('attr.colKey')), h('span')));
    const row = (a, arr, i, isSub) => {
      const set = (k) => (ev) => { a[k] = ev.target.value; if (k === 'min') a.min = Number(a.min); if (k === 'ident') a.ident = Number(a.ident); onEdit(); };
      const hasSub = (a.sub || []).length > 0;
      wrap.appendChild(h('div.attr' + (isSub ? '.sub' : ''),
        h('input.name', { value: a.name, placeholder: t('attr.name'), oninput: set('name'), title: a.name }),
        hasSub ? h('span.comp', { title: t('attr.compositeNote') }, t('txt.composite')) : h('input', { list: 'sqltypes', value: a.type || '', placeholder: t('attr.domainPh'), oninput: set('type'), title: a.type || '' }),
        hasSub ? h('span') : h('input', { value: a.constraint || '', placeholder: t('attr.constraintPh'), oninput: set('constraint'), title: a.constraint || '' }),
        h('select', { onchange: set('min'), title: 'min' }, [0, 1].map((v) => h('option', { value: v, selected: String(a.min) === String(v) }, v))),
        h('select', { onchange: (ev) => { a.max = ev.target.value; onEdit(); }, title: 'max' }, ['1', 'N', '2', '3', '4', '5'].map((v) => h('option', { value: v, selected: String(a.max) === v }, v))),
        h('select', { onchange: set('ident'), title: t('attr.identifierTitle') }, [0, 1, 2, 3].map((v) => h('option', { value: v, selected: Number(a.ident || 0) === v }, v ? String(v) : '—'))),
        h('span.acts',
          h('button.iconbtn', { title: t('attr.up'), onclick: () => { if (i > 0) { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); onStruct(); } } }, '↑'),
          h('button.iconbtn', { title: t('attr.down'), onclick: () => { if (i < arr.length - 1) { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); onStruct(); } } }, '↓'),
          allowSub && !isSub ? h('button.iconbtn', { title: t('attr.addSub'), onclick: () => { a.sub = a.sub || []; a.sub.push(ERM.newAttr(t('attr.part'))); onStruct(); } }, '⊕') : null,
          h('button.iconbtn', { title: t('ui.delete'), onclick: () => { arr.splice(i, 1); onStruct(); } }, '✕'))));
      (a.sub || []).forEach((x, j) => row(x, a.sub, j, true));
    };
    list.forEach((a, i) => row(a, list, i, false));
    const add = () => { const n = (newIn.value || '').trim(); list.push(ERM.newAttr(n ? ERM.ident(n) : t('attr.default'))); onStruct(); };
    const newIn = h('input', { placeholder: t('attr.newPh'), onkeydown: (e) => { if (e.key === 'Enter') add(); } });
    if (!ro) wrap.appendChild(h('div.row.addrow', newIn, h('button.btn.small', { onclick: add }, t('attr.add'))));
    return wrap;
  }

  // "diagram + panel" layout
  function erLayout(container, ctx, model, { stepId, panel, editable = true }) {
    const key = (ctx.uiPrefix || '') + stepId;
    const st = ui[key] = ui[key] || { sel: null };
    const diagBox = h('div');
    const panelBox = h('div.panel');
    container.appendChild(h('div.ergrid', h('div', diagBox, legendBar()), panelBox));
    const diag = ERDiagram.create(diagBox, {
      editable,
      colorOf: colorOf(ctx.work, model),
      onSelect: (s) => { st.sel = s; drawPanel(); },
      onChange: () => ctx.save()
    });
    diag.setModel(model);
    if (st.sel) diag.select(st.sel.id);
    function drawPanel() {
      panelBox.innerHTML = '';
      panel(panelBox, { sel: st.sel, setSel: (s) => { st.sel = s; diag.select(s ? s.id : null); drawPanel(); }, redraw: () => diag.render(), refresh: () => { diag.render(); drawPanel(); ctx.save(); }, edited: () => { diag.render(); ctx.save(); }, diag });
      if (ctx.ro) panelBox.querySelectorAll('input,select,textarea,button:not(.keep)').forEach((n) => { n.disabled = true; });
    }
    drawPanel();
    return { diag, drawPanel };
  }
  function legendBar() {
    return h('div.legendbar',
      h('span', h('b', { style: { color: '#e4572e' } }, '___'), ' ' + t('legend.identifier')),
      h('span', t('legend.cardinality')),
      h('span', t('legend.hierarchy')),
      h('span', t('legend.mouse')));
  }
  function entitySelect(model, sel, onPick) {
    return h('div.row', h('b', t('er.entity')), h('select', { onchange: (e) => onPick(e.target.value) },
      h('option', { value: '' }, t('ui.choose')),
      model.entities.map((e) => h('option', { value: e.id, selected: sel && sel.id === e.id }, entLabel(model, e)))));
  }
  const lines = (s) => (s || '').split('\n').map((x) => x.trim()).filter(Boolean);

  function relSentence(m, r) {
    const n = (i) => (ERM.entity(m, r.ends[i].entity) || { name: '?' }).name;
    const q = (e) => t('rel.range', { min: String(e.min), max: e.max });
    return h('div.sentence-card',
      h('div', t('rel.each'), ' ', h('b', n(0)), ' ', t('rel.linked', { range: q(r.ends[0]) }), ' ', h('b', n(1))),
      h('div', t('rel.each'), ' ', h('b', n(1)), ' ', t('rel.linked', { range: q(r.ends[1]) }), ' ', h('b', n(0))));
  }

  /* ======================================================================
     STEPS
     ====================================================================== */
  const STEPS = [];
  // title, short name and task are read from the current language every time
  const step = (o) => STEPS.push(Object.defineProperties(o, {
    title: { get: () => t(`step.${o.id}.title`) },
    short: { get: () => t(`step.${o.id}.short`) },
    task: { get: () => t(`step.${o.id}.task`) }
  }));

  step({
    id: 'INTRO', group: '', num: '★',
    slides: [S('s01.jpg'), S('s02.jpg'), S('s03.jpg')],
    render(el, ctx) {
      el.append(h('div.card', h('h3', ctx.trace.title), h('div.muted.small', ctx.trace.source || ''),
        h('div.htext', { style: { marginTop: '10px' } }, ctx.trace.text)),
      ctx.trace.operations && ctx.trace.operations.length ? h('div.card', h('h3', t('ops.title')), h('ol.ops', ctx.trace.operations.map((o) => h('li', o))),
        h('p.small.muted', t('ops.why'))) : null);
    }
  });

  /* ---------- C1 glossary ---------- */
  step({
    id: 'C1', group: 'conceptual', num: '1',
    slides: [S('s04.jpg'), S('s03.jpg')],
    render(el, ctx) {
      const w = ctx.work;
      const draw = () => { el.innerHTML = ''; build(); };
      const changed = () => { ctx.save(); draw(); };
      // a link between two terms goes both ways: Corsi → Docenti is also Docenti → Corsi
      const setLink = (x, y, on) => {
        const set = (a, b) => { a.links = (a.links || []).filter((l) => l !== b.id); if (on) a.links.push(b.id); };
        set(x, y); set(y, x);
      };
      symmetricLinks(ctx.work);
      // a term being renamed: the glossary, the links and the menus show the new name at once (without losing the focus)
      const renamed = (x) => {
        el.querySelectorAll(`[data-tn="${x.id}"]`).forEach((n) => { n.innerHTML = ''; n.append(termLabel(x)); });
        el.querySelectorAll(`[data-tc="${x.id}"]`).forEach((n) => { n.textContent = x.name; });
        el.querySelectorAll(`option[value="${x.id}"]`).forEach((n) => { n.textContent = '↳ ' + x.name; });
      };
      function build() {
        const legend = h('div.legend');
        orderedTerms(w).forEach((x) => {
          const n = w.highlights.filter((y) => y.term === x.id).length;
          // the colours open only on demand, to keep one row per term
          const sw = h('div.swatches.hidden', ERM.COLORS.map((c) => h('button', { class: c === x.color ? 'on' : '', style: { background: c }, title: c, onclick: () => { x.color = c; w.terms.forEach((y) => { if (y.parent === x.id) y.color = c; }); changed(); } })));
          const dot = x.parent ? h('span.dot', { style: { background: x.color, opacity: 0.45 }, title: t('c1.colorFromParent') }) : h('button.dot', { style: { background: x.color }, title: t('c1.color'), onclick: () => sw.classList.toggle('hidden') });
          legend.appendChild(h('div.term' + (x.parent ? '.child' : ''),
            h('div.top',
              h('span.sample', { class: 's-' + x.style, style: ulStyle(x) }, 'Abc'),
              h('input', { value: x.name, oninput: (e) => { x.name = e.target.value; ctx.save(); renamed(x); }, onchange: () => changed() }),
              h('span.cnt', { title: t('c1.highlightsCount') }, n + '×'),
              dot,
              h('select', { onchange: (e) => { x.style = e.target.value; changed(); }, title: t('c1.underlineStyle') }, ERM.STYLES.map((st) => h('option', { value: st, selected: st === x.style }, t('style.' + st)))),
              h('select', { onchange: (e) => { x.parent = e.target.value || null; if (x.parent) x.color = termById(w, x.parent).color; changed(); }, title: t('c1.makeSpec') },
                h('option', { value: '' }, t('c1.main')), w.terms.filter((y) => y.id !== x.id && !y.parent).map((y) => h('option', { value: y.id, selected: x.parent === y.id }, '↳ ' + y.name))),
              h('button.iconbtn.danger', { title: t('c1.deleteTerm'), onclick: () => { UI.confirm(t('c1.deleteTermQ', { name: x.name }), () => { deleteTerm(w, x.id); changed(); }); } }, '✕')),
            sw));
        });
        const nt = h('input', { placeholder: t('c1.addTermPh') });
        el.append(h('div.c1grid',
          h('div', h('div.tip', { style: { marginBottom: '8px' } }, t('c1.tip')),
            highlightText(ctx.trace.text, w, { editable: !ctx.ro, onChange: changed })),
          h('div.card', h('h3', t('c1.terms')), w.terms.length ? legend : h('p.muted', t('c1.noTerms')),
            h('div.row', { style: { marginTop: '10px' } }, nt,
              h('button.btn.small', { onclick: () => { const v = nt.value.trim(); if (v) { newTerm(w, v, null); changed(); } } }, '+')))));
        // glossary
        const tb = h('tbody');
        orderedTerms(w).filter((x) => !x.parent || !termById(w, x.parent)).forEach((x) => {
          const kids = w.terms.filter((y) => y.parent === x.id);
          const forms = [...new Set(w.highlights.filter((y) => y.term === x.id || kids.some((k) => k.id === y.term)).map((y) => ctx.trace.text.slice(y.start, y.end).toLowerCase()))]
            .filter((f) => !ERM.sameName(f, x.name) && !(x.synonyms || '').split(/[,;]/).some((s) => s.trim() && ERM.sameName(s, f)));
          tb.appendChild(h('tr',
            h('td.tname', { 'data-tn': x.id }, termLabel(x)),
            h('td', grow(h('textarea', { rows: 2, value: x.description || '', placeholder: t('c1.descriptionPh'), oninput: (e) => { x.description = e.target.value; ctx.save(); } }))),
            h('td', oneLine(h('textarea', { rows: 1, value: x.synonyms || '', placeholder: t('c1.synonymsPh'), oninput: (e) => { x.synonyms = e.target.value; ctx.save(); } })),
              forms.length && !ctx.ro ? h('div.suggest', { style: { marginTop: '4px' } }, forms.map((f) => h('span.chip', { title: t('c1.addSynonym'), onclick: () => { x.synonyms = (x.synonyms ? x.synonyms + ', ' : '') + f; changed(); } }, '+ ' + f))) : null),
            h('td', h('div.suggest', w.terms.filter((y) => y.id !== x.id && !y.parent).map((y) => {
              const on = (x.links || []).includes(y.id);
              return h('span.chip' + (on ? '.on' : ''), { 'data-tc': y.id, onclick: () => { setLink(x, y, !on); changed(); } }, y.name);
            })))));
        });
        el.appendChild(h('div.card', { style: { marginTop: '16px' } }, h('h3', t('c1.glossary')),
          w.terms.length ? h('table.grid', h('thead', h('tr', h('th', t('c1.colTerm')), h('th', { style: { width: '32%' } }, t('c1.colDescription')), h('th', { style: { width: '22%' } }, t('c1.colSynonyms')), h('th', t('c1.colLinks')))), tb)
            : h('p.muted', t('c1.glossaryEmpty'))));
      }
      build();
    }
  });

  /* ---------- C2 entities ---------- */
  step({
    id: 'C2', group: 'conceptual', num: '2',
    slides: [S('s05.jpg')],
    render(el, ctx) {
      const w = ctx.work;
      if (!w.terms.length) { el.appendChild(h('div.warnbox', t('c2.needTerms'))); return; }
      const tb = h('tbody');
      orderedTerms(w).forEach((x) => {
        const name = 'k_' + x.id;
        tb.appendChild(h('tr',
          h('td.tname', termLabel(x), x.parent ? h('div.small.muted', t('c2.classificationOf', { name: (termById(w, x.parent) || {}).name })) : null),
          h('td', h('div.radios', ERM.KINDS.map((k) => h('label', h('input', { type: 'radio', name, value: k, checked: x.kind === k, onchange: () => { x.kind = k; ctx.save(); ctx.rerender(); } }), kindLabel(k))))),
          h('td', h('label.small', h('input', { type: 'checkbox', checked: x.q1, onchange: (e) => { x.q1 = e.target.checked; ctx.save(); } }), ' ' + t('c2.q1')), h('br'),
            h('label.small', h('input', { type: 'checkbox', checked: x.q2, onchange: (e) => { x.q2 = e.target.checked; ctx.save(); } }), ' ' + t('c2.q2'))),
          h('td', h('textarea', { rows: 2, value: x.why || '', placeholder: t('c2.whyPh'), oninput: (e) => { x.why = e.target.value; ctx.save(); } }))));
      });
      const ents = ERM.entityTerms(w);
      el.append(h('div.card', h('h3', t('c2.classification')),
        h('table.grid', h('thead', h('tr', h('th', t('c1.colTerm')), h('th', t('c2.becomes')), h('th', t('c2.questions')), h('th', { style: { width: '26%' } }, t('c2.why')))), tb)),
      h('div.card', h('h3', t('c2.found', { n: ents.length })), ents.length ? h('div.suggest', ents.map((x) => h('span.chip', h('span.sw', { style: { background: x.color } }), x.name))) : h('p.muted', t('c2.none'))));
    }
  });

  /* ---------- C3 structured text ---------- */
  // work.structured[termId] = { classifications: text, rels: [{id, to, name}], v: 2 } for each main term.
  // The data of a term are the attributes of the catalogue (shared with step 5) owned by the term or by its
  // classifications: the student marks them in the text with the colour of the entity, or adds them.
  // The links are rows: the entity at the other end and the name of the link.
  const kidsOf = (w, x) => w.terms.filter((y) => y.parent === x.id);
  const isMarked = (w, a) => w.attrMarks.some((m) => m.attr === a.id);
  // attributes marked in the text or added in step 3 (not those added in step 5, e.g. an artificial id)
  function dataOf(w, x) {
    attrData(w);
    return [x, ...kidsOf(w, x)].flatMap((o) => w.attrCatalog.filter((a) => a.owner === o.id && (a.from === 'C3' || isMarked(w, a))).map((a) => ({ a, o })));
  }
  function structOf(w, x) {
    attrData(w);
    const s = w.structured[x.id] = w.structured[x.id] || { classifications: '', rels: [], v: 2 };
    if (s.v !== 2) {
      // earlier versions: data and links written as text, one per line
      lines(s.data).forEach((l) => {
        const nm = ERM.ident(l.replace(/\(.*?\)/g, ''));
        if (nm && !w.attrCatalog.some((a) => [x.id, ...kidsOf(w, x).map((k) => k.id)].includes(a.owner) && ERM.attrMatch(a.name, nm))) newAttrTerm(w, nm, x.id).from = 'C3';
      });
      s.rels = s.rels || [];
      let to = '';
      lines(s.links).forEach((l) => {
        const head = !/^[-–•]/.test(l) && w.terms.find((y) => !y.parent && y.kind === 'entity' && ERM.sameName(y.name, l));
        if (head) { to = head.id; return; }
        s.rels.push({ id: ERM.uid('l'), to, name: l.replace(/^[-–•]\s*/, '') });
      });
      delete s.data; delete s.links; s.v = 2;
    }
    s.rels = s.rels || [];
    s.rels.forEach((r) => { if (r.to && !termById(w, r.to)) r.to = ''; });
    return s;
  }
  // the structured text as lines (summary, AI review, step 6)
  function structView(w, x) {
    const s = structOf(w, x);
    return {
      classifications: lines(s.classifications),
      data: dataOf(w, x).map(({ a, o }) => (o === x ? a.name : `${a.name} (${o.name})`)),
      links: s.rels.filter((r) => r.name || r.to).map((r) => { const y = termById(w, r.to); return (y ? y.name + ': ' : '') + (r.name || '—'); })
    };
  }
  step({
    id: 'C3', group: 'conceptual', num: '3',
    slides: [S('s06.jpg')],
    render(el, ctx) {
      const w = ctx.work;
      // one card for each main term, as in the slides: its classifications are listed inside it
      const ents = ERM.entityTerms(w).filter((x) => !x.parent || !termById(w, x.parent));
      if (!ents.length) { el.appendChild(h('div.warnbox', t('c3.needEntities'))); return; }
      const redo = () => { ctx.save(); ctx.rerender(); };
      // the data are marked in the text with the colour of their entity (the same passages of step 5)
      el.appendChild(h('div.card.c3text', h('h3', t('c3.textTitle')), ctx.ro ? null : h('div.tip', t('c3.textTip')),
        attrText(ctx.trace.text, w, { editable: !ctx.ro, onChange: redo })));
      const grid = h('div.sgrid', { style: { marginTop: '12px' } });
      ents.forEach((x) => {
        const s = structOf(w, x);
        const kids = kidsOf(w, x);
        // classifications
        const cls = h('textarea', { rows: 2, value: s.classifications || '', placeholder: t('c3.classificationsPh'), oninput: (e) => { s.classifications = e.target.value; ctx.save(); } });
        // data
        const data = dataOf(w, x);
        const dataBox = h('div.c3data', data.length ? data.map(({ a, o }) => {
          const forms = markForms(w, ctx.trace.text, a);
          return h('span.dchip', { style: { '--c': o.color }, class: 's-' + o.style, title: forms.length ? t('c5.inText', { forms: forms.join(', ') }) : t('c3.addedHere') },
            a.name, o !== x ? h('span.kind', o.name) : null,
            ctx.ro ? null : h('button', { type: 'button', title: t('ui.delete'), 'aria-label': t('ui.delete'), onclick: () => { deleteAttrTerm(w, a.id); redo(); } }, '×'));
        }) : h('span.small.muted', t('c3.dataEmpty')));
        let addData = null;
        if (!ctx.ro) {
          const nm = h('input', { placeholder: t('c3.addDataPh') });
          const own = kids.length ? h('select', { title: t('c5.owner') }, [x, ...kids].map((o) => h('option', { value: o.id }, (o.parent ? '↳ ' : '') + o.name))) : null;
          const add = () => { const v = nm.value.trim(); if (!v) return; newAttrTerm(w, v, own ? own.value : x.id).from = 'C3'; redo(); };
          nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
          addData = h('div.row.c3add', nm, own, h('button.btn.small', { type: 'button', onclick: add, title: t('c3.addData') }, '+'));
        }
        // links: the entity at the other end and the name of the link
        const others = ents;
        const relBox = h('div.c3rels', s.rels.length ? s.rels.map((r) => {
          const y = termById(w, r.to);
          return h('div.lrow', { style: { '--c': y ? y.color : 'var(--line)' } },
            h('select', { title: t('c3.linkTo'), onchange: (e) => { r.to = e.target.value; redo(); } },
              h('option', { value: '' }, t('c3.linkToPh')), others.map((o) => h('option', { value: o.id, selected: o.id === r.to }, o.name))),
            oneLine(h('textarea', { rows: 1, value: r.name || '', placeholder: t('c3.linkNamePh'), oninput: (e) => { r.name = e.target.value; ctx.save(); } })),
            ctx.ro ? null : h('button.iconbtn.danger', { type: 'button', title: t('ui.delete'), 'aria-label': t('ui.delete'), onclick: () => { s.rels = s.rels.filter((z) => z !== r); redo(); } }, '✕'));
        }) : h('span.small.muted', t('c3.linksEmpty')));
        const fromGloss = (x.links || []).map((id) => termById(w, id)).filter((y) => y && !y.parent && ents.includes(y) && !s.rels.some((r) => r.to === y.id));
        grid.appendChild(h('div.scard', { style: { '--c': x.color } },
          h('h4', termLabel(x)),
          h('label', t('c3.classifications'), kids.length && !ctx.ro ? h('button.btn.small.ghost', { onclick: () => { s.classifications = kids.map((k) => k.name).join('\n'); redo(); } }, t('c3.fromGlossary')) : null),
          cls,
          h('label', t('c3.data')), dataBox, addData,
          h('label', t('c3.links'), fromGloss.length && !ctx.ro ? h('button.btn.small.ghost', { title: t('c3.fromGlossaryTitle'), onclick: () => { fromGloss.forEach((y) => s.rels.push({ id: ERM.uid('l'), to: y.id, name: '' })); redo(); } }, t('c3.fromGlossary')) : null),
          relBox,
          ctx.ro ? null : h('button.btn.small', { type: 'button', style: { marginTop: '4px' }, onclick: () => { s.rels.push({ id: ERM.uid('l'), to: (fromGloss[0] || {}).id || '', name: '' }); redo(); } }, t('c3.addLink'))));
      });
      const sent = ERM.sentences(ctx.trace.text);
      const done = sent.filter((x, i) => w.coverage[i]).length;
      const list = h('div.sentences');
      sent.forEach((s, i) => {
        list.appendChild(h('div.sentence' + (w.coverage[i] ? '.ok' : ''),
          h('input', { type: 'checkbox', checked: !!w.coverage[i], style: { marginTop: '7px', width: '18px', height: '18px' }, onchange: (e) => { w.coverage[i] = e.target.checked; ctx.save(); ctx.rerender(); } }),
          highlightText(ctx.trace.text, w, { range: [s.start, s.end], compact: true })));
      });
      list.querySelectorAll('.htext').forEach((x) => { x.style.border = '0'; x.style.padding = '0'; x.style.background = 'transparent'; });
      el.append(grid, h('div.card', { style: { marginTop: '16px' } },
        h('h3', t('c3.coverageTitle')),
        h('div.row', h('div.progress', { style: { flex: 1 } }, h('i', { style: { width: (100 * done / Math.max(1, sent.length)) + '%' } })), h('b', `${done} / ${sent.length}`)),
        h('div', { style: { marginTop: '10px' } }, list)));
    }
  });

  /* ---------- C4 hierarchies ---------- */
  // one entity for each entity term; two classifications may have the same name (e.g. Esterno of Studente and of Docente)
  function importEntities(w) {
    const m = w.conceptual; let k = m.entities.length;
    const used = new Set();
    ERM.entityTerms(w).forEach((x) => {
      const par = x.parent ? termById(w, x.parent) : null;
      const same = m.entities.filter((e) => !used.has(e.id) && ERM.sameName(e.name, x.name) && (!par || !e.hint || ERM.sameName(e.hint, par.name)));
      if (same.length) { used.add(same[0].id); return; }
      const e = ERM.newEntity(x.name, 40 + (k % 4) * 300, 40 + Math.floor(k / 4) * 260); k++;
      if (par) e.hint = par.name;
      m.entities.push(e); used.add(e.id);
    });
  }
  // name of an entity in the lists, with its parent when another entity has the same name
  const entLabel = (m, e) => (e.hint && m.entities.some((o) => o !== e && ERM.sameName(o.name, e.name)) ? `${e.name} (${e.hint})` : e.name);
  step({
    id: 'C4', group: 'conceptual', num: '4',
    slides: [S('s07.jpg')],
    render(el, ctx) {
      const w = ctx.work, m = w.conceptual;
      erLayout(el, ctx, m, {
        stepId: 'C4', panel(p, api) {
          const sel = api.sel && api.sel.kind === 'entity' ? ERM.entity(m, api.sel.id) : null;
          const list = h('div.list', m.entities.map((e) => h('div.listitem' + (sel && sel.id === e.id ? '.on' : ''), { onclick: () => api.setSel({ kind: 'entity', id: e.id }) },
            h('span.nm', entLabel(m, e)), h('span.spacer'),
            h('button.btn.small.ghost.danger', { onclick: (ev) => { ev.stopPropagation(); UI.confirm(t('c4.deleteEntityQ', { name: e.name }), () => { ERM.removeEntity(m, e.id); api.setSel(null); api.refresh(); }); } }, '✕'))));
          const newName = h('input', { placeholder: t('c4.newEntityPh') });
          p.appendChild(h('div.card', h('h3', t('c4.entities')),
            h('div.row', { style: { marginBottom: '8px' } }, h('button.btn.small.blue', { onclick: () => { importEntities(w); api.refresh(); api.diag.fit(); } }, t('c4.import'))),
            list,
            h('div.row', { style: { marginTop: '8px' } }, newName, h('button.btn.small', { onclick: () => { const v = newName.value.trim(); if (!v) return; m.entities.push(ERM.newEntity(v, 60, 60)); api.refresh(); } }, '+'))));
          if (sel) p.appendChild(h('div.card', h('h3', t('c4.selected')), h('input', { value: sel.name, oninput: (e) => { sel.name = e.target.value; api.edited(); } })));
          const gl = h('div.list');
          m.generalizations.forEach((g) => {
            const par = ERM.entity(m, g.parent);
            gl.appendChild(h('div.decision',
              h('div.t', (par ? par.name : '?') + ' → ' + g.children.map((c) => (ERM.entity(m, c) || {}).name).join(', ')),
              h('div.row', h('div.radios',
                h('label', h('input', { type: 'radio', name: 'gt' + g.id, checked: g.total, onchange: () => { g.total = true; api.refresh(); } }), '▲ ' + t('c4.total')),
                h('label', h('input', { type: 'radio', name: 'gt' + g.id, checked: !g.total, onchange: () => { g.total = false; api.refresh(); } }), '△ ' + t('c4.partial'))),
              h('span.spacer'), h('button.btn.small.ghost.danger', { onclick: () => { m.generalizations = m.generalizations.filter((x) => x !== g); api.refresh(); } }, t('ui.delete')))));
          });
          const pSel = h('select', h('option', { value: '' }, t('c4.parentPh')), m.entities.map((e) => h('option', { value: e.id }, entLabel(m, e))));
          const kids = h('div.suggest', m.entities.map((e) => h('label.chip', h('input', { type: 'checkbox', value: e.id }), entLabel(m, e))));
          const tot = h('div.radios', h('label', h('input', { type: 'radio', name: 'newg', value: '1', checked: true }), '▲ ' + t('c4.total')), h('label', h('input', { type: 'radio', name: 'newg', value: '0' }), '△ ' + t('c4.partial')));
          p.appendChild(h('div.card', h('h3', t('c4.hierarchies')), m.generalizations.length ? gl : h('p.muted.small', t('c4.noHierarchies')),
            h('div', { style: { marginTop: '10px', borderTop: '1px dashed var(--line)', paddingTop: '10px' } },
              h('b', t('c4.newHierarchy')), h('div.row', { style: { margin: '6px 0' } }, t('c4.parent'), pSel), h('div.small.muted', t('c4.children')), kids,
              h('div.row', { style: { marginTop: '6px' } }, tot, h('span.spacer'), h('button.btn.small.primary', {
                onclick: () => {
                  const par = pSel.value; const ch = [...kids.querySelectorAll('input:checked')].map((i) => i.value).filter((x) => x !== par);
                  if (!par || !ch.length) { UI.toast(t('c4.needParent')); return; }
                  let g = m.generalizations.find((x) => x.parent === par);
                  if (g) g.children = [...new Set([...g.children, ...ch])]; else { g = { id: ERM.uid('g'), parent: par, children: ch, total: tot.querySelector('input:checked').value === '1' }; m.generalizations.push(g); }
                  // the children go below the parent, as in the slides
                  const pe = ERM.entity(m, par), pb = ERDiagram.boxSize(pe, {});
                  const allKids = g.children.map((c) => ERM.entity(m, c));
                  if (allKids.some((k) => k.y < pe.y + pb.h + 40)) {
                    const widths = allKids.map((k) => ERDiagram.boxSize(k, {}).w);
                    const tw = widths.reduce((s, x) => s + x, 0) + 60 * (allKids.length - 1);
                    let x = pe.x + pb.w / 2 - tw / 2;
                    allKids.forEach((k, j) => { k.x = Math.round(x); k.y = pe.y + pb.h + 90; x += widths[j] + 60; });
                  }
                  api.refresh(); api.diag.fit();
                }
              }, t('ui.create'))))));
        }
      });
    }
  });

  /* ---------- C5 attributes ---------- */
  step({
    id: 'C5', group: 'conceptual', num: '5',
    slides: [S('s08.jpg'), S('s09.jpg'), S('s10.jpg')],
    render(el, ctx) {
      const w = attrData(ctx.work), m = w.conceptual;
      // 5.1 attributes in the text
      const k5 = (ctx.uiPrefix || '') + 'C5text';
      const textBox = h('div');
      let er = null;
      const drawText = () => {
        textBox.innerHTML = '';
        textBox.append(h('div.c1grid',
          h('div', ctx.ro ? null : h('div.tip', { style: { marginBottom: '8px' } }, t('c5.textTip')),
            attrText(ctx.trace.text, w, { editable: !ctx.ro, onChange: changed }),
            h('div.legendbar', h('span', h('span.am', { style: { '--c': 'var(--accent)' } }, t('c5.legendAttr'))), h('span', h('span.tm', { style: { '--c': 'var(--muted)' } }, t('c5.legendTerm'))))),
          h('div.card', h('h3', t('c5.catalog')), attrCatalogView(w, ctx.trace.text, { ro: ctx.ro, changed, save: ctx.save }))));
        if (ctx.ro) textBox.querySelectorAll('.acat input,.acat select,.acat button').forEach((n) => { n.disabled = true; });
      };
      const changed = () => { ctx.save(); drawText(); if (er) er.drawPanel(); };
      ui[k5] = ui[k5] || { open: true };
      const det = h('details.card.c5text', { open: ui[k5].open, ontoggle: () => { ui[k5].open = det.open; } }, h('summary', h('h3', t('c5.textTitle'))), textBox);
      el.appendChild(det);
      drawText();
      // 5.2 attributes in the schema
      el.appendChild(h('h3.c5sub', t('c5.schemaTitle')));
      if (!m.entities.length) { el.appendChild(h('div.warnbox', t('er.emptySchema'))); return; }
      er = erLayout(el, ctx, m, {
        stepId: 'C5', panel(p, api) {
          const sel = api.sel && api.sel.kind === 'entity' ? ERM.entity(m, api.sel.id) : null;
          p.appendChild(h('div.card', entitySelect(m, sel, (id) => api.setSel(id ? { kind: 'entity', id } : null))));
          if (!sel) { p.appendChild(h('div.tip', t('c5.pick'))); return; }
          const chips = catalogChips(w, sel, api, catalogFor(w, m, sel));
          if (chips) p.appendChild(chips);
          p.appendChild(h('div.card', h('h3', t('c5.attributesOf', { name: sel.name })), attrEditor(sel.attrs, { onStruct: api.refresh, onEdit: api.edited, ro: ctx.ro })));
        }
      });
    }
  });

  /* ---------- C6 relationships ---------- */
  function relEditor(p, api, m, r, ctx) {
    const endRow = (i) => {
      const e = r.ends[i];
      return h('div.ends',
        h('div', h('div.lbl', i ? t('rel.entityB') : t('rel.entityA')), h('select', { onchange: (ev) => { e.entity = ev.target.value; api.refresh(); } }, m.entities.map((x) => h('option', { value: x.id, selected: x.id === e.entity }, x.name)))),
        h('div', h('div.lbl', 'min'), h('select', { onchange: (ev) => { e.min = Number(ev.target.value); api.refresh(); } }, [0, 1].map((v) => h('option', { value: v, selected: String(e.min) === String(v) }, v)))),
        h('div', h('div.lbl', 'max'), h('select', { onchange: (ev) => { e.max = ev.target.value; api.refresh(); } }, ['1', 'N', '2', '3', '4', '5'].map((v) => h('option', { value: v, selected: String(e.max) === v }, v)))));
    };
    p.appendChild(h('div.card',
      h('h3', t('rel.relationship')),
      h('div.row', h('input', { value: r.name, style: { flex: 1, fontWeight: 600 }, oninput: (ev) => { r.name = ev.target.value; api.edited(); } }),
        h('button.btn.small.ghost.danger', { onclick: () => { m.relationships = m.relationships.filter((x) => x !== r); api.setSel(null); api.refresh(); } }, t('ui.delete'))),
      h('div', { style: { margin: '10px 0 6px' } }, endRow(0)), endRow(1),
      h('div', { style: { marginTop: '8px' } }, relSentence(m, r)),
      h('div.small.muted', { style: { marginTop: '6px' } }, t('rel.howToRead')),
      h('h3', { style: { marginTop: '12px' } }, t('rel.attributes')),
      attrEditor(r.attrs, { onStruct: api.refresh, onEdit: api.edited, allowSub: false, ro: ctx.ro })));
    const chips = catalogChips(attrData(ctx.work), r, api, catalogForRel(ctx.work, m, r));
    if (chips) p.appendChild(chips);
  }
  step({
    id: 'C6', group: 'conceptual', num: '6',
    slides: [S('s11.jpg'), S('s12.jpg'), S('s13.jpg'), S('s14.jpg')],
    render(el, ctx) {
      const w = attrData(ctx.work), m = w.conceptual;
      if (!m.entities.length) { el.appendChild(h('div.warnbox', t('er.emptySchema'))); return; }
      // reminder: the attributes found in step 5.1 that belong to relationships
      const pendingBox = h('div');
      const drawPending = () => {
        pendingBox.innerHTML = '';
        const list = w.attrCatalog.filter((a) => a.owner === REL);
        if (!list.length) return;
        const left = list.filter((a) => !relsHolding(m, a).length).length;
        pendingBox.appendChild(h('div.' + (left ? 'warnbox' : 'tip') + '.pending',
          h('b', left ? t('c6.pendingTitle', { n: left }) : t('c6.pendingDone')), ' ', h('span', t('c6.pendingTip')),
          h('ul', list.map((a) => {
            const rs = relsHolding(m, a);
            const forms = markForms(w, ctx.trace.text, a);
            return h('li', h('b', a.name), forms.length ? h('span.muted', ` («${forms.join('», «')}»)`) : null, ' ',
              rs.length ? h('span.okmark', '✓ ' + rs.map((r) => r.name).join(', ')) : h('span.todo', t('c6.pendingTodo')));
          }))));
      };
      el.appendChild(pendingBox);
      drawPending();
      erLayout(el, ctx, m, {
        stepId: 'C6', panel(p, api) {
          drawPending();
          const s = api.sel;
          const rl = h('div.list', m.relationships.map((r) => h('div.listitem' + (s && s.id === r.id ? '.on' : ''), { onclick: () => api.setSel({ kind: 'rel', id: r.id }) },
            h('span.nm', r.name), h('span.small.muted', r.ends.map((e) => (ERM.entity(m, e.entity) || {}).name + ' ' + ERM.card(e.min, e.max)).join(' — ')))));
          p.appendChild(h('div.card', h('h3', t('c6.relationships', { n: m.relationships.length })), rl,
            h('div.row', { style: { marginTop: '8px' } }, h('button.btn.small.primary', {
              onclick: () => {
                const a = s && s.kind === 'entity' ? s.id : m.entities[0].id;
                const b = (m.entities.find((e) => e.id !== a) || m.entities[0]).id;
                const r = ERM.newRel(t('c6.newRelName'), a, b); m.relationships.push(r); api.setSel({ kind: 'rel', id: r.id }); api.refresh();
              }
            }, t('c6.newRel')))));
          if (s && s.kind === 'rel') { const r = m.relationships.find((x) => x.id === s.id); if (r) relEditor(p, api, m, r, ctx); }
          if (s && s.kind === 'entity') {
            const e = ERM.entity(m, s.id);
            if (e) {
              const x = termOfEntity(w, m, e);
              const col = x && !x.parent ? structView(w, x).links : [];
              p.appendChild(h('div.card', h('h3', e.name), col.length ? h('div', h('div.small.muted', t('c6.linksFromStructured')), h('ul.small', col.map((c) => h('li', c)))) : h('div.small.muted', t('c6.noLinks')),
                h('div.small.muted', t('c6.startsHere'))));
            }
          }
          // N-ary relationship
          const nm = h('input', { placeholder: t('c6.naryNamePh') });
          const chk = h('div.suggest', m.entities.map((e) => h('label.chip', h('input', { type: 'checkbox', value: e.id }), e.name)));
          p.appendChild(h('details.card', h('summary', h('b', t('c6.nary'))),
            h('p.small.muted', t('c6.naryHelp')),
            nm, chk, h('div.row', { style: { marginTop: '6px' } }, h('button.btn.small.primary', {
              onclick: () => {
                const ids = [...chk.querySelectorAll('input:checked')].map((i) => i.value);
                if (ids.length < 2 || !nm.value.trim()) { UI.toast(t('c6.naryNeed')); return; }
                const xs = ids.map((id) => ERM.entity(m, id));
                const ne = ERM.newEntity(nm.value.trim(), xs.reduce((s2, x) => s2 + x.x, 0) / xs.length, xs.reduce((s2, x) => s2 + x.y, 0) / xs.length + 140);
                m.entities.push(ne);
                ids.forEach((id) => { const r = ERM.newRel(ERM.norm(ERM.entity(m, id).name).split(' ')[0] + '_' + ERM.norm(ne.name).split(' ')[0], id, ne.id); r.ends[1].min = 1; r.ends[1].max = '1'; m.relationships.push(r); });
                api.setSel({ kind: 'entity', id: ne.id }); api.refresh();
              }
            }, t('c6.naryCreate')))));
        }
      });
    }
  });

  /* ---------- logical design ---------- */
  function logicalStep(def) {
    step(Object.assign({ group: 'logical' }, def, {
      render(el, ctx) {
        const w = ctx.work;
        if (!w.conceptual.entities.length) { el.appendChild(h('div.warnbox', t('l.needConceptual'))); return; }
        const st = ERM.logicalState(w, def.id);
        const m = st.model;
        st.decisions = st.decisions || {};
        if (ctx.trace.operations && ctx.trace.operations.length && def.ops) el.appendChild(h('details.card', { style: { marginBottom: '14px' } }, h('summary', h('b', t('ops.title'))), h('ol.ops.small', ctx.trace.operations.map((o) => h('li', o)))));
        erLayout(el, ctx, m, {
          stepId: def.id, panel(p, api) {
            if (!ctx.ro) p.appendChild(h('div.row', h('span.small.muted', def.id === 'L1' ? t('l.fromConceptual') : t('l.fromPrevious')), h('span.spacer'),
              h('button.btn.small', { onclick: () => { UI.confirm(t('l.restartQ'), () => { delete w.logical[def.id]; ui[def.id] = { sel: null }; ctx.save(); ctx.rerender(); }); } }, '↺ ' + t('l.restart'))));
            def.panel(p, api, m, st, ctx);
            // manual edit
            const sel = api.sel && api.sel.kind === 'entity' ? ERM.entity(m, api.sel.id) : null;
            const selR = api.sel && api.sel.kind === 'rel' ? m.relationships.find((r) => r.id === api.sel.id) : null;
            const det = h('details.card', { open: !!(sel || selR) }, h('summary', h('b', t('l.manual'))),
              h('p.small.muted', t('l.manualHelp')),
              entitySelect(m, sel, (id) => api.setSel(id ? { kind: 'entity', id } : null)));
            if (sel) det.append(h('div.row', { style: { margin: '8px 0' } }, h('input', { value: sel.name, oninput: (e) => { sel.name = e.target.value; api.edited(); } })), attrEditor(sel.attrs, { onStruct: api.refresh, onEdit: api.edited, ro: ctx.ro }));
            if (selR) det.append(h('div', { style: { marginTop: '8px' } }, relSentence(m, selR)), attrEditor(selR.attrs, { onStruct: api.refresh, onEdit: api.edited, allowSub: false, ro: ctx.ro }));
            p.appendChild(det);
          }
        });
      }
    }));
  }
  const decObj = (d) => (d && typeof d === 'object' ? d : { s: d });
  const appliedCard = (st, fmt) => {
    const done = Object.values(st.decisions).map(decObj).filter((d) => d.label);
    return done.length ? h('div.card', h('h3', t('l.applied')), h('ul.small', done.map((d) => h('li', fmt(d))))) : null;
  };

  logicalStep({
    id: 'L1', num: 'L1', ops: true,
    slides: [S('s15.jpg'), S('s16.jpg'), S('s17.jpg'), S('s18.jpg'), S('s19.jpg')],
    panel(p, api, m, st, ctx) {
      const box = h('div.card', h('h3', t('l1.derivable')));
      const item = (label, it) => {
        const why = h('textarea', { rows: 2, value: st.decisions[it.id] || '', placeholder: t('l1.whyPh'), oninput: (e) => { st.decisions[it.id] = e.target.value; ctx.save(); } });
        return h('div.decision' + (it.derived ? '.applied' : ''),
          h('label.row', h('input', { type: 'checkbox', checked: !!it.derived, onchange: (e) => { it.derived = e.target.checked; if (!it.derived) delete it.removed; api.refresh(); } }), h('span.t', label), h('span.small.muted', t('l1.isDerivable'))),
          it.derived ? h('div', { style: { marginTop: '6px' } },
            h('div.radios', h('label', h('input', { type: 'radio', name: 'rd' + it.id, checked: !it.removed, onchange: () => { it.removed = false; api.refresh(); } }), t('l1.keep')),
              h('label', h('input', { type: 'radio', name: 'rd' + it.id, checked: !!it.removed, onchange: () => { it.removed = true; api.refresh(); } }), t('l1.remove'))),
            h('div', { style: { marginTop: '6px' } }, why)) : null);
      };
      m.entities.forEach((e) => {
        const d = h('details', { open: e.attrs.some((a) => a.derived) }, h('summary', h('b', e.name), h('span.small.muted', ' · ' + t('l1.attrCount', { n: e.attrs.length }))));
        e.attrs.forEach((a) => d.appendChild(item(`${e.name}.${a.name}`, a)));
        box.appendChild(d);
      });
      const dr = h('details', { open: m.relationships.some((r) => r.derived) }, h('summary', h('b', t('l1.relationships')), h('span.small.muted', ` · ${m.relationships.length}`)));
      m.relationships.forEach((r) => {
        dr.appendChild(item(`${r.name} (${r.ends.map((x) => (ERM.entity(m, x.entity) || {}).name).join('–')})`, r));
        r.attrs.forEach((a) => dr.appendChild(item(`${r.name}.${a.name}`, a)));
      });
      box.appendChild(dr);
      p.appendChild(box);
      p.appendChild(h('div.tip', t('l1.tip')));
    }
  });

  logicalStep({
    id: 'L2', num: 'L2',
    slides: [S('s20.jpg'), S('s21.jpg'), S('s22.jpg')],
    panel(p, api, m, st) {
      const card = h('div.card', h('h3', t('l2.toRemove')));
      if (!m.generalizations.length) card.appendChild(h('p.small.muted', t('l2.none')));
      m.generalizations.forEach((g) => {
        const par = ERM.entity(m, g.parent); const kids = g.children.map((c) => ERM.entity(m, c)).filter(Boolean);
        const label = `${par.name} → ${kids.map((k) => k.name).join(', ')}`;
        const nrel = (e) => m.relationships.filter((r) => r.ends.some((x) => x.entity === e.id)).length;
        const name = 'st' + g.id;
        card.appendChild(h('div.decision',
          h('div.t', label, ' ', h('span.badge-s', g.total ? t('c4.total') : t('c4.partial'))),
          h('div.small.muted', [par, ...kids].map((e) => t('l2.counts', { name: e.name, a: e.attrs.length, r: nrel(e) })).join(' · ')),
          h('div.radios', { style: { margin: '6px 0' } },
            h('label', h('input', { type: 'radio', name, value: 'children-into-parent', checked: true }), t('l2.childrenIntoParent')),
            h('label', h('input', { type: 'radio', name, value: 'parent-into-children' }), t('l2.parentIntoChildren'))),
          h('button.btn.small.primary', {
            onclick: (ev) => {
              const s = ev.target.closest('.decision').querySelector('input:checked').value;
              const apply = () => {
                st.decisions[g.id] = { s, label };
                if (s === 'children-into-parent') ERM.childrenIntoParent(m, g.id); else ERM.parentIntoChildren(m, g.id);
                api.setSel(null); api.refresh(); api.diag.fit();
              };
              if (s === 'parent-into-children' && !g.total) UI.confirm(t('l2.partialWarn'), apply); else apply();
            }
          }, t('l.apply'))));
      });
      p.appendChild(card);
      const ap = appliedCard(st, (d) => d.label + ': ' + t('strategy.' + d.s));
      if (ap) p.appendChild(ap);
      p.appendChild(h('div.tip', t('l2.tip')));
    }
  });

  logicalStep({
    id: 'L3', num: 'L3',
    slides: [S('s23.jpg')],
    panel(p, api, m, st) {
      const card = h('div.card', h('h3', t('l3.composite')));
      let n = 0;
      ERM.owners(m).forEach((o) => o.attrs.filter((a) => (a.sub || []).length).forEach((a) => {
        n++;
        const label = `${o.name}.${a.name} (${a.sub.map((s) => s.name).join(', ')})`;
        const nm = h('input', { value: a.name }), tp = h('input', { value: 'VARCHAR(255)', list: 'sqltypes' }), px = h('input', { value: a.name + '_' });
        const r = h('div.radios', h('label', h('input', { type: 'radio', name: 'c' + a.id, value: 'merge', checked: true }), t('strategy.merge')), h('label', h('input', { type: 'radio', name: 'c' + a.id, value: 'split' }), t('strategy.split')));
        card.appendChild(h('div.decision', h('div.t', label), r,
          h('div.small', { style: { marginTop: '6px' } }, t('l3.mergeHelp')), h('div.row', nm, tp),
          h('div.small', { style: { marginTop: '6px' } }, t('l3.splitHelp')), px,
          h('div', { style: { marginTop: '8px' } }, h('button.btn.small.primary', {
            onclick: () => {
              const s = r.querySelector('input:checked').value;
              st.decisions[a.id] = { s, label };
              if (s === 'merge') ERM.compositeMerge(m, a.id, nm.value.trim(), tp.value.trim()); else ERM.compositeSplit(m, a.id, px.value);
              api.refresh();
            }
          }, t('l.apply')))));
      }));
      if (!n) card.appendChild(h('p.small.muted', t('l3.none')));
      p.appendChild(card);
      const ap = appliedCard(st, (d) => d.label + ': ' + t('strategy.' + d.s));
      if (ap) p.appendChild(ap);
    }
  });

  logicalStep({
    id: 'L4', num: 'L4',
    slides: [S('s24.jpg'), S('s25.jpg')],
    panel(p, api, m, st) {
      const card = h('div.card', h('h3', t('l4.multivalued')));
      let n = 0;
      ERM.owners(m).forEach((o) => o.attrs.filter(ERM.isMulti).forEach((a) => {
        n++;
        const label = `${o.name}.${a.name} ${ERM.card(a.min, a.max)}`;
        const en = h('input', { value: cap(a.name) }), rn = h('input', { value: t('l4.defaultRel') });
        card.appendChild(h('div.decision', h('div.t', label),
          h('div.ends', { style: { gridTemplateColumns: '1fr 1fr' } }, h('div', h('div.lbl', t('l4.newEntity')), en), h('div', h('div.lbl', t('rel.relationship')), rn)),
          h('div', { style: { marginTop: '8px' } }, h('button.btn.small.primary', {
            onclick: () => { st.decisions[a.id] = { s: en.value.trim(), label }; ERM.multiToEntity(m, a.id, en.value.trim(), rn.value.trim()); api.refresh(); }
          }, t('l4.transform')))));
      }));
      if (!n) card.appendChild(h('p.small.muted', t('l4.none')));
      p.appendChild(card);
      const ap = appliedCard(st, (d) => t('l4.applied', { label: d.label, name: d.s }));
      if (ap) p.appendChild(ap);
      p.appendChild(h('div.tip', t('l4.tip')));
    }
  });

  logicalStep({
    id: 'L5', num: 'L5', ops: true,
    slides: [S('s26.jpg'), S('s26_1.jpg'), S('s26_2.jpg'), S('s26_3.jpg'), S('s26_4.jpg'), S('s26_5.jpg'), S('s27.jpg')],
    panel(p, api, m, st) {
      const card = h('div.card', h('h3', t('l5.identifiers')));
      m.entities.forEach((e) => {
        const groups = ERM.identGroups(e);
        const keys = Object.keys(groups);
        const issues = ERM.pkIssues(e);
        const ok = e.pkChosen && keys.length === 1 && !issues.length;
        const name = 'pk' + e.id;
        const opts = keys.map((k, i) => h('label', h('input', { type: 'radio', name, value: k, checked: i === 0 }), groups[k].map((a) => a.name).join(' + ')));
        opts.push(h('label', h('input', { type: 'radio', name, value: 'ID', checked: !keys.length }), t('l5.artificial')));
        card.appendChild(h('div.decision' + (ok ? '.applied' : ''),
          h('div.t', e.name, e.pkChosen ? h('span.small.muted', ' · ' + t('l5.key', { attrs: e.attrs.filter((a) => a.ident === 1).map((a) => a.name).join(' + ') })) : null),
          issues.map((i) => h('div.issue.' + i.lvl, '• ' + t(i.key, i.vars))),
          ok ? null : h('div', h('div.radios', { style: { margin: '6px 0' } }, opts),
            h('button.btn.small.primary', {
              onclick: (ev) => {
                const v = ev.target.closest('.decision').querySelector('input:checked').value;
                st.decisions[e.id] = { s: v, label: e.name };
                ERM.choosePK(m, e.id, v); api.refresh();
              }
            }, t('l5.choose')))));
      });
      p.appendChild(card);
    }
  });

  step({
    id: 'END', group: '', num: '✓',
    slides: [],
    render(el, ctx) {
      const w = ctx.work;
      const list = STEPS.filter((s) => s.group).map((s) => h('li', { style: { color: w.done[s.id] ? 'var(--ok)' : 'var(--muted)' } }, UI.icon(w.done[s.id] ? 'check' : 'circle'), ' ', h('span', { style: { color: 'var(--ink)' } }, `${s.num} – ${s.title}`)));
      const actions = [h('button.btn.primary.keep', { onclick: () => ctx.exportWork() }, UI.icon('download'), t('end.export')), h('button.btn.keep', { onclick: () => ctx.print() }, UI.icon('print'), t('end.print'))];
      if (ctx.canSolve) actions.push(h('button.btn.green.keep', { onclick: () => ctx.fullSolution() }, UI.icon('bulb'), t('end.fullSolution')));
      if (ctx.canReview) actions.push(h('button.btn.blue.keep', { onclick: () => ctx.aiReview(null) }, UI.icon('ai'), t('end.aiReview')));
      el.append(h('div.card', h('h3', t('end.status')), h('ul', { style: { listStyle: 'none', paddingLeft: 0, lineHeight: 1.9 } }, list),
        h('div.row', { style: { marginTop: '10px' } }, actions),
        ctx.canReview ? h('p.small.muted', { style: { marginTop: '10px' } }, t('end.aiHelp')) : null));
    }
  });

  window.ERSteps = { STEPS, highlightText, attrText, attrData, colorOf, REL, structView, orderedTerms, termLabel, relSentence, kindLabel, ui };
})();
