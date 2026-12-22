/* EntiRelaTrail — a cloud that lives in this browser, for the automatic tests only (localStorage
   "entirelatrail:fakecloud" = "1"). Same interface as the Firebase adapter in cloud.js; it does not check the
   security rules, which are tested on Firebase itself. The signed-in user is in "ertfake:user", the next one to sign
   in in "ertfake:next". */
(function () {
  'use strict';
  window.ERTFakeCloud = function () {
    const KEY = 'ertfake:db';
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
    const write = (d) => localStorage.setItem(KEY, JSON.stringify(d));
    const clone = (x) => (x == null ? null : JSON.parse(JSON.stringify(x)));
    const merge = (a, b) => { const o = Object.assign({}, a); Object.entries(b).forEach(([k, v]) => { o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? merge(o[k], v) : v; }); return o; };
    const watchers = new Set();
    const ping = () => watchers.forEach((f) => f());
    setInterval(ping, 400);
    const inCol = (path, col) => path.startsWith(col + '/') && path.slice(col.length + 1).indexOf('/') < 0;
    const match = (d, where) => (where || []).every(([f, op, v]) => (op === '==' ? d[f] === v : true));
    const list = (col, where) => Object.entries(read()).filter(([p, d]) => inCol(p, col) && match(d, where)).map(([p, d]) => ({ id: p.slice(col.length + 1), data: clone(d) }));
    const user = () => { try { return JSON.parse(localStorage.getItem('ertfake:user') || 'null'); } catch (e) { return null; } };
    let authCb = null;
    return {
      onAuth: (cb) => { authCb = cb; setTimeout(() => cb(user()), 0); },
      signIn: async () => {
        const u = JSON.parse(localStorage.getItem('ertfake:next') || 'null') || { uid: 'u-student', email: 'studente@example.com', name: 'Studente Prova' };
        localStorage.setItem('ertfake:user', JSON.stringify(u));
        if (authCb) await authCb(u);
      },
      signOut: async () => { localStorage.removeItem('ertfake:user'); if (authCb) await authCb(null); },
      get: async (path) => {
        const d = read()[path] || null;
        // as the security rules: a student reads the solution of a step only while it is on
        const m = path.match(/^exams\/([^/]+)\/sol\/(.+)$/), all = read(), e = m && all['exams/' + m[1]], u = user();
        if (m && !(u && (u.email === (window.ERT_CONFIG || {}).ownerEmail || all['teachers/' + u.uid])) && !((e.sol || {})[m[2]] || (e.ai || {})[m[2]])) throw new Error('permission-denied');
        return clone(d);
      },
      set: async (path, d, m = true) => { const all = read(); all[path] = m && all[path] ? merge(all[path], clone(d)) : clone(d); write(all); ping(); },
      del: async (path) => { const all = read(); delete all[path]; write(all); ping(); },
      list: async (col, where) => { await new Promise((r) => setTimeout(r, 300)); return list(col, where); }, // slow, as the real one
      watchDoc: (path, cb) => { let last; const f = () => { const v = JSON.stringify(read()[path] || null); if (v !== last) { last = v; cb(JSON.parse(v)); } }; watchers.add(f); f(); return () => watchers.delete(f); },
      watchCol: (col, cb, where) => { let last; const f = () => { const l = list(col, where); const v = JSON.stringify(l); if (v !== last) { last = v; cb(l); } }; watchers.add(f); f(); return () => watchers.delete(f); },
      batch: async (writes) => { const all = read(); writes.forEach((w) => { if (w.del) delete all[w.path]; else all[w.path] = w.merge && all[w.path] ? merge(all[w.path], clone(w.data)) : clone(w.data); }); write(all); ping(); }
    };
  };
})();
