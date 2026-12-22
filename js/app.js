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
  // the cloud starts in the background; once it answers (and at every sign-in or sign-out) the page is drawn again
  let cloudSettled = !window.Cloud;
  if (window.Cloud) {
    Cloud.init().finally(() => {
      cloudSettled = true;
      render();
      // signed in earlier but without name, surname and class (the window was closed): ask again
      if (Cloud.needsProfile() && !Cloud.isTeacher && route()[0] !== 'x') profileDialog(() => offerAnonWorks(render, true)); else offerAnonWorks(render);
      // drawing the page again closes the open windows: while the user is writing in one, wait for it to close
      let waiting = null;
      const redraw = () => {
        clearTimeout(waiting);
        if (document.querySelector('.modal')) waiting = setTimeout(redraw, 400); else render();
      };
      Cloud.onChange((why) => {
        const r0 = route()[0];
        if (why === 'traces' && !['', 'admin'].includes(r0)) return;
        if (why === 'profile') return;
        redraw();
      });
    });
  }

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
      st.name && !(window.Cloud && Cloud.user) ? h('div.who', UI.icon('user'), `${st.name}${st.className ? ' · ' + st.className : ''}`) : null,
      ...extra, accountButton(), languageButton(), themeButton());
  }
  /* ---------------------------- sign-in (cloud) ---------------------------- */
  // signing in is optional: without it the app works as before, with the work in the browser and in files
  function accountButton() {
    if (!window.Cloud || !Cloud.available) return null;
    if (!Cloud.user) return h('button.btn.small.acct', { onclick: () => signIn(), title: t('cloud.signInTitle') }, UI.icon('user'), t('cloud.signIn'));
    const p = Cloud.profile || {};
    const who = p.name ? `${p.name} ${p.surname || ''}`.trim() + (p.cls ? ' · ' + p.cls : '') : Cloud.user.email;
    return h('button.btn.small.acct.on', { onclick: accountMenu, title: Cloud.user.email }, UI.icon('user'), h('span.lbl', who), Cloud.isTeacher ? h('span.badge-s.teacher', Cloud.isAdmin ? t('users.admin') : t('cloud.teacher')) : null);
  }
  async function signIn(after) {
    flushSave(); // what was being written belongs to who was here before
    try { await Cloud.signIn(); } catch (e) {
      if (!/popup-closed|cancelled-popup/.test((e && e.code) || '')) UI.alert(t('cloud.signInError', { message: (e && e.message) || e }));
      return;
    }
    // (a teacher has no class: name and class only from the account menu, or when opening a test as a student)
    const next = () => { if (after) after(); else render(); };
    if (Cloud.needsProfile() && !Cloud.isTeacher) profileDialog(() => offerAnonWorks(next, true)); else offerAnonWorks(next, true);
  }
  // work done here before signing in: on a shared computer it may be of someone else, so ask
  function offerAnonWorks(after, always) {
    const list = Cloud.user ? Store.anonWorks() : [];
    if (!list.length) { if (always) after(); return; }
    const titles = list.map((w) => (Store.getTrace(w.traceId) || {}).title).filter(Boolean).join(', ');
    UI.confirm(t('cloud.anonWorks', { list: titles || list.length }), () => { Store.adoptAnonWorks(); after(); },
      { yes: t('cloud.anonMine'), no: t('cloud.anonNotMine'), onNo: () => { Store.leaveAnonWorks(); if (always) after(); } });
  }
  function profileDialog(after) {
    const p = Cloud.profile || {};
    const [first, ...rest] = (Cloud.user.name || Store.student().name || '').split(' ');
    const name = h('input', { value: p.name || first || '', placeholder: t('cloud.namePh') });
    const surname = h('input', { value: p.surname || rest.join(' '), placeholder: t('cloud.surnamePh') });
    const cls = h('input', { value: p.cls || Store.student().className || '', placeholder: t('cloud.classPh'), style: { width: '120px' } });
    const save = async () => {
      if (!name.value.trim() || !surname.value.trim() || !cls.value.trim()) { toast(t('cloud.profileMissing')); return; }
      try { await Cloud.saveProfile({ name: name.value, surname: surname.value, cls: cls.value }); } catch (e) { UI.alert(t('cloud.saveError', { message: e.message })); return; }
      md.close();
      if (after) after(); else render();
    };
    const md = modal([UI.icon('user'), t('cloud.profileTitle')], h('div', h('p.small', t('cloud.profileHelp', { email: Cloud.user.email })),
      h('div.formgrid', h('label', t('cloud.name')), name, h('label', t('cloud.surname')), surname, h('label', t('cloud.class')), cls)),
      { narrow: true, actions: [h('button.btn.primary', { onclick: save }, t('ui.save'))] });
    setTimeout(() => name.focus(), 50);
  }
  function accountMenu() {
    const md = modal([UI.icon('user'), t('cloud.account')], h('div',
      h('p', h('b', Cloud.user.email), Cloud.isTeacher ? h('span.badge-s.teacher', { style: { marginLeft: '6px' } }, Cloud.isAdmin ? t('users.admin') : t('cloud.teacher')) : null),
      h('p.small.muted', t('cloud.accountHelp'))),
    { narrow: true, actions: [
      h('button.btn', { onclick: () => { md.close(); profileDialog(); } }, t('cloud.editProfile')),
      Cloud.isTeacher ? h('button.btn', { onclick: () => { md.close(); go('admin'); } }, t('home.teacherArea')) : null,
      h('button.btn.danger', { onclick: async () => { md.close(); flushSave(); await Cloud.signOut(); toast(t('cloud.signedOut')); } }, t('cloud.signOut'))].filter(Boolean) });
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
  let pageOffs = [];
  function render() {
    pageOffs.splice(0).forEach((f) => { try { f(); } catch (e) { /* ignore */ } });
    flushSave();
    applyLanguage();
    document.querySelectorAll('.pop,.modal,.lightbox').forEach((p) => p.remove());
    document.title = `${APP} – ${t('app.tagline')}`;
    const r = route();
    root.innerHTML = '';
    UI.slideWin.hide(); // the step page shows it again with its slides
    closeSolution(); // and the solution, if it was open
    if (window.ERSteps && ERSteps.closeFloats) ERSteps.closeFloats(); // and the windows of a step (step 6)
    // the teacher area, the class tests and the traces written there need the cloud: wait for it the first time
    const needsCloud = ['admin', 'a', 'x'].includes(r[0]) || (r[0] === 't' && r[1] && !Store.getTrace(r[1]));
    if (needsCloud && window.Cloud && !cloudSettled) {
      root.append(topbar(), h('div.card', { style: { maxWidth: '460px', margin: '60px auto', textAlign: 'center' } }, t('cloud.connecting')));
      return;
    }
    if (r[0] === 'x' && r[1]) return openExam(r[1]);
    if (r[0] === 't' && r[1]) return stepPage('student', r[1], r[2] || 'INTRO');
    if (r[0] === 'a' && r[1]) { if (!Store.isAdmin()) return go('admin'); return stepPage('author', r[1], r[2] || 'C1'); }
    if (r[0] === 'r') { if (!App.review) return go('admin'); return stepPage('review', App.review.traceId, r[1] || 'INTRO'); }
    if (r[0] === 'admin') return r[1] === 'x' && r[2] ? examPanel(r[2]) : r[1] === 'users' ? usersPage() : adminPage();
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
            // signed in: name and class are those of the account
            window.Cloud && Cloud.user
              ? h('div.card', h('div.row', h('b', t('home.who')), h('span', Cloud.needsProfile() ? (Cloud.isTeacher ? Cloud.user.email : t('cloud.profileMissing')) : `${st.name} · ${st.className}`),
                h('button.btn.small' + (Cloud.needsProfile() && !Cloud.isTeacher ? '.primary' : ''), { onclick: () => profileDialog() }, t('cloud.editProfile'))))
              : h('div.card', h('div.row', h('b', t('home.who')), nameIn, classIn), h('div.small.muted', { style: { marginTop: '4px' } }, t('home.whoNote'))),
            slidesHidden ? null : h('div.row', { style: { marginTop: '10px' } }, h('button.btn', { onclick: (e) => ERReview.downloadSlides(e.currentTarget), title: t('slides.downloadTitle') }, UI.icon('download'), t('slides.download')))),
          h('img', { src: 'slides/s14.jpg', alt: t('home.imageAlt') })),
        h('h2', { style: { fontSize: '30px', margin: '10px 0 12px' } }, t('home.chooseTrace')),
        traces.length ? h('div.tcards', traces.map((x) => {
          const w = Store.loadWork(x.id);
          const done = w ? work.filter((s) => w.done[s.id]).length : 0;
          return h('div.tcard',
            h('h3', x.title), h('div.small.muted', x.source || ''),
            x.exam ? h('div', h('span.badge-s.exam', UI.icon('exam'), t('exam.badge')), x.gone ? h('div.warnbox.small', { style: { marginTop: '6px' } }, t('exam.gone')) : null) : null,
            h('div.ex', x.text),
            h('div.meter', work.map((s) => h('i', { class: w && w.done[s.id] ? 'on' : '', title: s.title }))),
            h('div.small.muted', w ? t('home.progress', { done, n: work.length }) : t('home.notStarted')),
            h('div.row', h('button.btn.primary', { onclick: () => go(`t/${x.id}/${w ? lastStep(w) : 'INTRO'}`) }, w ? t('home.continue') : t('home.start')),
              x.gone ? h('button.btn.small.ghost.danger', { onclick: () => UI.confirm(t('exam.removeQ'), () => { Store.examGone(x.id, false); render(); }) }, t('exam.remove'))
                : w ? h('button.btn.small.ghost.danger', { onclick: () => UI.confirm(t('home.restartQ'), () => { Store.resetWork(x.id); render(); }) }, t('home.restart')) : null));
        })) : h('p.muted', t('home.noTraces')),
        h('div.row', { style: { marginTop: '22px' } }, h('button.btn', { onclick: importWork }, UI.icon('upload'), t('home.resume')))));
    tidyExams();
  }
  // the class tests opened in this browser that the teacher deleted leave the start page
  async function tidyExams() {
    if (!window.Cloud || !Cloud.available) return;
    const who = Store.uid();
    let changed = false;
    for (const x of Store.exams().filter((e) => e.examToken && !(e.gone && !Cloud.user))) {
      const ex = await Cloud.getExam(x.examToken);
      if (Store.uid() !== who) return;
      if (ex !== null) continue; // still there, or no answer: nothing changes
      const w = Store.loadWork(x.id);
      const keep = !!w && Object.values(w.done || {}).some(Boolean) && (!Cloud.user || Cloud.needsProfile());
      if (x.gone && keep) continue;
      Store.examGone(x.id, keep); changed = true;
    }
    if (changed && !route()[0] && !document.querySelector('.modal')) render();
  }
  const lastStep = (w) => { const s = STEPS.filter((x) => x.group && !x.info && w.done[x.id]).pop(); if (!s) return 'C1'; const i = STEPS.indexOf(s); return (STEPS[i + 1] || s).id; };

  /* ---------------------------- step page ---------------------------- */
  function getContext(mode, traceId) {
    const trace = (mode === 'review' && App.reviewTrace) || Store.getTrace(traceId);
    if (!trace) return null;
    if (mode === 'author') {
      App.author = App.author && App.author.id === traceId ? App.author : JSON.parse(JSON.stringify(trace));
      App.author.solution = App.author.solution || ERM.emptyWork(traceId);
      return { trace: App.author, work: App.author.solution, author: true, ro: false };
    }
    if (mode === 'review') return { trace: App.reviewTrace || trace, work: App.review, ro: true, review: true, reviewMeta: App.reviewMeta };
    return { trace, work: Store.loadWork(traceId) || ERM.emptyWork(traceId), ro: false };
  }

  function stepPage(mode, traceId, stepId) {
    const ctx = getContext(mode, traceId);
    if (!ctx && /^x-/.test(traceId)) return location.replace('#/x/' + traceId.slice(2));
    if (!ctx) { toast(t('ui.traceNotFound')); return go(''); }
    const trace = ctx.trace;
    const stp = STEPS.find((s) => s.id === stepId) || STEPS[0];
    const base = mode === 'author' ? 'a' : mode === 'review' ? 'r' : 't';
    const link = (id) => mode === 'review' ? `r/${id}` : `${base}/${traceId}/${id}`;
    const hasSolution = !!(trace.solution && !trace.solutionWithheld);
    const exam = !!trace.exam && mode === 'student';
    // a class test opened from its link: solution and AI review are unlocked by the teacher, on request
    const cloudExam = exam && !!trace.examToken && !!(window.Cloud && Cloud.available);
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
    // signed in: the newest copy of the work wins, this browser's or the online one
    if (mode === 'student' && window.Cloud && Cloud.user) {
      const here = location.hash;
      Cloud.pullWork(traceId).then((remote) => {
        const local = Store.loadWork(traceId);
        if (remote && (!local || (remote.updated || '') > (local.updated || ''))) {
          Store.saveWorkCopy(remote);
          if (location.hash === here) { toast(t('cloud.workUpdated')); render(); }
        } else if (local && (!remote || (local.updated || '') > (remote.updated || ''))) Cloud.pushWork(local);
      });
    }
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
    if (exam) root.appendChild(h('div.exam-banner', UI.icon('exam'), trace.examToken ? t('exam.bannerCloud') : t('exam.banner')));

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
    let solBtn = stp.group && !stp.info && ctx.canSolve ? h('button.btn.green.keep', { onclick: () => { if (unlocked()) showSolution(ctx, stp); } }, UI.icon('bulb'), t('ui.solution')) : null;
    let aiBtn = stp.group && !stp.info && ctx.canReview ? h('button.btn.blue.keep', { onclick: () => { if (unlocked()) ctx.aiReview(stp.id); } }, UI.icon('ai'), t('ai.button')) : null;
    // class test: the two buttons ask the teacher to unlock; once unlocked they open the solution kept on the cloud
    let grants = { sol: {}, ai: {} }, asked = new Set();
    const tk = trace.examToken;
    const unlockedBy = (kind) => !!grants[kind][stp.id];
    const cloudAction = async (kind) => {
      if (!isDone()) return;
      if (!Cloud.user) { UI.confirm(t('cloud.needSignIn'), () => signIn()); return; }
      if (Cloud.needsProfile()) { profileDialog(); return; }
      if (!unlockedBy(kind)) {
        try { await Cloud.requestUnlock(tk, stp.id, kind); asked.add(stp.id + '_' + kind); refreshBar(); toast(t('cloud.requestSent')); } catch (e) { UI.alert(t('cloud.saveError', { message: e.message })); }
        return;
      }
      let sol;
      try { sol = await Cloud.getSolution(tk, stp.id); } catch (e) { UI.alert(t('cloud.solutionError', { message: e.message })); return; }
      if (!sol) { UI.alert(t('cloud.solutionError', { message: '—' })); return; }
      if (kind === 'sol') showSolution(ctx, stp, sol);
      else { flushSave(); toast(t('ai.generating')); ERReview.aiReviewPDF(Object.assign({}, ctx, { trace: Object.assign({}, trace, { solution: sol }) }), [stp.id]).catch((e) => { console.error(e); UI.alert(t('ai.error', { message: e.message })); }); }
    };
    if (cloudExam && stp.group && !stp.info) {
      solBtn = h('button.btn.green.keep', { onclick: () => cloudAction('sol') }, UI.icon('bulb'), h('span.lbl', t('ui.solution')));
      aiBtn = h('button.btn.blue.keep', { onclick: () => cloudAction('ai') }, UI.icon('ai'), h('span.lbl', t('ai.button')));
    }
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
      if (cloudExam && solBtn) {
        [[solBtn, 'sol', t('ui.solution'), t('cloud.askSolution')], [aiBtn, 'ai', t('ai.button'), t('cloud.askAi')]].forEach(([b, kind, open, ask]) => {
          const on = unlockedBy(kind), waiting = !on && asked.has(stp.id + '_' + kind);
          b.querySelector('.lbl').textContent = on ? open : waiting ? t('cloud.requested') : ask;
          b.disabled = !isDone() || waiting;
          b.classList.toggle('locked', !on);
          b.title = !isDone() ? t('cloud.needDoneFirst') : on ? t('cloud.unlockedTitle') : waiting ? t('cloud.requestedTitle') : t('cloud.askTitle');
        });
      } else {
        if (solBtn) { solBtn.disabled = !ok; solBtn.title = ok ? t('sol.openTitle') : t('sol.needDone'); }
        if (aiBtn) { aiBtn.disabled = !ok; aiBtn.title = ok ? t('ai.buttonTitle') : t('ai.needDone'); }
      }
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
    // class test: what the teacher unlocked and what was already asked, live
    if (cloudExam && Cloud.user && !Cloud.needsProfile()) Cloud.joinExam(tk);
    if (cloudExam && solBtn && Cloud.user) {
      pageOffs.push(Cloud.watchGrants(tk, (g) => { grants = g; refreshBar(); }));
      pageOffs.push(Cloud.watchMyRequests(tk, (list) => { asked = new Set(list.map((r) => r.step + '_' + r.kind)); refreshBar(); }));
    }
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
  function showSolution(ctx, stp, fromCloud) {
    const sol = JSON.parse(JSON.stringify(fromCloud || ctx.trace.solution));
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

  /* ---------------------------- class test from its link ---------------------------- */
  // #/x/<token>: the test is read from the cloud (open tests without signing in), kept in this browser and opened
  async function openExam(tk) {
    const box = h('div.card', { style: { maxWidth: '520px', margin: '60px auto' } }, t('cloud.openingExam'));
    root.append(topbar(), box);
    if (!window.Cloud || !Cloud.available) { box.textContent = t('cloud.unavailableExam'); return; }
    const ex = await Cloud.getExam(tk);
    if (route()[1] !== tk) return;
    if (!ex || ex.denied) {
      box.innerHTML = '';
      if (!Cloud.user) box.append(h('h3', t('cloud.examLoginTitle')), h('p', t('cloud.examLogin')), h('button.btn.primary', { onclick: () => signIn(() => render()) }, UI.icon('user'), t('cloud.signIn')));
      else box.append(h('h3', t('cloud.examNotFound')), h('p.small.muted', t('cloud.examNotFoundHelp')));
      return;
    }
    Store.cacheExam(ex.trace);
    if (Cloud.user && Cloud.needsProfile()) { profileDialog(() => render()); return; }
    if (Cloud.user) await Cloud.joinExam(tk);
    const w = Store.loadWork(ex.trace.id);
    location.replace('#/t/' + ex.trace.id + '/' + (w ? lastStep(w) : 'INTRO'));
  }
  const examLink = (tk) => location.origin + location.pathname + '#/x/' + tk;

  /* ---------------------------- teacher area ---------------------------- */
  // the teacher signs in with Google: the owner of the project and the accounts a teacher adds
  function teacherGate(page) {
    if (!window.Cloud || !Cloud.available) { page.append(h('div.card', { style: { maxWidth: '520px', margin: '40px auto' } }, h('h3', t('admin.login')), h('p', t('cloud.unavailableTeacher')))); return false; }
    if (!Cloud.user) {
      page.append(h('div.card', { style: { maxWidth: '520px', margin: '40px auto' } }, h('h3', t('admin.login')), h('p', t('cloud.teacherLogin')),
        h('button.btn.primary', { onclick: () => signIn(() => render()) }, UI.icon('user'), t('cloud.signIn'))));
      return false;
    }
    if (!Cloud.isTeacher) {
      page.append(h('div.card', { style: { maxWidth: '520px', margin: '40px auto' } }, h('h3', t('cloud.notTeacherTitle')), h('p', t('cloud.notTeacher', { email: Cloud.user.email }))));
      return false;
    }
    return true;
  }
  function adminPage() {
    root.appendChild(topbar([h('button.btn.small', { onclick: () => go('') }, t('admin.studentPage'))], t('home.teacherArea')));
    const page = h('div.admin');
    root.appendChild(page);
    if (!teacherGate(page)) return;
    const langName = (c) => (I18n.packs[c] && I18n.packs[c].name) || c;
    const traces = Store.allTraces().filter((x) => x.origin !== 'exam').sort((a, b) => byOrder(a, b) || (a.lang || '').localeCompare(b.lang || ''));
    const tb = h('tbody', traces.map((x) => {
      const hidden = x.published === false;
      const origin = x.origin === 'published' ? h('span.badge-s.builtin', t('admin.originPublished')) : h('span.badge-s.local', x.overrides ? t('admin.originModified') : t('admin.originCloud'));
      const solSteps = STEPS.filter((s) => s.group && !s.info && hasSolutionFor(x, s.id)).length;
      return h('tr',
        h('td', h('b', x.title), h('div.small.muted', x.source || '')),
        h('td.small', langName(x.lang || 'en')),
        h('td', origin, hidden ? h('span.badge-s', { style: { marginLeft: '4px' } }, t('admin.hidden')) : null),
        h('td.small', x.solutionWithheld ? t('admin.solutionWithheld') : t('admin.solutionSteps', { n: solSteps, total: STEPS.filter((s) => s.group && !s.info).length })),
        h('td', h('div.row',
          h('button.btn.small.primary', { disabled: !!x.solutionWithheld, onclick: () => examDialog(x), title: t('cloud.newExamTitle') }, UI.icon('exam'), t('cloud.newExam')),
          h('button.btn.small', { disabled: !!x.solutionWithheld, title: x.solutionWithheld ? t('admin.withheldNote') : '', onclick: () => { App.author = null; go(`a/${x.id}/C1`); } }, UI.icon('pencil'), t('ui.solution')),
          h('button.btn.small', { onclick: () => showLink(x), title: t('admin.linkTitle') }, UI.icon('link'), t('admin.link')),
          h('button.btn.small', { onclick: () => traceForm(x) }, t('admin.text')),
          h('button.btn.small', { onclick: () => download(`trace_${slug(x.title)}.json`, JSON.stringify(Object.assign({ type: 'entirelatrail-trace' }, strip(x)), null, 1)) }, UI.icon('download'), 'JSON'),
          hidden ? h('button.btn.small', { onclick: () => { const c = strip(x); c.published = true; Store.saveTrace(c); render(); } }, t('admin.show'))
            : h('button.btn.small', { onclick: () => { Store.hide(x); render(); } }, t('admin.hide')),
          x.origin === 'local' ? h('button.btn.small.danger', { onclick: () => UI.confirm(x.overrides ? t('admin.restoreQ') : t('admin.deleteQ', { title: x.title }), async () => { await Store.deleteTrace(x.id); render(); }) }, x.overrides ? t('admin.restore') : t('admin.delete')) : null)));
    }));
    // the class tests, live
    const exams = h('div', h('p.small.muted', t('cloud.loading')));
    pageOffs.push(Cloud.watchExams((list) => {
      exams.innerHTML = '';
      if (!list.length) { exams.append(h('p.small.muted', t('cloud.noExams'))); return; }
      list.sort((a, b) => (b.created || 0) - (a.created || 0));
      exams.append(h('table.grid', h('thead', h('tr', h('th', t('admin.colTrace')), h('th', t('cloud.colMode')), h('th', t('cloud.colCreated')), h('th', t('admin.colActions')))),
        h('tbody', list.map((e) => h('tr',
          h('td', h('b', e.title || '?'), h('div.small.muted', e.ownerEmail || '')),
          h('td.small', e.mode === 'open' ? t('cloud.modeOpen') : t('cloud.modeLogin')),
          h('td.small', e.created ? new Date(e.created).toLocaleString(I18n.lang) : ''),
          h('td', h('div.row',
            h('button.btn.small.primary', { onclick: () => go('admin/x/' + e.token) }, t('cloud.openExam')),
            h('button.btn.small', { onclick: () => copyLinkDialog(e.title, examLink(e.token)) }, UI.icon('link'), t('admin.link')))))))));
    }));
    const old = Store.oldLibrary();
    page.append(
      h('div.row', { style: { marginBottom: '14px' } }, h('h1', { style: { fontSize: '38px' } }, t('home.teacherArea')), h('span.spacer'), h('span.small.muted', Cloud.user.email)),
      old.length ? h('div.card', { style: { borderLeft: '5px solid var(--warn)' } }, h('h3', t('cloud.oldLibraryTitle')), h('p.small', t('cloud.oldLibrary', { n: old.length })),
        h('div.row', h('button.btn.primary', { onclick: async () => { old.forEach((x) => Store.saveTrace(x)); Store.clearOldLibrary(); toast(t('cloud.oldLibraryCopied', { n: old.length })); render(); } }, t('cloud.oldLibraryCopy')),
          h('button.btn.small.ghost', { onclick: () => UI.confirm(t('cloud.oldLibraryForgetQ'), () => { Store.clearOldLibrary(); render(); }) }, t('cloud.oldLibraryForget')))) : null,
      h('div.card', h('div.row', h('h3', t('cloud.examsTitle'))), h('p.small', t('cloud.examsHelp')), exams),
      h('div.card', h('div.row', h('h3', t('admin.traces')), h('span.spacer'),
        h('button.btn.primary', { onclick: () => traceForm(null) }, '+ ' + t('admin.newTrace')),
        h('button.btn', { onclick: importTrace }, UI.icon('upload'), t('admin.importTrace'))),
        h('p.small.muted', t('cloud.tracesHelp')),
        h('table.grid', h('thead', h('tr', h('th', t('admin.colTrace')), h('th', t('admin.colLanguage')), h('th', t('admin.colOrigin')), h('th', t('admin.colSolution')), h('th', t('admin.colActions')))), tb)),
      h('div.card', h('h3', t('users.title')), h('p.small', Cloud.isAdmin ? t('users.helpAdmin') : t('users.helpTeacher')),
        h('button.btn.primary', { onclick: () => go('admin/users') }, UI.icon('user'), t('users.open'))),
      h('div.card', h('h3', t('admin.publishTitle')), h('p', { html: t('admin.publishHelp') }),
        h('button.btn.blue', { onclick: () => download('traces.js', Store.exportLibraryJS(), 'text/javascript') }, UI.icon('download'), t('admin.downloadTraces'))),
      h('div.card', h('h3', t('admin.reviewTitle')), h('p', t('admin.reviewHelp')),
        h('button.btn', { onclick: openReview }, UI.icon('upload'), t('admin.openWork'))));
  }
  // a new class test from a trace: open to everyone with the link, or only to who signs in
  function examDialog(x) {
    let mode = 'open';
    const radios = h('div.radios', [['open', t('cloud.modeOpen'), t('cloud.modeOpenHelp')], ['login', t('cloud.modeLogin'), t('cloud.modeLoginHelp')]].map(([v, l, help]) =>
      h('label', { style: { display: 'block', margin: '6px 0' } }, h('input', { type: 'radio', name: 'exmode', checked: v === mode, onchange: () => { mode = v; } }), ' ', h('b', l), h('div.small.muted', { style: { marginLeft: '22px' } }, help))));
    const hide = h('input', { type: 'checkbox' });
    // a trace on the students' page has its solution public: the unlocks of the test would protect nothing
    const open = x.origin === 'published' || x.published !== false;
    const md = modal([UI.icon('exam'), t('cloud.newExam') + ' – ' + x.title], h('div',
      open ? h('div.warnbox', { style: { marginBottom: '8px' } }, '⚠ ', x.origin === 'published' || x.overrides ? t('cloud.examPublicSite') : t('cloud.examPublicCloud')) : null,
      h('p.small', t('cloud.newExamHelp')), radios,
      h('label.row', { style: { marginTop: '8px' } }, hide, t('admin.examHideSlides'))), {
      narrow: true,
      actions: [h('button.btn.primary', { onclick: async (e) => {
        e.currentTarget.disabled = true;
        try { const tk = await Cloud.createExam(x, { mode, hideSlides: hide.checked }); md.close(); copyLinkDialog(x.title, examLink(tk), t('cloud.examCreated')); } catch (err) { e.currentTarget.disabled = false; UI.alert(t('cloud.saveError', { message: err.message })); }
      } }, t('cloud.createExam'))]
    });
  }
  function copyLinkDialog(title, url, note) {
    const inp = h('input', { value: url, readonly: true, style: { width: '100%' }, onclick: (e) => e.target.select() });
    UI.modal([UI.icon('link'), t('admin.link') + ' – ' + title], h('div', note ? h('p', note) : null, h('p.small', t('cloud.examLinkHelp')), inp), {
      narrow: true,
      actions: [h('button.btn.primary', { onclick: () => { try { navigator.clipboard.writeText(url).then(() => toast(t('admin.linkCopied')), () => inp.select()); } catch (e) { inp.select(); } } }, t('admin.copy'))]
    });
    setTimeout(() => inp.select(), 50);
  }
  /* ---------------------------- users and roles ---------------------------- */
  // who signs in is a student; a teacher can make others teachers; only the administrator can take the role away
  function usersPage() {
    root.appendChild(topbar([h('button.btn.small', { onclick: () => go('admin') }, '← ' + t('home.teacherArea'))], t('users.title')));
    const page = h('div.admin');
    root.appendChild(page);
    if (!teacherGate(page)) return;
    let users = null;
    const f = { q: '', cls: '', role: '' };
    const roleName = { student: t('users.student'), teacher: t('cloud.teacher'), admin: t('users.admin') };
    const nameOf = (u) => (u.name || u.surname ? `${u.surname || ''} ${u.name || ''}`.trim() : u.displayName || '');
    const count = h('span.small.muted'), body = h('tbody');
    const clsSel = h('select', { 'aria-label': t('cloud.class'), onchange: (e) => { f.cls = e.target.value; draw(); } });
    const roleSel = h('select', { 'aria-label': t('users.role'), onchange: (e) => { f.role = e.target.value; draw(); } }, h('option', { value: '' }, t('users.allRoles')), Object.keys(roleName).map((r) => h('option', { value: r }, roleName[r])));
    const act = async (p, done) => { try { await p; toast(done); } catch (e) { UI.alert(t('cloud.saveError', { message: e.message })); } };
    const action = (u) => {
      if (u.role === 'student') return h('button.btn.small.primary', { onclick: () => UI.confirm(t('cloud.addTeacherQ', { email: u.email }), () => act(Cloud.addTeacher(u), t('cloud.teacherAdded'))) }, t('cloud.addTeacher'));
      if (u.role === 'teacher' && Cloud.isAdmin) return h('button.btn.small.danger', { onclick: () => UI.confirm(t('users.demoteQ', { email: u.email }), () => act(Cloud.removeTeacher(u.uid), t('users.demoted'))) }, t('users.demote'));
      return null;
    };
    function draw() {
      if (!users) return;
      const classes = [...new Map(users.filter((u) => u.clsKey).map((u) => [u.clsKey, u.cls])).entries()].sort();
      clsSel.innerHTML = '';
      clsSel.append(h('option', { value: '' }, t('users.allClasses')), ...classes.map(([k, l]) => h('option', { value: k, selected: k === f.cls }, l)));
      const q = f.q.trim().toLowerCase();
      const order = { admin: 0, teacher: 1, student: 2 };
      const list = users.filter((u) => (!f.cls || u.clsKey === f.cls) && (!f.role || u.role === f.role) && (!q || `${nameOf(u)} ${u.email || ''}`.toLowerCase().includes(q)))
        .sort((a, b) => order[a.role] - order[b.role] || (a.cls || '').localeCompare(b.cls || '') || nameOf(a).localeCompare(nameOf(b)));
      count.textContent = t('users.count', { n: list.length, total: users.length });
      body.innerHTML = '';
      list.forEach((u) => body.append(h('tr', { 'data-uid': u.uid },
        h('td', h('b', nameOf(u) || '—'), u.uid === Cloud.user.uid ? h('span.small.muted', ` (${t('cloud.you')})`) : null),
        h('td.small', u.email || ''), h('td.small', u.cls || '—'),
        h('td', h('span.badge-s' + (u.role === 'student' ? '' : '.teacher'), { style: { marginLeft: 0 } }, roleName[u.role]), u.role === 'teacher' && u.addedBy ? h('div.small.muted', t('users.addedBy', { email: u.addedBy })) : null),
        h('td.small.muted', u.lastSeen ? new Date(u.lastSeen).toLocaleString(I18n.lang) : ''),
        h('td', action(u)))));
      if (!list.length) body.append(h('tr', h('td', { colspan: 6 }, h('span.small.muted', t('users.none')))));
    }
    page.append(h('div.card', h('h3', t('users.title')), h('p.small', Cloud.isAdmin ? t('users.helpAdmin') : t('users.helpTeacher')),
      h('div.row', { style: { gap: '8px', flexWrap: 'wrap', margin: '8px 0' } },
        h('input', { type: 'search', placeholder: t('users.search'), style: { minWidth: '240px' }, oninput: (e) => { f.q = e.target.value; draw(); } }), clsSel, roleSel, h('span.spacer'), count),
      h('div.scroll', h('table.grid', h('thead', h('tr', h('th', t('cloud.name')), h('th', 'Email'), h('th', t('cloud.class')), h('th', t('users.role')), h('th', t('users.lastSeen')), h('th', t('admin.colActions')))), body))));
    pageOffs.push(Cloud.watchUsers((l) => { users = l; draw(); }));
  }

  /* ---------------------------- one class test: students, requests, unlocks ---------------------------- */
  const UNLOCK_STEPS = () => STEPS.filter((s) => s.group && !s.info);
  function examPanel(tk) {
    root.appendChild(topbar([h('button.btn.small', { onclick: () => go('admin') }, '← ' + t('home.teacherArea'))], t('cloud.examTitle')));
    const page = h('div.admin');
    root.appendChild(page);
    if (!teacherGate(page)) return;
    const head = h('div'), reqBox = h('div'), clsBox = h('div'), stuBox = h('div');
    let exam = null, students = [], requests = [], grants = { students: {}, classes: {} };
    page.append(head,
      h('div.card', h('h3', t('cloud.requestsTitle')), reqBox),
      h('div.card', h('h3', t('cloud.classUnlockTitle')), h('p.small.muted', t('cloud.classUnlockHelp')), clsBox),
      h('div.card', h('h3', t('cloud.studentsTitle')), h('p.small.muted', t('cloud.studentsHelp')), stuBox));
    const stepLabel = (id) => { const s = STEPS.find((x) => x.id === id); return s ? `${s.num} · ${s.short}` : id; };
    const kindLabel = (k) => (k === 'ai' ? t('ai.button') : t('ui.solution'));
    // the step chips of one student or one class: click to unlock or lock again
    const chips = (g, onToggle) => h('div.unlockgrid', ['sol', 'ai'].map((kind) => h('div.row', { style: { gap: '4px', flexWrap: 'wrap', margin: '3px 0' } },
      h('span.small', { style: { width: '120px' } }, kindLabel(kind)),
      UNLOCK_STEPS().map((s) => { const on = !!((g || {})[kind] || {})[s.id]; return h('button.kchip.pk.small' + (on ? '.chosen' : ''), { type: 'button', title: s.title, onclick: () => onToggle(kind, s.id, !on) }, s.num); }))));
    const drawHead = () => {
      head.innerHTML = '';
      if (!exam) { head.append(h('div.card', t('cloud.examNotFound'))); return; }
      const url = examLink(tk);
      head.append(h('div.card',
        h('div.row', h('h1', { style: { fontSize: '32px', margin: 0 } }, exam.title || '?'), h('span.spacer'),
          h('button.btn.small.danger', { onclick: () => UI.confirm(t('cloud.deleteExamQ'), async () => { await Cloud.deleteExam(tk); go('admin'); }) }, t('cloud.deleteExam'))),
        h('div.row', { style: { marginTop: '8px' } }, h('input', { value: url, readonly: true, style: { flex: 1 }, onclick: (e) => e.target.select() }),
          h('button.btn.small.primary', { onclick: () => navigator.clipboard.writeText(url).then(() => toast(t('admin.linkCopied'))) }, t('admin.copy'))),
        h('div.row', { style: { marginTop: '8px', gap: '14px', flexWrap: 'wrap' } },
          h('label.row', t('cloud.colMode') + ':', h('select', { onchange: (e) => Cloud.updateExam(tk, { mode: e.target.value }) },
            h('option', { value: 'open', selected: exam.mode === 'open' }, t('cloud.modeOpen')), h('option', { value: 'login', selected: exam.mode === 'login' }, t('cloud.modeLogin')))),
          h('label.row', h('input', { type: 'checkbox', checked: !!exam.hideSlides, onchange: (e) => Cloud.updateExam(tk, { hideSlides: e.target.checked }) }), t('admin.examHideSlides')),
          Store.getTrace(exam.sourceId) ? h('button.btn.small', { title: t('cloud.refreshExamTitle'), onclick: () => UI.confirm(t('cloud.refreshExamQ'), async () => { await Cloud.refreshExam(tk, Store.getTrace(exam.sourceId)); toast(t('cloud.examRefreshed')); }) }, t('cloud.refreshExam')) : null)));
    };
    const drawRequests = () => {
      reqBox.innerHTML = '';
      if (!requests.length) { reqBox.append(h('p.small.muted', t('cloud.noRequests'))); return; }
      reqBox.append(h('table.grid', h('tbody', requests.map((r) => h('tr',
        h('td', h('b', `${r.surname} ${r.name}`), h('div.small.muted', r.cls)),
        h('td.small', stepLabel(r.step)), h('td.small', kindLabel(r.kind)),
        h('td.small.muted', new Date(r.at).toLocaleTimeString(I18n.lang)),
        h('td', h('div.row',
          h('button.btn.small.primary', { onclick: () => Cloud.grant(tk, r.uid, r.step, r.kind, true) }, t('cloud.grant')),
          r.clsKey ? h('button.btn.small', { title: t('cloud.grantClassTitle'), onclick: () => Cloud.grantClass(tk, r.clsKey, r.step, r.kind, true, requests) }, t('cloud.grantClass', { cls: r.cls })) : null,
          h('button.btn.small.ghost', { onclick: () => Cloud.denyRequest(tk, r.id) }, t('cloud.deny')))))))));
    };
    const drawClasses = () => {
      clsBox.innerHTML = '';
      const classes = [...new Map(students.filter((x) => x.clsKey).map((x) => [x.clsKey, x.cls])).entries()].sort();
      if (!classes.length) { clsBox.append(h('p.small.muted', t('cloud.noStudents'))); return; }
      classes.forEach(([key, label]) => clsBox.append(h('div.clsrow', h('b', label), chips(grants.classes[key], (kind, step, on) => Cloud.grantClass(tk, key, step, kind, on, requests)))));
    };
    const drawStudents = () => {
      stuBox.innerHTML = '';
      if (!students.length) { stuBox.append(h('p.small.muted', t('cloud.noStudents'))); return; }
      const n = UNLOCK_STEPS().length;
      stuBox.append(h('table.grid', h('thead', h('tr', h('th', t('cloud.student')), h('th', t('cloud.class')), h('th', t('cloud.progress')), h('th', t('cloud.lastSaved')), h('th', t('admin.colActions')))),
        h('tbody', students.slice().sort((a, b) => (a.cls || '').localeCompare(b.cls || '') || (a.surname || '').localeCompare(b.surname || '')).map((x) => h('tr',
          h('td', h('b', `${x.surname || ''} ${x.name || ''}`), h('div.small.muted', x.email || '')),
          h('td.small', x.cls || ''),
          h('td.small', x.json ? `${x.done || 0}/${n}` : t('cloud.notStarted')),
          h('td.small.muted', x.updated ? new Date(x.updated).toLocaleString(I18n.lang) : ''),
          h('td', h('div.row',
            h('button.btn.small', { disabled: !x.json, onclick: () => openCloudReview(exam, x) }, UI.icon('eye'), t('cloud.openWork')),
            h('button.btn.small', { onclick: () => studentUnlocks(x) }, t('cloud.unlocks')))))))));
    };
    const studentUnlocks = (x) => {
      const body = h('div');
      const draw = () => { body.innerHTML = ''; body.append(chips(grants.students[x.uid], async (kind, step, on) => { await Cloud.grant(tk, x.uid, step, kind, on); })); };
      const off = Cloud.watchAllGrants(tk, (g) => { grants = g; draw(); drawClasses(); });
      draw();
      const md = modal([UI.icon('exam'), t('cloud.unlocks') + ' – ' + `${x.surname} ${x.name}`], h('div', h('p.small.muted', t('cloud.studentUnlockHelp')), body), { narrow: true, onClose: off });
      return md;
    };
    pageOffs.push(Cloud.watchExam(tk, (e) => { exam = e; drawHead(); }));
    pageOffs.push(Cloud.watchRequests(tk, (l) => { requests = l; drawRequests(); }));
    pageOffs.push(Cloud.watchStudents(tk, (l) => { students = l; drawStudents(); drawClasses(); }));
    pageOffs.push(Cloud.watchAllGrants(tk, (g) => { grants = g; drawClasses(); }));
  }
  // the work of a student signed in, opened as a work file: read-only, with the full solution of the test
  async function openCloudReview(exam, x) {
    let work, sol;
    try { [work, sol] = await Promise.all([Cloud.studentWork(exam.token, x.uid), Cloud.getSolution(exam.token, 'L7')]); } catch (e) { UI.alert(e.message); return; }
    if (!work) { toast(t('cloud.notStarted')); return; }
    App.review = work;
    App.reviewMeta = { name: `${x.name} ${x.surname}`, className: x.cls };
    App.reviewTrace = Object.assign({}, exam.trace, { solution: sol, exam: false });
    go('r/C1');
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
    App.review = d.work; App.reviewMeta = d.student || {}; App.reviewTrace = null;
    go('r/C1');
  }

  window.ERApp = App;
})();
