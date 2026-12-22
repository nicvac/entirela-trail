/* EntiRelaTrail — storage.
   Traces: the archive of the teachers, i.e. those published with the site (traces/traces.js) and those written in the
   teacher area (on the cloud, see cloud.js). Students work on assignments made from them (id "x-<token>"): the
   exercises of the start page and the ones opened from a link, kept in this browser too.
   The student's work is kept in this browser and, when signed in, online too. */
(function () {
  'use strict';
  const t_ = (k, v) => (window.t ? window.t(k, v) : k);
  const K = { lib: 'entirelatrail:library', exercises: 'entirelatrail:exercises', work: 'entirelatrail:work:', student: 'entirelatrail:student', exams: 'entirelatrail:exams', uwork: 'entirelatrail:uwork:', uid: 'entirelatrail:uid', notMine: 'entirelatrail:notmine:' };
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
      if (was && was !== u) Store.setStudent({ name: '' }); // the name of who was there before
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
    // the teachers' archive
    archive() {
      const map = new Map();
      Store.published().forEach((t) => map.set(t.id, t));
      Store.local().forEach((t) => map.set(t.id, Object.assign(t, { overrides: map.has(t.id) })));
      return [...map.values()];
    },

    /* --- assignments --- */
    // the exercises of the start page: those on the cloud; the last ones read while it does not answer; the sample
    // traces published with the site, with everything on, where the cloud is not reachable. null: not known yet
    exercises() {
      const C = window.Cloud;
      if (C && C.exercises) return C.exercises;
      const last = get(K.exercises, null);
      if (last) return last;
      return !C || !Store.cloudPending() ? Store.samples() : null;
    },
    setExercises(list) { set(K.exercises, list); },
    cloudPending() { const C = window.Cloud; return !!C && !C.exercisesFailed && (C.available ? !C.exercises : !C.settled); },
    samples() {
      const on = Object.fromEntries(ERM.SOL_STEPS.map((s) => [s, true]));
      return Store.published().map((t) => Object.assign({}, t, { id: 'x-' + t.id, family: t.family || t.id, exam: true, examToken: t.id, exercise: true, solOn: on, aiOn: on, label: '' }));
    },
    // the exercises offered: for each trace the one in the current language, otherwise the English one, otherwise any
    studentExercises(lang) {
      const list = Store.exercises(); if (!list) return null;
      const L = (t) => t.lang || 'en', fam = (t) => t.family || t.id;
      return list.filter((t) => L(t) === lang || !list.some((u) => fam(u) === fam(t) && (L(u) === lang || (L(u) === 'en' && L(t) !== 'en'))));
    },
    // the assignments opened from their link in this browser, or with some work done; not the exercises on the start page
    myExams() {
      const ex = new Set((Store.exercises() || []).map((t) => t.id));
      return Store.exams().filter((t) => !ex.has(t.id) && (t.viaLink || Store.loadWork(t.id)));
    },
    exams() { return Object.values(get(K.exams, {})).filter((t) => !t.gone || Store.loadWork(t.id)).map((t) => Object.assign({}, t, { origin: 'exam' })); },
    cacheExam(t, viaLink) {
      const all = get(K.exams, {});
      all[t.id] = Object.assign({}, t, { solution: null, viaLink: !!viaLink || !!(all[t.id] && all[t.id].viaLink) });
      delete all[t.id].gone;
      set(K.exams, all);
    },
    setExamSwitches(id, on) {
      const all = get(K.exams, {});
      if (all[id]) { Object.assign(all[id], { solOn: on.sol, aiOn: on.ai }); set(K.exams, all); }
      const ex = window.Cloud && Cloud.exercises && Cloud.exercises.find((t) => t.id === id);
      if (ex) Object.assign(ex, { solOn: on.sol, aiOn: on.ai });
    },
    // an assignment the teacher deleted: it leaves this browser. The work of who did not sign in may still have to be handed in
    // as a file: the assignment then stays, marked, until the student removes it
    examGone(id, keepWork) {
      // the copies of every account that used this computer: the online ones went with it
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
    getTrace(id) {
      if (!/^x-/.test(id || '')) return Store.archive().find((t) => t.id === id) || null;
      const all = (Store.exercises() || []).concat(Store.exams());
      // an exercise of the sample traces also when the cloud cannot be reached
      const alone = !Store.cloudPending() && !(window.Cloud && Cloud.exercises);
      return all.find((t) => t.id === id) || (alone && Store.samples().find((t) => t.id === id)) || null;
    },
    // the teacher area writes on the cloud: a trace published with the site and changed there becomes a cloud copy
    saveTrace(trace) {
      const t = strip(trace);
      t.updated = new Date().toISOString().slice(0, 10);
      if (!window.Cloud || !Cloud.isTeacher) { UI.toast(t_('cloud.teacherOnly')); return false; }
      Cloud.saveTrace(t);
      return true;
    },
    deleteTrace(id) { return Cloud.deleteTrace(id); },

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
    student() { return get(K.student, { name: '' }); },
    setStudent(s) { set(K.student, s); },

    /* --- teacher --- */
    isAdmin() { return !!(window.Cloud && Cloud.isTeacher); }
  };
  /* --- the works on the sample traces started before the assignments existed go to the exercise of the same trace --- */
  Store.oldIdOf = (id) => { const o = (id || '').slice(2); return /^x-/.test(id || '') && (window.ERT_TRACES || []).some((t) => t.id === o) ? o : null; };
  try {
    const ids = (window.ERT_TRACES || []).map((t) => t.id);
    Object.keys(localStorage).forEach((k) => {
      if (!k.startsWith(K.work) && !k.startsWith(K.uwork)) return;
      const id = k.slice(k.lastIndexOf(':') + 1);
      if (!ids.includes(id)) return;
      const w = get(k, null), k2 = k.slice(0, k.length - id.length) + 'x-' + id, now = get(k2, null);
      if (w && (!now || (w.updated || '') > (now.updated || ''))) { w.traceId = 'x-' + id; if (!set(k2, w)) return; }
      localStorage.removeItem(k);
    });
  } catch (e) { console.warn('old works', e); }
  window.Store = Store;
})();
