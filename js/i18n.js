/* EntiRelaTrail — languages.
   Built-in languages come from js/languages.js (generated from languages/*.json by tools/build_languages.js).
   More languages are found at run time in the languages/ folder of the GitHub repository. */
(function () {
  'use strict';
  const LANG_KEY = 'entirelatrail:language';
  const PACK_KEY = 'entirelatrail:languagePack:';
  const REPO = 'nicvac/entirela-trail';
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage not available */ } };

  const packs = Object.assign({}, window.ERT_LANGUAGES || {});
  // languages downloaded earlier from GitHub stay available offline
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PACK_KEY)) { const p = JSON.parse(localStorage.getItem(k)); if (p && p.code && !packs[p.code]) packs[p.code] = Object.assign(p, { remote: true }); }
    }
  } catch (e) { /* ignore */ }

  const I18n = {
    packs, lang: 'en', REPO,
    available() { return Object.values(packs).map((p) => ({ code: p.code, name: p.name, remote: !!p.remote })).sort((a, b) => a.name.localeCompare(b.name)); },
    has(key) { return !!((packs[I18n.lang] && key in packs[I18n.lang].strings) || (packs.en && key in packs.en.strings)); },
    t(key, vars) {
      const cur = packs[I18n.lang] && packs[I18n.lang].strings;
      let s = cur && key in cur ? cur[key] : (packs.en && key in packs.en.strings ? packs.en.strings[key] : key);
      if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
      return s;
    },
    init() {
      const saved = get(LANG_KEY);
      if (saved && packs[saved]) { I18n.lang = saved; return; }
      const prefs = (navigator.languages || [navigator.language || 'en']).map((l) => String(l).toLowerCase().split('-')[0]);
      I18n.lang = prefs.find((c) => packs[c]) || 'en';
    },
    choose(code) { if (!packs[code]) return false; I18n.lang = code; set(LANG_KEY, code); return true; },
    // codes of the language files in the GitHub repository
    async remote() {
      const r = await fetch(`https://api.github.com/repos/${REPO}/contents/languages`);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return (await r.json()).map((f) => f.name).filter((n) => /^[a-z]{2,3}(-[A-Za-z]{2,4})?\.json$/.test(n)).map((n) => n.replace(/\.json$/, ''));
    },
    async loadRemote(code) {
      const r = await fetch(`https://raw.githubusercontent.com/${REPO}/main/languages/${code}.json`);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const p = await r.json();
      if (!p.code || !p.strings) throw new Error('invalid language file');
      p.remote = true; packs[p.code] = p; set(PACK_KEY + p.code, JSON.stringify(p));
      return p;
    }
  };
  I18n.init();
  window.I18n = I18n;
  window.t = I18n.t;
})();
