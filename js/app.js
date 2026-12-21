/* EntiRelaTrail — application: navigation, pages, solution, export, teacher area */
(function () {
  'use strict';
  const { h, toast, modal, download, pickFile, slug } = UI;
  const { STEPS } = ERSteps;
  const CFG = window.ERT_CONFIG || {};
  const APP = CFG.appName || 'EntiRelaTrail';
  const root = document.getElementById('app');
  const App = { review: null, reviewMeta: null, author: null };
  let saveTimer = null, pendingSave = null;
  const flushSave = () => { clearTimeout(saveTimer); if (pendingSave) { const f = pendingSave; pendingSave = null; f(); } };
  window.addEventListener('beforeunload', flushSave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushSave(); });

  const route = () => (location.hash.replace(/^#\/?/, '') || '').split('/');
  const go = (path) => { location.hash = '#/' + path; };
  const applyLanguage = () => {
    document.documentElement.lang = I18n.lang;
    ERM.names.type = t('model.typeAttr'); ERM.names.id = t('model.idAttr');
  };
  window.addEventListener('hashchange', render);
  window.addEventListener('DOMContentLoaded', render);

  function languageButton() {
    return h('button.btn.small', { onclick: languageDialog, title: t('ui.language') }, UI.icon('globe'), I18n.lang.toUpperCase());
  }
  function languageDialog() {
    const list = h('div.list');
    const choose = async (code, remote) => {
      try { if (remote) await I18n.loadRemote(code); } catch (e) { toast(t('ui.cannotLoadLanguage', { code, message: e.message })); return; }
      I18n.choose(code); md.close(); render();
    };
    const draw = (remote) => {
      list.innerHTML = '';
      I18n.available().forEach((l) => list.append(h('div.listitem' + (l.code === I18n.lang ? '.on' : ''), { onclick: () => choose(l.code, false) }, h('span.nm', l.name), h('span.small.muted', l.code))));
      remote.filter((c) => !I18n.packs[c]).forEach((c) => list.append(h('div.listitem', { onclick: () => choose(c, true) }, h('span.nm', c), h('span.small.muted', c + ' · GitHub'))));
    };
    draw([]);
    const note = h('p.small.muted', t('ui.languagesLoading'));
    const md = modal([UI.icon('globe'), t('ui.language') + (I18n.lang === 'en' ? '' : ' · Language')], h('div', list, note), { narrow: true });
    I18n.remote().then((codes) => { draw(codes); note.textContent = t('ui.languagesHint'); }).catch(() => { note.textContent = t('ui.languagesOffline'); });
  }
  function topbar(extra = [], traceTitle = '') {
    const st = Store.student();
    const logo = h('span', { html: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="1.5" y="9" width="12" height="14" rx="2.5" fill="#d9e9fb" stroke="#4e7cab" stroke-width="1.6"/><path d="M4.5 14.5h6M4.5 18h4" stroke="#4e7cab" stroke-width="1.4"/><path d="M13.5 16H18" stroke="var(--ink2)" stroke-width="1.6"/><path d="M24.5 9.5l6.5 6.5-6.5 6.5-6.5-6.5z" fill="#d9f1df" stroke="#47925b" stroke-width="1.6"/></svg>' });
    return h('div.topbar',
      h('div.brand', { onclick: () => go(''), title: t('ui.home') }, logo.firstChild, h('b', APP)),
      h('div.trace', traceTitle),
      st.name ? h('div.who', UI.icon('user'), `${st.name}${st.className ? ' · ' + st.className : ''}`) : null,
      ...extra, languageButton(), themeButton());
  }
  function themeButton() {
    const b = h('button.btn.small.theme', { type: 'button', title: t('ui.themeTitle'), 'aria-label': t('ui.themeTitle') });
    const draw = () => { const dark = UI.theme.get() === 'dark'; b.innerHTML = ''; b.append(UI.icon(dark ? 'sun' : 'moon'), h('span.lbl', dark ? t('ui.themeLight') : t('ui.themeDark'))); };
    b.addEventListener('click', () => { UI.theme.toggle(); draw(); });
    draw();
    return b;
  }

  /* ====================================================================== */
  UI.slideWin.onDock = () => render();
  function render() {
    flushSave();
    applyLanguage();
    document.querySelectorAll('.pop,.modal,.lightbox').forEach((p) => p.remove());
    document.title = `${APP} – ${t('app.tagline')}`;
    const r = route();
    root.innerHTML = '';
    UI.slideWin.hide(); // the step page shows it again with its slides
    closeSolution(); // and the solution, if it was open
    if (window.ERSteps && ERSteps.closeFloats) ERSteps.closeFloats(); // and the windows of a step (step 6)
    if (r[0] === 't' && r[1]) return stepPage('student', r[1], r[2] || 'INTRO');
    if (r[0] === 'a' && r[1]) { if (!Store.isAdmin()) return go('admin'); return stepPage('author', r[1], r[2] || 'C1'); }
    if (r[0] === 'r') { if (!App.review) return go('admin'); return stepPage('review', App.review.traceId, r[1] || 'INTRO'); }
    if (r[0] === 'admin') return adminPage();
    if (r[0] === 'go' && r[1]) return openFamily(decodeURIComponent(r[1]));
    homePage();
  }

  /* ---------------------------- direct link to a trace ---------------------------- */
  // #/go/<family> opens the trace in the student's language (otherwise English, otherwise any)
  function openFamily(fam) {
    const all = Store.allTraces().filter((x) => (x.family || x.id) === fam && x.published !== false && !Store.isHidden(x.id));
    const x = all.find((y) => (y.lang || 'en') === I18n.lang) || all.find((y) => (y.lang || 'en') === 'en') || all[0];
    if (!x) { toast(t('ui.traceNotFound')); return go(''); }
    const w = Store.loadWork(x.id);
    location.replace('#/t/' + x.id + '/' + (w ? lastStep(w) : 'INTRO'));
  }
  const traceLink = (x) => location.origin + location.pathname + '#/go/' + encodeURIComponent(x.family || x.id);
  const byOrder = (a, b) => (a.order ?? 99) - (b.order ?? 99) || a.title.localeCompare(b.title);

  /* ---------------------------- home ---------------------------- */
  function homePage() {
    const st = Store.student();
    const save = () => Store.setStudent({ name: nameIn.value, className: classIn.value });
    const nameIn = h('input', { value: st.name, placeholder: t('home.namePh'), oninput: save });
    const classIn = h('input', { value: st.className, placeholder: t('home.classPh'), style: { width: '150px' }, oninput: save });
    const traces = Store.studentTraces(I18n.lang).sort(byOrder);
    const work = STEPS.filter((s) => s.group && !s.info);
    // during a class test with hidden slides the slides cannot be downloaded either
    const slidesHidden = Store.studentTraces(I18n.lang).some((x) => x.exam && x.examHideSlides);
    root.append(topbar([h('button.btn.small', { onclick: () => go('admin') }, t('home.teacherArea'))]),
      h('div.home',
        h('div.hero',
          h('div', h('h1', { html: t('home.title') }),
            h('p', t('home.intro')),
            h('div.card', h('div.row', h('b', t('home.who')), nameIn, classIn), h('div.small.muted', { style: { marginTop: '4px' } }, t('home.whoNote'))),
            slidesHidden ? null : h('div.row', { style: { marginTop: '10px' } }, h('button.btn', { onclick: (e) => ERReview.downloadSlides(e.currentTarget), title: t('slides.downloadTitle') }, UI.icon('download'), t('slides.download')))),
          h('img', { src: 'slides/s14.jpg', alt: t('home.imageAlt') })),
        h('h2', { style: { fontSize: '30px', margin: '10px 0 12px' } }, t('home.chooseTrace')),
        traces.length ? h('div.tcards', traces.map((x) => {
          const w = Store.loadWork(x.id);
          const done = w ? work.filter((s) => w.done[s.id]).length : 0;
          return h('div.tcard',
            h('h3', x.title), h('div.small.muted', x.source || ''),
            x.exam ? h('div', h('span.badge-s.exam', UI.icon('exam'), t('exam.badge'))) : null,
            h('div.ex', x.text),
            h('div.meter', work.map((s) => h('i', { class: w && w.done[s.id] ? 'on' : '', title: s.title }))),
            h('div.small.muted', w ? t('home.progress', { done, n: work.length }) : t('home.notStarted')),
            h('div.row', h('button.btn.primary', { onclick: () => go(`t/${x.id}/${w ? lastStep(w) : 'INTRO'}`) }, w ? t('home.continue') : t('home.start')),
              w ? h('button.btn.small.ghost.danger', { onclick: () => UI.confirm(t('home.restartQ'), () => { Store.resetWork(x.id); render(); }) }, t('home.restart')) : null));
        })) : h('p.muted', t('home.noTraces')),
        h('div.row', { style: { marginTop: '22px' } }, h('button.btn', { onclick: importWork }, UI.icon('upload'), t('home.resume')))));
  }
  const lastStep = (w) => { const s = STEPS.filter((x) => x.group && !x.info && w.done[x.id]).pop(); if (!s) return 'C1'; const i = STEPS.indexOf(s); return (STEPS[i + 1] || s).id; };

  /* ---------------------------- step page ---------------------------- */
  function getContext(mode, traceId) {
    const trace = Store.getTrace(traceId);
    if (!trace) return null;
    if (mode === 'author') {
      App.author = App.author && App.author.id === traceId ? App.author : JSON.parse(JSON.stringify(trace));
      App.author.solution = App.author.solution || ERM.emptyWork(traceId);
      return { trace: App.author, work: App.author.solution, author: true, ro: false };
    }
    if (mode === 'review') return { trace, work: App.review, ro: true, review: true, reviewMeta: App.reviewMeta };
    return { trace, work: Store.loadWork(traceId) || ERM.emptyWork(traceId), ro: false };
  }

  function stepPage(mode, traceId, stepId) {
    const ctx = getContext(mode, traceId);
    if (!ctx) { toast(t('ui.traceNotFound')); return go(''); }
    const trace = ctx.trace;
    const stp = STEPS.find((s) => s.id === stepId) || STEPS[0];
    const base = mode === 'author' ? 'a' : mode === 'review' ? 'r' : 't';
    const link = (id) => mode === 'review' ? `r/${id}` : `${base}/${traceId}/${id}`;
    const hasSolution = !!(trace.solution && !trace.solutionWithheld);
    const exam = !!trace.exam && mode === 'student';
    // the solution is shown to students only outside class tests; the teacher always sees it
    ctx.canSolve = hasSolution && (mode === 'review' || !exam) && mode !== 'author';
    ctx.canReview = ctx.canSolve;
    ctx.save = () => {
      if (ctx.ro) return;
      clearTimeout(saveTimer);
      pendingSave = () => { if (mode === 'author') Store.saveTrace(trace); else { checkLaterSteps(ctx.work); Store.saveWork(ctx.work); } };
      saveTimer = setTimeout(flushSave, 350);
    };
    // what each step produced when the page opens: the first change already reopens the later steps
    if (mode === 'student' && !ctx.ro && !ctx.work.sigs) checkLaterSteps(ctx.work);
    ctx.rerender = () => { const y = window.scrollY; drawWork(); window.scrollTo(0, y); };
    ctx.exportWork = () => exportWork(ctx);
    ctx.print = () => ERReview.printReport(ctx.work, trace, t('print.workTitle'), false, ctx.review ? ctx.reviewMeta : Store.student());
    ctx.fullSolution = () => ERReview.showFullSolution(ctx);
    ctx.showSolution = () => showSolution(ctx, STEPS.find((s) => s.id === stepId));
    ctx.aiReview = (id) => {
      flushSave();
      const ids = id ? [id] : STEPS.filter((s) => s.group && !s.info && (mode === 'review' || ctx.work.done[s.id])).map((s) => s.id);
      if (!ids.length) { UI.alert(t('ai.nothingDone')); return; }
      toast(t('ai.generating'));
      ERReview.aiReviewPDF(ctx, ids).catch((e) => { console.error(e); UI.alert(t('ai.error', { message: e.message })); });
    };

    const extra = [];
    if (mode === 'student') extra.push(h('button.btn.small', { onclick: () => exportWork(ctx) }, UI.icon('download'), t('ui.export')), h('button.btn.small', { onclick: importWork }, UI.icon('upload'), t('ui.import')), h('button.btn.small', { onclick: ctx.print }, UI.icon('print'), t('ui.print')));
    if (mode === 'author') extra.push(h('button.btn.small', { onclick: () => { Store.saveTrace(trace); toast(t('admin.saved')); } }, UI.icon('save'), t('ui.save')), h('button.btn.small', { onclick: () => { Store.saveTrace(trace); App.author = null; go('admin'); } }, t('ui.exit')));
    if (mode === 'review') extra.push(h('button.btn.small', { onclick: ctx.print }, UI.icon('print'), t('ui.print')), h('button.btn.small', { onclick: () => { App.review = null; go('admin'); } }, t('ui.close')));
    root.appendChild(topbar(extra, trace.title));
    if (mode === 'author') root.appendChild(h('div.author-banner', UI.icon('pencil'), t('author.banner')));
    if (mode === 'review') root.appendChild(h('div.review-banner', UI.icon('eye'), t('review.banner', { name: (App.reviewMeta && App.reviewMeta.name) || t('review.student'), className: (App.reviewMeta && App.reviewMeta.className) || '' })));
    if (exam) root.appendChild(h('div.exam-banner', UI.icon('exam'), t('exam.banner')));

    // side menu
    const side = h('nav.sidebar');
    let lastGroup = null, navCur = null;
    STEPS.forEach((s) => {
      if (s.group && s.group !== lastGroup) { side.appendChild(h('h4.grp-' + s.group, t('group.' + s.group))); lastGroup = s.group; }
      if (!s.group && lastGroup) { side.appendChild(h('h4', ' ')); lastGroup = null; }
      const re = (ctx.work.recheck || {})[s.id] && !ctx.work.done[s.id];
      const it = h('div.navitem', { 'data-step': s.id, title: re ? t('ui.recheckTitle') : null, class: (s.id === stp.id ? 'active' : '') + (ctx.work.done[s.id] ? ' done' : '') + (re ? ' recheck' : ''), onclick: () => go(link(s.id)) }, h('span.num', ctx.work.done[s.id] ? '✓' : re ? '!' : s.num), s.short);
      if (s.id === stp.id) navCur = it;
      side.appendChild(it);
    });
    const main = h('main.main');
    root.appendChild(h('div.shell', side, main));

    main.appendChild(h('div.stephead', h('div.badge', stp.num), h('div', h('div.sub', stp.group ? t('group.' + stp.group) : trace.title), h('h1', stp.title))));
    const hideSlides = trace.exam && trace.examHideSlides && mode === 'student';
    // theory (slides) and task side by side; both can be folded into a thin bar
    const showSlides = stp.slides && stp.slides.length && !hideSlides;
    const taskBox = stp.task ? h('details.card.task', { open: true }, h('summary', h('h3', ctx.author ? t('author.taskTitle') : t('ui.yourTurn'))), h('div', { html: stp.task })) : null;
    const download = (b) => ERReview.downloadSlides(b);
    const winTitle = `${t('slides.theory')} · ${/^[A-Za-z0-9]+$/.test(stp.num) ? stp.num + ' – ' : ''}${stp.title}`;
    const floating = showSlides && UI.slideWin.isFloat();
    if (floating) {
      // the slides are in their own window: a thin bar remembers it and puts them back in the page
      UI.slideWin.show(stp.slides, winTitle, download);
      main.appendChild(h('div.slidesfloat', UI.icon('slides'), h('span', t('slides.floating', { n: stp.slides.length })),
        h('button.btn.small', { onclick: () => UI.slideWin.restore(), title: t('slides.showTitle') }, t('slides.show')),
        h('button.btn.small', { onclick: () => UI.slideWin.dock(), title: t('slides.dockTitle') }, UI.icon('dock'), t('slides.dock'))));
    }
    const viewer = showSlides && !floating ? UI.slideViewer(stp.slides, { open: !ctx.work.done[stp.id], onDownload: download, onDetach: (i) => { UI.slideWin.detach(stp.slides, winTitle, download, i); render(); } }) : null;
    if (viewer || taskBox) main.appendChild(h('div.introrow' + (viewer && taskBox ? '' : '.single'), viewer, taskBox));
    if (ctx.author && stp.group) {
      main.appendChild(h('div.card', { style: { marginBottom: '16px', borderLeft: '5px solid var(--green)' } }, h('h3', t('author.notesTitle')),
        h('textarea', { rows: 3, value: (ctx.work.notes || {})[stp.id] || '', placeholder: t('author.notesPh'), oninput: (e) => { ctx.work.notes = ctx.work.notes || {}; ctx.work.notes[stp.id] = e.target.value; ctx.save(); } })));
    }
    if ((ctx.work.recheck || {})[stp.id] && !ctx.work.done[stp.id] && !ctx.ro) main.appendChild(h('div.warnbox', { style: { marginBottom: '14px' } }, '⚠ ', t('ui.recheck')));
    const workBox = h('div');
    main.appendChild(workBox);
    function drawWork() {
      workBox.innerHTML = '';
      const inner = ctx.ro ? h('fieldset.ro', { disabled: true }) : h('div');
      workBox.appendChild(inner);
      stp.render(inner, ctx);
    }
    drawWork();
    // one bar at the bottom of the page, always visible: previous step, the actions of this step, next step.
    // The solution and the AI review open only once the step is marked as completed (the teacher always sees them).
    const i = STEPS.indexOf(stp);
    const isDone = () => !!ctx.work.done[stp.id];
    const unlocked = () => mode === 'review' || isDone();
    // the steps that only show (the conceptual schema, the start of the logical design) have nothing to complete
    const solBtn = stp.group && !stp.info && ctx.canSolve ? h('button.btn.green.keep', { onclick: () => { if (unlocked()) showSolution(ctx, stp); } }, UI.icon('bulb'), t('ui.solution')) : null;
    const aiBtn = stp.group && !stp.info && ctx.canReview ? h('button.btn.blue.keep', { onclick: () => { if (unlocked()) ctx.aiReview(stp.id); } }, UI.icon('ai'), t('ai.button')) : null;
    const doneBtn = stp.group && !stp.info && !ctx.ro && !ctx.author ? h('button.btn.keep', {
      onclick: () => {
        const toggle = () => {
          ctx.work.done[stp.id] = !isDone();
          if (isDone() && ctx.work.recheck) delete ctx.work.recheck[stp.id];
          ctx.save();
          if (isDone()) toast(t('ui.stepDone')); else closeSolution();
          refreshBar();
        };
        // a step can ask before being marked as completed (e.g. relationships still without cardinality)
        const ask = !isDone() && stp.beforeDone ? stp.beforeDone(ctx) : null;
        if (ask) UI.confirm(ask, toggle, { yes: t('ui.markDoneAnyway'), no: t('ui.keepWorking') }); else toggle();
      }
    }) : null;
    function refreshBar() {
      const ok = unlocked();
      if (solBtn) { solBtn.disabled = !ok; solBtn.title = ok ? t('sol.openTitle') : t('sol.needDone'); }
      if (aiBtn) { aiBtn.disabled = !ok; aiBtn.title = ok ? t('ai.buttonTitle') : t('ai.needDone'); }
      if (doneBtn) {
        doneBtn.className = 'btn keep' + (isDone() ? ' isdone' : ' primary');
        doneBtn.textContent = isDone() ? '✓ ' + t('ui.completed') : t('ui.markDone');
        doneBtn.title = isDone() ? t('ui.undoDoneTitle') : '';
      }
      if (navCur) { navCur.classList.toggle('done', isDone()); if (isDone()) navCur.classList.remove('recheck'); navCur.querySelector('.num').textContent = isDone() ? '✓' : stp.num; }
    }
    const stepBtn = (k, back) => {
      const s2 = STEPS[k];
      if (!s2) return h('span.navspace');
      const label = /^[A-Za-z0-9]+$/.test(s2.num) ? `${s2.num} · ${s2.short}` : s2.short;
      return h('button.btn.navbtn', { onclick: () => go(link(s2.id)), title: `${back ? t('ui.previous') : t('ui.next')}: ${s2.title}` },
        back ? '← ' : '', h('span.navlbl', label), back ? '' : ' →');
    };
    const mid = [solBtn, aiBtn, doneBtn].filter(Boolean);
    main.appendChild(h('div.stepbar', { role: 'toolbar', 'aria-label': t('ui.stepActions') },
      stepBtn(i - 1, true), h('div.stepacts', mid), stepBtn(i + 1, false)));
    refreshBar();
    window.scrollTo(0, 0);
  }

  /* ---------------------------- later steps to check again ---------------------------- */
  // when what a step produced changes, the later steps already completed go back to "to check again"
  // (the steps that follow rebuild themselves from the earlier ones, but the student has to look at them again)
  function checkLaterSteps(w) {
    const order = STEPS.filter((s) => s.group && !s.info).map((s) => s.id);
    let cur;
    try { cur = Object.fromEntries(order.map((id) => [id, ERSteps.stepSig(w, id)])); } catch (e) { console.error(e); return; }
    const prev = w.sigs;
    w.sigs = cur;
    if (!prev) return;
    const first = order.findIndex((id) => prev[id] !== undefined && prev[id] !== cur[id]);
    if (first < 0) return;
    const undone = order.slice(first + 1).filter((id) => w.done[id]);
    if (!undone.length) return;
    w.recheck = w.recheck || {};
    undone.forEach((id) => { w.done[id] = false; w.recheck[id] = true; });
    // the side menu shows them at once
    undone.forEach((id) => {
      const it = document.querySelector(`.navitem[data-step="${id}"]`);
      if (it) { it.classList.remove('done'); it.classList.add('recheck'); it.title = t('ui.recheckTitle'); it.querySelector('.num').textContent = '!'; }
    });
    toast(t('ui.recheckToast', { n: undone.length, list: undone.map((id) => (STEPS.find((s) => s.id === id) || {}).num).join(', ') }));
  }

  /* ---------------------------- solution of one step ---------------------------- */
  // the solution of the step in a floating window (as the slides), beside the student's work so the two can be
  // compared quickly; it closes when the student moves to another step
  let solFw = null;
  function closeSolution() { if (solFw) { solFw.close(); solFw = null; } }
  function showSolution(ctx, stp) {
    const sol = JSON.parse(JSON.stringify(ctx.trace.solution));
    const sc = { trace: ctx.trace, work: sol, ro: true, save() {}, uiPrefix: 'SOL_', rerender() {} };
    const note = (sol.notes || {})[stp.id];
    const area = h('fieldset.ro', { disabled: true });
    const title = `${t('ui.solution')} · ${/^[A-Za-z0-9]+$/.test(stp.num) ? stp.num + ' – ' : ''}${stp.title}`;
    solFw = UI.floatWin('solution', {
      title, iconName: 'bulb', className: 'solwin', label: t('ui.solution'),
      body: h('div.sol-body', h('div.warnbox', { style: { marginBottom: '8px' } }, t('sol.notUnique')),
        note ? h('div.solnote', h('b', t('sol.why') + ' '), note) : null, area),
      buttons: [h('button.iconbtn', { type: 'button', title: t('sol.close'), 'aria-label': t('sol.close'), onclick: closeSolution }, '✕')],
      size: (W, H) => { const w = Math.min(920, Math.max(380, Math.round(W * 0.5))); return { w, h: Math.max(300, H - 205), x: Math.max(8, W - w - 16), y: 110 }; } // ends above the bar of the step
    });
    sc.rerender = () => { area.innerHTML = ''; stp.render(area, sc); };
    stp.render(area, sc);
    solFw.restore();
  }

  /* ---------------------------- export / import ---------------------------- */
  function exportWork(ctx) {
    flushSave();
    const st = ctx.review ? (ctx.reviewMeta || {}) : Store.student();
    const data = { type: 'entirelatrail-work', version: 2, exported: new Date().toISOString(), student: st, trace: { id: ctx.trace.id, title: ctx.trace.title, lang: ctx.trace.lang }, work: ctx.work };
    download(`EntiRelaTrail_${slug(st.name || 'student')}_${slug(ctx.trace.title)}.json`, JSON.stringify(data, null, 1));
  }
  async function readWorkFile() {
    const f = await pickFile('.json,application/json'); if (!f) return null;
    let d; try { d = JSON.parse(f.text); } catch (e) { UI.alert(t('ui.invalidFile')); return null; }
    if (d.type !== 'entirelatrail-work' || !d.work) { UI.alert(t('ui.notWorkFile')); return null; }
    if (!Store.getTrace(d.work.traceId)) { UI.alert(t('ui.traceMissing', { title: (d.trace && d.trace.title) || '?' })); return null; }
    return d;
  }
  async function importWork() {
    const d = await readWorkFile(); if (!d) return;
    const x = Store.getTrace(d.work.traceId);
    const doIt = () => {
      Store.saveWork(d.work);
      if (d.student && d.student.name && !Store.student().name) Store.setStudent(d.student);
      toast(t('ui.imported')); go(`t/${x.id}/${lastStep(d.work)}`); render();
    };
    if (Store.loadWork(x.id)) UI.confirm(t('ui.replaceWorkQ', { title: x.title }), doIt); else doIt();
  }

  /* ---------------------------- teacher area ---------------------------- */
  function adminPage() {
    root.appendChild(topbar([h('button.btn.small', { onclick: () => go('') }, t('admin.studentPage'))], t('home.teacherArea')));
    const page = h('div.admin');
    root.appendChild(page);
    if (!Store.isAdmin()) {
      const pw = h('input', { type: 'password', placeholder: t('admin.passwordPh'), onkeydown: (e) => { if (e.key === 'Enter') login(); } });
      const login = async () => {
        const hash = await UI.sha256(pw.value);
        if (hash === CFG.adminPasswordSha256) { Store.setAdmin(true); render(); } else toast(t('admin.wrongPassword'));
      };
      page.append(h('div.card', { style: { maxWidth: '460px', margin: '40px auto' } }, h('h3', t('admin.login')), h('div.row', pw, h('button.btn.primary', { onclick: login }, t('admin.enter'))),
        h('p.small.muted', t('admin.loginNote'))));
      setTimeout(() => pw.focus(), 50);
      return;
    }
    const langName = (c) => (I18n.packs[c] && I18n.packs[c].name) || c;
    const traces = Store.allTraces().sort((a, b) => byOrder(a, b) || (a.lang || '').localeCompare(b.lang || ''));
    const tb = h('tbody', traces.map((x) => {
      const hidden = Store.isHidden(x.id) || x.published === false;
      const origin = x.origin === 'published' ? h('span.badge-s.builtin', t('admin.originPublished')) : h('span.badge-s.local', x.overrides ? t('admin.originModified') : t('admin.originLocal'));
      const solSteps = STEPS.filter((s) => s.group && !s.info && hasSolutionFor(x, s.id)).length;
      const setFlag = (k) => (e) => { const c = JSON.parse(JSON.stringify(x)); c[k] = e.target.checked; Store.saveTrace(c); render(); };
      return h('tr',
        h('td', h('b', x.title), h('div.small.muted', x.source || '')),
        h('td.small', langName(x.lang || 'en')),
        h('td', origin, hidden ? h('span.badge-s', { style: { marginLeft: '4px' } }, t('admin.hidden')) : null),
        h('td.small', x.solutionWithheld ? t('admin.solutionWithheld') : t('admin.solutionSteps', { n: solSteps, total: STEPS.filter((s) => s.group && !s.info).length })),
        h('td.small', h('label.row', { title: t('admin.examTitle') }, h('input', { type: 'checkbox', checked: !!x.exam, onchange: setFlag('exam') }), t('admin.exam')),
          x.exam ? h('label.row', h('input', { type: 'checkbox', checked: !!x.examHideSlides, onchange: setFlag('examHideSlides') }), t('admin.examHideSlides')) : null),
        h('td', h('div.row',
          h('button.btn.small', { disabled: !!x.solutionWithheld, title: x.solutionWithheld ? t('admin.withheldNote') : '', onclick: () => { App.author = null; go(`a/${x.id}/C1`); } }, UI.icon('pencil'), t('ui.solution')),
          h('button.btn.small', { onclick: () => showLink(x), title: t('admin.linkTitle') }, UI.icon('link'), t('admin.link')),
          h('button.btn.small', { onclick: () => traceForm(x) }, t('admin.text')),
          h('button.btn.small', { onclick: () => download(`trace_${slug(x.title)}.json`, JSON.stringify(Object.assign({ type: 'entirelatrail-trace' }, strip(x)), null, 1)) }, UI.icon('download'), 'JSON'),
          hidden ? h('button.btn.small', { onclick: () => { Store.unhide(x.id); if (x.published === false) { const c = strip(x); c.published = true; Store.saveTrace(c); } render(); } }, t('admin.show'))
            : h('button.btn.small', { onclick: () => { if (x.origin === 'published' && !x.overrides) Store.deleteTrace(x.id); else { const c = strip(x); c.published = false; Store.saveTrace(c); } render(); } }, t('admin.hide')),
          x.origin === 'local' ? h('button.btn.small.danger', { onclick: () => UI.confirm(x.overrides ? t('admin.restoreQ') : t('admin.deleteQ', { title: x.title }), () => { Store.deleteTrace(x.id); if (x.overrides) Store.unhide(x.id); render(); }) }, x.overrides ? t('admin.restore') : t('ui.delete')) : null)));
    }));
    page.append(
      h('div.row', { style: { marginBottom: '14px' } }, h('h1', { style: { fontSize: '38px' } }, t('home.teacherArea')), h('span.spacer'), h('button.btn.small', { onclick: () => { Store.setAdmin(false); render(); } }, t('ui.exit'))),
      h('div.card', h('div.row', h('h3', t('admin.traces')), h('span.spacer'),
        h('button.btn.primary', { onclick: () => traceForm(null) }, '+ ' + t('admin.newTrace')),
        h('button.btn', { onclick: importTrace }, UI.icon('upload'), t('admin.importTrace'))),
        h('table.grid', h('thead', h('tr', h('th', t('admin.colTrace')), h('th', t('admin.colLanguage')), h('th', t('admin.colOrigin')), h('th', t('admin.colSolution')), h('th', t('admin.colExam')), h('th', t('admin.colActions')))), tb)),
      h('div.card', h('h3', t('admin.examTitleCard')), h('div', { html: t('admin.examHelp') })),
      h('div.card', h('h3', t('admin.publishTitle')), h('p', { html: t('admin.publishHelp') }),
        h('button.btn.blue', { onclick: () => download('traces.js', Store.exportLibraryJS(), 'text/javascript') }, UI.icon('download'), t('admin.downloadTraces'))),
      h('div.card', h('h3', t('admin.reviewTitle')), h('p', t('admin.reviewHelp')),
        h('button.btn', { onclick: openReview }, UI.icon('upload'), t('admin.openWork'))),
      h('div.card', h('h3', t('admin.passwordTitle')), h('p.small', { html: t('admin.passwordHelp') }), passwordTool()));
  }
  function showLink(x) {
    const url = traceLink(x);
    const inp = h('input', { value: url, readonly: true, style: { width: '100%' }, onclick: (e) => e.target.select() });
    UI.modal([UI.icon('link'), t('admin.link') + ' – ' + x.title], h('div', h('p.small', t('admin.linkHelp')), inp), {
      narrow: true,
      actions: [h('button.btn.primary', { onclick: () => { try { navigator.clipboard.writeText(url).then(() => toast(t('admin.linkCopied')), () => inp.select()); } catch (e) { inp.select(); } } }, t('admin.copy'))]
    });
    setTimeout(() => inp.select(), 50);
  }
  const strip = (x) => { const c = JSON.parse(JSON.stringify(x)); delete c.origin; delete c.overrides; return c; };
  function hasSolutionFor(x, id) {
    const s = x.solution; if (!s) return false;
    if (id === 'C1') return s.terms.length > 0;
    if (id === 'C2') return s.terms.some((y) => y.kind);
    if (id === 'C3') return Object.keys(s.structured || {}).length > 0;
    if (id === 'C4') return s.conceptual.entities.length > 0;
    if (id === 'C5') return s.conceptual.entities.some((e) => e.attrs.length);
    if (id === 'C6') return s.conceptual.relationships.length > 0;
    // the logical steps follow from the conceptual schema and the decisions of the solution
    return ERM.LSTEPS.includes(id) && s.conceptual.entities.length > 0;
  }
  function passwordTool() {
    const a = h('input', { type: 'password', placeholder: t('admin.newPasswordPh') });
    const out = h('pre', { style: { whiteSpace: 'pre-wrap', background: 'var(--paper)', padding: '8px', borderRadius: '8px', border: '1px solid var(--line)', display: 'none' } });
    return h('div', h('div.row', a, h('button.btn.small', { onclick: async () => { if (!a.value) return; out.style.display = 'block'; out.textContent = `adminPasswordSha256: '${await UI.sha256(a.value)}'`; } }, t('admin.generateLine'))), out);
  }
  function traceForm(x) {
    const isNew = !x;
    x = x ? strip(x) : { id: 'trace-' + Date.now().toString(36), lang: I18n.lang, title: '', source: '', text: '', operations: [], published: true, solution: null };
    const title = h('input', { value: x.title, placeholder: t('admin.titlePh') });
    const source = h('input', { value: x.source || '', placeholder: t('admin.sourcePh') });
    const lang = h('select', I18n.available().map((l) => h('option', { value: l.code, selected: l.code === (x.lang || 'en') }, l.name)));
    const family = h('input', { value: x.family || '', placeholder: t('admin.linkNamePh') });
    const text = h('textarea', { rows: 14, value: x.text, placeholder: t('admin.textPh') });
    const ops = h('textarea', { rows: 5, value: (x.operations || []).join('\n'), placeholder: t('admin.opsPh') });
    const body = h('div.formgrid', h('label', t('admin.title')), title, h('label', t('admin.language')), lang, h('label', t('admin.linkName')), family, h('label', t('admin.source')), source, h('label', t('admin.textLabel')), text, h('label', t('ops.title')), ops);
    const finish = () => {
      Object.assign(x, { family: slug(family.value.trim() || title.value.trim()), title: title.value.trim(), lang: lang.value, source: source.value.trim(), text: text.value.replace(/\r/g, ''), operations: ops.value.split('\n').map((y) => y.trim()).filter(Boolean) });
      if (!x.solution) x.solution = ERM.emptyWork(x.id);
      Store.saveTrace(x); mdl.close();
      render();
      if (isNew) UI.confirm(t('admin.createdQ'), () => { App.author = null; go(`a/${x.id}/C1`); }, { yes: t('admin.writeSolution'), no: t('admin.later') });
    };
    const save = () => {
      if (!title.value.trim() || !text.value.trim()) { toast(t('admin.needTitleText')); return; }
      const textChanged = x.text && x.text !== text.value.replace(/\r/g, '');
      if (textChanged && x.solution && x.solution.highlights.length) {
        UI.confirm(t('admin.textChangedQ'), () => { x.solution.highlights = []; x.solution.coverage = {}; finish(); });
      } else finish();
    };
    const mdl = modal(isNew ? t('admin.newTrace') : t('admin.editText', { title: x.title }), body, { narrow: true, actions: [h('button.btn.primary', { onclick: save }, t('ui.save'))] });
  }
  async function importTrace() {
    const f = await pickFile('.json,application/json'); if (!f) return;
    let d; try { d = JSON.parse(f.text); } catch (e) { UI.alert(t('ui.invalidFile')); return; }
    const list = Array.isArray(d) ? d : [d];
    let n = 0;
    list.forEach((x) => { if (x && x.id && x.text) { delete x.type; if (!x.solution) x.solution = ERM.emptyWork(x.id); Store.saveTrace(x); n++; } });
    toast(n ? t('admin.imported', { n }) : t('admin.noValidTrace')); render();
  }
  async function openReview() {
    const d = await readWorkFile(); if (!d) return;
    App.review = d.work; App.reviewMeta = d.student || {};
    go('r/C1');
  }

  window.ERApp = App;
})();
