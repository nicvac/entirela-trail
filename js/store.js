/* EntiRelaTrail — storage.
   Traces: those published with the site (traces/traces.js), those written in the teacher area (on the cloud, see
   cloud.js) and the class tests opened from a link (kept in this browser). The student's work is kept in this browser
   and, when signed in, online too. */
(function () {
  'use strict';
  const t_ = (k, v) => (window.t ? window.t(k, v) : k);
  const K = { lib: 'entirelatrail:library', hidden: 'entirelatrail:hidden', work: 'entirelatrail:work:', student: 'entirelatrail:student', exams: 'entirelatrail:exams', uwork: 'entirelatrail:uwork:', uid: 'entirelatrail:uid', notMine: 'entirelatrail:notmine:' };
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { UI.toast(t('ui.storageError', { message: e.message })); return false; } };
  const strip = (t) => { const c = JSON.parse(JSON.stringify(t)); delete c.origin; delete c.overrides; return c; };

  // computers are shared: the work of who is signed in is kept apart from the others' and from the work done without
  // signing in. The account is remembered, so the right work is shown before the cloud answers
  const workKey = (traceId) => { const u = Store.uid(); return u ? `${K.uwork}${u}:${traceId}` : K.work + traceId; };
  const Store = {
    uid() { return get(K.uid, null); },
    setUid(u) {
      const was = Store.uid();
      if (u) set(K.uid, u); else { try { localStorage.removeItem(K.uid); } catch (e) { /* ignore */ } }
      if (was && was !== u) Store.setStudent({ name: '', className: '' }); // the name of who was there before
    },
    // the work done in this browser without signing in, which who signs in may take as his own
    anonWorks() {
      const out = [];
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(K.work)) { const w = get(k, null); if (w && w.traceId) out.push(w); } } } catch (e) { /* ignore */ }
      const no = Store.uid() ? get(K.notMine + Store.uid(), '') : '';
      return out.filter((w) => (w.updated || '') > no);
    },
    // for each trace the newest copy wins
    adoptAnonWorks() {
      Store.anonWorks().forEach((w) => {
        const own = Store.loadWork(w.traceId);
        if (!own || (w.updated || '') > (own.updated || '')) Store.saveWorkCopy(w);
        try { localStorage.removeItem(K.work + w.traceId); } catch (e) { /* ignore */ }
      });
    },
    leaveAnonWorks() { set(K.notMine + Store.uid(), new Date().toISOString()); },

    /* --- traces --- */
    published() { return (window.ERT_TRACES || []).map((t) => Object.assign({}, t, { origin: 'published' })); },
    // the traces written in the teacher area, on the cloud
    local() { return ((window.Cloud && Cloud.traces) || []).map((t) => Object.assign({}, t, { origin: 'local' })); },
    // traces still in this browser from before the cloud (the teacher area offers to copy them)
    oldLibrary() { return get(K.lib, []); },
    clearOldLibrary() { try { localStorage.removeItem(K.lib); } catch (e) { /* ignore */ } },
    // class tests opened from their link
    exams() { return Object.values(get(K.exams, {})).filter((t) => (t.examMode !== 'login' || Store.uid()) && (!t.gone || Store.loadWork(t.id))).map((t) => Object.assign({}, t, { origin: 'exam' })); },
    cacheExam(t) { const all = get(K.exams, {}); all[t.id] = t; set(K.exams, all); },
    // a test the teacher deleted: it leaves this browser. The work of who did not sign in may still have to be handed in
    // as a file: the test then stays, marked, until the student removes it
    examGone(id, keepWork) {
      // the copies of every account that used this computer: the online ones went with the test
      try {
        Object.keys(localStorage).filter((k) => k.startsWith(K.uwork) && k.endsWith(':' + id) && !(keepWork && k === workKey(id))).forEach((k) => localStorage.removeItem(k));
        if (!keepWork && !Store.uid()) localStorage.removeItem(K.work + id);
      } catch (e) { /* ignore */ }
      let anon = null;
      try { anon = localStorage.getItem(K.work + id); } catch (e) { /* ignore */ }
      const all = get(K.exams, {});
      if ((anon || (keepWork && Store.loadWork(id))) && all[id]) { all[id].gone = true; set(K.exams, all); } else Store.forgetExam(id);
    },
    forgetExam(id) { const all = get(K.exams, {}); delete all[id]; set(K.exams, all); },
    allTraces() {
      const map = new Map();
      Store.published().forEach((t) => map.set(t.id, t));
      Store.local().forEach((t) => map.set(t.id, Object.assign(t, { overrides: map.has(t.id) })));
      Store.exams().forEach((t) => map.set(t.id, t));
      return [...map.values()];
    },
    // traces offered to students: those in the current language, otherwise the English ones
    studentTraces(lang) {
      const hidden = get(K.hidden, []);
      const ok = Store.allTraces().filter((t) => !hidden.includes(t.id) && t.published !== false && t.origin !== 'exam');
      const mine = ok.filter((t) => (t.lang || 'en') === lang);
      // the class tests the student opened, whatever their language
      return (mine.length ? mine : ok.filter((t) => (t.lang || 'en') === 'en')).concat(Store.exams());
    },
    getTrace(id) { return Store.allTraces().find((t) => t.id === id) || null; },
    // the teacher area writes on the cloud: a trace published with the site and changed there becomes a cloud copy
    saveTrace(trace) {
      const t = strip(trace);
      t.updated = new Date().toISOString().slice(0, 10);
      if (!window.Cloud || !Cloud.isTeacher) { UI.toast(t_('cloud.teacherOnly')); return false; }
      Cloud.saveTrace(t);
      return true;
    },
    deleteTrace(id) { return Cloud.deleteTrace(id); },
    // hiding a trace published with the site: a cloud copy marked as not published
    hide(trace) { const c = strip(trace); c.published = false; return Store.saveTrace(c); },
    isHidden(id) { return get(K.hidden, []).includes(id); },
    // file to publish on the website (replaces traces/traces.js).
    // Traces in class-test mode are published WITHOUT their solution.
    exportLibraryJS() {
      const list = Store.allTraces().filter((t) => t.origin !== 'exam' && t.published !== false && !Store.isHidden(t.id)).map((t) => {
        const c = strip(t);
        if (c.exam) { c.solution = null; c.solutionWithheld = true; }
        return c;
      });
      return '/* Traces published in EntiRelaTrail. File generated by the teacher area. */\nwindow.ERT_TRACES = ' + JSON.stringify(list, null, 1) + ';\n';
    },

    /* --- student work --- */
    loadWork(traceId) { return get(workKey(traceId), null); },
    saveWork(work) {
      work.updated = new Date().toISOString();
      const ok = set(workKey(work.traceId), work);
      if (window.Cloud && Cloud.user) Cloud.pushWork(work);
      return ok;
    },
    // a copy that came from the cloud: kept as it is, with its own date
    saveWorkCopy(work) { return set(workKey(work.traceId), work); },
    resetWork(traceId) {
      // signed in, an empty work replaces the online one too (removing the copy here would bring the old one back)
      if (Store.uid()) { Store.saveWork(ERM.emptyWork(traceId)); return; }
      try { localStorage.removeItem(workKey(traceId)); } catch (e) { /* ignore */ }
    },
    student() { return get(K.student, { name: '', className: '' }); },
    setStudent(s) { set(K.student, s); },

    /* --- teacher --- */
    isAdmin() { return !!(window.Cloud && Cloud.isTeacher); }
  };
  window.Store = Store;
})();
