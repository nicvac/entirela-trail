/* EntiRelaTrail — data model and logical-design transformations.
   Works in the browser (window.ERM) and in Node (module.exports). */
(function (root) {
  'use strict';
  const ERM = {};

  /* ---------- utilities ---------- */
  ERM.uid = (p = 'x') => p + Math.random().toString(36).slice(2, 9);
  ERM.clone = (o) => JSON.parse(JSON.stringify(o));
  ERM.norm = (s) => (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // rough word stem: drops a final vowel or plural "s" (studenti/studente, students/student)
  const stemWord = (w) => w.replace(/([^s])s$/, '$1').replace(/[aeiou]$/, '').replace(/h$/, '');
  ERM.stem = (s) => ERM.norm(s).split(' ').filter(Boolean).map(stemWord).join(' ');
  ERM.sameName = (a, b) => {
    const sa = ERM.stem(a), sb = ERM.stem(b);
    if (!sa || !sb) return false;
    return sa === sb || sa.replace(/ /g, '') === sb.replace(/ /g, '');
  };
  // compatible attribute names: equal, or one is the suffix of the other (address_street ~ street)
  ERM.attrMatch = (a, b) => {
    if (ERM.sameName(a, b)) return true;
    const sa = ERM.stem(a), sb = ERM.stem(b);
    return (sa.length > 2 && sb.endsWith(' ' + sa)) || (sb.length > 2 && sa.endsWith(' ' + sb));
  };
  // name of an attribute from words of the text: "data di nascita" -> data_nascita, "the date of birth" -> date_birth
  const STOP = new Set(['di', 'del', 'dello', 'della', 'dei', 'degli', 'delle', 'da', 'dal', 'dalla', 'il', 'lo', 'la', 'i', 'gli', 'le', 'l', 'un', 'uno', 'una', 'e', 'ed', 'in', 'per', 'con', 'su', 'the', 'of', 'a', 'an', 'and', 'for', 'to', 'their', 'its']);
  ERM.ident = (s) => {
    const w = ERM.norm((s || '').replace(/\(.*?\)/g, '')).split(' ').filter(Boolean);
    const k = w.filter((x) => !STOP.has(x));
    return (k.length ? k : w).slice(0, 3).join('_');
  };

  // names the transformations create; the app sets them from the current language
  ERM.names = { type: 'type', id: 'id' };

  ERM.COLORS = ['#e4572e', '#2e86de', '#17a589', '#8e44ad', '#d4a017', '#c0392b', '#16a085', '#d35400', '#2c3e50', '#e84393', '#6d4c41', '#0097a7'];
  ERM.STYLES = ['solid', 'dashed', 'wavy', 'double', 'dotted'];
  ERM.KINDS = ['entity', 'relationship', 'attribute', 'derived'];
  ERM.SQL_TYPES = ['INT', 'SMALLINT', 'DECIMAL(8,2)', 'CHAR(1)', 'CHAR(5)', 'CHAR(16)', 'VARCHAR(10)', 'VARCHAR(20)', 'VARCHAR(30)', 'VARCHAR(50)', 'VARCHAR(100)', 'VARCHAR(160)', 'VARCHAR(255)', 'TEXT', 'DATE', 'TIME', 'DATETIME', 'BOOLEAN'];

  /* ---------- student work (also used for the reference solution) ---------- */
  ERM.emptyModel = () => ({ entities: [], generalizations: [], relationships: [] });
  ERM.emptyWork = (traceId) => ({
    traceId, version: 2, updated: null,
    highlights: [],       // {id,start,end,term}
    terms: [],            // {id,name,color,style,parent,description,synonyms,links[],kind}
    structured: {},       // termId -> {classifications,data,links}
    coverage: {},         // sentence index -> true
    attrCatalog: [],      // attributes found in the text (step 5): {id,name,owner: term id,synonyms}
    attrMarks: [],        // passages of the text naming an attribute: {id,start,end,attr}
    conceptual: ERM.emptyModel(),
    logical: {},          // L1..L5 -> {model, decisions}
    notes: {},            // explanation per step (reference solutions)
    done: {}
  });
  ERM.newAttr = (name, o = {}) => Object.assign({ id: ERM.uid('a'), name: name || 'attribute', type: 'VARCHAR(50)', constraint: '', min: 1, max: '1', ident: 0, sub: [] }, o);
  ERM.newEntity = (name, x = 40, y = 40) => ({ id: ERM.uid('e'), name: name || 'Entity', x, y, attrs: [] });
  ERM.newRel = (name, a, b) => ({ id: ERM.uid('r'), name: name || 'relationship', ends: [{ entity: a, min: 0, max: 'N' }, { entity: b, min: 0, max: 'N' }], attrs: [] });

  ERM.card = (min, max) => `(${min},${max})`;
  ERM.isMulti = (a) => a.max !== '1' && a.max !== 1;
  ERM.entity = (m, id) => m.entities.find((e) => e.id === id);
  ERM.owners = (m) => [...m.entities, ...m.relationships];
  ERM.findAttr = (m, attrId) => {
    for (const o of ERM.owners(m)) {
      const i = o.attrs.findIndex((a) => a.id === attrId);
      if (i >= 0) return { owner: o, list: o.attrs, idx: i, attr: o.attrs[i] };
      for (const a of o.attrs) {
        const j = (a.sub || []).findIndex((s) => s.id === attrId);
        if (j >= 0) return { owner: o, list: a.sub, idx: j, attr: a.sub[j], parent: a };
      }
    }
    return null;
  };
  ERM.removeEntity = (m, id) => {
    m.entities = m.entities.filter((e) => e.id !== id);
    m.relationships = m.relationships.filter((r) => !r.ends.some((e) => e.entity === id));
    m.generalizations.forEach((g) => { g.children = g.children.filter((c) => c !== id); });
    m.generalizations = m.generalizations.filter((g) => g.parent !== id && g.children.length);
  };
  // renumbers the identifiers of an entity 1, 2, 3… in order of appearance
  ERM.compactGroups = (ent) => {
    const map = {}; let n = 0;
    ent.attrs.forEach((a) => { if (a.ident && !map[a.ident]) map[a.ident] = ++n; });
    ent.attrs.forEach((a) => { if (a.ident) a.ident = map[a.ident]; (a.sub || []).forEach((s) => { if (s.ident && map[s.ident]) s.ident = map[s.ident]; }); });
    return ent;
  };
  ERM.identGroups = (ent) => {
    const g = {};
    ent.attrs.forEach((a) => { if (a.ident) (g[a.ident] = g[a.ident] || []).push(a); });
    return g;
  };

  /* ---------- logical design ---------- */
  // Each step of the logical design starts from the schema of the step before (the conceptual schema for L1) and
  // applies the decisions of the student: the schema of a step is never stored, it is worked out again every time, so
  // a change in an earlier step reaches every later one and every decision can still be changed.
  // work.logical[step] = { decisions: { id: {...} }, cards: { relId: [{min,max},{min,max}] }, pos: { entityId: {x,y} } }
  // The ids of what a step creates come from the ids it starts from, so decisions and positions stay attached.
  ERM.LSTEPS = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];
  const snake = (s) => ERM.norm(s).replace(/ /g, '_');
  const maxGroup = (ent) => ent.attrs.reduce((m, a) => Math.max(m, a.ident || 0), 0);
  const copyAttr = (a, suffix) => { const c = ERM.clone(a); c.id = a.id + suffix; (c.sub || []).forEach((x) => { x.id += suffix; }); return c; };
  const blank = (v) => v === '' || v === undefined || v === null;
  ERM.lstate = (work, step) => {
    work.logical = work.logical || {};
    const st = work.logical[step] = work.logical[step] || {};
    st.decisions = st.decisions || {}; st.cards = st.cards || {}; st.pos = st.pos || {};
    return st;
  };
  // the flags a step puts on the schema to show its decisions; the next step starts without them
  ERM.purge = (m) => {
    m = ERM.clone(m);
    m.entities.filter((e) => e.removed).forEach((e) => ERM.removeEntity(m, e.id));
    m.relationships = m.relationships.filter((r) => !r.removed);
    ERM.owners(m).forEach((o) => {
      o.attrs = o.attrs.filter((a) => !a.removed);
      o.attrs.forEach((a) => { ['derived', 'replaces', 'replaced', 'isNew', 'from'].forEach((k) => delete a[k]); a.sub = (a.sub || []).filter((x) => !x.removed); });
      ['derived', 'isNew', 'moved', 'recard'].forEach((k) => delete o[k]);
      (o.ends || []).forEach((e) => { delete e.recard; });
    });
    return m;
  };
  // the cardinalities the student set in a step (relationships moved or created there)
  const applyCards = (m, st) => m.relationships.forEach((r) => {
    const c = st.cards[r.id]; if (!c) return;
    r.ends.forEach((e, i) => { if (c[i]) { if (!blank(c[i].min)) e.min = c[i].min; if (!blank(c[i].max)) e.max = c[i].max; } });
  });

  // L1 – redundant attributes: kept, removed or replaced by another one (eta → data_nascita)
  const L1 = (m, st) => {
    ERM.owners(m).forEach((o) => {
      const out = [];
      o.attrs.forEach((a) => {
        out.push(a);
        const d = st.decisions[a.id];
        if (!d || !d.derived) return;
        a.derived = true;
        if (d.action === 'remove' || d.action === 'replace') a.removed = true;
        if (d.action === 'replace') {
          const r = d.repl || {};
          a.replaced = true;
          out.push(ERM.newAttr(r.name || (a.name + '_2'), { id: 'rp_' + a.id, type: r.type || a.type, constraint: r.constraint || '', min: a.min, max: a.max, ident: a.ident || 0, replaces: a.id, isNew: true }));
        }
      });
      o.attrs = out;
    });
  };
  // L2 – redundant relationships (derivable from a path of other relationships)
  const L2 = (m, st) => {
    m.relationships.forEach((r) => {
      const d = st.decisions[r.id];
      if (!d || !d.derived) return;
      r.derived = true;
      if (d.action === 'remove') r.removed = true;
    });
  };
  // L3 – hierarchies. Children into the parent: their attributes become optional attributes of the parent, their
  // relationships move to the parent with the cardinality to define again (slides), a new attribute "tipo" tells them apart.
  ERM.childrenIntoParent = (m, g) => {
    const parent = ERM.entity(m, g.parent); if (!parent) return;
    const names = [];
    g.children.forEach((cid) => {
      const child = ERM.entity(m, cid); if (!child) return;
      names.push(snake(child.name));
      const base = maxGroup(parent);
      child.attrs.forEach((a) => { const c = ERM.clone(a); c.min = 0; if (c.ident) c.ident += base; c.from = child.name; parent.attrs.push(c); });
      m.relationships.forEach((r) => r.ends.forEach((e) => { if (e.entity === cid) { e.entity = parent.id; e.min = ''; e.max = ''; e.recard = true; r.moved = true; } }));
      m.generalizations.forEach((o) => { if (o.id !== g.id) { if (o.parent === cid) o.parent = parent.id; o.children = o.children.map((x) => (x === cid ? parent.id : x)); } });
      m.entities = m.entities.filter((e) => e.id !== cid);
    });
    if (!g.total) names.push(snake(parent.name));
    parent.attrs.push(ERM.newAttr(ERM.names.type, { id: 'type_' + g.id, type: 'VARCHAR(20)', constraint: 'IN (' + names.map((n) => `'${n}'`).join(', ') + ')', isType: true, isNew: true }));
    ERM.compactGroups(parent);
    m.generalizations = m.generalizations.filter((x) => x.id !== g.id);
  };
  // parent into the children: each child takes the attributes and the relationships of the parent
  ERM.parentIntoChildren = (m, g) => {
    const parent = ERM.entity(m, g.parent); if (!parent) return;
    const prels = m.relationships.filter((r) => r.ends.some((e) => e.entity === parent.id));
    g.children.forEach((cid) => {
      const child = ERM.entity(m, cid); if (!child) return;
      const base = maxGroup(parent);
      child.attrs.forEach((a) => { if (a.ident) a.ident += base; });
      child.attrs = [...parent.attrs.map((a) => Object.assign(copyAttr(a, '_' + cid), { from: parent.name })), ...child.attrs];
      prels.forEach((r) => {
        const nr = ERM.clone(r); nr.id = r.id + '_' + cid;
        nr.name = r.name + (g.children.length > 1 ? '_' + snake(child.name) : '');
        nr.ends.forEach((e) => { if (e.entity === parent.id) { e.entity = cid; e.recard = true; } });
        nr.attrs.forEach((a) => { a.id += '_' + cid; });
        nr.moved = true;
        m.relationships.push(nr);
      });
      ERM.compactGroups(child);
    });
    m.relationships = m.relationships.filter((r) => !prels.includes(r));
    m.generalizations = m.generalizations.filter((x) => x.id !== g.id);
    m.generalizations.forEach((o) => { if (o.parent === parent.id) o.parent = g.children[0]; o.children = o.children.filter((c) => c !== parent.id); });
    m.entities = m.entities.filter((e) => e.id !== parent.id);
  };
  const genDepth = (m, g) => { let d = 0, p = g.parent; for (let n = 0; n < 20; n++) { const up = m.generalizations.find((o) => o.children.includes(p)); if (!up) break; d++; p = up.parent; } return d; };
  const L3 = (m, st) => {
    // the deepest hierarchies first: a grandchild goes into its parent before that one goes into its own parent
    [...m.generalizations].sort((a, b) => genDepth(m, b) - genDepth(m, a)).forEach((g0) => {
      const g = m.generalizations.find((x) => x.id === g0.id); if (!g) return;
      const d = st.decisions[g.id];
      if (!d || !d.s) return;
      if (d.s === 'children-into-parent') ERM.childrenIntoParent(m, g); else ERM.parentIntoChildren(m, g);
    });
  };
  // L4 – composite attributes: merged into one attribute, or split into one attribute for each part
  const L4 = (m, st) => {
    ERM.owners(m).forEach((o) => {
      const out = [];
      o.attrs.forEach((a) => {
        const d = st.decisions[a.id];
        if (!(a.sub || []).length || !d || !d.s) { out.push(a); return; }
        if (d.s === 'merge') {
          out.push(Object.assign(a, { name: d.name || a.name, type: d.type || 'VARCHAR(255)', constraint: '', sub: [], isNew: true }));
        } else {
          const p = d.prefix === undefined ? a.name + '_' : d.prefix;
          a.sub.forEach((x) => out.push(Object.assign(ERM.clone(x), { name: p + x.name, min: Math.min(Number(a.min) || 0, x.min === undefined ? 1 : Number(x.min)), max: a.max, ident: a.ident || 0, sub: [], isNew: true })));
        }
      });
      o.attrs = out;
    });
  };
  // L5 – multivalued attributes: a new entity, linked to the owner by a new relationship
  const L5 = (m, st) => {
    m.entities.slice().forEach((owner) => {
      owner.attrs.slice().forEach((a) => {
        const d = st.decisions[a.id];
        if (!ERM.isMulti(a) || !d || !d.on) return;
        const ne = ERM.newEntity(d.entity || (a.name.charAt(0).toUpperCase() + a.name.slice(1)), (owner.x || 60) + 30, (owner.y || 60) + 300);
        ne.id = 'mv_' + a.id; ne.isNew = true;
        const na = Object.assign(ERM.clone(a), { name: d.attr || a.name, min: 1, max: '1', ident: 1, isNew: true });
        (na.sub || []).forEach((x) => { x.ident = 1; });
        ne.attrs.push(na);
        m.entities.push(ne);
        const r = ERM.newRel(d.rel || 'has', owner.id, ne.id);
        r.id = 'mvr_' + a.id; r.isNew = true;
        r.ends[0].min = a.min; r.ends[0].max = String(a.max);
        r.ends[1].min = 1; r.ends[1].max = '1';
        m.relationships.push(r);
        owner.attrs = owner.attrs.filter((x) => x !== a);
      });
    });
  };
  // L6 – the primary key of each entity: one of its identifiers, or an artificial ID; the others stay UNIQUE
  ERM.keyChoice = (st, e) => {
    const d = st.decisions[e.id];
    if (d && d.key !== undefined && d.key !== '') return String(d.key);
    const keys = Object.keys(ERM.identGroups(e));
    return keys.length === 1 && !ERM.pkIssues(e).some((i) => i.lvl === 'miss') ? keys[0] : '';
  };
  const L6 = (m, st) => {
    m.entities.forEach((e) => {
      const c = ERM.keyChoice(st, e);
      if (!c) return;
      e.pkChosen = true;
      if (c === 'ID') {
        e.attrs.forEach((a) => { if (a.ident) { a.unique = a.ident; a.ident = 0; } });
        e.attrs.unshift(ERM.newAttr(ERM.names.id, { id: 'id_' + e.id, type: 'INT', constraint: 'AUTO_INCREMENT', ident: 1, artificial: true, isNew: true }));
      } else {
        const g = Number(c);
        e.attrs.forEach((a) => { if (a.ident === g) { a.ident = 1; delete a.unique; } else if (a.ident) { a.unique = a.ident; a.ident = 0; } });
      }
    });
  };
  const APPLY = { L1, L2, L3, L4, L5, L6 };
  // identifier checks (slides, step L6): returns {lvl, key, vars}
  ERM.pkIssues = (e) => {
    const out = [];
    const groups = ERM.identGroups(e);
    const keys = Object.keys(groups);
    if (!keys.length) out.push({ lvl: 'miss', key: 'pk.none' });
    if (keys.length > 1) out.push({ lvl: 'warn', key: 'pk.many', vars: { n: keys.length } });
    keys.forEach((k) => {
      const g = groups[k];
      if (g.some((a) => a.min === 0 || a.min === '0')) out.push({ lvl: 'miss', key: 'pk.nullable', vars: { n: k, attrs: g.map((a) => a.name).join(', ') } });
      if (g.length > 2) out.push({ lvl: 'warn', key: 'pk.long', vars: { n: k, count: g.length } });
    });
    return out;
  };
  // the schema of a logical step: with marked, the decisions of that step are shown on it (removed items struck out,
  // new ones in green) and not applied yet
  ERM.logicalModel = (work, step, { marked = false } = {}) => {
    let m = ERM.clone(work.conceptual || ERM.emptyModel());
    const k = ERM.LSTEPS.indexOf(step);
    for (let i = 0; i <= k; i++) {
      const id = ERM.LSTEPS[i], st = ERM.lstate(work, id);
      APPLY[id](m, st);
      applyCards(m, st);
      m.entities.forEach((e) => { const p = st.pos[e.id]; if (p) { e.x = p.x; e.y = p.y; } });
      if (!(marked && i === k)) m = ERM.purge(m);
    }
    return m;
  };
  // the schema a step starts from
  ERM.logicalInput = (work, step) => {
    const k = ERM.LSTEPS.indexOf(step);
    return k <= 0 ? ERM.purge(ERM.clone(work.conceptual || ERM.emptyModel())) : ERM.logicalModel(work, ERM.LSTEPS[k - 1]);
  };
  // The solution of a trace cut at one step: what that step and the earlier ones show, nothing of the later ones.
  // Assignments keep one of these for each step on the cloud, readable only while the teacher has that step switched on.
  ERM.SOL_STEPS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7'];
  ERM.solutionUpTo = (work, step) => {
    const w = ERM.clone(work);
    const k = ERM.SOL_STEPS.indexOf(step);
    const upTo = (id) => ERM.SOL_STEPS.indexOf(id) <= k;
    w.done = {}; delete w.sigs; delete w.recheck;
    w.notes = Object.fromEntries(Object.entries(w.notes || {}).filter(([id]) => upTo(id)));
    if (!upTo('C2')) w.terms.forEach((x) => { delete x.kind; });
    if (!upTo('C3')) { w.structured = {}; w.attrCatalog = []; w.attrMarks = []; }
    if (!upTo('C4')) w.conceptual = ERM.emptyModel();
    if (!upTo('C5')) w.conceptual.entities.forEach((e) => { e.attrs = []; });
    if (!upTo('C6')) w.conceptual.relationships = [];
    w.logical = Object.fromEntries(Object.entries(w.logical || {}).filter(([id]) => upTo(id)));
    return w;
  };
  ERM.entityTerms = (work) => work.terms.filter((t) => t.kind === 'entity');
  ERM.sentences = (text) => {
    const out = []; const re = /[^.!?\n]+[.!?]*/g; let m;
    while ((m = re.exec(text))) { if (m[0].trim().length > 2) out.push({ start: m.index, end: m.index + m[0].length, text: m[0] }); }
    return out;
  };

  // the required operations are part of the trace: the text the steps show is the text followed by the operations,
  // one for each line. The title is in the language of the trace, so the passages underlined keep their place
  const OPS_TITLE = { it: 'Operazioni richieste', en: 'Required operations' };
  const opLines = (trace) => (trace.operations || []).map((o, i) => {
    const x = String(o).replace(/\s*\n\s*/g, ' ').trim();
    return /^[a-z]\s*[).]/i.test(x) ? x : `${i + 1}) ${x.replace(/^\d+\s*[).]\s*/, '')}`;
  });
  ERM.fullText = (trace) => {
    const ops = opLines(trace);
    return ops.length ? `${trace.text}\n\n${OPS_TITLE[trace.lang] || OPS_TITLE.en}:\n${ops.join('\n')}` : trace.text;
  };
  // where the title of the operations is in that text: [start, end], or null
  ERM.opsHead = (text) => {
    for (const x of Object.values(OPS_TITLE)) { const k = text.lastIndexOf(`\n\n${x}:\n`); if (k >= 0) return [k + 2, k + 3 + x.length]; }
    return null;
  };
  // the sentences to check in step 3.1: those of the text, then the operations one by one
  ERM.traceSentences = (trace) => {
    const out = ERM.sentences(trace.text), ops = opLines(trace), full = ERM.fullText(trace);
    let at = full.length - ops.join('\n').length;
    ops.forEach((o) => { out.push({ start: at, end: at + o.length, text: o, op: true }); at += o.length + 1; });
    return out;
  };

  root.ERM = ERM;
  if (typeof module !== 'undefined' && module.exports) module.exports = ERM;
})(typeof window !== 'undefined' ? window : globalThis);
