/* Page behaviour: language, services, team, hours, open status, restrained motion. */
(function () {
  'use strict';
  var C = window.FISIO_CONFIG, D = window.FISIO_DATA, I = window.FISIO_I18N;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var App = window.FisioApp = {
    lang: 'sq',
    listeners: [],
    t: function (k, vars) {
      var s = (I[App.lang] && I[App.lang][k] != null) ? I[App.lang][k] : (I.sq[k] != null ? I.sq[k] : k);
      if (vars) Object.keys(vars).forEach(function (v) { s = s.replace('{' + v + '}', vars[v]); });
      return s;
    },
    pick: function (o) { return o[App.lang] || o.sq; },
    money: function (n) { return n ? n.toLocaleString('en-US') + ' L' : App.t('svc.free'); },
    onLang: function (fn) { App.listeners.push(fn); },
    // Tirana wall clock, independent of the visitor's time zone.
    now: function () {
      var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
      var p = {}; f.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      return { iso: p.year + '-' + p.month + '-' + p.day, day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), min: (+p.hour % 24) * 60 + (+p.minute) };
    },
    prefill: function () {}
  };

  try { var saved = localStorage.getItem('fisio-lang'); if (saved === 'sq' || saved === 'en') App.lang = saved; } catch (e) {}

  var openSvc = 'physio';

  /* ---- renderers ---- */
  function renderServices() {
    var ul = $('#svcList'); ul.innerHTML = '';
    D.services.forEach(function (s) {
      var li = document.createElement('li');
      li.className = 'svc' + (openSvc === s.id ? ' open' : '');
      li.innerHTML =
        '<button type="button" class="svc-row" aria-expanded="' + (openSvc === s.id) + '" aria-controls="sp-' + s.id + '">' +
          '<span class="nm">' + App.pick(s.name) + (s.top ? '<small>' + App.t('svc.top') + '</small>' : '') + '</span>' +
          '<span class="du"><i style="--m:' + s.min + '"></i>' + s.min + ' ' + App.t('min') + '</span>' +
          '<span class="pr">' + App.money(s.price) + '</span>' +
          '<span class="tg" aria-hidden="true"></span>' +
        '</button>' +
        '<div class="svc-panel" id="sp-' + s.id + '"><div><div class="in"><p>' + App.pick(s.desc) + '</p>' +
        '<a class="btn btn-sm" href="#booking" data-book-service="' + s.id + '">' + App.t('svc.book') + '</a></div></div></div>';
      ul.appendChild(li);
    });
  }
  var teamIdx = 0;
  function renderTeam() {
    var box = $('#teamTabs'); box.innerHTML = '';
    D.team.forEach(function (n, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.id = 'tt-' + i; b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', i === teamIdx); b.setAttribute('aria-controls', 'teamCard'); b.tabIndex = i === teamIdx ? 0 : -1;
      b.innerHTML = '<span class="nm"></span><i class="ar" aria-hidden="true"></i>';
      $('.nm', b).textContent = n;
      box.appendChild(b);
    });
    showTeam(false);
  }
  function showTeam(animate) {
    var n = D.team[teamIdx], ig = (D.teamIg || {})[n], first = n.split(' ')[0], card = $('#teamCard');
    card.setAttribute('aria-labelledby', 'tt-' + teamIdx);
    card.innerHTML = '<div class="in"><span class="mono" aria-hidden="true"></span><h3 class="h3"></h3><div class="acts"><a class="btn" href="#booking"></a><a class="link ig" target="_blank" rel="noopener"></a></div></div>';
    $('.mono', card).textContent = n.split(' ').map(function (w) { return w.charAt(0); }).join('');
    $('.h3', card).textContent = n;
    var a = $('.btn', card); a.textContent = App.t('tm.book') + ' ' + first; a.setAttribute('data-book-therapist', n);
    var l = $('.ig', card);
    if (ig) { l.href = 'https://www.instagram.com/' + ig + '/'; l.textContent = App.t('tm.ig') + ' @' + ig; } else { l.hidden = true; }
    if (animate && window.gsap && !reduce) gsap.fromTo($('.in', card).children, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.07, ease: 'power2.out', clearProps: 'all' });
  }
  function pickTeam(i, focus) {
    teamIdx = (i + D.team.length) % D.team.length;
    $$('#teamTabs [role=tab]').forEach(function (b, k) { b.setAttribute('aria-selected', k === teamIdx); b.tabIndex = k === teamIdx ? 0 : -1; if (focus && k === teamIdx) b.focus(); });
    showTeam(true);
  }
  $('#teamTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[role=tab]'); if (b) pickTeam(+b.id.replace('tt-', ''));
  });
  $('#teamTabs').addEventListener('keydown', function (e) {
    var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); pickTeam(teamIdx + d, true); }
  });
  function fmt(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function renderHours() {
    var rows = [[[1, 2, 3, 4, 5], 'd.mf'], [[6], 'd.sa'], [[0], 'd.su']], today = App.now().day, h = '';
    rows.forEach(function (r) {
      var span = D.hours[r[0][0]];
      h += '<tr class="' + (r[0].indexOf(today) > -1 ? 'today' : '') + '"><td>' + App.t(r[1]) + '</td><td>' + (span ? fmt(span[0]) + '–' + fmt(span[1]) : App.t('d.closed')) + '</td></tr>';
    });
    $('#hoursTable').innerHTML = h;
  }
  function renderContact() {
    $('#mapsLink').href = C.mapsUrl; $('#igLink').href = C.instagram; $('#igGalleryLink').href = C.instagram; $('#ttLink').href = C.tiktok; $('#easybookLink').href = C.easybook;
    var p = $('#phoneLine');
    if (C.phone) { p.innerHTML = ''; var a = document.createElement('a'); a.href = 'tel:' + C.phone.replace(/\s/g, ''); a.textContent = C.phone; p.appendChild(a); }
    else { p.innerHTML = '<span class="todo-inline">' + App.t('ct.phoneTodo') + '</span>'; }
  }
  function updateOpen() {
    var n = App.now(), h = D.hours[n.day], on = !!h && n.min >= h[0] && n.min < h[1];
    $('#openState').classList.toggle('on', on);
    $('#openTxt').textContent = App.t(on ? 'open.on' : 'open.off');
  }

  function applyLang() {
    document.documentElement.lang = App.lang;
    $$('[data-i18n]').forEach(function (el) { el.textContent = App.t(el.getAttribute('data-i18n')); });
    $$('.media').forEach(function (f) { f.setAttribute('data-ph', f.getAttribute('data-ph-' + App.lang) || ''); });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.lang === App.lang); });
    renderServices(); renderTeam(); renderHours(); renderContact(); updateOpen();
    App.listeners.forEach(function (fn) { fn(); });
  }
  App.applyLang = applyLang;

  /* ---- events ---- */
  $$('.lang button').forEach(function (b) {
    b.addEventListener('click', function () {
      App.lang = b.dataset.lang;
      try { localStorage.setItem('fisio-lang', App.lang); } catch (e) {}
      applyLang();
    });
  });

  document.addEventListener('click', function (e) {
    var row = e.target.closest('.svc-row');
    if (row) {
      var li = row.parentNode, id = row.getAttribute('aria-controls').replace('sp-', '');
      var willOpen = !li.classList.contains('open');
      $$('.svc').forEach(function (x) { x.classList.remove('open'); $('.svc-row', x).setAttribute('aria-expanded', 'false'); });
      if (willOpen) { li.classList.add('open'); row.setAttribute('aria-expanded', 'true'); }
      openSvc = willOpen ? id : '';
      return;
    }
    var b = e.target.closest('[data-book-service],[data-book-therapist]');
    if (b) App.prefill({ service: b.getAttribute('data-book-service') || '', therapist: b.getAttribute('data-book-therapist') || '' });
  });

  var header = $('#header');
  function onScroll() { header.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Photos are optional. A figure without a working image shows a labelled placeholder.
  $$('.media img').forEach(function (img) {
    var fig = img.closest('.media');
    function miss() { fig.classList.add('missing'); }
    if (img.complete && img.naturalWidth === 0) miss();
    img.addEventListener('error', miss);
    img.addEventListener('load', function () { fig.classList.remove('missing'); });
  });

  $('#easybookLink').href = C.easybook;
  applyLang();
  setInterval(updateOpen, 60000);

  /* ---- spine figure: a side view of the spine inside a goniometer dial ---- */
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(n);
    return n;
  }
  function buildSpine() {
    var svg = $('#spineSvg'); if (!svg) return;
    var cx = 236, cy = 320, R = 290;
    // goniometer dial: ticks every 5 degrees, longer every 30, on the left half only
    var dial = el('g', { 'class': 'dial' }, svg);
    for (var d = -90; d <= 90; d += 5) {
      var a = d * Math.PI / 180, long = d % 30 === 0, r2 = R - (long ? 24 : 12);
      el('line', { x1: (cx - Math.sin(a) * R).toFixed(1), y1: (cy - Math.cos(a) * R).toFixed(1), x2: (cx - Math.sin(a) * r2).toFixed(1), y2: (cy - Math.cos(a) * r2).toFixed(1), 'class': long ? 'tk l' : 'tk' }, dial);
    }
    var needle = el('g', { 'class': 'needle' }, dial);
    el('line', { x1: cx, y1: cy, x2: cx, y2: cy - R + 34, 'class': 'needle-ln' }, needle);
    el('circle', { cx: cx, cy: cy, r: 6, 'class': 'needle-hub' }, needle);
    el('path', { d: 'M ' + cx + ' ' + (cy - R) + ' A ' + R + ' ' + R + ' 0 0 0 ' + cx + ' ' + (cy + R), 'class': 'arc' }, dial);

    // vertebrae: 7 cervical, 12 thoracic, 5 lumbar, then the sacrum
    var groups = [
      { id: 'neck',  n: 7,  w: 28, h: 12, gap: 3,   pr: 12 },
      { id: 'upper', n: 12, w: 36, h: 16, gap: 3.5, pr: 17 },
      { id: 'lower', n: 5,  w: 48, h: 22, gap: 5,   pr: 20 }
    ];
    var top0 = 70, total = 0, A = 17, W = 2 * Math.PI * 1.33, PH = -1.77;
    groups.forEach(function (g) { total += g.n * (g.h + g.gap); });
    function X(y) { return cx - 22 + A * Math.sin(W * (y - top0) / total + PH); }
    function ROT(y) { return Math.atan(A * W / total * Math.cos(W * (y - top0) / total + PH)) * 180 / Math.PI; }

    var y = top0, spine = el('g', { 'class': 'spine' }, svg), marks = {};
    groups.forEach(function (g) {
      var top = y;
      for (var k = 0; k < g.n; k++) {
        var mid = y + g.h / 2;
        var v = el('g', { 'class': 'vert ' + g.id, transform: 'translate(' + X(mid).toFixed(1) + ' ' + mid.toFixed(1) + ') rotate(' + ROT(mid).toFixed(1) + ')' }, spine);
        el('path', { d: 'M ' + (g.w / 2 - 3) + ' ' + (-g.h * 0.28) + ' L ' + (g.w / 2 + g.pr) + ' ' + (g.h * 0.12) + ' L ' + (g.w / 2 + g.pr - 2) + ' ' + (g.h * 0.5) + ' L ' + (g.w / 2 - 3) + ' ' + (g.h * 0.2) + ' Z', 'class': 'proc' }, v);
        el('rect', { x: -g.w / 2, y: -g.h / 2, width: g.w, height: g.h, rx: g.h * 0.4, 'class': 'body' }, v);
        y += g.h + g.gap;
      }
      var m = (top + y - g.gap) / 2;
      marks[g.id] = { y: m, x: X(m) - groups[0].w / 2 - 8 };
    });
    var sx = X(y + 30), sy = y + 2;
    var sac = el('g', { 'class': 'vert pelvis' }, spine);
    el('path', { d: 'M ' + (sx - 26) + ' ' + sy + ' L ' + (sx + 24) + ' ' + sy + ' Q ' + (sx + 30) + ' ' + (sy + 52) + ' ' + (sx + 10) + ' ' + (sy + 88) + ' Q ' + (sx - 12) + ' ' + (sy + 50) + ' ' + (sx - 26) + ' ' + sy + ' Z', 'class': 'body' }, sac);
    marks.pelvis = { y: sy + 40, x: sx - 40 };

    // region labels on the left, each with a leader line to the spine
    var lab = el('g', { 'class': 'labels' }, svg);
    [['neck', 'sp.neck'], ['upper', 'sp.upper'], ['lower', 'sp.lower'], ['pelvis', 'sp.pelvis']].forEach(function (l) {
      var m = marks[l[0]], g = el('g', { 'class': 'lab ' + l[0] }, lab);
      el('line', { x1: 150, y1: m.y, x2: m.x, y2: m.y, 'class': 'lead-ln' }, g);
      el('circle', { cx: m.x, cy: m.y, r: 3.5, 'class': 'lead-dot' }, g);
      var tx = el('text', { x: 142, y: m.y + 5, 'text-anchor': 'end', 'data-i18n': l[1] }, g);
      tx.textContent = App.t(l[1]);
    });
  }
  buildSpine();
})();
