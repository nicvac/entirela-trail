/* EntiRelaTrail — cloud (Firebase).
   Everything here is optional: without the cloud (no connection, the library cannot load) the app works with the
   sample traces published with the site, the work kept in the browser and exchanged as files.
   - Sign-in with any Google account; the first time the student gives name and surname. Signed in, the work is saved
     online too (the newest copy wins) and is there on every computer.
   - Traces: the archive of the teachers, text and solution. Students never read them.
   - Assignments ("exams" in the database): made by a teacher from a trace, many from the same one; each has its link,
     its date and its settings: the steps with the solution on, the steps with the AI review on, and whether it is
     published as an exercise on the start page. The solution is kept apart, cut at each step: a step can be read only
     while it is on. The students of an assignment are those who open it signed in.
   - Teachers: the owner of the project (ownerEmail) and the accounts a teacher adds. */
(function () {
  'use strict';
  const CONF = window.ERT_CONFIG || {};
  const OWNER = (CONF.ownerEmail || '').toLowerCase();
  const FAKE_KEY = 'entirelatrail:fakecloud';
  const listeners = new Set();
  const Cloud = { available: false, user: null, profile: null, isTeacher: false, isAdmin: false, traces: [], exercises: null, ready: null };
  let db = null;

  const loadScript = (src) => new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('cannot load ' + src));
    document.head.appendChild(s);
  });
  // the Firebase library is served with the site (js/vendor, from npm), no outside CDN
  async function firebaseAdapter() {
    const v = '?v=10.14.1';
    await loadScript('js/vendor/firebase-app-compat.js' + v);
    await loadScript('js/vendor/firebase-auth-compat.js' + v);
    await loadScript('js/vendor/firebase-firestore-compat.js' + v);
    firebase.initializeApp(CONF.firebase);
    const auth = firebase.auth(), fs = firebase.firestore();
    const data = (d) => (d.exists ? d.data() : null);
    const query = (col, where) => (where || []).reduce((q, [f, op, v]) => q.where(f, op, v), fs.collection(col));
    const docs = (s) => s.docs.map((d) => ({ id: d.id, data: d.data() }));
    return {
      onAuth: (cb) => auth.onAuthStateChanged((u) => cb(u ? { uid: u.uid, email: (u.email || '').toLowerCase(), name: u.displayName || '' } : null)),
      signIn: () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()),
      signOut: () => auth.signOut(),
      get: async (path) => data(await fs.doc(path).get()),
      set: (path, d, merge = true) => fs.doc(path).set(d, { merge }),
      del: (path) => fs.doc(path).delete(),
      // (without a connection Firestore answers with an empty list from its cache: that is not an answer)
      list: async (col, where) => { const s = await query(col, where).get(); if (s.empty && s.metadata.fromCache) throw new Error('offline'); return docs(s); },
      watchDoc: (path, cb) => fs.doc(path).onSnapshot((d) => cb(data(d)), (e) => { console.warn(path, e.message); cb(null); }),
      watchCol: (col, cb, where) => query(col, where).onSnapshot((s) => cb(docs(s)), (e) => { console.warn(col, e.message); cb([]); }),
      batch: async (writes) => {
        for (let i = 0; i < writes.length; i += 400) {
          const b = fs.batch();
          writes.slice(i, i + 400).forEach((w) => (w.del ? b.delete(fs.doc(w.path)) : b.set(fs.doc(w.path), w.data, { merge: !!w.merge })));
          await b.commit();
        }
      }
    };
  }

  const notify = (why) => listeners.forEach((f) => { try { f(why); } catch (e) { console.error(e); } });
  Cloud.onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
  const token = (n = 20) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return Array.from(a, (x) => 'abcdefghijkmnpqrstuvwxyz23456789'[x % 32]).join(''); };
  const uid = () => Cloud.user && Cloud.user.uid;
  const parse = (s, d = null) => { try { return JSON.parse(s); } catch (e) { return d; } };

  Cloud.init = () => Cloud.ready || (Cloud.ready = (async () => {
    try {
      if (localStorage.getItem(FAKE_KEY) === '1') { await loadScript('js/cloud-fake.js'); db = window.ERTFakeCloud(); }
      else if (CONF.firebase) db = await firebaseAdapter();
    } catch (e) { console.warn('EntiRelaTrail: cloud not available', e); db = null; }
    Cloud.settled = !db;
    if (!db) return false;
    Cloud.available = true;
    await new Promise((res) => {
      let first = true;
      db.onAuth(async (u) => {
        await setUser(u);
        // the traces written in the teacher area: waited for a few seconds at most the first time
        const traces = Promise.all([loadTraces(), loadExercises()]);
        if (first) await Promise.race([traces, new Promise((r) => setTimeout(r, 4000))]);
        notify('auth');
        if (first) { first = false; res(); }
        authWaiters.splice(0).forEach((f) => f());
      });
    });
    return true;
  })());

  // the user signed in: profile and teacher role (each read waits a few seconds at most)
  const soon = (p, ms = 5000) => Promise.race([p, new Promise((r, j) => setTimeout(() => j(new Error('timeout')), ms))]);
  async function setUser(u) {
    Cloud.user = u; Cloud.profile = null; Cloud.isTeacher = Cloud.isAdmin = false;
    Store.setUid(u ? u.uid : null);
    if (u) {
      const owner = Cloud.isAdmin = !!OWNER && u.email === OWNER;
      try { Cloud.profile = await soon(db.get('users/' + u.uid)); } catch (e) { /* not readable yet */ }
      try { Cloud.isTeacher = owner || !!(await soon(db.get('teachers/' + u.uid))); } catch (e) { Cloud.isTeacher = owner; }
      // the owner of the project is a teacher from the first sign-in
      if (owner) db.set('teachers/' + u.uid, { email: u.email, name: u.name, at: Date.now() }).catch(() => {});
      // every account that signs in is registered, even without name yet: it can be found in the users page
      db.set('users/' + u.uid, { email: u.email, displayName: u.name, lastSeen: Date.now() }).catch((e) => console.warn('user', e.message));
      if (Cloud.profile && Cloud.profile.name) {
        Store.setStudent({ name: `${Cloud.profile.name || ''} ${Cloud.profile.surname || ''}`.trim() });
      }
    }
  }
  // signing in and out end once the user is set up (profile, teacher), so the page is drawn only once
  const authWaiters = [];
  const afterAuth = (action) => new Promise((res, rej) => {
    authWaiters.push(res);
    action().catch((e) => { const i = authWaiters.indexOf(res); if (i >= 0) authWaiters.splice(i, 1); rej(e); });
  });
  Cloud.signIn = () => afterAuth(() => db.signIn());
  Cloud.signOut = async () => { await flushWorks(); await afterAuth(() => db.signOut()); };
  Cloud.needsProfile = () => !!Cloud.user && !(Cloud.profile && Cloud.profile.name && Cloud.profile.surname);
  Cloud.saveProfile = async (p) => {
    const d = { name: p.name.trim(), surname: p.surname.trim(), email: Cloud.user.email, displayName: Cloud.user.name, lastSeen: Date.now() };
    await db.set('users/' + uid(), d, false);
    Cloud.profile = Object.assign({}, d);
    Object.keys(joined).forEach((k) => delete joined[k]);
    Store.setStudent({ name: `${d.name} ${d.surname}` });
    notify('profile');
  };

  /* ---------- the traces written in the teacher area: only the teachers read them ---------- */
  async function loadTraces() {
    if (!db) return;
    if (!Cloud.isTeacher) { Cloud.traces = []; return; }
    try {
      Cloud.traces = (await db.list('traces')).map((d) => parse(d.data.json)).filter(Boolean);
    } catch (e) { console.warn('traces', e.message); Cloud.traces = []; }
    notify('traces');
  }
  Cloud.reloadTraces = loadTraces;
  const traceTimers = {};
  Cloud.saveTrace = (tr) => {
    const c = JSON.parse(JSON.stringify(tr));
    ['origin', 'overrides'].forEach((k) => delete c[k]);
    const i = Cloud.traces.findIndex((x) => x.id === c.id);
    if (i >= 0) Cloud.traces[i] = c; else Cloud.traces.push(c);
    // writing the solution while it is being written: one write every few seconds
    clearTimeout(traceTimers[c.id]);
    return new Promise((res) => {
      traceTimers[c.id] = setTimeout(() => {
        db.set('traces/' + c.id, { json: JSON.stringify(c), title: c.title || '', lang: c.lang || 'en', owner: uid(), updated: Date.now() }, false)
          .then(() => res(true), (e) => { UI.toast(t('cloud.saveError', { message: e.message })); res(false); });
      }, 1500);
    });
  };
  Cloud.deleteTrace = async (id) => { Cloud.traces = Cloud.traces.filter((x) => x.id !== id); await db.del('traces/' + id); };

  /* ---------- the student's work, saved online when signed in ---------- */
  const isExamTrace = (traceId) => /^x-/.test(traceId || '');
  const workPath = (traceId) => (isExamTrace(traceId) ? `exams/${traceId.slice(2)}/students/${uid()}` : `users/${uid()}/works/${traceId}`);
  const workTimers = {}, pendingWorks = {};
  const countDone = (w) => Object.values(w.done || {}).filter(Boolean).length;
  function writeWork(traceId) {
    const w = pendingWorks[traceId]; delete pendingWorks[traceId];
    if (!w || !uid()) return Promise.resolve();
    const d = { json: JSON.stringify(w), updated: w.updated || new Date().toISOString(), done: countDone(w) };
    const path = workPath(traceId);
    return (isExamTrace(traceId) ? Cloud.joinExam(traceId.slice(2)) : Promise.resolve())
      .then(() => db.set(path, d)).catch((e) => console.warn('work not saved online', e.message));
  }
  Cloud.pushWork = (work) => {
    if (!uid() || !work || !work.traceId) return;
    pendingWorks[work.traceId] = JSON.parse(JSON.stringify(work));
    clearTimeout(workTimers[work.traceId]);
    workTimers[work.traceId] = setTimeout(() => writeWork(work.traceId), 2000);
  };
  async function flushWorks() { await Promise.all(Object.keys(pendingWorks).map((id) => { clearTimeout(workTimers[id]); return writeWork(id); })); }
  Cloud.flush = flushWorks;
  Cloud.pullWork = async (traceId) => {
    if (!uid()) return null;
    try {
      const d = await db.get(workPath(traceId));
      if (d && d.json) return parse(d.json);
      // a sample trace: the work saved online before its exercise existed
      const old = Store.oldIdOf(traceId) && await db.get(`users/${uid()}/works/${Store.oldIdOf(traceId)}`);
      const w = old && old.json ? parse(old.json) : null;
      return w ? Object.assign(w, { traceId }) : null;
    } catch (e) { return null; }
  };

  /* ---------- assignments ---------- */
  const examTrace = (d, tk) => {
    const x = parse(d.json); if (!x) return null;
    return Object.assign(x, { id: 'x-' + tk, exam: true, examToken: tk, label: d.label || '', exercise: !!d.published, solOn: d.sol || {}, aiOn: d.ai || {}, examHideSlides: !!d.hideSlides, solution: null });
  };
  const textOf = (trace) => {
    const tr = JSON.parse(JSON.stringify(trace));
    tr.family = trace.family || trace.id;
    ['solution', 'origin', 'overrides', 'published', 'exam', 'examHideSlides', 'solutionWithheld'].forEach((k) => delete tr[k]);
    return JSON.stringify(tr);
  };
  const solWrites = (tk, trace) => {
    const sol = JSON.parse(JSON.stringify(trace.solution || ERM.emptyWork(trace.id)));
    return ERM.SOL_STEPS.map((s) => ({ path: `exams/${tk}/sol/${s}`, data: { json: JSON.stringify(ERM.solutionUpTo(sol, s)) } }));
  };
  // set = { label, published, sol: {C1: true…}, ai: {…}, hideSlides }; a given token is used only for the exercises of
  // the sample traces, whose works were started before the assignments existed (see Store)
  Cloud.createExam = async (trace, set = {}, tk = token()) => {
    await db.batch([{ path: 'exams/' + tk, data: { json: textOf(trace), title: trace.title || '', lang: trace.lang || 'en', sourceId: trace.id, label: (set.label || '').trim(),
      published: !!set.published, sol: set.sol || {}, ai: set.ai || {}, hideSlides: !!set.hideSlides, owner: uid(), ownerEmail: Cloud.user.email, created: Date.now() } }].concat(solWrites(tk, trace)));
    return tk;
  };
  // the text and the solution again from the trace they were made from (after a correction)
  Cloud.refreshExam = (tk, trace) => db.batch([{ path: 'exams/' + tk, data: { json: textOf(trace), title: trace.title || '', updated: Date.now() }, merge: true }].concat(solWrites(tk, trace)));
  // null: there is no such assignment; { denied }: no answer
  Cloud.getExam = async (tk) => {
    let d = null;
    try { d = await db.get('exams/' + tk); } catch (e) { return { denied: true }; }
    return d ? { meta: d, trace: examTrace(d, tk) } : null;
  };
  // the exercises of the start page: null until they are read once
  async function loadExercises(quiet) {
    if (!db) return;
    const tell = () => { if (quiet !== true) notify('traces'); };
    const read = db.list('exams', [['published', '==', true]]).then((list) => {
      Cloud.exercises = list.map((d) => examTrace(d.data, d.id)).filter(Boolean);
      Cloud.exercisesFailed = false;
      Store.setExercises(Cloud.exercises);
      tell();
    });
    // without an answer in a few seconds the start page does without it; a late answer is still taken
    try { await soon(read, 6000); } catch (e) { console.warn('exercises', e.message); Cloud.exercisesFailed = true; read.catch(() => {}); tell(); }
  }
  Cloud.reloadExercises = loadExercises;
  Cloud.watchExams = (cb) => db.watchCol('exams', (list) => cb(list.map((d) => Object.assign({ token: d.id }, d.data, { json: undefined }))));
  Cloud.watchExam = (tk, cb) => db.watchDoc('exams/' + tk, (d) => cb(d ? Object.assign({ token: tk }, d, { trace: examTrace(d, tk) }) : null));
  Cloud.updateExam = (tk, patch) => db.set('exams/' + tk, patch);
  Cloud.deleteExam = async (tk) => {
    const writes = [];
    for (const col of ['sol', 'students']) (await db.list(`exams/${tk}/${col}`)).forEach((d) => writes.push({ path: `exams/${tk}/${col}/${d.id}`, del: true }));
    writes.push({ path: 'exams/' + tk, del: true });
    await db.batch(writes);
  };
  // the student signed in who opens the assignment is one of its students: the teacher sees who is working on it
  const joined = {};
  Cloud.joinExam = (tk) => {
    if (!uid() || Cloud.needsProfile()) return Promise.resolve(false);
    const k = uid() + '/' + tk;
    return joined[k] || (joined[k] = (async () => {
      const p = Cloud.profile, path = `exams/${tk}/students/${uid()}`;
      try {
        const old = await db.get(path);
        if (!old || !old.joined || old.name !== p.name || old.surname !== p.surname) await db.set(path, Object.assign({ name: p.name, surname: p.surname, email: Cloud.user.email }, old && old.joined ? {} : { joined: Date.now() }));
        return true;
      } catch (e) { console.warn('join', e.message); delete joined[k]; return false; }
    })());
  };
  Cloud.watchStudents = (tk, cb) => db.watchCol(`exams/${tk}/students`, (list) => cb(list.map((d) => Object.assign({ uid: d.id }, d.data))));
  Cloud.studentWork = async (tk, sid) => { const d = await db.get(`exams/${tk}/students/${sid}`); return d && d.json ? parse(d.json) : null; };
  // the solution cut at a step (students: only while the step is on, see firestore.rules)
  Cloud.getSolution = async (tk, step) => { const d = await db.get(`exams/${tk}/sol/${step}`); return d && d.json ? parse(d.json) : null; };

  /* ---------- users and roles: student, teacher, administrator (the owner of the project) ---------- */
  Cloud.watchUsers = (cb) => {
    let users = null, teachers = null;
    const merge = () => {
      if (!users || !teachers) return;
      const all = new Map(users.map((d) => [d.id, Object.assign({}, d.data, { uid: d.id, role: 'student' })]));
      teachers.forEach((d) => {
        const u = all.get(d.id) || { uid: d.id, email: d.data.email, displayName: d.data.name };
        all.set(d.id, Object.assign(u, { role: Cloud.isOwnerEmail(u.email) ? 'admin' : 'teacher', addedBy: d.data.addedBy }));
      });
      cb([...all.values()]);
    };
    const offs = [db.watchCol('users', (l) => { users = l; merge(); }), db.watchCol('teachers', (l) => { teachers = l; merge(); })];
    return () => offs.forEach((f) => f && f());
  };
  Cloud.addTeacher = (u) => db.set('teachers/' + u.uid, { email: u.email || '', name: `${u.name || ''} ${u.surname || ''}`.trim() || u.displayName || '', addedBy: Cloud.user.email, at: Date.now() }, false);
  // only the administrator (see firestore.rules)
  Cloud.removeTeacher = (id) => db.del('teachers/' + id);
  Cloud.isOwnerEmail = (e) => !!OWNER && (e || '').toLowerCase() === OWNER;

  window.Cloud = Cloud;
})();
