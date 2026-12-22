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
  // glossary terms (entities) are highlighted with their colour; the classifications add their line style (wavy…).
  // Attributes, instead, are only underlined (see .am)
  const ulStyle = (x) => ({ '--c': x.color });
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
    const head = ERM.opsHead(text);
    const seg = (s, e) => {
      if (e <= s) return;
      // the title of the operations stands out from the text
      const cut = head && [head[0], head[1]].find((x) => x > s && x < e);
      if (cut) { seg(s, cut); seg(cut, e); return; }
      box.appendChild(h('span' + (head && s >= head[0] && e <= head[1] ? '.opshead' : ''), { 'data-start': s }, text.slice(s, e)));
    };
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
  // label of a term or entity in a menu: the children of a hierarchy indented under their parent, everywhere
  const treeLabel = (name, depth) => '\u00a0\u00a0\u00a0\u00a0'.repeat(depth) + (depth ? '↳ ' : '') + name;
  const termDepth = (work, x) => { let d = 0, p = x; while (p && p.parent && (p = termById(work, p.parent)) && d < 5) d++; return d; };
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
  // secondary terms (data) not allocated to an entity: "to be assigned to a relationship", or owned by a term that is not an entity
  const unallocated = (w) => attrData(w).attrCatalog.filter((a) => { const o = a.owner === REL ? null : termById(w, a.owner); return !o || o.kind !== 'entity'; });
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
    return unallocated(w).filter((a) => { const o = termById(w, a.owner); return !o || o.kind !== 'relationship' || terms.includes(o); });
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
    // spans also break at the start of each sentence, so a whole sentence can be shown (step 3, links)
    const cut = new Set(ERM.sentences(text).map((s) => s.start)), head = ERM.opsHead(text);
    if (head) head.forEach((x) => cut.add(x));
    w.highlights.forEach((x) => { for (let i = x.start; i < x.end; i++) termAt[i] = x; });
    w.attrMarks.forEach((x) => { for (let i = x.start; i < x.end; i++) markAt[i] = x; });
    let i = 0;
    while (i < text.length) {
      let j = i + 1;
      while (j < text.length && termAt[j] === termAt[i] && markAt[j] === markAt[i] && !cut.has(j)) j++;
      const mk = markAt[i], tm = termAt[i];
      if (mk) {
        const a = w.attrCatalog.find((x) => x.id === mk.attr), o = a && ownerById(w, a.owner);
        box.appendChild(h('span.am', { 'data-start': i, 'data-m': mk.id, class: 's-' + (o ? o.style : 'solid'), title: a ? `${o ? o.name + '.' : ''}${a.name}` : '', style: { '--c': o ? o.color : 'var(--muted)' } }, text.slice(i, j)));
      } else if (tm) {
        const x = termById(w, tm.term);
        box.appendChild(h('span.tm', { 'data-start': i, class: 's-' + (x ? x.style : 'solid'), title: x ? x.name : '', style: { '--c': x ? x.color : 'var(--muted)' } }, text.slice(i, j)));
      } else box.appendChild(h('span' + (head && i >= head[0] && j <= head[1] ? '.opshead' : ''), { 'data-start': i }, text.slice(i, j)));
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
        // each existing attribute can also be deleted (with its passages in the text)
        const delAttr = (ev, a) => {
          ev.preventDefault(); ev.stopPropagation();
          deleteAttrTerm(w, a.id);
          if (mark && mark.attr === a.id) { closePop(); onChange(); return; }
          onChange(); draw();
        };
        if (same.length) body.append(h('div.chips', same.map((a) => h('span.chip' + (cur && cur.id === a.id ? '.on' : ''), { onclick: () => { closePop(); done(a.id); }, title: t('c5.sameAttr') }, a.name,
          h('span', { role: 'button', title: t('ui.delete') + ' ' + a.name, 'aria-label': t('ui.delete') + ' ' + a.name, style: { marginLeft: '6px', opacity: '.6', cursor: 'pointer', fontWeight: '700' }, onmousedown: (ev) => ev.stopPropagation(), onclick: (ev) => delAttr(ev, a) }, '×')))));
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

  // the catalogue attributes of an entity or relationship, as chips to add to it
  function catalogChips(w, owner, api, cat) {
    if (!cat.length) return null;
    const have = (a) => owner.attrs.some((x) => ERM.attrMatch(x.name, a.name) || (a.synonyms || '').split(/[,;]/).some((s) => s.trim() && ERM.attrMatch(x.name, ERM.ident(s))));
    return h('div.card', h('h3', t('c5.fromText')), h('div.small.muted', t('c5.clickToAddText')),
      h('div.suggest', { style: { marginTop: '5px' } }, cat.map((a) => h('span.chip' + (have(a) ? '.on' : ''), { title: a.synonyms ? t('c5.synonymsShort', { s: a.synonyms }) : '', onclick: () => { if (!have(a)) { owner.attrs.push(ERM.newAttr(a.name)); api.refresh(); } } }, a.name))),
      cat.length > 1 && !cat.every(have) ? h('button.btn.small', { style: { marginTop: '6px' }, onclick: () => { cat.filter((a) => !have(a)).forEach((a) => owner.attrs.push(ERM.newAttr(a.name))); api.refresh(); } }, t('c5.addAll')) : null);
  }

  // SQL constraints proposed for an attribute (written as in the solutions: BETWEEN 1 AND 5, IN ('M','F'), >= 0…),
  // first from its name, then from its domain
  function constraintIdeas(a) {
    const ty = (a.type || '').toUpperCase().replace(/\s+/g, ''), nm = ERM.norm(a.name), col = a.name || 'x';
    const out = [];
    const has = (re) => re.test(nm);
    if (has(/mail/)) out.push("LIKE '%_@_%._%'");
    if (has(/(^| )(cf|codice fiscale|tax code|fiscal)/)) out.push(`CHAR_LENGTH(${col}) = 16`);
    if (has(/sesso|genere|sex|gender/)) out.push("IN ('M','F')");
    if (has(/(^| )(eta|age)( |$)/)) out.push('BETWEEN 0 AND 120', 'BETWEEN 18 AND 70');
    if (has(/voto|grade|mark|score/)) out.push('BETWEEN 1 AND 10');
    if (has(/classe|class|grade/) && /INT/.test(ty)) out.push('BETWEEN 1 AND 5');
    if (has(/(^| )(anno|year)/)) out.push('BETWEEN 1900 AND 2100');
    if (has(/prezzo|costo|importo|quota|price|cost|amount|fee/)) out.push('>= 0');
    if (has(/telefono|cellulare|phone|mobile/)) out.push("REGEXP '^[+0-9 ]+$'");
    if (has(/numero|posti|partecipanti|quantita|number|count|seats/)) out.push('>= 0', '> 0');
    if (/^(INT|SMALLINT)/.test(ty)) out.push('>= 0', '> 0', 'BETWEEN 1 AND 5', 'AUTO_INCREMENT', 'DEFAULT 0');
    else if (/^DECIMAL/.test(ty)) out.push('>= 0', '> 0', 'DEFAULT 0');
    else if (ty === 'CHAR(1)') out.push("IN ('M','F')", "IN ('S','N')");
    else if (/^(CHAR|VARCHAR|TEXT)/.test(ty)) {
      const n = /^CHAR\((\d+)\)/.exec(ty);
      if (n) out.push(`CHAR_LENGTH(${col}) = ${n[1]}`);
      out.push("IN ('A','B','C')", "LIKE 'A%'", `CHAR_LENGTH(${col}) >= 2`);
    } else if (ty === 'DATE') out.push(">= '2026-01-01'", 'DEFAULT CURRENT_DATE');
    else if (ty === 'TIME') out.push("BETWEEN '08:00' AND '20:00'");
    else if (ty === 'DATETIME') out.push('DEFAULT CURRENT_TIMESTAMP');
    else if (ty === 'BOOLEAN') out.push('DEFAULT FALSE', 'DEFAULT TRUE');
    return [...new Set(out)];
  }

  // SQL types proposed for an attribute: first those that suit its name, then all the others; typing filters the list
  const TYPE_HINTS = [
    [/(^|_)(cf|codice_fiscale|cod_fisc|tax_code|fiscal_code)(_|$)/, ['CHAR(16)']],
    [/(^|_)(data|date|nascita|birth|giorno|day)(_|$)/, ['DATE']],
    [/(^|_)(ora|orario|time)(_|$)/, ['TIME']],
    [/(^|_)(email|mail|e_mail)(_|$)/, ['VARCHAR(100)']],
    [/(^|_)(telefono|tel|cellulare|phone|mobile|recapito)(_|$)/, ['VARCHAR(15)']],
    [/(^|_)(cap|zip|postcode)(_|$)/, ['CHAR(5)']],
    [/(^|_)isbn(_|$)/, ['CHAR(13)']],
    [/(^|_)(prezzo|price|costo|cost|importo|amount|stipendio|salary|quota|fee|tariffa)(_|$)/, ['DECIMAL(8,2)']],
    [/(^|_)(eta|age|anno|year|numero|number|num|n|quantita|qty|voto|grade|posti|seats|durata|duration|classe|livello|level|punteggio|score)(_|$)/, ['INT', 'SMALLINT']],
    [/(^|_)(sesso|sex|gender|genere|sezione|section)(_|$)/, ['CHAR(1)']],
    [/(^|_)(descrizione|description|note|notes|commento|comment)(_|$)/, ['TEXT', 'VARCHAR(255)']],
    [/(^|_)(indirizzo|address|via|street)(_|$)/, ['VARCHAR(100)']],
    [/(^|_)(nome|cognome|name|surname|citta|city|luogo|place|titolo|title|scuola|school|materia|subject|prov|provenienza)(_|$)/, ['VARCHAR(50)', 'VARCHAR(30)']],
    [/(^|_)(codice|code|matricola|tessera|card|id|sigla)(_|$)/, ['VARCHAR(10)', 'INT']],
    [/(^|_)(attivo|active|flag|pagato|paid|is|has)(_|$)/, ['BOOLEAN']]
  ];
  const typeHints = (name) => {
    const n = ERM.norm(name).replace(/ /g, '_'), out = [];
    TYPE_HINTS.forEach(([re, ts]) => { if (re.test(n)) ts.forEach((x) => { if (!out.includes(x)) out.push(x); }); });
    return out;
  };
  function typeInput(a, onEdit, after) {
    const inp = h('input', { value: a.type || '', placeholder: t('attr.domainPh'), title: a.type || '', autocomplete: 'off', spellcheck: 'false' });
    let pop = null, items = [], k = -1;
    const onScroll = (e) => { if (pop && !pop.contains(e.target)) close(); };
    const close = () => { if (pop) { pop.remove(); pop = null; window.removeEventListener('scroll', onScroll, true); } items = []; k = -1; };
    const set = (v) => { a.type = v; inp.title = v; onEdit(); if (after) after(); };
    const pick = (v) => { inp.value = v; set(v); close(); };
    const mark = () => items.forEach((x, j) => x.classList.toggle('on', j === k));
    const open = () => {
      close();
      const hint = typeHints(a.name);
      const v = inp.value.trim().toUpperCase();
      const all = [...new Set([...hint, ...ERM.SQL_TYPES])];
      const q = v.replace(/\(.*$/, '');
      const fit = (x) => !q || all.includes(v) || x.startsWith(q);
      const hs = hint.filter(fit), rs = ERM.SQL_TYPES.filter((x) => !hint.includes(x) && fit(x));
      if (!hs.length && !rs.length) return;
      const it = (x, best) => h('div.typeopt' + (best ? '.best' : ''), { class: x === v ? 'cur' : '', onmousedown: (e) => { e.preventDefault(); pick(x); } }, x);
      const top = hs.map((x) => it(x, true)), rest = rs.map((x) => it(x, false));
      items = [...top, ...rest];
      pop = h('div.pop.typepop', top, top.length && rest.length ? h('div.sep') : null, rest);
      const r = inp.getBoundingClientRect();
      pop.style.left = Math.min(window.innerWidth - 170, r.left) + window.scrollX + 'px';
      pop.style.top = r.bottom + window.scrollY + 2 + 'px';
      pop.style.minWidth = Math.max(130, r.width) + 'px';
      document.body.appendChild(pop);
      window.addEventListener('scroll', onScroll, true);
    };
    inp.addEventListener('focus', open);
    inp.addEventListener('blur', close);
    inp.addEventListener('input', () => { set(inp.value); open(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!pop) { open(); return; }
        k = Math.max(0, Math.min(items.length - 1, k + (e.key === 'ArrowDown' ? 1 : -1)));
        mark(); if (items[k]) items[k].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && pop && k >= 0) { e.preventDefault(); pick(items[k].textContent); }
      else if (e.key === 'Escape' && pop) { e.stopPropagation(); close(); }
    });
    return inp;
  }

  // maximum cardinality of an attribute: 1 or N from the menu; "…" turns the box into a free number (2 or more)
  function maxField(a, onEdit) {
    const box = h('span', { style: { display: 'contents' } });
    const draw = (free) => {
      box.innerHTML = '';
      if (free) {
        const cur = ['1', 'N'].includes(String(a.max)) ? '' : String(a.max);
        const inp = h('input', { type: 'number', min: 2, step: 1, inputmode: 'numeric', value: cur, placeholder: '2', title: 'max' });
        inp.addEventListener('input', () => { const n = parseInt(inp.value, 10); if (n >= 2) { a.max = String(n); onEdit(); } });
        inp.addEventListener('blur', () => {
          const n = parseInt(inp.value, 10);
          if (!(n >= 2)) { a.max = '1'; onEdit(); draw(false); }
        });
        box.append(inp);
        return inp;
      }
      box.append(h('select', {
        title: 'max',
        onchange: (ev) => { const v = ev.target.value; if (v === '#') { const inp = draw(true); inp.focus(); return; } a.max = v; onEdit(); }
      }, ['1', 'N'].map((v) => h('option', { value: v, selected: String(a.max) === v }, v)), h('option', { value: '#' }, '…')));
      return null;
    };
    draw(!['1', 'N'].includes(String(a.max)));
    return box;
  }

  // attribute editor (entities, relationships, sub-attributes): one compact row per attribute
  function attrEditor(list, { onStruct, onEdit, allowSub = true, ro, keys = true }) {
    const wrap = h('div.attrs' + (keys ? '' : '.nokeys'));
    if (!document.getElementById('sqltypes')) document.body.appendChild(h('datalist', { id: 'sqltypes' }, ERM.SQL_TYPES.map((x) => h('option', { value: x }))));
    if (list.length) wrap.appendChild(h('div.ahead', h('span', t('attr.name')), h('span', t('attr.colDomain')), h('span', t('attr.constraint')), h('span', 'min'), h('span', 'max'), keys ? h('span', { title: t('attr.identifierTitle') }, t('attr.colKey')) : null, h('span')));
    const row = (a, arr, i, isSub) => {
      const set = (k) => (ev) => { a[k] = ev.target.value; if (k === 'min') a.min = Number(a.min); if (k === 'ident') a.ident = Number(a.ident); onEdit(); };
      const hasSub = (a.sub || []).length > 0;
      // the constraints proposed follow the name and the domain of the attribute
      const consId = ERM.uid('cons');
      const consList = h('datalist', { id: consId });
      const fillCons = () => { consList.innerHTML = ''; constraintIdeas(a).forEach((v) => consList.appendChild(h('option', { value: v }))); };
      fillCons();
      wrap.appendChild(consList);
      wrap.appendChild(h('div.attr' + (isSub ? '.sub' : ''),
        // an attribute of the structured text (a.cat) keeps the name and the place it has there: it is changed in step 3
        a.cat ? h('input.name', { value: a.name, readOnly: true, title: t('c5.attrsFromStep3') }) : h('input.name', { value: a.name, placeholder: t('attr.name'), oninput: set('name'), title: a.name }),
        hasSub ? h('span.comp', { title: t('attr.compositeNote') }, t('txt.composite')) : typeInput(a, onEdit, () => fillCons()),
        hasSub ? h('span') : h('input', { list: consId, value: a.constraint || '', placeholder: t('attr.constraintPh'), oninput: set('constraint'), title: a.constraint || '' }),
        h('select', { onchange: set('min'), title: 'min' }, [0, 1].map((v) => h('option', { value: v, selected: String(a.min) === String(v) }, v))),
        maxField(a, onEdit),
        !keys ? null : h('select', { onchange: set('ident'), title: t('attr.identifierTitle') }, [0, 1, 2, 3].map((v) => h('option', { value: v, selected: Number(a.ident || 0) === v }, v ? String(v) : '—'))),
        // composite first and clearly visible, then delete; move up / down are the last buttons of the row
        h('span.acts',
          allowSub && !isSub ? h('button.iconbtn.compbtn', { title: t('attr.addSub'), 'aria-label': t('attr.addSub'), onclick: () => { a.sub = a.sub || []; a.sub.push(ERM.newAttr(t('attr.part'))); onStruct(); } }, '⊕') : null,
          a.cat ? h('span.iconbtn') : h('button.iconbtn', { title: t('ui.delete'), onclick: () => { arr.splice(i, 1); onStruct(); } }, '✕'),
          h('button.iconbtn', { title: t('attr.up'), onclick: () => { if (i > 0) { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); onStruct(); } } }, '↑'),
          h('button.iconbtn', { title: t('attr.down'), onclick: () => { if (i < arr.length - 1) { arr.splice(i + 1, 0, arr.splice(i, 1)[0]); onStruct(); } } }, '↓'))));
      (a.sub || []).forEach((x, j) => row(x, a.sub, j, true));
    };
    list.forEach((a, i) => row(a, list, i, false));
    const add = () => { const n = (newIn.value || '').trim(); list.push(ERM.newAttr(n ? ERM.ident(n) : t('attr.default'))); onStruct(); };
    const newIn = h('input', { placeholder: t('attr.newPh'), onkeydown: (e) => { if (e.key === 'Enter') add(); } });
    if (!ro) wrap.appendChild(h('div.row.addrow', newIn, h('button.btn.small', { onclick: add }, t('attr.add'))));
    return wrap;
  }

  // "diagram + panel" layout
  // panelAt: an element of its own for the panel (e.g. above the schema, full width) instead of beside the schema
  function erLayout(container, ctx, model, { stepId, panel, editable = true, onSelect = null, panelAt = null, onMove = null }) {
    const key = (ctx.uiPrefix || '') + stepId;
    const st = ui[key] = ui[key] || { sel: null };
    const diagBox = h('div');
    const panelBox = h('div.panel');
    if (panelAt) panelAt.appendChild(panelBox);
    container.appendChild(h('div.ergrid' + (panelAt ? '.wide' : ''), h('div', diagBox, legendBar()), panelAt ? null : panelBox));
    const diag = ERDiagram.create(diagBox, {
      editable,
      colorOf: colorOf(ctx.work, model),
      onSelect: (s) => { st.sel = s; drawPanel(); if (onSelect) onSelect(s, apiOf()); },
      onChange: (kind) => { if (kind === 'move' && onMove) onMove(); ctx.save(); }
    });
    diag.setModel(model);
    if (st.sel) diag.select(st.sel.id);
    const apiOf = () => ({ sel: st.sel, setSel: (s) => { st.sel = s; diag.select(s ? s.id : null); drawPanel(); }, redraw: () => diag.render(), refresh: () => { diag.render(); drawPanel(); ctx.save(); }, edited: () => { diag.render(); ctx.save(); }, diag });
    function drawPanel() {
      panelBox.innerHTML = '';
      panel(panelBox, apiOf());
      if (ctx.ro) panelBox.querySelectorAll('input,select,textarea,button:not(.keep)').forEach((n) => { n.disabled = true; });
    }
    drawPanel();
    return { diag, drawPanel, api: apiOf };
  }
  function legendBar() {
    return h('div.legendbar',
      h('span', h('b', { style: { color: '#e4572e' } }, '___'), ' ' + t('legend.identifier')),
      h('span', t('legend.cardinality')),
      h('span', t('legend.hierarchy')),
      h('span', t('legend.mouse')));
  }
  function entitySelect(model, sel, onPick, { required = false } = {}) {
    return h('div.row', h('b', t('er.entity')), h('select', { onchange: (e) => onPick(e.target.value) },
      required ? null : h('option', { value: '' }, t('ui.choose')),
      entityTree(model).map(({ e, depth }) => h('option', { value: e.id, selected: sel && sel.id === e.id }, treeLabel(e.name, depth)))));
  }
  // the entities in hierarchy order: each parent followed by its children (depth 1, 2…)
  function entityTree(model) {
    const gens = model.generalizations || [];
    const kids = (e) => gens.filter((g) => g.parent === e.id).flatMap((g) => g.children).map((id) => ERM.entity(model, id)).filter(Boolean);
    const isChild = new Set(gens.flatMap((g) => g.children));
    const out = [], seen = new Set();
    const walk = (e, depth) => { if (seen.has(e.id)) return; seen.add(e.id); out.push({ e, depth }); kids(e).forEach((k) => walk(k, depth + 1)); };
    model.entities.filter((e) => !isChild.has(e.id)).forEach((e) => walk(e, 0));
    model.entities.forEach((e) => walk(e, 0));
    return out;
  }
  const lines = (s) => (s || '').split('\n').map((x) => x.trim()).filter(Boolean);

  // ed: { refresh, entities } makes the sentence editable: min and max become menus in place of "?..?" and, with
  // entities, the two entities of the first line become menus too
  function relSentence(m, r, ed) {
    const n = (i) => (ERM.entity(m, r.ends[i].entity) || { name: '?' }).name;
    const q = (e) => t('rel.range', { min: e.min === '' || e.min === undefined ? '?' : String(e.min), max: e.max === '' || e.max === undefined ? '?' : e.max });
    const unset = (v) => (v === '' || v === undefined ? 'unset' : '');
    const cardSel = (e) => {
      const minS = h('select', { class: unset(e.min), title: 'min', 'aria-label': 'min', onchange: (ev) => { e.min = ev.target.value === '' ? '' : Number(ev.target.value); ed.refresh(); } }, ['', 0, 1].map((v) => h('option', { value: v, selected: String(e.min ?? '') === String(v) }, v === '' ? '?' : v)));
      const maxS = h('select', { class: unset(e.max), title: 'max', 'aria-label': 'max', onchange: (ev) => { e.max = ev.target.value; ed.refresh(); } }, ['', '1', 'N'].concat(['', '1', 'N'].includes(String(e.max ?? '')) ? [] : [String(e.max)]).map((v) => h('option', { value: v, selected: String(e.max ?? '') === v }, v === '' ? '?' : v)));
      const [pre, rest = ''] = t('rel.range', { min: '\u0001', max: '\u0002' }).split('\u0001');
      const [sep, post = ''] = rest.split('\u0002');
      return h('span.cardsel', pre, minS, sep, maxS, post);
    };
    const linked = (e) => {
      if (!ed) return t('rel.linked', { range: q(e) });
      const [a, b = ''] = t('rel.linked', { range: '\u0001' }).split('\u0001');
      return [a, cardSel(e), b];
    };
    const ent = (i) => (ed && ed.entities ? h('select.entsel', { title: i ? t('rel.entityB') : t('rel.entityA'), 'aria-label': i ? t('rel.entityB') : t('rel.entityA'), onchange: (ev) => { r.ends[i].entity = ev.target.value; ed.refresh(); } }, entityTree(m).map(({ e: x, depth }) => h('option', { value: x.id, selected: x.id === r.ends[i].entity }, treeLabel(x.name, depth)))) : h('b', n(i)));
    return h('div.sentence-card' + (ed ? '.edit' : ''),
      h('div', t('rel.each'), ' ', ent(0), ' ', linked(r.ends[0]), ' ', ent(1)),
      h('div', t('rel.each'), ' ', h('b', n(1)), ' ', linked(r.ends[1]), ' ', h('b', n(0))));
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

  // introduction: what the student will do, one short line per step
  const INTRO_STEPS = {
    it: {
      title: 'Che cosa farai', lead: 'Partendo dal testo della traccia arriverai, un passo alla volta, allo schema logico della base di dati.',
      C1: 'sottolinei i termini principali e compili il glossario.', C2: 'scegli quali termini diventano entità.',
      C3: 'per ogni entità scrivi classificazioni, dati e collegamenti, poi verifichi che tutto il testo sia coperto.',
      C4: 'disegni entità e gerarchie, totali o parziali.', C5: 'definisci gli attributi: dominio SQL, vincoli, cardinalità e identificatori.',
      C6: 'colleghi le entità con relazioni e cardinalità.', C7: 'rivedi lo schema concettuale completo: diagramma e specifica di tutti gli attributi.',
      LINTRO: 'scopri che cosa cambia passando dallo schema concettuale a quello logico.', L1: 'individui gli attributi derivabili e decidi se mantenerli, eliminarli o sostituirli.',
      L2: 'individui le relazioni derivabili da altre (nei cicli) e decidi se mantenerle.', L3: 'trasformi le gerarchie: figli nel padre o padre nei figli.',
      L4: 'unisci o separi le parti degli attributi composti.', L5: 'trasformi gli attributi multivalore in nuove entità.',
      L6: 'scegli una sola chiave primaria per ogni entità.', L7: 'rivedi lo schema logico completo e lo confronti con la soluzione.', END: 'esporti il lavoro e lo consegni.'
    },
    en: {
      title: 'What you will do', lead: 'Starting from the text of the trace you will reach, one step at a time, the logical schema of the database.',
      C1: 'underline the main terms and fill in the glossary.', C2: 'choose which terms become entities.',
      C3: 'for each entity write classifications, data and links, then check that the whole text is covered.',
      C4: 'draw entities and hierarchies, total or partial.', C5: 'define the attributes: SQL domain, constraints, cardinality and identifiers.',
      C6: 'link the entities with relationships and cardinalities.', C7: 'review the whole conceptual schema: diagram and specification of every attribute.',
      LINTRO: 'find out what changes going from the conceptual schema to the logical one.', L1: 'find the derivable attributes and decide whether to keep, remove or replace them.',
      L2: 'find the relationships derivable from others (in cycles) and decide whether to keep them.', L3: 'turn the hierarchies: children into the parent or parent into the children.',
      L4: 'merge or split the parts of composite attributes.', L5: 'turn multivalued attributes into new entities.',
      L6: 'choose only one primary key for each entity.', L7: 'review the whole logical schema and compare it with the solution.', END: 'export your work and hand it in.'
    }
  };
  function introSteps(ctx) {
    const L = INTRO_STEPS[I18n.lang] || INTRO_STEPS.en;
    const goStep = (id) => { const p = location.hash.split('/'); if (p[p.length - 1] === 'INTRO') p[p.length - 1] = id; else p.push(id); location.hash = p.join('/'); };
    const item = (s) => {
      const done = !!ctx.work.done[s.id];
      return h('li', { class: done ? 'done' : '', title: s.title, onclick: () => goStep(s.id) }, h('span.num', done ? '✓' : s.num), h('span', h('b', s.title), ': ', L[s.id] || ''));
    };
    const end = STEPS.find((s) => s.id === 'END');
    const col = (g, extra) => h('div', h('h4', t('group.' + g)), h('ol.isteps', STEPS.filter((s) => s.group === g).map(item), extra ? item(extra) : null));
    return h('div.card.introsteps', h('h3', L.title), h('p.small.muted', L.lead), h('div.icols', col('conceptual'), col('logical', end)));
  }
  step({
    id: 'INTRO', group: '', num: '★',
    // the introduction does not show the trace (neither its slide nor the text and the operations)
    slides: [S('s01.jpg'), S('s02.jpg')],
    render(el, ctx) { el.append(introSteps(ctx)); }
  });

  /* ---------- C1 glossary ---------- */
  step({
    id: 'C1', group: 'conceptual', num: '1',
    slides: [S('s03.jpg'), S('s04.jpg')],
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
            highlightText(ERM.fullText(ctx.trace), w, { editable: !ctx.ro, onChange: changed })),
          h('div.card', h('h3', t('c1.terms')), w.terms.length ? legend : h('p.muted', t('c1.noTerms')),
            h('div.row', { style: { marginTop: '10px' } }, nt,
              h('button.btn.small', { onclick: () => { const v = nt.value.trim(); if (v) { newTerm(w, v, null); changed(); } } }, '+')))));
        // glossary
        const tb = h('tbody');
        orderedTerms(w).filter((x) => !x.parent || !termById(w, x.parent)).forEach((x) => {
          const kids = w.terms.filter((y) => y.parent === x.id);
          // the words of the classifications go in the column of the special cases, not among the synonyms
          const forms = [...new Set(w.highlights.filter((y) => y.term === x.id).map((y) => ERM.fullText(ctx.trace).slice(y.start, y.end).toLowerCase()))]
            .filter((f) => !ERM.sameName(f, x.name) && !(x.synonyms || '').split(/[,;]/).some((s) => s.trim() && ERM.sameName(s, f)));
          tb.appendChild(h('tr',
            h('td.tname', { 'data-tn': x.id }, termLabel(x)),
            h('td', grow(h('textarea', { rows: 2, value: x.description || '', placeholder: t('c1.descriptionPh'), oninput: (e) => { x.description = e.target.value; ctx.save(); } }))),
            h('td', oneLine(h('textarea', { rows: 1, value: x.synonyms || '', placeholder: t('c1.synonymsPh'), oninput: (e) => { x.synonyms = e.target.value; ctx.save(); } })),
              forms.length && !ctx.ro ? h('div.suggest', { style: { marginTop: '4px' } }, forms.map((f) => h('span.chip', { title: t('c1.addSynonym'), onclick: () => { x.synonyms = (x.synonyms ? x.synonyms + ', ' : '') + f; changed(); } }, '+ ' + f))) : null),
            h('td', kids.length ? h('div.special', kids.map((k) => {
              const kf = [...new Set(w.highlights.filter((y) => y.term === k.id).map((y) => ERM.fullText(ctx.trace).slice(y.start, y.end).toLowerCase()))].filter((f) => !ERM.sameName(f, k.name));
              return h('div', h('span', { 'data-tn': k.id }, termLabel(k)), kf.length ? h('span.small.muted', ' · ' + kf.join(', ')) : null);
            })) : h('span.small.muted', '—')),
            h('td', h('div.suggest', w.terms.filter((y) => y.id !== x.id && !y.parent).map((y) => {
              const on = (x.links || []).includes(y.id);
              return h('span.chip' + (on ? '.on' : ''), { 'data-tc': y.id, onclick: () => { setLink(x, y, !on); changed(); } }, y.name);
            })))));
        });
        el.appendChild(h('div.card', { style: { marginTop: '16px' } }, h('h3', t('c1.glossary')),
          w.terms.length ? h('table.grid', h('thead', h('tr', h('th', t('c1.colTerm')), h('th', { style: { width: '28%' } }, t('c1.colDescription')), h('th', { style: { width: '19%' } }, t('c1.colSynonyms')), h('th', { style: { width: '17%' } }, t('c1.colSpecial')), h('th', t('c1.colLinks')))), tb)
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
          // step 2 only decides which glossary terms are promoted to entities
          h('td', h('div.radios', h('label', h('input', { type: 'checkbox', name, checked: x.kind === 'entity', onchange: (e) => { x.kind = e.target.checked ? 'entity' : ''; ctx.save(); ctx.rerender(); } }), kindLabel('entity')))),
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
  // every attribute of the catalogue owned by the term or its classifications: the same list step 5 turns into the
  // attributes of the entity (an artificial id added in step 5 is not in the catalogue), so the two steps always agree
  function dataOf(w, x) {
    attrData(w);
    return [x, ...kidsOf(w, x)].flatMap((o) => w.attrCatalog.filter((a) => a.owner === o.id).map((a) => ({ a, o })));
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
  // the links of a main term in the structured text (step 3, shown again in step 6): rows with the entity at the other
  // end and the name of the link. Returns [label, rows, add button]; box() is the element that holds all the cards
  function linkParts(w, x, ents, ctx, redo, box) {
    const s = structOf(w, x);
    const others = ents;
    // rows of another card that point to this entity
    const definedBy = (y) => (y === x ? [] : structOf(w, y).rels.filter((z) => z.to === x.id));
    // links of the glossary towards terms promoted to entities: proposed as rows straight away (once each,
    // so a row the student deletes does not come back; terms promoted later are proposed when they appear)
    if (!ctx.ro) {
      s.relsSeen = s.relsSeen || [];
      const fresh = (x.links || []).map((id) => termById(w, id)).filter((y) => y && ents.includes(y) && !s.relsSeen.includes(y.id));
      fresh.forEach((y) => { if (!s.rels.some((r) => r.to === y.id) && definedBy(y).length) return; if (!s.rels.some((r) => r.to === y.id)) s.rels.push({ id: ERM.uid('l'), to: y.id, name: '' }); s.relsSeen.push(y.id); });
      if (fresh.length) ctx.save();
    }
    // a link already written in the card of the other entity (shown earlier) is shown here locked, with a note
    const pos = ents.indexOf(x);
    const mirrorOf = (r) => {
      const y = termById(w, r.to);
      if (!y || y === x) return null;
      const k = ents.indexOf(y);
      if (k < 0 || k > pos) return null;
      const back = structOf(w, y).rels.filter((z) => z.to === x.id);
      return back.length ? { y, names: back.map((z) => z.name).filter(Boolean) } : null;
    };
    const lockedRow = (mr) => {
        const note = t('c3.linkDefined', { a: mr.y.name, b: x.name });
        return h('div.lrow.locked', { 'data-f': 'l:' + x.id + ':' + mr.y.id, style: { '--c': mr.y.color }, title: note },
          h('select', { disabled: true, title: t('c3.linkTo') }, h('option', { value: mr.y.id }, mr.y.name)),
          oneLine(h('textarea', { rows: 1, disabled: true, readonly: true, value: mr.names.join('; '), placeholder: t('c3.linkNamePh'), 'data-mirror': mr.y.id + '>' + x.id })),
          ctx.ro ? null : h('span'),
          h('div.lnote', UI.icon('lock'), note));
    };
    // links written only in the card of the other entity are shown here too, locked
    const outer = ents.filter((y) => y !== x && !s.rels.some((r) => r.to === y.id) && definedBy(y).length)
      .map((y) => ({ y, names: definedBy(y).map((z) => z.name).filter(Boolean) }));
    const relBox = h('div.c3rels', s.rels.length || outer.length ? [...s.rels.map((r) => {
      const y = termById(w, r.to);
      const mr = mirrorOf(r);
      if (mr) return lockedRow(mr);
      return h('div.lrow', { 'data-f': 'l:' + x.id + ':' + (r.to || ''), style: { '--c': y ? y.color : 'var(--line)' } },
        h('select', { title: t('c3.linkTo'), onchange: (e) => { r.to = e.target.value; redo(); } },
          h('option', { value: '' }, t('c3.linkToPh')), orderedTerms(w).filter((o) => o.kind === 'entity' && (others.includes(o) || others.some((p) => p.id === o.parent))).map((o) => h('option', { value: o.id, selected: o.id === r.to }, treeLabel(o.name, termDepth(w, o))))),
        oneLine(h('textarea', { rows: 1, value: r.name || '', placeholder: t('c3.linkNamePh'), oninput: (e) => {
          r.name = e.target.value; ctx.save();
          const v = s.rels.filter((z) => z.to === r.to).map((z) => z.name).filter(Boolean).join('; ');
          box().querySelectorAll(`[data-mirror="${x.id}>${r.to}"]`).forEach((n) => { n.value = v; });
        } })),
        ctx.ro ? null : h('button.iconbtn.danger', { type: 'button', title: t('ui.delete'), 'aria-label': t('ui.delete'), onclick: () => { s.rels = s.rels.filter((z) => z !== r); redo(); } }, '✕'));
    }), ...outer.map(lockedRow)] : h('span.small.muted', t('c3.linksEmpty')));
    const fromGloss = (x.links || []).map((id) => termById(w, id)).filter((y) => y && !y.parent && ents.includes(y) && !s.rels.some((r) => r.to === y.id) && !definedBy(y).length);
    return [
      h('label', t('c3.links'), fromGloss.length && !ctx.ro ? h('button.btn.small.ghost', { title: t('c3.fromGlossaryTitle'), onclick: () => { fromGloss.forEach((y) => s.rels.push({ id: ERM.uid('l'), to: y.id, name: '' })); redo(); } }, t('c3.fromGlossary')) : null),
      relBox,
      ctx.ro ? null : h('button.btn.small', { type: 'button', style: { marginTop: '4px' }, onclick: () => { s.rels.push({ id: ERM.uid('l'), to: (fromGloss[0] || {}).id || '', name: '' }); redo(); } }, t('c3.addLink'))];
  }
  // a row of x is shown locked (and is not a relationship of its own) when the card of y, earlier in the list, already
  // has rows towards x: the link is the one written there
  function mirroredRow(w, x, r, ents) {
    const y = termById(w, r.to);
    if (!y || y === x) return false;
    const k = ents.indexOf(y);
    return k >= 0 && k < ents.indexOf(x) && structOf(w, y).rels.some((z) => z.to === x.id);
  }
  // step 6: arranges the whole schema so that the relationships cross each other, and the boxes, as little as possible.
  // The units are slots (an entity, or a hierarchy: parent over its children) placed on a grid; a seeded random search
  // moves and swaps slots and keeps the placement with the fewest crossings, then the shortest lines.
  function arrangeLinked(w, m) {
    // the space between two entities holds the longest relationship label and the cardinality symbols at both ends
    const lblW = m.relationships.reduce((mx, r) => Math.max(mx, ERDiagram.measure(String(r.name || '').toUpperCase(), 10, false),
      ...r.attrs.map((a) => ERDiagram.measure('- ' + a.name + ' (1,N)', 10.5, false))), 0);
    const GAP = Math.min(280, Math.max(100, Math.round(lblW + 8 + 2 * 40))), DOWN = 90;
    const size = (e) => ERDiagram.boxSize(e, {});
    const inGen = new Set(m.generalizations.flatMap((g) => g.children));
    const order = orderedTerms(w).map((x) => m.entities.find((e) => e.term === x.id)).filter(Boolean);
    m.entities.forEach((e) => { if (!order.includes(e)) order.push(e); });
    const slots = order.filter((e) => !inGen.has(e.id)).map((e) => {
      const g = m.generalizations.find((o) => o.parent === e.id);
      const pb = size(e);
      const kids = g ? g.children.map((c) => m.entities.find((o) => o.id === c)).filter(Boolean) : [];
      const ks = kids.map((k) => size(k));
      const kw = ks.reduce((a, b) => a + b.w, 0) + GAP * 0.6 * Math.max(0, kids.length - 1);
      const sw = Math.max(pb.w, kw);
      const items = [{ e, x: (sw - pb.w) / 2, y: 0, w: pb.w, h: pb.h }];
      let kx = (sw - kw) / 2;
      kids.forEach((k, j) => { items.push({ e: k, x: kx, y: pb.h + DOWN, w: ks[j].w, h: ks[j].h }); kx += ks[j].w + GAP * 0.6; });
      return { items, w: sw, h: kids.length ? pb.h + DOWN + Math.max(...ks.map((b) => b.h)) : pb.h };
    });
    const n = slots.length;
    if (!n) return;
    const cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.6))), rows = Math.ceil(n / cols) + (n > 3 ? 1 : 0), cells = cols * rows;
    const pairs = [];
    m.relationships.forEach((r) => {
      if (r.ends.length !== 2 || r.ends[0].entity === r.ends[1].entity) return;
      const k = [r.ends[0].entity, r.ends[1].entity].sort().join('|');
      if (!pairs.includes(k)) pairs.push(k);
    });
    const edges = pairs.map((k) => k.split('|'));
    const place = (cellOf) => {
      const colW = new Array(cols).fill(0), rowH = new Array(rows).fill(0);
      cellOf.forEach((c, i) => { colW[c % cols] = Math.max(colW[c % cols], slots[i].w); rowH[Math.floor(c / cols)] = Math.max(rowH[Math.floor(c / cols)], slots[i].h); });
      const colX = [], rowY = [];
      let x = 40; colW.forEach((v, k) => { colX[k] = x; x += v ? v + GAP : 0; });
      let y = 40; rowH.forEach((v, k) => { rowY[k] = y; y += v ? v + GAP : 0; });
      const pos = {};
      cellOf.forEach((c, i) => {
        const sx = colX[c % cols] + (colW[c % cols] - slots[i].w) / 2, sy = rowY[Math.floor(c / cols)];
        slots[i].items.forEach((it) => { pos[it.e.id] = { x: sx + it.x, y: sy + it.y, w: it.w, h: it.h }; });
      });
      return pos;
    };
    const ccw = (ax, ay, bx, by, cx, cy) => (cy - ay) * (bx - ax) - (by - ay) * (cx - ax);
    const cross = (p, q) => {
      const d1 = ccw(p.x1, p.y1, p.x2, p.y2, q.x1, q.y1), d2 = ccw(p.x1, p.y1, p.x2, p.y2, q.x2, q.y2);
      const d3 = ccw(q.x1, q.y1, q.x2, q.y2, p.x1, p.y1), d4 = ccw(q.x1, q.y1, q.x2, q.y2, p.x2, p.y2);
      return d1 * d2 < 0 && d3 * d4 < 0;
    };
    const hitsBox = (sg, b) => {
      const r = { x1: b.x - 6, y1: b.y - 6, x2: b.x + b.w + 6, y2: b.y + b.h + 6 };
      const sides = [[r.x1, r.y1, r.x2, r.y1], [r.x2, r.y1, r.x2, r.y2], [r.x2, r.y2, r.x1, r.y2], [r.x1, r.y2, r.x1, r.y1]];
      return sides.some(([x1, y1, x2, y2]) => cross(sg, { x1, y1, x2, y2 }));
    };
    const cost = (pos) => {
      const segs = edges.map(([a, b]) => ({ a, b, x1: pos[a].x + pos[a].w / 2, y1: pos[a].y + pos[a].h / 2, x2: pos[b].x + pos[b].w / 2, y2: pos[b].y + pos[b].h / 2 }));
      let c = 0;
      segs.forEach((p, i) => {
        c += Math.hypot(p.x2 - p.x1, p.y2 - p.y1) / 400;
        for (let j = i + 1; j < segs.length; j++) {
          const q = segs[j];
          if (p.a === q.a || p.a === q.b || p.b === q.a || p.b === q.b) continue;
          if (cross(p, q)) c += 10;
        }
        Object.keys(pos).forEach((id) => { if (id !== p.a && id !== p.b && hitsBox(p, pos[id])) c += 7; });
      });
      // a compact schema: a little for the area it takes
      const xs = Object.values(pos);
      c += (Math.max(...xs.map((b) => b.x + b.w)) * Math.max(...xs.map((b) => b.y + b.h))) / 4e6;
      return c;
    };
    let seed = 20261218;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    let best = slots.map((_, i) => i), bestC = cost(place(best));
    for (let run = 0; run < 6; run++) {
      let cur = run ? [...Array(cells).keys()].sort(() => rnd() - 0.5).slice(0, n) : best.slice();
      let cc = cost(place(cur));
      for (let it = 0; it < 900; it++) {
        const nxt = cur.slice();
        const i = Math.floor(rnd() * n), c = Math.floor(rnd() * cells);
        const j = nxt.indexOf(c);
        if (j >= 0) nxt[j] = nxt[i];
        nxt[i] = c;
        const nc = cost(place(nxt));
        const temp = 2 * (1 - it / 900);
        if (nc <= cc || rnd() < Math.exp((cc - nc) / Math.max(0.01, temp))) { cur = nxt; cc = nc; }
        if (cc < bestC) { best = cur.slice(); bestC = cc; }
      }
    }
    const pos = place(best);
    m.entities.forEach((e) => { if (pos[e.id]) { e.x = Math.round(pos[e.id].x); e.y = Math.round(pos[e.id].y); } });
  }
  // a relationship with no cardinalities yet ('' = not defined): in step 6 the student defines them
  const blankRel = (name, a, b) => { const r = ERM.newRel(name, a, b); r.ends.forEach((e) => { e.min = ''; e.max = ''; }); return r; };
  const noCard = (r) => r.ends.some((e) => e.min === '' || e.min === undefined || e.max === '' || e.max === undefined);
  const cardTxt = (e) => `(${e.min === '' || e.min === undefined ? '?' : e.min},${e.max === '' || e.max === undefined ? '?' : e.max})`;
  // step 6: every link of the structured text is a relationship of the schema (r.link = id of the row). The name follows
  // the link until the student renames the relationship; a relationship whose link is deleted goes away. Relationships
  // made in the schema (no r.link) stay as they are.
  const lc = (x) => String(x || '').trim().toLowerCase();
  function syncLinkRels(w) {
    const m = w.conceptual;
    const ents = ERM.entityTerms(w).filter((x) => !x.parent || !termById(w, x.parent));
    const entOf = (x) => m.entities.find((e) => e.term === x.id);
    const rows = [], seen = new Set();
    ents.forEach((x) => structOf(w, x).rels.forEach((r) => {
      // every row needs an id of its own (copies of earlier solutions could repeat one)
      if (seen.has(r.id)) r.id = ERM.uid('l');
      seen.add(r.id);
      const y = termById(w, r.to);
      if (!y || mirroredRow(w, x, r, ents) || !entOf(x) || !entOf(y)) return;
      rows.push({ r, a: entOf(x), b: entOf(y), x, y });
    }));
    const nameOf = (q) => ERM.ident((q.r.name || '').replace(/\(.*?\)/g, '')) || ERM.ident(q.x.name + ' ' + q.y.name);
    // a link of a main term can end on one of its specialisations in the schema (Utente → Docente): that is the same link
    const under = (id, anc) => { for (let k = id, n = 0; k && n < 20; n++) { if (k === anc) return true; const g = m.generalizations.find((z) => z.children.includes(k)); k = g && g.parent; } return false; };
    const sameEnds = (z, q) => z.ends.length === 2 && ((under(z.ends[0].entity, q.a.id) && under(z.ends[1].entity, q.b.id)) || (under(z.ends[0].entity, q.b.id) && under(z.ends[1].entity, q.a.id)));
    m.relationships = m.relationships.filter((rel) => !rel.link || rows.some((q) => q.r.id === rel.link));
    rows.forEach((q) => {
      let rel = m.relationships.find((z) => z.link === q.r.id);
      if (!rel) {
        // earlier works: a relationship made by hand between the same two entities is taken as this link's
        const free = m.relationships.filter((z) => !z.link && sameEnds(z, q));
        const ln = lc(nameOf(q));
        rel = free.find((z) => lc(z.name) === ln) || free[0];
        if (rel) { rel.link = q.r.id; rel.linkName = q.r.name || ''; } else {
          rel = blankRel(nameOf(q), q.a.id, q.b.id); rel.link = q.r.id; rel.linkName = q.r.name || '';
          m.relationships.push(rel);
        }
      }
      if (rel.linkName !== (q.r.name || '')) { rel.name = nameOf(q); rel.linkName = q.r.name || ''; }
      if (!sameEnds(rel, q)) { rel.ends[0].entity = q.a.id; rel.ends[1].entity = q.b.id; }
    });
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
      const textBox = attrText(ERM.fullText(ctx.trace), w, { editable: !ctx.ro, onChange: redo });
      el.appendChild(h('div.card.c3text', h('h3', t('c3.textTitle')), ctx.ro ? null : h('div.tip', t('c3.textTip')), textBox));
      const grid = h('div.sgrid', { style: { marginTop: '12px' } });
      ents.forEach((x) => {
        const s = structOf(w, x);
        const kids = kidsOf(w, x);
        // classifications: proposed from the glossary (the classifications of the term), then the student removes or adds
        if (!s.clsInit) {
          if (!lines(s.classifications).length && kids.length && !ctx.ro) { s.classifications = kids.map((k) => k.name).join('\n'); ctx.save(); }
          s.clsInit = true;
        }
        const clsList = lines(s.classifications);
        const setCls = (l) => { s.classifications = l.join('\n'); redo(); };
        const kidOf = (c) => kids.find((k) => ERM.sameName(k.name, c));
        const missing = kids.filter((k) => !clsList.some((c) => ERM.sameName(c, k.name)));
        let addCls = null;
        if (!ctx.ro) {
          const nm = h('input', { placeholder: t('c3.addClsPh') });
          const add = () => { const v = nm.value.trim(); if (v && !clsList.some((c) => ERM.sameName(c, v))) setCls([...clsList, v]); };
          nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
          addCls = h('div.row.c3add', nm, h('button.btn.small', { type: 'button', onclick: add, title: t('c3.addCls') }, '+'));
        }
        const cls = h('div',
          h('div.c3data.c3cls', clsList.length ? clsList.map((c, i) => {
            const k = kidOf(c);
            return h('span.dchip', { 'data-f': k ? 't:' + k.id : null, style: { '--c': x.color }, class: 'cls s-' + (k ? k.style : 'wavy'), title: k ? t('c3.clsFromGlossary') : t('c3.addedHere') }, h('span.dn', c),
              ctx.ro ? null : h('button', { type: 'button', title: t('ui.delete'), 'aria-label': t('ui.delete'), onclick: () => setCls(clsList.filter((_, j) => j !== i)) }, '×'));
          }) : h('span.small.muted', t('c3.clsEmpty'))),
          missing.length && !ctx.ro ? h('div.suggest', { style: { marginTop: '4px' } }, h('span.small.muted', t('c3.clsSuggest') + ' '),
            missing.map((k) => h('span.chip', { title: t('c3.clsFromGlossary'), onclick: () => setCls([...clsList, k.name]) }, '+ ' + k.name))) : null,
          addCls);
        // data
        const data = dataOf(w, x);
        const dataBox = h('div.c3data', data.length ? data.map(({ a, o }) => {
          const forms = markForms(w, ERM.fullText(ctx.trace), a);
          return h('span.dchip', { 'data-f': 'a:' + a.id, style: { '--c': o.color }, class: 's-' + o.style, title: forms.length ? t('c5.inText', { forms: forms.join(', ') }) : t('c3.addedHere') },
            h('span.dn', a.name), o !== x ? h('span.kind', o.name) : null,
            ctx.ro ? null : h('button', { type: 'button', title: t('ui.delete'), 'aria-label': t('ui.delete'), onclick: () => { deleteAttrTerm(w, a.id); redo(); } }, '×'));
        }) : h('span.small.muted', t('c3.dataEmpty')));
        let addData = null;
        if (!ctx.ro) {
          const nm = h('input', { placeholder: t('c3.addDataPh') });
          const own = kids.length ? h('select', { title: t('c5.owner') }, [x, ...kids].map((o) => h('option', { value: o.id }, treeLabel(o.name, o === x ? 0 : 1)))) : null;
          const add = () => { const v = nm.value.trim(); if (!v) return; newAttrTerm(w, v, own ? own.value : x.id).from = 'C3'; redo(); };
          nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
          addData = h('div.row.c3add', nm, own, h('button.btn.small', { type: 'button', onclick: add, title: t('c3.addData') }, '+'));
        }
        const [linksLabel, relBox, addLinkBtn] = linkParts(w, x, ents, ctx, redo, () => grid);
        grid.appendChild(h('div.scard', { 'data-f': 't:' + x.id, style: { '--c': x.color } },
          h('h4', { 'data-f': 't:' + x.id }, termLabel(x)),
          h('label', t('c3.classifications')),
          cls,
          h('label', t('c3.data')), dataBox, addData,
          linksLabel, relBox, addLinkBtn));
      });
      const sent = ERM.traceSentences(ctx.trace);
      const done = sent.filter((x, i) => w.coverage[i]).length;
      // secondary terms (data) that belong to no entity: probably data of a relationship, decided in step 6
      const loose = unallocated(w);
      const entOpts = orderedTerms(w).filter((x) => x.kind === 'entity');
      const pend = relPending();
      let addLoose = null;
      if (!ctx.ro) {
        const nm = h('input', { placeholder: t('c3.looseAddPh') });
        const add = () => { const v = nm.value.trim(); if (!v) return; newAttrTerm(w, v, REL).from = 'C3'; redo(); };
        nm.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
        addLoose = h('div.row.c3add', nm, h('button.btn.small', { type: 'button', onclick: add, title: t('c3.looseAdd') }, '+'));
      }
      const looseCard = h('div.card.c3loose', h('h3', t('c3.looseTitle', { n: loose.length })), h('div.small.muted', t('c3.looseTip')),
        h('div.c3data', { style: { marginTop: '6px' } }, loose.length ? loose.map((a) => {
          const forms = markForms(w, ERM.fullText(ctx.trace), a);
          return h('span.dchip', { 'data-f': 'a:' + a.id, style: { '--c': pend.color }, class: 's-' + pend.style, title: forms.length ? t('c5.inText', { forms: forms.join(', ') }) : t('c3.addedHere') },
            h('span.dn', a.name),
            ctx.ro || !entOpts.length ? null : h('select.loosesel', { title: t('c3.looseMove'), onchange: (e) => { if (e.target.value) { a.owner = e.target.value; redo(); } } },
              h('option', { value: '' }, t('c3.looseMovePh')), entOpts.map((x) => h('option', { value: x.id }, treeLabel(x.name, termDepth(w, x))))),
            ctx.ro ? null : h('button', { type: 'button', title: t('ui.delete'), 'aria-label': t('ui.delete'), onclick: () => { deleteAttrTerm(w, a.id); redo(); } }, '×'));
        }) : h('span.small.muted', t('c3.looseEmpty'))), addLoose);
      const list = h('div.sentences');
      sent.forEach((s, i) => {
        list.appendChild(h('div.sentence' + (w.coverage[i] ? '.ok' : ''),
          h('input', { type: 'checkbox', checked: !!w.coverage[i], style: { marginTop: '7px', width: '18px', height: '18px' }, onchange: (e) => { w.coverage[i] = e.target.checked; ctx.save(); ctx.rerender(); } }),
          highlightText(ERM.fullText(ctx.trace), w, { range: [s.start, s.end], compact: true })));
      });
      list.querySelectorAll('.htext').forEach((x) => { x.style.border = '0'; x.style.padding = '0'; x.style.background = 'transparent'; });
      el.append(grid, looseCard, h('div.card', { style: { marginTop: '16px' } },
        h('h3', t('c3.coverageTitle')),
        h('div.row', h('div.progress', { style: { flex: 1 } }, h('i', { style: { width: (100 * done / Math.max(1, sent.length)) + '%' } })), h('b', `${done} / ${sent.length}`)),
        h('div', { style: { marginTop: '10px' } }, list)));
      // selecting an element of a card (title, classification, datum, link) shows its passages in the trace above
      const fam = (id) => [id, ...w.terms.filter((z) => z.parent === id).map((z) => z.id)];
      const termRanges = (ids) => w.highlights.filter((y) => ids.includes(y.term)).map((y) => [y.start, y.end]);
      const showFocus = (ranges, wide) => {
        textBox.classList.toggle('focusing', !!(ranges && ranges.length));
        textBox.querySelectorAll('[data-start]').forEach((sp) => {
          const s = +sp.dataset.start, e = s + sp.textContent.length;
          const on = !!ranges && ranges.some(([a, b]) => s < b && e > a);
          sp.classList.toggle('hit', on && !wide); sp.classList.toggle('hits', on && !!wide);
        });
      };
      const rangesOf = (f) => {
        const [k, p, q] = f.split(':');
        if (k === 't') return [termRanges([p]), false];
        if (k === 'a') return [w.attrMarks.filter((m) => m.attr === p).map((m) => [m.start, m.end]), false];
        // a link: the sentences that name both entities (or their classifications); otherwise the other entity
        const A = termRanges(fam(p)), B = q ? termRanges(fam(q)) : [];
        const inS = (rs, s) => rs.some(([a, b]) => a < s.end && b > s.start);
        const both = ERM.traceSentences(ctx.trace).filter((s) => inS(A, s) && inS(B, s)).map((s) => [s.start, s.end]);
        return both.length ? [both, true] : [B, false];
      };
      let focusEl = null;
      const selectAt = (target) => {
        if (!target || textBox.contains(target)) return;
        const n = target.closest ? target.closest('[data-f]') : null;
        const node = n && el.contains(n) ? n : null;
        if (node === focusEl) return;
        if (focusEl) focusEl.classList.remove('fsel');
        focusEl = node;
        if (!node) { showFocus(null); return; }
        node.classList.add('fsel');
        const [r, wide] = rangesOf(node.dataset.f);
        showFocus(r, wide);
      };
      el.addEventListener('pointerdown', (e) => selectAt(e.target));
      el.addEventListener('focusin', (e) => selectAt(e.target));
    }
  });

  /* ---------- C4 hierarchies ---------- */
  // The schema of step 4 comes from the previous steps and is changed there: one entity for each term promoted to
  // entity in step 2 (e.term = id of the term, its name follows the glossary), one hierarchy for each main term with
  // classifications in the structured text of step 3. Here the student only arranges it and chooses total/partial.
  function syncSchema(w) {
    const m = w.conceptual;
    const terms = ERM.entityTerms(w);
    // earlier works: the entities are linked to their terms by name
    m.entities.forEach((e) => {
      if (e.term && termById(w, e.term)) return;
      const x = termOfEntity(w, m, e);
      if (x && !m.entities.some((o) => o !== e && o.term === x.id)) e.term = x.id;
    });
    m.entities.filter((e) => { const x = termById(w, e.term); return !x || x.kind !== 'entity'; }).forEach((e) => ERM.removeEntity(m, e.id));
    let fresh = false;
    terms.forEach((x) => {
      let e = m.entities.find((o) => o.term === x.id);
      if (!e) { e = ERM.newEntity(x.name, 0, 0); e.term = x.id; m.entities.push(e); fresh = true; }
      e.name = x.name;
      const par = x.parent ? termById(w, x.parent) : null;
      if (par) e.hint = par.name; else delete e.hint;
    });
    const ent = (x) => m.entities.find((o) => o.term === x.id);
    const want = [];
    terms.filter((x) => !x.parent || !termById(w, x.parent)).forEach((x) => {
      const st = (w.structured || {})[x.id];
      const kidsAll = w.terms.filter((k) => k.parent === x.id && k.kind === 'entity');
      // the classifications written in step 3; before step 3 is opened, those of the glossary (what step 3 proposes)
      const cls = st && (st.clsInit || lines(st.classifications).length) ? lines(st.classifications) : kidsAll.map((k) => k.name);
      const kids = kidsAll.filter((k) => cls.some((c) => ERM.sameName(c, k.name)));
      if (kids.length) want.push({ parent: ent(x).id, children: kids.map((k) => ent(k).id) });
    });
    m.generalizations = want.map((g) => {
      const old = m.generalizations.find((o) => o.parent === g.parent);
      return Object.assign({ id: old ? old.id : ERM.uid('g'), total: old ? !!old.total : false }, g);
    });
    // a new set of entities or hierarchies is arranged again; otherwise the positions the student chose stay
    const sig = JSON.stringify([m.entities.map((e) => e.id).sort(), m.generalizations.map((g) => [g.parent, ...g.children])]);
    if (fresh || w.c4Layout !== sig) { arrange(w); w.c4Layout = sig; return true; }
    return false;
  }
  // arranges the schema: a row of slots in glossary order; a hierarchy has its parent on top, centred over its children
  function arrange(w, m = w.conceptual) {
    const GAP = 70, DOWN = 90;
    const size = (e) => ERDiagram.boxSize(e, {});
    const inGen = new Set(m.generalizations.flatMap((g) => g.children));
    const order = orderedTerms(w).map((x) => m.entities.find((e) => e.term === x.id)).filter(Boolean);
    m.entities.forEach((e) => { if (!order.includes(e)) order.push(e); });
    // rows of slots: a row that would get wider than MAXW goes on below the tallest slot of the previous one
    const MAXW = 1500;
    let x = 40, top = 40, rowH = 0;
    order.filter((e) => !inGen.has(e.id)).forEach((e) => {
      const g = m.generalizations.find((o) => o.parent === e.id);
      const pb = size(e);
      const kids = g ? g.children.map((c) => m.entities.find((o) => o.id === c)).filter(Boolean) : [];
      const ws = kids.map((k) => size(k).w);
      const kw = ws.reduce((a, b) => a + b, 0) + GAP * 0.6 * Math.max(0, kids.length - 1);
      const slot = Math.max(pb.w, kw);
      const slotH = pb.h + (kids.length ? DOWN + Math.max(...kids.map((k) => size(k).h)) : 0);
      if (x > 40 && x + slot > MAXW) { x = 40; top += rowH + DOWN; rowH = 0; }
      rowH = Math.max(rowH, slotH);
      e.x = Math.round(x + (slot - pb.w) / 2); e.y = top;
      let kx = x + (slot - kw) / 2;
      kids.forEach((k, j) => { k.x = Math.round(kx); k.y = top + pb.h + DOWN; kx += ws[j] + GAP * 0.6; });
      x += slot + GAP;
    });
  }
  // name of an entity in the lists, with its parent when another entity has the same name
  const entLabel = (m, e) => (e.hint && m.entities.some((o) => o !== e && ERM.sameName(o.name, e.name)) ? `${e.name} (${e.hint})` : e.name);
  step({
    id: 'C4', group: 'conceptual', num: '4',
    slides: [S('s07.jpg')],
    render(el, ctx) {
      const w = ctx.work;
      const arranged = !ctx.ro && syncSchema(w);
      const m = w.conceptual;
      if (!m.entities.length) { el.appendChild(h('div.warnbox', t('c3.needEntities'))); return; }
      // the schema of step 4 is frozen at this step: only the entities and the hierarchies, none of the attributes
      // or relationships of the later steps, and positions of its own (w.c4pos) that later steps do not move
      const laid = arranged || !w.c4pos;
      if (laid) w.c4pos = {};
      const view = {
        entities: m.entities.map((e) => {
          const p = w.c4pos[e.id] = w.c4pos[e.id] || { x: e.x, y: e.y };
          return { id: e.id, term: e.term, name: e.name, hint: e.hint, attrs: [], get x() { return p.x; }, set x(v) { p.x = v; }, get y() { return p.y; }, set y(v) { p.y = v; } };
        }),
        generalizations: m.generalizations,
        relationships: []
      };
      if (laid) arrange(w, view);
      if (!ctx.ro) ctx.save();
      const toggle = (g) => { g.total = !g.total; ctx.save(); };
      const lay = erLayout(el, ctx, view, {
        stepId: 'C4',
        // a click on the triangle of a hierarchy switches it between total and partial
        onSelect: (s, api) => {
          const g = s && s.kind === 'gen' && !ctx.ro ? m.generalizations.find((x) => x.id === s.id) : null;
          if (g) { toggle(g); api.refresh(); }
        },
        panel(p, api) {
          const color = (e) => { const x = termById(w, e.term) || termOfEntity(w, m, e); return x ? x.color : 'var(--line)'; };
          const inGen = new Set(m.generalizations.flatMap((g) => g.children));
          p.appendChild(h('div.card', h('h3', t('c4.entities')),
            h('div.small.muted', { style: { marginBottom: '6px' } }, t('c4.fromSteps')),
            h('div.list', m.entities.filter((e) => !inGen.has(e.id)).map((e) => h('div.listitem.static', { style: { '--c': color(e) } },
              h('span.dot'), h('span.nm', entLabel(m, e)))))));
          const gl = h('div.list');
          m.generalizations.forEach((g) => {
            const par = ERM.entity(m, g.parent);
            gl.appendChild(h('div.decision',
              h('div.t', (par ? par.name : '?') + ' → ' + g.children.map((c) => (ERM.entity(m, c) || {}).name).join(', ')),
              h('div.radios',
                h('label', h('input', { type: 'radio', name: 'gt' + g.id, checked: g.total, onchange: () => { g.total = true; api.refresh(); } }), '▲ ' + t('c4.total')),
                h('label', h('input', { type: 'radio', name: 'gt' + g.id, checked: !g.total, onchange: () => { g.total = false; api.refresh(); } }), '△ ' + t('c4.partial')))));
          });
          p.appendChild(h('div.card', h('h3', t('c4.hierarchies')),
            m.generalizations.length ? [gl, ctx.ro ? null : h('div.tip', { style: { marginTop: '8px' } }, t('c4.clickTriangle'))] : h('p.muted.small', t('c4.noHierarchies')),
            h('div.small.muted', { style: { marginTop: '6px' } }, t('c4.fromStep3'))));
          if (!ctx.ro) p.appendChild(h('button.btn.small.arrbtn', { type: 'button', onclick: () => { arrange(w, view); api.refresh(); api.diag.fit(); } }, t('c4.arrange')));
        }
      });
      // a schema just arranged is shown whole
      if (laid) setTimeout(() => lay.diag.fit(), 0);
    }
  });

  /* ---------- C5 attributes ---------- */
  // the keys (identifiers) of an entity: a key is a group of attributes with the same a.ident (1, 2…). An entity can have
  // more than one key, and a key can be made of more than one attribute (drawn with a red bracket, as in the slides)
  const keyDraft = {}; // keys just added and still empty, per entity
  function keysFrame(e, api, ctx) {
    const groups = ERM.identGroups(e);
    const nums = Object.keys(groups).map(Number).sort((a, b) => a - b);
    const drafts = keyDraft[e.id] || 0;
    const done = () => { ERM.compactGroups(e); api.refresh(); };
    // an attribute joins key n: it leaves any other key and moves next to the others of n, so that the bracket is whole
    const join = (a, n) => {
      a.ident = n; (a.sub || []).forEach((x) => { x.ident = n; });
      const mates = e.attrs.filter((x) => x !== a && x.ident === n);
      if (mates.length) { e.attrs.splice(e.attrs.indexOf(a), 1); e.attrs.splice(e.attrs.indexOf(mates[mates.length - 1]) + 1, 0, a); }
    };
    const leave = (a) => { a.ident = 0; (a.sub || []).forEach((x) => { x.ident = 0; }); };
    const canKey = (a) => String(a.max || '1') === '1';
    const row = (n, i) => {
      const inKey = e.attrs.filter((a) => a.ident === n);
      return h('div.keyrow',
        h('div.keyhead', h('b', t('key.n', { n: i + 1 })),
          h('span.keyshow', inKey.length ? [inKey.length > 1 ? h('span.kbr', '[') : null, inKey.map((a) => h('u.kname', a.name)).reduce((acc, x, j) => (j ? acc.concat([' + ', x]) : [x]), [])] : h('span.muted.small', t('key.empty'))),
          ctx.ro ? null : h('button.iconbtn', { type: 'button', title: t('key.delete'), 'aria-label': t('key.delete'), onclick: () => { if (inKey.length) inKey.forEach(leave); else keyDraft[e.id] = Math.max(0, drafts - 1); done(); } }, '✕')),
        ctx.ro ? null : h('div.c3data', e.attrs.map((a) => {
          const on = a.ident === n;
          const ok = canKey(a);
          return h('span.chip.kchip' + (on ? '.on' : ''), {
            class: ok ? '' : 'off', title: ok ? (on ? t('key.remove') : t('key.add')) : t('key.multivalued'),
            onclick: () => { if (!ok) return; if (on) leave(a); else { if (!inKey.length) keyDraft[e.id] = Math.max(0, drafts - 1); join(a, n); } done(); }
          }, a.name);
        })));
    };
    const max = nums.length ? nums[nums.length - 1] : 0;
    const rows = nums.map((n, i) => row(n, i));
    for (let k = 1; k <= drafts; k++) rows.push(row(max + k, nums.length + k - 1));
    // the artificial attribute ID as a key (slides: when no attribute, or only a long group, identifies the entity)
    const idAttr = e.attrs.find((a) => a.artificial || /^id$/i.test(a.name));
    const useId = () => {
      let a = idAttr;
      if (!a) { a = ERM.newAttr('id', { type: 'INT', constraint: 'AUTO_INCREMENT', artificial: true }); e.attrs.unshift(a); }
      if (!a.ident) join(a, max + drafts + 1);
      done();
    };
    const issues = ERM.pkIssues(e).filter((x) => x.key !== 'pk.many');
    return h('div.card.keys', h('h3', t('key.title', { name: e.name })),
      h('div.small.muted', { style: { marginBottom: '8px' } }, t('key.help')),
      rows.length ? h('div.keylist', rows) : h('p.small.muted', t('key.none')),
      ctx.ro ? null : h('div.row', { style: { marginTop: '8px', gap: '6px', flexWrap: 'wrap' } },
        h('button.btn.small', { type: 'button', onclick: () => { keyDraft[e.id] = drafts + 1; api.refresh(); } }, t('key.addKey')),
        idAttr && idAttr.ident ? null : h('button.btn.small', { type: 'button', title: t('key.idTitle'), onclick: useId }, idAttr ? t('key.useId') : t('key.addId'))),
      issues.length ? h('div.warnbox', { style: { marginTop: '8px' } }, issues.map((x) => h('div', t(x.key, x.vars || {})))) : null);
  }

  // The attributes of the entities are those found in the structured text (step 3, the catalogue): each entity gets one
  // attribute for each catalogue item its term owns (a.cat = id of the item, the name follows the catalogue). Here the
  // student defines their properties, and may add attributes that are not in the trace (an artificial id).
  function syncAttrs(w) {
    attrData(w);
    w.conceptual.entities.forEach((e) => {
      const cat = w.attrCatalog.filter((c) => e.term && c.owner === e.term);
      // earlier works: attributes linked to the catalogue by name
      // the parts of a composite attribute count too (indirizzo: via, civico, …)
      const all = () => e.attrs.flatMap((a) => [a, ...(a.sub || [])]);
      all().forEach((a) => {
        if (a.cat) return;
        const c = cat.find((c) => ERM.attrMatch(c.name, a.name) && !all().some((b) => b.cat === c.id));
        if (c) a.cat = c.id;
      });
      e.attrs = e.attrs.filter((a) => !a.cat || cat.some((c) => c.id === a.cat));
      cat.forEach((c) => {
        const a = all().find((b) => b.cat === c.id);
        if (a) a.name = c.name; else e.attrs.push(Object.assign(ERM.newAttr(c.name), { cat: c.id }));
      });
    });
  }
  // the schema as one step draws it: the entities of the model with positions of their own for that step (w[key]),
  // which the other steps do not move; with attrs false the boxes are drawn without attributes
  function stepView(w, key, attrs) {
    const m = w.conceptual;
    const pos = w[key] = w[key] || {};
    const view = {
      entities: m.entities.map((e) => {
        const p = pos[e.id] = pos[e.id] || { x: e.x, y: e.y };
        return {
          id: e.id, term: e.term, name: e.name, hint: e.hint,
          get attrs() { return attrs ? e.attrs : []; }, set attrs(v) { if (attrs) e.attrs = v; },
          get x() { return p.x; }, set x(v) { p.x = v; }, get y() { return p.y; }, set y(v) { p.y = v; }
        };
      }),
      generalizations: m.generalizations,
      relationships: []
    };
    Object.keys(pos).forEach((id) => { if (!m.entities.some((e) => e.id === id)) delete pos[id]; });
    return view;
  }
  step({
    id: 'C5', group: 'conceptual', num: '5',
    slides: [S('s08.jpg'), S('s09.jpg'), S('s10.jpg')],
    render(el, ctx) {
      const w = attrData(ctx.work), m = w.conceptual;
      if (!ctx.ro) { syncSchema(w); syncAttrs(w); }
      // 5.1 the trace again, with the attributes underlined as in step 3 (they are changed there)
      const k5 = (ctx.uiPrefix || '') + 'C5text';
      ui[k5] = ui[k5] || { open: true };
      const det = h('details.card.c5text', { open: ui[k5].open, ontoggle: () => { ui[k5].open = det.open; } }, h('summary', h('h3', t('c5.textTitle'))),
        h('div.small.muted', { style: { margin: '4px 0 8px' } }, t('c5.fromStep3')),
        attrText(ERM.fullText(ctx.trace), w, { editable: false }),
        h('div.legendbar', h('span', h('span.am', { style: { '--c': 'var(--accent)' } }, t('c5.legendAttr'))), h('span', h('span.tm', { style: { '--c': 'var(--muted)' } }, t('c5.legendTerm')))));
      el.appendChild(det);
      // the entity and its attributes: between 5.1 and 5.2, over the whole width
      const editBox = h('div.c5edit');
      el.appendChild(editBox);
      // 5.2 the schema of this step: all the entities with all their attributes, arranged once and then frozen here
      el.appendChild(h('h3.c5sub', t('c5.schemaTitle')));
      if (!m.entities.length) { el.appendChild(h('div.warnbox', t('er.emptySchema'))); return; }
      const view = stepView(w, 'c5pos', true);
      const sig = JSON.stringify([m.entities.map((e) => [e.id, e.attrs.length]).sort(), m.generalizations.map((g) => [g.parent, ...g.children])]);
      const laid = !ctx.ro && w.c5Layout !== sig;
      if (laid) { arrange(w, view); w.c5Layout = sig; }
      if (!ctx.ro) ctx.save();
      const lay = erLayout(el, ctx, view, {
        stepId: 'C5', panelAt: editBox, panel(p, api) {
          let sel = api.sel && api.sel.kind === 'entity' ? ERM.entity(m, api.sel.id) : null;
          // no entity chosen yet: the first one is shown (there is no empty choice)
          if (!sel) {
            sel = m.entities[0];
            ui[(ctx.uiPrefix || '') + 'C5'].sel = { kind: 'entity', id: sel.id };
            api.diag.select(sel.id);
          }
          p.appendChild(h('div.card', entitySelect(m, sel, (id) => api.setSel({ kind: 'entity', id }), { required: true })));
          p.appendChild(h('div.card', h('h3', t('c5.attributesOf', { name: sel.name })),
            h('div.small.muted', { style: { marginBottom: '6px' } }, t('c5.attrsFromStep3')),
            attrEditor(sel.attrs, { onStruct: api.refresh, onEdit: api.edited, ro: ctx.ro, keys: false })));
          p.appendChild(keysFrame(sel, api, ctx));
          if (!ctx.ro) p.appendChild(h('button.btn.small.arrbtn', { type: 'button', onclick: () => { arrange(w, view); api.refresh(); api.diag.fit(); } }, t('c4.arrange')));
        }
      });
      if (laid) setTimeout(() => lay.diag.fit(), 0);
    }
  });

  /* ---------- C6 relationships ---------- */
  function relEditor(p, api, m, r, ctx) {
    const w = ctx.work;
    // the link of the structured text this relationship comes from (its entities are changed there)
    const row = r.link ? ERM.entityTerms(w).map((x) => ({ x, l: ((w.structured || {})[x.id] || { rels: [] }).rels || [] })).map(({ x, l }) => ({ x, r: l.find((z) => z.id === r.link) })).find((q) => q.r) : null;
    p.appendChild(h('div.card',
      h('h3', t('rel.relationship')),
      h('div.row', h('input', { value: r.name, style: { flex: 1, fontWeight: 600 }, oninput: (ev) => { r.name = ev.target.value; api.edited(); } }),
        h('button.btn.small.ghost.danger', { onclick: () => {
          m.relationships = m.relationships.filter((x) => x !== r);
          // deleting the relationship of a link deletes the link too (also in step 3), or it would come back
          if (row) { const st = w.structured[row.x.id]; st.rels = st.rels.filter((z) => z !== row.r); ctx.save(); api.setSel(null); ctx.rerender(); return; }
          api.setSel(null); api.refresh();
        } }, t('ui.delete'))),
      row ? h('div.small.muted.linknote', UI.icon('link'), ' ', t('rel.linkFrom', { a: row.x.name, b: (termById(w, row.r.to) || { name: '?' }).name, name: row.r.name || '—' })) : null,
      // min and max are chosen inside the sentence; the entities too, unless the relationship comes from a link
      h('div', { style: { marginTop: '8px' } }, relSentence(m, r, { entities: !row, refresh: api.refresh })),
      h('div.small.muted', { style: { marginTop: '6px' } }, t('rel.howToRead')),
      h('h3', { style: { marginTop: '12px' } }, t('rel.attributes')),
      attrEditor(r.attrs, { onStruct: api.refresh, onEdit: api.edited, allowSub: false, ro: ctx.ro })));
    const chips = catalogChips(attrData(ctx.work), r, api, catalogForRel(ctx.work, m, r));
    if (chips) p.appendChild(chips);
  }
  // the floating windows of step 6 (the relationship being edited, the N-ary tool): closed when the page changes
  let relFw = null, naryFw = null, listFw = null;
  function closeFloats() { [relFw, naryFw, listFw, ldecFw].forEach((f) => { if (f) f.close(); }); relFw = naryFw = listFw = ldecFw = null; }
  // the list of the relationships at the top right, the windows of one relationship (or of the N-ary tool) beside it
  const LIST_W = 360;
  const listSize = (W, H) => ({ w: LIST_W, h: Math.min(420, Math.round(H * 0.45)), x: Math.max(8, W - LIST_W - 24), y: 90 });
  const floatSize = (W, H) => { const w = Math.min(460, Math.max(340, Math.round(W * 0.3))); const hh = Math.min(H - 180, 540); return { w, h: hh, x: Math.max(8, W - LIST_W - 24 - w - 12), y: 90 }; };
  step({
    id: 'C6', group: 'conceptual', num: '6',
    // marking the step as completed with relationships still without cardinality asks first
    beforeDone(ctx) {
      const todo = ctx.work.conceptual.relationships.filter(noCard);
      return todo.length ? t('c6.doneNoCard', { n: todo.length, list: todo.map((r) => r.name).join(', ') }) : null;
    },
    slides: [S('s11.jpg'), S('s12.jpg'), S('s13.jpg'), S('s14.jpg')],
    render(el, ctx) {
      const w = attrData(ctx.work), m = w.conceptual;
      let arranged = false;
      if (!ctx.ro) {
        closeFloats(); syncSchema(w); syncAttrs(w); syncLinkRels(w);
        const sig = JSON.stringify([m.entities.map((e) => e.id).sort(), m.generalizations.map((g) => [g.parent, ...g.children]),
          m.relationships.map((r) => r.ends.map((e) => e.entity).sort().join('|')).sort()]);
        if (w.c6Layout !== sig && m.entities.length) { arrangeLinked(w, m); w.c6Layout = sig; arranged = true; }
        ctx.save();
      }
      if (!m.entities.length) { el.appendChild(h('div.warnbox', t('er.emptySchema'))); return; }
      let lay = null;
      // the relationship chosen in the text, the list or the schema opens in a floating window over the schema
      const openRel = (id) => {
        if (!lay) return;
        const api0 = lay.api();
        api0.setSel({ kind: 'rel', id });
        if (!ctx.ro) showRelWin(id);
      };
      function showRelWin(id) {
        const r = m.relationships.find((x) => x.id === id);
        if (!r) { if (relFw) { relFw.close(); relFw = null; } return; }
        const body = h('div.relwin');
        const api = Object.assign({}, lay.api(), {
          refresh: () => { lay.api().refresh(); draw(); },
          edited: () => { lay.api().edited(); if (relFw) relFw.setTitle(t('rel.relationship') + ': ' + r.name); },
          setSel: (s2) => { lay.api().setSel(s2); if (!s2 && relFw) { relFw.close(); relFw = null; } }
        });
        const draw = () => { body.innerHTML = ''; relEditor(body, api, m, r, ctx); };
        draw();
        relFw = UI.floatWin('rel', { title: t('rel.relationship') + ': ' + r.name, iconName: 'link', className: 'relfw', label: t('rel.relationship'), body,
          buttons: [h('button.iconbtn', { type: 'button', title: t('ui.close'), 'aria-label': t('ui.close'), onclick: () => { relFw.close(); relFw = null; lay.api().setSel(null); } }, '✕')],
          size: floatSize });
        relFw.restore();
      }
      function showNary() {
        const nm = h('input', { placeholder: t('c6.naryNamePh') });
        const chk = h('div.suggest', entityTree(m).map(({ e, depth }) => h('label.chip', h('input', { type: 'checkbox', value: e.id }), (depth ? '↳ ' : '') + e.name)));
        const body = h('div.relwin', h('p.small.muted', t('c6.naryHelp')), nm, chk,
          h('div.row', { style: { marginTop: '8px' } }, h('button.btn.small.primary', {
            onclick: () => {
              const ids = [...chk.querySelectorAll('input:checked')].map((x) => x.value);
              if (ids.length < 2 || !nm.value.trim()) { UI.toast(t('c6.naryNeed')); return; }
              const xs = ids.map((id) => ERM.entity(m, id));
              const ne = ERM.newEntity(nm.value.trim(), xs.reduce((s2, x) => s2 + x.x, 0) / xs.length, xs.reduce((s2, x) => s2 + x.y, 0) / xs.length + 140);
              m.entities.push(ne);
              ids.forEach((id) => { const r = blankRel(ERM.norm(ERM.entity(m, id).name).split(' ')[0] + '_' + ERM.norm(ne.name).split(' ')[0], id, ne.id); m.relationships.push(r); });
              naryFw.close(); naryFw = null;
              lay.api().setSel({ kind: 'entity', id: ne.id }); lay.api().refresh();
            }
          }, t('c6.naryCreate'))));
        naryFw = UI.floatWin('nary', { title: t('c6.nary'), iconName: 'link', className: 'relfw', label: t('c6.nary'), body,
          buttons: [h('button.iconbtn', { type: 'button', title: t('ui.close'), 'aria-label': t('ui.close'), onclick: () => { naryFw.close(); naryFw = null; } }, '✕')],
          size: floatSize });
        naryFw.restore();
      }
      const newRel = () => {
        const s = lay.api().sel;
        const a = s && s.kind === 'entity' ? s.id : m.entities[0].id;
        const b = (m.entities.find((e) => e.id !== a) || m.entities[0]).id;
        const r = blankRel(t('c6.newRelName'), a, b); m.relationships.push(r);
        lay.api().refresh(); openRel(r.id);
      };
      // 6.1 the trace, with the terms and the data as in steps 3 and 5 (read only)
      el.appendChild(h('div.card.c6text', h('h3', t('c6.textTitle')), ctx.ro ? null : h('div.tip.tips', { style: { marginBottom: '8px' } },
        // the TIPs of the slides (6 – relationships), then how this step works
        h('b', 'TIP'), h('ul', [t('c6.tip1'), t('c6.tip2'), t('c6.tip3'), t('c6.tip4')].map((x) => h('li', x))),
        h('div.small', t('c6.textTip'))), attrText(ERM.fullText(ctx.trace), w, { editable: false }),
        h('div.legendbar', h('span', h('span.tm', { style: { '--c': 'var(--muted)' } }, t('c5.legendTerm'))), h('span', h('span.am', { style: { '--c': 'var(--accent)' } }, t('c5.legendAttr'))))));
      // 6.2 the links of the structured text (the same rows of step 3): each one is a relationship of the schema
      const lents = ERM.entityTerms(w).filter((x) => !x.parent || !termById(w, x.parent));
      const lgrid = h('div.sgrid.c6links');
      const redoLinks = () => { ctx.save(); ctx.rerender(); };
      lents.forEach((x) => {
        const [, rows, addBtn] = linkParts(w, x, lents, ctx, redoLinks, () => lgrid);
        lgrid.appendChild(h('div.scard', { style: { '--c': x.color } }, h('h4', termLabel(x)), rows, addBtn));
      });
      el.appendChild(h('div.card', h('h3', t('c6.linksTitle')), h('div.small.muted', { style: { marginBottom: '8px' } }, t('c6.linksTip')), lgrid));
      // reminder: the secondary terms of step 3 not allocated to an entity
      const pendingBox = h('div');
      const drawPending = () => {
        pendingBox.innerHTML = '';
        const list = unallocated(w);
        if (!list.length) return;
        const ents = orderedTerms(w).filter((x) => x.kind === 'entity');
        const left = list.filter((a) => !relsHolding(m, a).length).length;
        pendingBox.appendChild(h('div.' + (left ? 'warnbox' : 'tip') + '.pending',
          h('b', left ? t('c6.pendingTitle', { n: left }) : t('c6.pendingDone')), ' ', h('span', t('c6.pendingTip')),
          h('ul', list.map((a) => {
            const rs = relsHolding(m, a);
            const forms = markForms(w, ERM.fullText(ctx.trace), a);
            return h('li', h('b', a.name), forms.length ? h('span.muted', ` («${forms.join('», «')}»)`) : null, ' ',
              // the current choice is the menu with the green border, showing its value: no label beside it
              !ctx.ro && (ents.length || m.relationships.length) ? [' ', h('select.loosesel' + (ents.some((x) => x.id === a.owner) ? '.chosen' : ''), { title: t('c6.pendingMove'), onchange: (e) => {
                const v = e.target.value; if (!v) return;
                // a relationship found so far: the term becomes one of its attributes (and counts as assigned)
                if (v.startsWith('r:')) { const r = m.relationships.find((x) => x.id === v.slice(2)); if (r && !r.attrs.some((x) => ERM.attrMatch(x.name, a.name))) r.attrs.push(ERM.newAttr(a.name)); }
                else { rs.forEach((o) => { o.attrs = o.attrs.filter((x) => !ERM.attrMatch(x.name, a.name)); }); a.owner = v; syncAttrs(w); }
                ctx.save(); ctx.rerender();
              } },
                h('option', { value: '' }, t('c3.looseMovePh')), ents.map((x) => h('option', { value: x.id, selected: x.id === a.owner }, treeLabel(x.name, termDepth(w, x))))), ' ',
                 // a separate menu for the relationships found so far: the term becomes one of its attributes (and counts as assigned)
                 h('select.loosesel' + (rs.length ? '.chosen' : ''), { title: t('c6.pendingToRel'), disabled: !m.relationships.length, onchange: (e) => {
                   const r = m.relationships.find((x) => 'r:' + x.id === e.target.value);
                   // the choice can be changed or cleared: the attribute leaves the relationships that held it (keeping its domain)
                   let moved = null;
                   rs.forEach((o) => { if (o === r) return; o.attrs = o.attrs.filter((x) => { if (ERM.attrMatch(x.name, a.name)) { moved = moved || x; return false; } return true; }); });
                   if (r && !r.attrs.some((x) => ERM.attrMatch(x.name, a.name))) r.attrs.push(moved || ERM.newAttr(a.name));
                   ctx.save(); ctx.rerender();
                 } },
                h('option', { value: '' }, rs.length ? t('c6.noRel') : t('c6.pendingToRel')),
                  m.relationships.length ? m.relationships.map((r) => h('option', { value: 'r:' + r.id, selected: rs.length && rs[0].id === r.id }, r.name + ' (' + r.ends.map((x) => (ERM.entity(m, x.entity) || {}).name).join(' – ') + ')'))
                    : h('option', { value: '', disabled: true }, t('c6.noRelYet')))] : null);
          }))));
      };
      el.appendChild(pendingBox);
      drawPending();
      el.appendChild(h('h3.c5sub', t('c6.schemaTitle')));
      // the list of the relationships (and the entity chosen) is a floating window: the schema keeps the whole width
      let listBox = null;
      if (!ctx.ro) {
        listBox = h('div.relwin.rellist');
        listFw = UI.floatWin('rellist', { title: t('c6.relationships', { n: m.relationships.length }), iconName: 'link', className: 'relfw', label: t('c6.relationships', { n: m.relationships.length }), body: listBox, size: listSize });
      }
      lay = erLayout(el, ctx, m, {
        stepId: 'C6', panelAt: listBox,
        onSelect: (s2) => { if (ctx.ro) return; if (s2 && s2.kind === 'rel') showRelWin(s2.id); else if (relFw) { relFw.close(); relFw = null; } },
        panel(p, api) {
          drawPending();
          const s = api.sel;
          const rl = h('div.list', m.relationships.map((r) => h('div.listitem' + (s && s.id === r.id ? '.on' : ''), { onclick: () => openRel(r.id) },
            h('span.nm', r.name), noCard(r) ? h('span.todo.small', t('c6.cardTodo')) : null, h('span.small.muted', r.ends.map((e) => (ERM.entity(m, e.entity) || {}).name + ' ' + cardTxt(e)).join(' — ')))));
          const todo = m.relationships.filter(noCard).length;
          if (listFw) listFw.setTitle(t('c6.relationships', { n: m.relationships.length }));
          p.appendChild(h('div.card', listFw ? null : h('h3', t('c6.relationships', { n: m.relationships.length })),
            todo && !ctx.ro ? h('div.warnbox.small', { style: { marginBottom: '6px' } }, t('c6.cardMissing', { n: todo })) : null, rl,
            ctx.ro ? null : h('div.small.muted', { style: { marginTop: '6px' } }, t('c6.clickRel')),
            ctx.ro ? null : h('div.row', { style: { marginTop: '8px', gap: '6px', flexWrap: 'wrap' } },
              h('button.btn.small.primary', { onclick: newRel }, t('c6.newRel')),
              h('button.btn.small', { onclick: showNary }, '+ ' + t('c6.nary')))));
          // in the solution (read only) the relationship is shown here, not in a window
          if (ctx.ro && s && s.kind === 'rel') { const r = m.relationships.find((x) => x.id === s.id); if (r) relEditor(p, api, m, r, ctx); }
          if (s && s.kind === 'entity') {
            const e = ERM.entity(m, s.id);
            if (e) {
              const x = termOfEntity(w, m, e);
              const col = x && !x.parent ? structView(w, x).links : [];
              p.appendChild(h('div.card', h('h3', e.name), col.length ? h('div', h('div.small.muted', t('c6.linksFromStructured')), h('ul.small', col.map((c) => h('li', c)))) : h('div.small.muted', t('c6.noLinks')),
                h('div.small.muted', t('c6.startsHere'))));
            }
          }
        }
      });
      // the same two tools on the schema itself
      const tools = el.querySelector('.er-tools');
      if (tools && !ctx.ro) tools.append(
        h('button.wide.prim', { type: 'button', title: t('c6.newRel'), onclick: newRel }, t('c6.newRel')),
        h('button.wide', { type: 'button', title: t('c6.nary'), onclick: showNary }, '+ ' + t('c6.nary')),
        h('button.wide.arr', { type: 'button', title: t('c6.arrangeTitle'), onclick: () => { arrangeLinked(w, m); lay.api().refresh(); lay.diag.fit(); } }, t('c4.arrange')));
      // a relationship already selected (coming back to the step) opens again in its window
      // a schema just arranged is shown whole
      if (arranged) setTimeout(() => lay.diag.fit(), 0);
      const s0 = lay.api().sel;
      if (!ctx.ro && s0 && s0.kind === 'rel') showRelWin(s0.id);
    }
  });

  /* ---------- C7 the conceptual schema (end of the conceptual design) ---------- */
  // one attribute, and its parts, as rows of the specification table
  function specRows(a, depth) {
    const card = `(${a.min === '' || a.min === undefined ? '?' : a.min},${a.max === '' || a.max === undefined ? '?' : a.max})`;
    const rows = [h('tr' + (depth ? '.sub' : ''),
      h('td', h('span' + (a.ident ? '.keyname' : ''), (depth ? '↳ ' : '') + a.name), a.artificial ? h('span.small.muted', ' ' + t('c7.artificial')) : null),
      h('td.mono', (a.sub || []).length ? t('txt.composite') : (a.type || '—')),
      h('td.mono', a.constraint || ''),
      h('td.mono', card),
      h('td', a.ident ? t('key.n', { n: a.ident }) : ''))];
    (a.sub || []).forEach((x) => rows.push(...specRows(x, depth + 1)));
    return rows;
  }
  function specTable(attrs) {
    if (!attrs.length) return h('p.small.muted', t('c7.noAttrs'));
    return h('div.scroll', h('table.grid.spec',
      h('thead', h('tr', h('th', t('attr.name')), h('th', t('attr.colDomain')), h('th', t('attr.constraint')), h('th', t('c7.card')), h('th', t('attr.colKey')))),
      h('tbody', attrs.flatMap((a) => specRows(a, 0)))));
  }
  // the specification as plain blocks (print): one heading and one table for each entity, then the relationships with attributes
  function specBlocks(m) {
    const out = [];
    entityTree(m).forEach(({ e, depth }) => out.push(h('h3.spech', { style: { marginLeft: depth * 18 + 'px' } }, (depth ? '↳ ' : '') + e.name), specTable(e.attrs)));
    m.relationships.filter((r) => r.attrs.length).forEach((r) => out.push(h('h3.spech', `${r.name} (${t('c5.rel')})`), specTable(r.attrs)));
    return out;
  }
  // the whole schema of a phase: the diagram, the specification of every attribute entity by entity (each one opens
  // and closes), the end of the phase and the comparison with the solution (open once the last step is completed)
  function schemaReview(el, ctx, w, m, { key, doneTitle, doneText, solModel, unlocked }) {
    if (!m.entities.length) { el.appendChild(h('div.warnbox', t('er.emptySchema'))); return; }
    const diagBox = h('div');
    el.append(h('h3.c5sub', t('c7.diagram')), h('div', diagBox, legendBar()));
    const diag = ERDiagram.create(diagBox, { editable: false, colorOf: colorOf(w, m) });
    diag.setModel(m);
    setTimeout(() => diag.fit(), 0);
    const color = (e) => { const x = termById(w, e.term) || termOfEntity(w, m, e); return x ? x.color : 'var(--line)'; };
    const k7 = (ctx.uiPrefix || '') + key;
    ui[k7] = ui[k7] || { open: {} };
    const groups = entityTree(m).map(({ e, depth }) => ({ id: e.id, depth, name: e.name, color: color(e), attrs: e.attrs, kind: t('c5.ent'), keys: Object.keys(ERM.identGroups(e)).length }))
      .concat(m.relationships.filter((r) => r.attrs.length).map((r) => ({ id: r.id, depth: 0, name: r.name, color: 'var(--muted)', attrs: r.attrs, kind: t('c5.rel'), rel: true })));
    const list = h('div.speclist', groups.map((g) => {
      const det = h('details.card.specent', { open: !!ui[k7].open[g.id], style: { '--c': g.color, marginLeft: g.depth * 22 + 'px' }, ontoggle: () => { ui[k7].open[g.id] = det.open; } },
        h('summary', h('b', (g.depth ? '↳ ' : '') + g.name), h('span.small.muted', ` · ${g.kind} · ` + t('c7.nAttrs', { n: g.attrs.length }) + (g.rel ? '' : ' · ' + t('c7.nKeys', { n: g.keys })))),
        specTable(g.attrs));
      return det;
    }));
    const all = (open) => { list.querySelectorAll('details').forEach((d) => { d.open = open; }); };
    el.append(h('div.row', { style: { margin: '18px 0 8px', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } }, h('h3.c5sub', { style: { margin: 0, flex: 1 } }, t('c7.attributes')),
      h('button.btn.small.keep', { onclick: () => all(true) }, t('c7.openAll')), h('button.btn.small.keep', { onclick: () => all(false) }, t('c7.closeAll'))), list);
    el.appendChild(h('div.phaseend', UI.icon('check'), h('div', h('b', doneTitle), h('div.small', doneText))));
    // the comparison with the solution: once the last step of the phase is completed (the teacher always)
    if (ctx.solOn && ctx.solOn(key) && !ctx.uiPrefix) {
      const ok = ctx.review || unlocked;
      const out = h('div');
      el.appendChild(h('div.card.cmpcard', h('div.row', { style: { gap: '10px', alignItems: 'center', flexWrap: 'wrap' } },
        h('h3', { style: { margin: 0, flex: 1 } }, t('c7.cmpTitle')),
        h('button.btn.green.keep', { disabled: !ok, title: ok ? '' : (key === 'C7' ? t('c7.cmpNeedDone') : t('l7.cmpNeedDone')), onclick: async () => { const sol = await ctx.getSolution(key); if (!sol || !out.isConnected) return; out.innerHTML = ''; out.appendChild(compareSchema(m, solModel(ERM.clone(sol)))); ctx.showSolution(sol); } }, UI.icon('bulb'), t('c7.cmpButton'))),
        h('p.small.muted', ok ? t('c7.cmpHelp') : (key === 'C7' ? t('c7.cmpNeedDone') : t('l7.cmpNeedDone'))), out));
    }
  }
  step({
    id: 'C7', group: 'conceptual', num: '7', info: true,
    slides: [S('s14.jpg')],
    render(el, ctx) {
      const w = attrData(ctx.work), m = w.conceptual;
      if (!ctx.ro) { syncSchema(w); syncAttrs(w); syncLinkRels(w); ctx.save(); }
      schemaReview(el, ctx, w, m, { key: 'C7', doneTitle: t('c7.doneTitle'), doneText: t('c7.doneText'), solModel: (sol) => sol.conceptual, unlocked: ctx.work.done.C6 });
    }
  });

  /* ---------- LINTRO the logical design begins ---------- */
  step({
    id: 'LINTRO', group: 'logical', num: 'L', info: true,
    slides: [S('s15.jpg')],
    render(el, ctx) {
      const w = ctx.work, m = w.conceptual;
      const nAttr = m.entities.reduce((a, e) => a + e.attrs.length, 0) + m.relationships.reduce((a, r) => a + r.attrs.length, 0);
      const L = INTRO_STEPS[I18n.lang] || INTRO_STEPS.en;
      const goStep = (id) => { const p = location.hash.split('/'); p[p.length - 1] = id; location.hash = p.join('/'); };
      el.append(
        h('div.phasebanner',
          h('div.phasefrom', UI.icon('check'), h('div', h('b', t('lintro.doneTitle')),
            h('div.small', t('lintro.counts', { e: m.entities.length, r: m.relationships.length, g: m.generalizations.length, a: nAttr })))),
          h('div.phaseto', h('div.big', t('lintro.startTitle')), h('div', t('lintro.startText')))),
        h('div.card', h('h3', t('lintro.whatTitle')), h('ul.lintro', [t('lintro.p1'), t('lintro.p2'), t('lintro.p3'), t('lintro.p4')].map((x) => h('li', x)))),
        h('div.card.introsteps', h('h3', t('lintro.stepsTitle')), h('ol.isteps', STEPS.filter((s) => s.group === 'logical' && !s.info).map((s) => h('li', { class: w.done[s.id] ? 'done' : '', onclick: () => goStep(s.id) },
          h('span.num', w.done[s.id] ? '✓' : s.num), h('span', h('b', s.title), ': ', L[s.id] || ''))))));
    }
  });

  /* ---------- logical design ---------- */
  // Every logical step has the same page as the conceptual ones: n.1 the TIPs of the slides (and the operations of the
  // trace where they help to decide), n.2 the decisions, entity by entity, n.3 the schema after the step. The schema is
  // worked out from the previous step and the decisions (ERM.logicalModel): nothing is applied by hand, every decision
  // can be changed and a change in an earlier step reaches this one. A click on the schema opens the decision of that
  // element in a floating window.
  const opsOf = (ctx) => ctx.trace.operations || [];
  const opsWith = (ctx, name) => { const k = ERM.norm(String(name || '').replace(/_/g, ' ')); return k ? opsOf(ctx).filter((o) => ERM.norm(o).includes(k)).length : 0; };
  const ownerLabel = (m, o) => (o.ends ? `${o.name} (${o.ends.map((e) => (ERM.entity(m, e.entity) || {}).name).join(' – ')})` : o.name);
  // a group of decisions (one entity, one hierarchy…) that opens and closes; open when it still has something to decide
  function lgroup(x, id, title, sub, body, { color, todo = false, depth = 0, open: open0 = false } = {}) {
    const open = x.U.open[id] !== undefined ? x.U.open[id] : todo || open0;
    const det = h('details.card.lgroup' + (todo ? '.todo' : ''), { open, style: { '--c': color || 'var(--line)', marginLeft: depth * 20 + 'px' }, ontoggle: () => { x.U.open[id] = det.open; } },
      h('summary', h('b', (depth ? '↳ ' : '') + title), sub ? h('span.small.muted', ' · ' + sub) : null, todo ? h('span.todo.small', ' ' + t('l.toDecide')) : null), body);
    return det;
  }
  const whyBox = (x, d, ph) => h('textarea.why', { rows: 2, value: d.why || '', placeholder: ph || t('l.whyPh'), disabled: x.ro, oninput: (e) => { d.why = e.target.value; x.save(); } });
  const radios = (name, opts, cur, onPick, ro) => h('div.radios', opts.map(([v, label, title]) => h('label', { title: title || null }, h('input', { type: 'radio', name, value: v, checked: cur === v, disabled: ro, onchange: () => onPick(v) }), label)));
  // the cardinalities of a relationship moved or created by the step: written in this step's cards
  function cardEditor(x, r) {
    return h('div.lcard', relSentence(x.m, r, x.ro ? null : { refresh: () => { x.st.cards[r.id] = r.ends.map((e) => ({ min: e.min, max: e.max })); x.redo(); } }));
  }
  let ldecFw = null;
  function logicalStep(def) {
    step(Object.assign({ group: 'logical' }, def, {
      beforeDone(ctx) {
        const x = lctx(ctx, def);
        const todo = def.todo ? def.todo(x) : [];
        return todo.length ? t('l.doneTodo', { n: todo.length, list: todo.slice(0, 6).join(', ') + (todo.length > 6 ? '…' : '') }) : null;
      },
      render(el, ctx) {
        const w = ctx.work;
        if (!ctx.ro) closeFloats();
        if (!w.conceptual.entities.length) { el.appendChild(h('div.warnbox', t('l.needConceptual'))); return; }
        const x = lctx(ctx, def);
        // n.1 the TIPs of the slides and how the step works; the operations of the trace where they help to decide
        const ops = def.ops && opsOf(ctx).length ? h('details.lops', { open: true }, h('summary', h('b', t('ops.title'))), h('ol.small', opsOf(ctx).map((o) => h('li', o)))) : null;
        el.appendChild(h('div.card', h('h3', t('l.tipsTitle', { n: def.num })), h('div.tip.tips', h('b', 'TIP'), h('ul', def.tips.map((k) => h('li', t(k)))),
          h('div.small', t(def.help))), ops));
        // n.2 the decisions
        const todo = def.todo ? def.todo(x) : [];
        const box = h('div');
        def.decisions(box, x);
        el.appendChild(h('div.card', h('h3', t('l.decTitle', { n: def.num, what: t(def.decTitle) })),
          todo.length && !ctx.ro ? h('div.warnbox.small', { style: { marginBottom: '8px' } }, t('l.todoList', { n: todo.length, list: todo.slice(0, 8).join(', ') + (todo.length > 8 ? '…' : '') })) : null, box));
        // n.3 the schema after the step
        el.appendChild(h('h3.c5sub', t('l.schemaTitle', { n: def.num })));
        const hidden = h('div');
        x.lay = erLayout(el, ctx, x.m, {
          stepId: def.id, panelAt: hidden, editable: !ctx.ro,
          panel() {},
          onSelect: (s) => openItem(s),
          onMove: () => { x.m.entities.forEach((e) => { x.st.pos[e.id] = { x: e.x, y: e.y }; }); }
        });
        const tools = el.querySelector('.er-tools');
        if (tools && !ctx.ro) tools.append(h('button.wide.arr', { type: 'button', title: t('c6.arrangeTitle'), onclick: () => {
          arrangeLinked(w, x.m); x.m.entities.forEach((e) => { x.st.pos[e.id] = { x: e.x, y: e.y }; }); x.save(); x.lay.api().refresh(); x.lay.diag.fit();
        } }, t('c4.arrange')));
        function openItem(s) {
          if (ctx.ro) return;
          const body = s && def.itemFor ? def.itemFor(s, x) : null;
          if (!body) { if (ldecFw) { ldecFw.close(); ldecFw = null; } return; }
          const el2 = s.kind === 'entity' ? ERM.entity(x.m, s.id) : s.kind === 'rel' ? x.m.relationships.find((r) => r.id === s.id) : null;
          const title = el2 ? el2.name : t(def.decTitle);
          if (ldecFw) ldecFw.close();
          ldecFw = UI.floatWin('ldec', { title, iconName: 'pencil', className: 'relfw', label: t(def.decTitle), body: h('div.relwin.ldec', body),
            buttons: [h('button.iconbtn', { type: 'button', title: t('ui.close'), 'aria-label': t('ui.close'), onclick: () => { ldecFw.close(); ldecFw = null; x.lay.api().setSel(null); } }, '✕')],
            size: floatSize });
          ldecFw.restore();
        }
        x.openItem = openItem;
        const s0 = x.lay.api().sel;
        if (s0) openItem(s0);
      }
    }));
  }
  // what a logical page works with
  function lctx(ctx, def) {
    const w = ctx.work;
    const st = ERM.lstate(w, def.id);
    const key = (ctx.uiPrefix || '') + def.id + ':L';
    const U = ui[key] = ui[key] || { open: {} };
    const x = {
      w, ctx, st, U, ro: !!ctx.ro, lay: null,
      input: ERM.logicalInput(w, def.id),
      m: ERM.logicalModel(w, def.id, { marked: true }),
      save: () => ctx.save(),
      redo: () => { ctx.save(); ctx.rerender(); },
      dec: (id) => (st.decisions[id] = st.decisions[id] || {}),
      select: (kind, id) => { if (x.lay) { x.lay.api().setSel({ kind, id }); if (x.openItem) x.openItem({ kind, id }); } }
    };
    x.color = (e) => { const y = termById(w, e.term) || termOfEntity(w, w.conceptual, ERM.entity(w.conceptual, e.id) || e); return y ? y.color : 'var(--line)'; };
    return x;
  }
  const pickBtn = (x, kind, id) => (x.ro ? null : h('button.iconbtn.small', { type: 'button', title: t('l.showOnSchema'), 'aria-label': t('l.showOnSchema'), onclick: (e) => { e.preventDefault(); x.select(kind, id); } }, '⌖'));

  /* L1 – redundant attributes */
  function l1Row(x, o, a) {
    const d = x.st.decisions[a.id] || {};
    const set = (k, v) => { const dd = x.dec(a.id); dd[k] = v; if (k === 'derived' && v && !dd.action) dd.action = 'keep'; x.redo(); };
    const row = h('div.ldecision' + (d.derived ? '.on' : ''),
      h('label.row', h('input', { type: 'checkbox', checked: !!d.derived, disabled: x.ro, onchange: (e) => set('derived', e.target.checked) }),
        h('span.t', a.name), h('span.small.muted', ` ${(a.sub || []).length ? t('txt.composite') : a.type || ''} ${ERM.card(a.min, a.max)}`), h('span.small.muted', ' · ' + t('l1.isDerivable'))));
    if (d.derived) {
      row.appendChild(radios('l1' + a.id, [['keep', t('l1.keep')], ['remove', t('l1.remove')], ['replace', t('l1.replace'), t('l1.replaceTitle')]], d.action || 'keep', (v) => set('action', v), x.ro));
      if (d.action === 'replace') {
        const r = d.repl = d.repl || { name: '', type: a.type, constraint: '' };
        const ty = typeInput(r, () => x.save());
        ty.addEventListener('change', () => x.redo());
        row.appendChild(h('div.replrow', h('span.small.muted', t('l1.replaceWith')),
          h('input.name', { value: r.name, placeholder: t('l1.replNamePh'), disabled: x.ro, oninput: (e) => { r.name = ERM.ident(e.target.value) || e.target.value; x.save(); }, onchange: () => x.redo() }),
          ty, h('input', { value: r.constraint || '', placeholder: t('attr.constraintPh'), disabled: x.ro, oninput: (e) => { r.constraint = e.target.value; x.save(); } })));
      }
      row.appendChild(whyBox(x, x.dec(a.id), t('l1.whyPh')));
    }
    return row;
  }
  const l1Owner = (x, o) => h('div', o.attrs.length ? o.attrs.map((a) => l1Row(x, o, a)) : h('p.small.muted', t('c7.noAttrs')));
  logicalStep({
    id: 'L1', num: 'L1', ops: true,
    slides: [S('s16.jpg'), S('s18.jpg'), S('s19.jpg')],
    tips: ['l1.tip1', 'l1.tip2', 'l1.tip3', 'l1.tip4', 'l1.tip5', 'l1.tip6'], help: 'l1.help', decTitle: 'l1.decTitle',
    decisions(box, x) {
      entityTree(x.input).forEach(({ e, depth }) => {
        const n = e.attrs.filter((a) => (x.st.decisions[a.id] || {}).derived).length;
        box.appendChild(lgroup(x, e.id, e.name, t('l1.attrCount', { n: e.attrs.length }) + (n ? ' · ' + t('l1.nDerived', { n }) : ''), h('div', pickBtn(x, 'entity', e.id), l1Owner(x, e)), { color: x.color(e), depth, open: n > 0 }));
      });
      const rels = x.input.relationships.filter((r) => r.attrs.length);
      if (rels.length) box.appendChild(lgroup(x, 'rels', t('l1.relAttrs'), String(rels.length), h('div', rels.map((r) => h('div', h('div.small', h('b', ownerLabel(x.input, r))), l1Owner(x, r))))));
    },
    itemFor(s, x) {
      const o = s.kind === 'entity' ? ERM.entity(x.input, s.id) : s.kind === 'rel' ? x.input.relationships.find((r) => r.id === s.id) : null;
      return o && o.attrs.length ? l1Owner(x, o) : null;
    }
  });

  /* L2 – redundant relationships: the candidates are the relationships in a cycle */
  // another path between the two entities of r, without r (hierarchies count as links): the ids of its relationships
  function altPath(m, r) {
    if (r.ends.length !== 2 || r.ends[0].entity === r.ends[1].entity) return null;
    const [a, b] = r.ends.map((e) => e.entity);
    const edges = [];
    m.relationships.forEach((z) => { if (z !== r && z.ends.length === 2 && z.ends[0].entity !== z.ends[1].entity) edges.push({ u: z.ends[0].entity, v: z.ends[1].entity, rel: z.id }); });
    m.generalizations.forEach((g) => g.children.forEach((c) => edges.push({ u: g.parent, v: c, rel: null })));
    const prev = { [a]: null }, q = [a];
    while (q.length) {
      const u = q.shift(); if (u === b) break;
      edges.forEach((ed) => { [[ed.u, ed.v], [ed.v, ed.u]].forEach(([p, n]) => { if (p === u && !(n in prev)) { prev[n] = { from: u, rel: ed.rel }; q.push(n); } }); });
    }
    if (!(b in prev)) return null;
    const path = []; for (let k = b; prev[k]; k = prev[k].from) if (prev[k].rel) path.unshift(prev[k].rel);
    return path;
  }
  function l2Row(x, r, alt) {
    const m = x.input, d = x.st.decisions[r.id] || {};
    const set = (k, v) => { const dd = x.dec(r.id); dd[k] = v; if (k === 'derived' && v) { if (!dd.action) dd.action = 'keep'; if (!dd.path) dd.path = alt.slice(); } x.redo(); };
    const nm = (id) => { const z = m.relationships.find((q) => q.id === id); return z ? z.name : '?'; };
    const row = h('div.ldecision' + (d.derived ? '.on' : ''),
      h('div.row', h('label.row', h('input', { type: 'checkbox', checked: !!d.derived, disabled: x.ro, onchange: (e) => set('derived', e.target.checked) }),
        h('span.t', ownerLabel(m, r)), h('span.small.muted', ' · ' + t('l2.isDerivable'))), pickBtn(x, 'rel', r.id)),
      h('div.small.muted', t('l2.cycle', { path: alt.map(nm).join(' → ') })));
    if (d.derived) {
      const path = d.path || alt;
      const cands = m.relationships.filter((z) => z !== r && altPath(m, z));
      row.append(h('div.small', t('l2.pathFrom')),
        h('div.suggest', cands.map((z) => h('label.chip' + (path.includes(z.id) ? '.on' : ''), h('input', { type: 'checkbox', checked: path.includes(z.id), disabled: x.ro,
          onchange: (e) => { const dd = x.dec(r.id); dd.path = e.target.checked ? [...path, z.id] : path.filter((y) => y !== z.id); x.redo(); } }), z.name))),
        radios('l2' + r.id, [['keep', t('l1.keep')], ['remove', t('l1.remove')]], d.action || 'keep', (v) => set('action', v), x.ro),
        whyBox(x, x.dec(r.id), t('l2.whyPh')));
    }
    return row;
  }
  logicalStep({
    id: 'L2', num: 'L2', ops: true,
    slides: [S('s17.jpg'), S('s18.jpg'), S('s19.jpg')],
    tips: ['l2.tip1', 'l2.tip2', 'l2.tip3'], help: 'l2.help', decTitle: 'l2.decTitle',
    decisions(box, x) {
      const m = x.input;
      const cands = m.relationships.map((r) => ({ r, alt: altPath(m, r) })).filter((c) => c.alt);
      if (!cands.length) box.appendChild(h('p.small.muted', t('l2.noCycles')));
      cands.forEach(({ r, alt }) => box.appendChild(l2Row(x, r, alt)));
      const others = m.relationships.length - cands.length;
      if (others) box.appendChild(h('p.small.muted', { style: { marginTop: '8px' } }, t('l2.others', { n: others })));
    },
    itemFor(s, x) {
      if (s.kind !== 'rel') return null;
      const r = x.input.relationships.find((z) => z.id === s.id); const alt = r && altPath(x.input, r);
      return r ? (alt ? l2Row(x, r, alt) : h('p.small.muted', t('l2.notInCycle'))) : null;
    }
  });

  /* L3 – hierarchies */
  const recardOf = (x) => x.m.relationships.filter((r) => r.ends.some((e) => e.recard));
  function l3Card(x, g) {
    const m = x.input, d = x.st.decisions[g.id] || {};
    const par = ERM.entity(m, g.parent), kids = g.children.map((c) => ERM.entity(m, c)).filter(Boolean);
    const nrel = (e) => m.relationships.filter((r) => r.ends.some((z) => z.entity === e.id)).length;
    const rows = [par, ...kids].map((e) => h('tr', h('td', e === par ? h('b', e.name) : '↳ ' + e.name), h('td', String(e.attrs.length)), h('td', String(nrel(e))), h('td', String(opsWith(x.ctx, e.name)))));
    const set = (v) => { x.dec(g.id).s = v; x.redo(); };
    const names = [...kids.map((k) => ERM.norm(k.name).replace(/ /g, '_')), ...(g.total ? [] : [ERM.norm(par.name).replace(/ /g, '_')])];
    return h('div.ldecision' + (d.s ? '.on' : ''),
      h('div.row', h('span.t', `${par.name} → ${kids.map((k) => k.name).join(', ')}`), ' ', h('span.badge-s', g.total ? t('c4.total') : t('c4.partial')), pickBtn(x, 'entity', par.id)),
      h('div.scroll', h('table.grid.dom', h('thead', h('tr', h('th', t('l3.entity')), h('th', t('l3.nAttrs')), h('th', t('l3.nRels')), h('th', t('l3.nOps')))), h('tbody', rows))),
      h('div.small.muted', t('l3.dominantHelp')),
      radios('l3' + g.id, [['children-into-parent', t('l3.childrenIntoParent')], ['parent-into-children', t('l3.parentIntoChildren')]], d.s, set, x.ro),
      d.s === 'children-into-parent' ? h('div.small.okline', t('l3.cipResult', { parent: par.name, type: ERM.names.type, values: names.map((v) => `'${v}'`).join(', ') })) : null,
      d.s === 'parent-into-children' ? h('div.small.okline', t('l3.picResult', { parent: par.name, children: kids.map((k) => k.name).join(', ') })) : null,
      d.s === 'parent-into-children' && !g.total ? h('div.warnbox.small', t('l3.partialWarn')) : null,
      d.s ? whyBox(x, x.dec(g.id), t('l3.whyPh')) : null);
  }
  logicalStep({
    id: 'L3', num: 'L3', ops: true,
    slides: [S('s20.jpg'), S('s21.jpg'), S('s22.jpg')],
    tips: ['l3.tip1', 'l3.tip2', 'l3.tip3', 'l3.tip4'], help: 'l3.help', decTitle: 'l3.decTitle',
    todo(x) {
      return [...x.input.generalizations.filter((g) => !(x.st.decisions[g.id] || {}).s).map((g) => (ERM.entity(x.input, g.parent) || {}).name),
        ...recardOf(x).filter(noCard).map((r) => r.name)];
    },
    decisions(box, x) {
      const gens = x.input.generalizations;
      if (!gens.length) box.appendChild(h('p.small.muted', t('l3.none')));
      gens.forEach((g) => box.appendChild(l3Card(x, g)));
      const moved = recardOf(x);
      if (moved.length) box.appendChild(lgroup(x, 'recard', t('l3.recardTitle'), String(moved.length), h('div', h('p.small.muted', t('l3.recardHelp')),
        moved.map((r) => h('div.ldecision' + (noCard(r) ? '' : '.on'), h('div.row', h('span.t', ownerLabel(x.m, r)), pickBtn(x, 'rel', r.id)), cardEditor(x, r)))), { todo: moved.some(noCard) }));
    },
    itemFor(s, x) {
      if (s.kind === 'gen') { const g = x.input.generalizations.find((z) => z.id === s.id); return g ? l3Card(x, g) : null; }
      if (s.kind === 'entity') { const g = x.input.generalizations.find((z) => z.parent === s.id || z.children.includes(s.id)); return g ? l3Card(x, g) : null; }
      if (s.kind === 'rel') { const r = recardOf(x).find((z) => z.id === s.id); return r ? h('div', h('p.small.muted', t('l3.recardHelp')), cardEditor(x, r)) : null; }
      return null;
    }
  });

  /* L4 – composite attributes */
  const composites = (m) => ERM.owners(m).flatMap((o) => o.attrs.filter((a) => (a.sub || []).length).map((a) => ({ o, a })));
  function l4Card(x, o, a) {
    const d = x.st.decisions[a.id] || {};
    const set = (k, v) => { const dd = x.dec(a.id); dd[k] = v; if (k === 's' && v === 'merge' && !dd.name) { dd.name = a.name; dd.type = dd.type || 'VARCHAR(50)'; } if (k === 's' && v === 'split' && dd.prefix === undefined) dd.prefix = a.name + '_'; x.redo(); };
    const card = h('div.ldecision' + (d.s ? '.on' : ''),
      h('div.row', h('span.t', `${o.name}.${a.name}`), h('span.small.muted', ` (${a.sub.map((z) => z.name).join(', ')}) ${ERM.card(a.min, a.max)}`), pickBtn(x, o.ends ? 'rel' : 'entity', o.id)),
      radios('l4' + a.id, [['merge', t('l4.merge')], ['split', t('l4.split')]], d.s, (v) => set('s', v), x.ro));
    if (d.s === 'merge') {
      const dd = x.dec(a.id);
      const ty = typeInput(dd, () => x.save()); ty.addEventListener('change', () => x.redo());
      card.appendChild(h('div.replrow', h('span.small.muted', t('l4.mergeInto')),
        h('input.name', { value: dd.name || a.name, disabled: x.ro, oninput: (e) => { dd.name = ERM.ident(e.target.value) || e.target.value; x.save(); }, onchange: () => x.redo() }), ty, h('span')));
    }
    if (d.s === 'split') {
      const dd = x.dec(a.id);
      card.appendChild(h('div.replrow', h('span.small.muted', t('l4.prefix')),
        h('input.name', { value: dd.prefix, placeholder: t('l4.prefixPh'), disabled: x.ro, oninput: (e) => { dd.prefix = e.target.value; x.save(); }, onchange: () => x.redo() }),
        h('span.small', '→ ' + a.sub.map((z) => (dd.prefix || '') + z.name).join(', ')), h('span')));
    }
    if (d.s) card.appendChild(whyBox(x, x.dec(a.id)));
    return card;
  }
  logicalStep({
    id: 'L4', num: 'L4',
    slides: [S('s23.jpg')],
    tips: ['l4.tip1', 'l4.tip2', 'l4.tip3'], help: 'l4.help', decTitle: 'l4.decTitle',
    todo: (x) => composites(x.input).filter(({ a }) => !(x.st.decisions[a.id] || {}).s).map(({ o, a }) => `${o.name}.${a.name}`),
    decisions(box, x) {
      const list = composites(x.input);
      if (!list.length) box.appendChild(h('p.small.muted', t('l4.none')));
      list.forEach(({ o, a }) => box.appendChild(l4Card(x, o, a)));
    },
    itemFor(s, x) {
      const list = composites(x.input).filter(({ o }) => o.id === s.id);
      return list.length ? h('div', list.map(({ o, a }) => l4Card(x, o, a))) : null;
    }
  });

  /* L5 – multivalued attributes */
  const multis = (m) => m.entities.flatMap((o) => o.attrs.filter((a) => ERM.isMulti(a)).map((a) => ({ o, a })));
  function l5Card(x, o, a) {
    const d = x.st.decisions[a.id] || {};
    const card = h('div.ldecision' + (d.on ? '.on' : ''),
      h('div.row', h('span.t', `${o.name}.${a.name}`), h('span.small.muted', ' ' + ERM.card(a.min, a.max)), pickBtn(x, 'entity', o.id)),
      h('label.row', h('input', { type: 'checkbox', checked: !!d.on, disabled: x.ro, onchange: (e) => {
        const dd = x.dec(a.id); dd.on = e.target.checked;
        if (dd.on && !dd.entity) { dd.entity = a.name.charAt(0).toUpperCase() + a.name.slice(1); dd.attr = a.name; dd.rel = t('l5.defaultRel'); }
        x.redo();
      } }), t('l5.transform')));
    if (d.on) {
      const dd = x.dec(a.id);
      const f = (k, label) => h('div', h('div.lbl', label), h('input', { value: dd[k] || '', disabled: x.ro, oninput: (e) => { dd[k] = k === 'entity' ? e.target.value : (ERM.ident(e.target.value) || e.target.value); x.save(); }, onchange: () => x.redo() }));
      card.appendChild(h('div.ends', { style: { gridTemplateColumns: '1fr 1fr 1fr' } }, f('entity', t('l5.newEntity')), f('attr', t('l5.newAttr')), f('rel', t('rel.relationship'))));
      const r = x.m.relationships.find((z) => z.id === 'mvr_' + a.id);
      if (r) card.append(h('div.small.muted', t('l5.cardHelp')), cardEditor(x, r));
      card.appendChild(whyBox(x, dd));
    }
    return card;
  }
  logicalStep({
    id: 'L5', num: 'L5',
    slides: [S('s24.jpg'), S('s25.jpg')],
    tips: ['l5.tip1', 'l5.tip2', 'l5.tip3'], help: 'l5.help', decTitle: 'l5.decTitle',
    todo: (x) => multis(x.input).filter(({ a }) => !(x.st.decisions[a.id] || {}).on).map(({ o, a }) => `${o.name}.${a.name}`),
    decisions(box, x) {
      const list = multis(x.input);
      if (!list.length) box.appendChild(h('p.small.muted', t('l5.none')));
      list.forEach(({ o, a }) => box.appendChild(l5Card(x, o, a)));
      const relMulti = x.input.relationships.flatMap((r) => r.attrs.filter((a) => ERM.isMulti(a)).map((a) => `${r.name}.${a.name}`));
      if (relMulti.length) box.appendChild(h('div.warnbox.small', t('l5.onRelationship', { list: relMulti.join(', ') })));
    },
    itemFor(s, x) {
      if (s.kind === 'entity' && s.id.startsWith('mv_')) { const f = multis(x.input).find(({ a }) => 'mv_' + a.id === s.id); return f ? l5Card(x, f.o, f.a) : null; }
      if (s.kind === 'rel' && s.id.startsWith('mvr_')) { const f = multis(x.input).find(({ a }) => 'mvr_' + a.id === s.id); return f ? l5Card(x, f.o, f.a) : null; }
      const list = multis(x.input).filter(({ o }) => o.id === s.id);
      return list.length ? h('div', list.map(({ o, a }) => l5Card(x, o, a))) : null;
    }
  });

  /* L6 – the primary key of each entity */
  function l6Card(x, e) {
    const groups = ERM.identGroups(e);
    const cur = ERM.keyChoice(x.st, e), auto = cur && !(x.st.decisions[e.id] || {}).key;
    const set = (v) => { x.dec(e.id).key = v; x.redo(); };
    const chip = (v, label, info, bad) => h('button.kchip.pk' + (cur === v ? '.chosen' : '') + (bad ? '.bad' : ''), { type: 'button', disabled: x.ro || !!bad, title: bad || '', onclick: () => set(v) },
      h('span', label), info ? h('span.small.muted', ' ' + info) : null);
    const chips = Object.keys(groups).map((k) => {
      const g = groups[k];
      const nullable = g.some((a) => a.min === 0 || a.min === '0');
      const uses = Math.max(...g.map((a) => opsWith(x.ctx, a.name)));
      const info = [g.length > 2 ? t('l6.long', { n: g.length }) : null, uses ? t('l6.usedIn', { n: uses }) : null].filter(Boolean).join(' · ');
      return chip(k, g.map((a) => a.name).join(' + '), info, nullable ? t('l6.nullable') : null);
    });
    chips.push(chip('ID', t('l6.artificial'), '', null));
    return h('div.ldecision' + (cur ? '.on' : ''),
      h('div.row', h('span.t', e.name), pickBtn(x, 'entity', e.id), cur ? h('span.small.okline', ' ' + (auto ? t('l6.auto') : '')) : null),
      h('div.keys.l6keys', chips),
      Object.keys(groups).length > 1 && cur ? h('div.small.muted', t('l6.othersUnique')) : null,
      !Object.keys(groups).length ? h('div.small.muted', t('l6.noKey')) : null);
  }
  logicalStep({
    id: 'L6', num: 'L6', ops: true,
    slides: [S('s26.jpg'), S('s26_1.jpg'), S('s26_2.jpg'), S('s26_3.jpg'), S('s26_4.jpg'), S('s26_5.jpg')],
    tips: ['l6.tip1', 'l6.tip2', 'l6.tip3', 'l6.tip4', 'l6.tip5'], help: 'l6.help', decTitle: 'l6.decTitle',
    todo: (x) => x.input.entities.filter((e) => !ERM.keyChoice(x.st, e)).map((e) => e.name),
    decisions(box, x) {
      entityTree(x.input).forEach(({ e }) => box.appendChild(l6Card(x, e)));
    },
    itemFor(s, x) {
      if (s.kind !== 'entity') return null;
      const e = ERM.entity(x.input, s.id); return e ? l6Card(x, e) : null;
    }
  });

  /* L7 – the logical schema (end of the logical design) */
  step({
    id: 'L7', group: 'logical', num: 'L7', info: true,
    slides: [S('s27.jpg')],
    render(el, ctx) {
      const w = ctx.work;
      if (!w.conceptual.entities.length) { el.appendChild(h('div.warnbox', t('l.needConceptual'))); return; }
      const m = ERM.logicalModel(w, 'L6');
      schemaReview(el, ctx, w, m, { key: 'L7', doneTitle: t('l7.doneTitle'), doneText: t('l7.doneText'), solModel: (sol) => ERM.logicalModel(sol, 'L6'), unlocked: w.done.L6 });
    }
  });

  step({
    id: 'END', group: '', num: '✓',
    slides: [],
    render(el, ctx) {
      const w = ctx.work;
      const list = STEPS.filter((s) => s.group).map((s) => h('li', { style: { color: w.done[s.id] ? 'var(--ok)' : 'var(--muted)' } }, UI.icon(w.done[s.id] ? 'check' : 'circle'), ' ', h('span', { style: { color: 'var(--ink)' } }, `${s.num} – ${s.title}`)));
      const actions = [h('button.btn.primary.keep', { onclick: () => ctx.exportWork() }, UI.icon('download'), t('end.export')), h('button.btn.keep', { onclick: () => ctx.print() }, UI.icon('print'), t('end.print'))];
      // the full solution when the teacher switched it on for every step, once they are all completed
      const work = STEPS.filter((s) => s.group && !s.info), allDone = ctx.review || work.every((s) => w.done[s.id]);
      const ai = !!ctx.aiOn && work.some((s) => ctx.aiOn(s.id));
      if (ctx.solOn && work.every((s) => ctx.solOn(s.id))) actions.push(h('button.btn.green.keep', { disabled: !allDone, title: allDone ? '' : t('end.fullNeedDone'), onclick: () => ctx.fullSolution() }, UI.icon('bulb'), t('end.fullSolution')));
      if (ai) actions.push(h('button.btn.blue.keep', { onclick: () => ctx.aiReview(null) }, UI.icon('ai'), t('end.aiReview')));
      el.append(h('div.card', h('h3', t('end.status')), h('ul', { style: { listStyle: 'none', paddingLeft: 0, lineHeight: 1.9 } }, list),
        h('div.row', { style: { marginTop: '10px' } }, actions),
        ai ? h('p.small.muted', { style: { marginTop: '10px' } }, t('end.aiHelp')) : null));
    }
  });


  // the differences between the student's conceptual schema and the solution, by name (the solution is one of the possible ones)
  function compareSchema(mine, sol) {
    const nm = (m, id) => (ERM.entity(m, id) || {}).name || '?';
    const byName = (list) => new Map(list.map((x) => [lc(x.name), x]));
    const rows = [];
    const add = (cls, txt) => rows.push(h('li.' + cls, txt));
    // two entities can share a name under different parents (Esterno of Studente, Esterno of Docente)
    const parentOf = (m, e) => { const g = m.generalizations.find((z) => z.children.includes(e.id)); return g ? nm(m, g.parent) : ''; };
    const ek = (m, e) => lc(e.name) + '<' + lc(parentOf(m, e));
    const label = (m, e) => (m.entities.filter((z) => lc(z.name) === lc(e.name)).length > 1 ? `${e.name} (${parentOf(m, e)})` : e.name);
    const me = new Map(mine.entities.map((e) => [ek(mine, e), e])), se = new Map(sol.entities.map((e) => [ek(sol, e), e]));
    sol.entities.forEach((e) => { if (!me.has(ek(sol, e))) add('miss', t('cmp.entMissing', { name: label(sol, e) })); });
    mine.entities.forEach((e) => { if (!se.has(ek(mine, e))) add('extra', t('cmp.entExtra', { name: label(mine, e) })); });
    sol.entities.forEach((e0) => {
      const x = me.get(ek(sol, e0)); if (!x) return;
      const e = Object.assign({}, e0, { name: label(sol, e0) });
      const ma = byName(x.attrs), sa = byName(e.attrs);
      const miss = e.attrs.filter((a) => !ma.has(lc(a.name))).map((a) => a.name), extra = x.attrs.filter((a) => !sa.has(lc(a.name))).map((a) => a.name);
      if (miss.length) add('miss', t('cmp.attrMissing', { ent: e.name, list: miss.join(', ') }));
      if (extra.length) add('extra', t('cmp.attrExtra', { ent: e.name, list: extra.join(', ') }));
      const key = (en) => en.attrs.filter((a) => a.ident === 1).map((a) => lc(a.name)).sort().join('+');
      if (key(e) && key(x) !== key(e)) add('warn', t('cmp.keyDiff', { ent: e.name, mine: x.attrs.filter((a) => a.ident === 1).map((a) => a.name).join(' + ') || '—', sol: e.attrs.filter((a) => a.ident === 1).map((a) => a.name).join(' + ') }));
    });
    const genKey = (m, g) => lc(nm(m, g.parent)) + '>' + g.children.map((c) => lc(nm(m, c))).sort().join(',');
    const mg = new Map(mine.generalizations.map((g) => [genKey(mine, g), g]));
    sol.generalizations.forEach((g) => {
      const x = mg.get(genKey(sol, g));
      if (!x) add('miss', t('cmp.genMissing', { parent: nm(sol, g.parent), children: g.children.map((c) => nm(sol, c)).join(', ') }));
      else if (!!x.total !== !!g.total) add('warn', t('cmp.genType', { parent: nm(sol, g.parent), type: g.total ? t('c4.total') : t('c4.partial') }));
    });
    // relationships: by the pair of entities, then the cardinalities seen from the same side
    const pair = (m, r) => r.ends.map((x) => lc(nm(m, x.entity))).sort().join('|');
    const used = new Set();
    sol.relationships.forEach((r) => {
      const cands = mine.relationships.filter((y) => !used.has(y) && pair(mine, y) === pair(sol, r));
      const x = cands.find((y) => lc(y.name) === lc(r.name)) || cands[0];
      const names = r.ends.map((e) => nm(sol, e.entity)).join(' – ');
      if (!x) { add('miss', t('cmp.relMissing', { name: r.name, ents: names })); return; }
      used.add(x);
      const cardOf = (m, rr, ent) => { const e = rr.ends.find((z) => lc(nm(m, z.entity)) === ent); return e ? `(${e.min},${e.max})` : ''; };
      const diff = r.ends.filter((e) => { const k = lc(nm(sol, e.entity)); return cardOf(mine, x, k) !== cardOf(sol, r, k); });
      if (diff.length) add('warn', t('cmp.relCard', { name: x.name, ents: names, mine: x.ends.map((e) => `${nm(mine, e.entity)} ${cardTxt(e)}`).join(', '), sol: r.ends.map((e) => `${nm(sol, e.entity)} (${e.min},${e.max})`).join(', ') }));
    });
    mine.relationships.filter((y) => !used.has(y)).forEach((y) => add('extra', t('cmp.relExtra', { name: y.name, ents: y.ends.map((e) => nm(mine, e.entity)).join(' – ') })));
    if (!rows.length) return h('div.okbox', t('cmp.same'));
    return h('div', h('p.small', t('cmp.legend')), h('ul.cmp', rows));
  }

  /* ---------- what each step produced, without positions: a change here asks to recheck the later steps ---------- */
  const attrSig = (a) => [lc(a.name), a.type || '', a.constraint || '', a.min, a.max, a.ident || 0, (a.sub || []).map(attrSig), a.removed ? 'x' : '', a.derived ? 'd' : ''];
  function modelSig(m) {
    const nm = (id) => lc((ERM.entity(m, id) || {}).name);
    return JSON.stringify([
      m.entities.map((e) => [lc(e.name), e.removed ? 'x' : '', e.attrs.map(attrSig)]).sort(),
      m.generalizations.map((g) => [nm(g.parent), g.children.map(nm).sort(), !!g.total]).sort(),
      m.relationships.map((r) => [lc(r.name), r.ends.map((x) => [nm(x.entity), x.min, x.max]), r.attrs.map(attrSig), r.removed ? 'x' : '']).sort()]);
  }
  function stepSig(w, id) {
    const tn = (tid) => lc((w.terms.find((y) => y.id === tid) || {}).name);
    const m = w.conceptual || { entities: [], generalizations: [], relationships: [] };
    const nm = (eid) => lc((ERM.entity(m, eid) || {}).name);
    switch (id) {
      case 'C1': return JSON.stringify(w.terms.map((x) => [lc(x.name), tn(x.parent), (x.links || []).map(tn).sort(), lc(x.synonyms)]).sort());
      case 'C2': return JSON.stringify(w.terms.map((x) => [lc(x.name), x.kind || '']).sort());
      case 'C3': return JSON.stringify(ERM.entityTerms(w).map((x) => [lc(x.name), structView(w, x)]).sort());
      case 'C4': return JSON.stringify([m.entities.map((e) => lc(e.name)).sort(), m.generalizations.map((g) => [nm(g.parent), g.children.map(nm).sort(), !!g.total]).sort()]);
      case 'C5': return JSON.stringify(m.entities.map((e) => [lc(e.name), e.attrs.map(attrSig)]).sort());
      case 'C6': return JSON.stringify(m.relationships.map((r) => [lc(r.name), r.ends.map((x) => [nm(x.entity), x.min, x.max]), r.attrs.map(attrSig)]).sort());
      default: { if (!ERM.LSTEPS.includes(id)) return ''; const L = ERM.lstate(w, id); return JSON.stringify([modelSig(ERM.logicalModel(w, id)), L.decisions, L.cards]); }
    }
  }
  window.ERSteps = { stepSig, stepView, entityTree, specBlocks, closeFloats, STEPS, highlightText, attrText, attrData, colorOf, REL, structView, orderedTerms, termLabel, relSentence, kindLabel, ui };
})();
