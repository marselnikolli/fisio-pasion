/* Four-step booking form. Posts JSON to FISIO_CONFIG.apiUrl (see server.js). */
(function () {
  'use strict';
  var App = window.FisioApp, C = window.FISIO_CONFIG, D = window.FISIO_DATA, L = window.FISIO_LISTS;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var form = $('#bookingForm'), t = App.t;
  var TOTAL = 4, step = 1, lastPayload = null;

  function svcById(id) { return D.services.filter(function (s) { return s.id === id; })[0]; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---- read the form ---- */
  function val(name) { var el = form.elements[name]; return el && el.value != null ? el.value : ''; }
  function checked(name) { return $$('input[name="' + name + '"]:checked', form).map(function (x) { return x.value; }); }
  function one(name) { return checked(name)[0] || ''; }
  function collect() {
    return {
      service: one('service'), therapist: val('therapist'), date: val('date'), time: one('time'),
      flag: checked('flag'), area: checked('area'), since: val('since'), severity: +val('severity'),
      describe: val('describe').trim(), imaging: one('imaging'), prev: one('prev'), cond: checked('cond'), goal: val('goal').trim(),
      fullName: val('fullName').trim(), phone: val('phone').trim(), email: val('email').trim(),
      via: one('via'), returning: one('returning'), consent: form.elements.consent.checked, website: val('website')
    };
  }

  /* ---- builders ---- */
  function label(list, id) { var f = list.filter(function (x) { return x.id === id; })[0]; return f ? f[App.lang] : id; }
  function radios(boxId, name, list, value) {
    var box = $('#' + boxId); box.innerHTML = '';
    list.forEach(function (o) {
      var l = document.createElement('label'); l.className = 'check';
      l.innerHTML = '<input type="radio" name="' + name + '" value="' + o.id + '"' + (value === o.id ? ' checked' : '') + '><span>' + esc(o[App.lang]) + '</span>';
      box.appendChild(l);
    });
  }
  function checks(boxId, name, list, values) {
    var box = $('#' + boxId); box.innerHTML = '';
    list.forEach(function (o) {
      var l = document.createElement('label'); l.className = 'check';
      l.innerHTML = '<input type="checkbox" name="' + name + '" value="' + o.id + '"' + (values.indexOf(o.id) > -1 ? ' checked' : '') + '><span>' + esc(o[App.lang]) + '</span>';
      box.appendChild(l);
    });
  }
  function buildServices(value) {
    var box = $('#svcOpts'); box.innerHTML = '';
    D.services.forEach(function (s) {
      var l = document.createElement('label'); l.className = 'opt-row';
      l.innerHTML = '<input type="radio" name="service" value="' + s.id + '"' + (value === s.id ? ' checked' : '') + '><span class="dot"></span>' +
        '<span class="t">' + esc(App.pick(s.name)) + '<small>' + s.min + ' ' + t('min') + '</small></span><span class="p">' + App.money(s.price) + '</span>';
      box.appendChild(l);
    });
  }
  function buildTherapists(value) {
    var sel = $('#therapist'); sel.innerHTML = '<option value="">' + t('sum.none') + '</option>';
    D.team.forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; sel.appendChild(o); });
    sel.value = value || '';
  }
  function buildSince(value) {
    var sel = $('#since'); sel.innerHTML = '';
    L.since.forEach(function (o) { var op = document.createElement('option'); op.value = o.id; op.textContent = o[App.lang]; sel.appendChild(op); });
    sel.value = value || '';
  }
  function buildAll() {
    var s = collect();
    buildServices(s.service); buildTherapists(s.therapist); buildSince(s.since);
    checks('flagChecks', 'flag', L.flags, s.flag); checks('areaChecks', 'area', L.areas, s.area); checks('condChecks', 'cond', L.conds, s.cond);
    radios('imgRadios', 'imaging', L.yesno, s.imaging); radios('prevRadios', 'prev', L.yesno, s.prev);
    radios('viaRadios', 'via', L.via, s.via || 'whatsapp'); radios('newRadios', 'returning', L.first, s.returning || 'new');
    buildSlots(s.time); updateFlags(); updateSummary(); updateChrome();
  }

  /* ---- date and slots ---- */
  function parseDate(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function addDays(iso, n) { var d = parseDate(iso); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function slotsFor(iso, svc) {
    if (!iso) return { state: 'pick', list: [] };
    var d = parseDate(iso), hours = D.hours[d.getDay()];
    if (!hours) return { state: 'closed', list: [] };
    var dur = svc ? svc.min : 30, n = App.now(), out = [];
    for (var m = hours[0]; m + dur <= hours[1]; m += D.slotStep) {
      if (iso === n.iso && m < n.min + 60) continue;
      out.push(m);
    }
    return { state: out.length ? 'ok' : 'none', list: out };
  }
  function hhmm(m) { return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function buildSlots(selected) {
    var box = $('#slots'), s = collect(), r = slotsFor(s.date, svcById(s.service));
    box.innerHTML = '';
    if (r.state !== 'ok') { box.innerHTML = '<p class="slots-msg">' + t(r.state === 'pick' ? 's2.pickDate' : r.state === 'closed' ? 's2.closed' : 's2.none') + '</p>'; return; }
    r.list.forEach(function (m) {
      var l = document.createElement('label'); l.className = 'slot';
      l.innerHTML = '<input type="radio" name="time" value="' + hhmm(m) + '"' + (selected === hhmm(m) ? ' checked' : '') + '><span>' + hhmm(m) + '</span>';
      box.appendChild(l);
    });
  }
  function setDateBounds() {
    var n = App.now(), d = $('#date'); d.min = n.iso; d.max = addDays(n.iso, 90); $('#dateHint').textContent = t('s2.hintOpen');
  }

  /* ---- summary text ---- */
  function whenText(s) {
    if (!s.date) return '';
    var d = parseDate(s.date), txt;
    if (App.lang === 'sq') { // written out so it never depends on the browser having Albanian locale data
      var wd = ['e diel', 'e hënë', 'e martë', 'e mërkurë', 'e enjte', 'e premte', 'e shtunë'];
      var mo = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];
      txt = wd[d.getDay()].charAt(0).toUpperCase() + wd[d.getDay()].slice(1) + ', ' + d.getDate() + ' ' + mo[d.getMonth()];
    } else txt = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    return txt + (s.time ? ', ' + s.time : '');
  }
  function rows(s, full) {
    var svc = svcById(s.service), r = [];
    r.push([t('sum.service'), svc ? App.pick(svc.name) + ' (' + svc.min + ' ' + t('min') + ', ' + App.money(svc.price) + ')' : '']);
    r.push([t('sum.therapist'), s.therapist || t('sum.none')]);
    r.push([t('sum.when'), whenText(s)]);
    if (s.area.length) r.push([t('sum.area'), s.area.map(function (a) { return label(L.areas, a); }).join(', ')]);
    if (full) {
      if (s.since) r.push([t('s3.since'), label(L.since, s.since)]);
      r.push([t('sum.severity'), s.severity + '/10']);
      r.push([t('sum.name'), s.fullName]); r.push([t('sum.phone'), s.phone]);
    }
    return r.filter(function (x) { return x[1]; });
  }
  function dl(r) { return r.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join(''); }
  function updateSummary() { $('#liveSummary').innerHTML = dl(rows(collect(), false)); if (step === 4) $('#review').innerHTML = '<h4>' + t('review.title') + '</h4><dl class="summary">' + dl(rows(collect(), true)) + '</dl>'; }

  function updateFlags() {
    var on = checked('flag').length > 0, box = $('#flagAlert');
    box.hidden = !on; box.textContent = on ? t('s3.flagAlert') : '';
  }

  /* ---- steps ---- */
  function updateChrome() {
    $$('.step', form).forEach(function (f) { f.hidden = +f.dataset.step !== step; });
    $$('#progress li').forEach(function (li) { var p = +li.dataset.p; li.classList.toggle('cur', p === step); li.classList.toggle('done', p < step); });
    $('#btnBack').hidden = step === 1; $('#btnNext').hidden = step === TOTAL; $('#btnSubmit').hidden = step !== TOTAL;
    $('#stepCount').textContent = t('bk.step', { n: step });
    if (step === TOTAL) updateSummary();
  }
  function go(n, focus) {
    step = n; updateChrome();
    var top = $('.book-main').getBoundingClientRect().top + window.scrollY - 100;
    if (window.scrollY > top) window.scrollTo({ top: top, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    if (focus !== false) { var lg = $('.step[data-step="' + n + '"] legend', form); if (lg) { lg.tabIndex = -1; lg.focus({ preventScroll: true }); } }
  }

  /* ---- validation ---- */
  function setErr(name, key) {
    var p = $('[data-err="' + name + '"]', form); if (p) p.textContent = key ? t(key) : '';
    var f = form.elements[name]; if (f && f.classList) f.classList.toggle('invalid', !!key);
    if (f && f.length && f[0]) Array.prototype.forEach.call(f, function (x) { x.classList && x.classList.toggle('invalid', !!key); });
  }
  function clearErrs() { $$('.err', form).forEach(function (e) { e.textContent = ''; }); $$('.invalid', form).forEach(function (e) { e.classList.remove('invalid'); }); $('#formError').hidden = true; }
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, phoneRe = /^\+?[\d\s().-]{6,24}$/;
  function validate(n) {
    var s = collect(), bad = [];
    function need(name, ok, key) { setErr(name, ok ? '' : key); if (!ok) bad.push(name); }
    if (n === 1) need('service', !!s.service && !!svcById(s.service), 'err.service');
    if (n === 2) {
      var okDate = !!s.date && s.date >= App.now().iso && !!D.hours[parseDate(s.date).getDay()];
      need('date', okDate, 'err.date');
      need('time', !!s.time && slotsFor(s.date, svcById(s.service)).list.map(hhmm).indexOf(s.time) > -1, 'err.time');
    }
    if (n === 3) { need('area', s.area.length > 0, 'err.area'); need('since', !!s.since, 'err.since'); }
    if (n === 4) {
      need('fullName', s.fullName.length >= 2, 'err.fullName');
      need('phone', phoneRe.test(s.phone) && s.phone.replace(/\D/g, '').length >= 7, 'err.phone');
      need('email', !s.email || emailRe.test(s.email), 'err.email');
      need('consent', s.consent, 'err.consent');
    }
    if (bad.length) { var f = form.elements[bad[0]]; var el = f && f.length && f[0] ? f[0] : f; if (el && el.focus) el.focus(); }
    return !bad.length;
  }
  function validateAll() { for (var n = 1; n <= TOTAL; n++) { clearErrs(); if (!validate(n)) { go(n, false); return false; } } return true; }

  /* ---- payload and text ---- */
  function payload() {
    var s = collect(), svc = svcById(s.service);
    return {
      lang: App.lang, service: s.service, serviceName: svc ? svc.name.sq : '', duration: svc ? svc.min : 0, therapist: s.therapist,
      date: s.date, time: s.time,
      intake: { flags: s.flag, areas: s.area, since: s.since, severity: s.severity, describe: s.describe, imaging: s.imaging, previousPhysio: s.prev, conditions: s.cond, goal: s.goal },
      contact: { fullName: s.fullName, phone: s.phone, email: s.email, via: s.via, returning: s.returning === 'returning' },
      flagged: s.flag.length > 0, consent: s.consent, website: s.website
    };
  }
  function toText(p) {
    var svc = svcById(p.service), s = collect();
    var L1 = [
      'Fisiopasion: ' + (App.lang === 'sq' ? 'kërkesë rezervimi' : 'booking request'),
      t('sum.service') + ': ' + (svc ? App.pick(svc.name) : ''),
      t('sum.therapist') + ': ' + (p.therapist || t('sum.none')),
      t('sum.when') + ': ' + whenText(s),
      t('sum.area') + ': ' + s.area.map(function (a) { return label(L.areas, a); }).join(', '),
      t('sum.severity') + ': ' + p.intake.severity + '/10',
      t('sum.name') + ': ' + p.contact.fullName, t('sum.phone') + ': ' + p.contact.phone
    ];
    if (p.flagged) L1.push('!! ' + (App.lang === 'sq' ? 'Shenja urgjence të shënuara' : 'Urgent signs ticked'));
    return L1.join('\n');
  }
  function waLink(text) { return 'https://wa.me/' + String(C.whatsapp).replace(/\D/g, '') + '?text=' + encodeURIComponent(text); }

  /* ---- submit ---- */
  function panel(which) {
    form.hidden = which !== 'form'; $('#done').hidden = which !== 'done'; $('#fail').hidden = which !== 'fail';
    var el = which === 'done' ? $('#done') : which === 'fail' ? $('#fail') : null;
    if (el) { el.focus({ preventScroll: true }); var top = $('.book-main').getBoundingClientRect().top + window.scrollY - 100; window.scrollTo({ top: top, behavior: 'smooth' }); }
  }
  function showDone(ref) {
    $('#doneRef').textContent = ref; $('#doneSummary').innerHTML = dl(rows(collect(), false));
    var wa = $('#doneWa'); if (C.whatsapp) { wa.hidden = false; wa.href = waLink(toText(lastPayload) + '\n' + t('dn.ref') + ': ' + ref); } else wa.hidden = true;
    panel('done');
  }
  function showFail() {
    var wa = $('#failWa'); if (C.whatsapp) { wa.hidden = false; wa.textContent = 'WhatsApp'; wa.href = waLink(toText(lastPayload)); } else wa.hidden = true;
    $('#failEb').href = C.easybook; panel('fail');
  }
  function send() {
    var btn = $('#btnSubmit'), original = btn.textContent;
    btn.disabled = true; btn.textContent = t('bk.sending');
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(C.apiUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lastPayload), signal: ctl.signal })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; }); })
      .then(function (res) {
        if (res.status >= 200 && res.status < 300 && res.body.ok) { showDone(res.body.ref || ''); return; }
        if (res.status === 400 && res.body.errors) {
          var names = Object.keys(res.body.errors), map = { service: 1, date: 2, time: 2, area: 3, since: 3, fullName: 4, phone: 4, email: 4, consent: 4 };
          var first = names.filter(function (n) { return map[n]; })[0];
          if (first) { go(map[first], false); setErr(first, 'err.' + first); }
          var fe = $('#formError'); fe.textContent = t('err.server'); fe.hidden = false; return;
        }
        showFail();
      })
      .catch(function () { showFail(); })
      .then(function () { clearTimeout(timer); btn.disabled = false; btn.textContent = original; });
  }

  /* ---- wiring ---- */
  form.addEventListener('input', function (e) {
    var n = e.target.name;
    if (n === 'severity') $('#severityOut').textContent = e.target.value;
    if (n === 'date' || n === 'service') { buildSlots(n === 'date' ? '' : one('time')); }
    if (n === 'flag') updateFlags();
    if (n) { setErr(n, ''); updateSummary(); }
  });
  form.addEventListener('change', function (e) { if (e.target.name === 'service' || e.target.name === 'date') buildSlots(one('time')); });
  $('#btnNext').addEventListener('click', function () { clearErrs(); if (validate(step)) go(step + 1); });
  $('#btnBack').addEventListener('click', function () { clearErrs(); go(step - 1); });
  form.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && step < TOTAL) { e.preventDefault(); $('#btnNext').click(); } });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validateAll()) return;
    if (val('website')) { showDone('FP-000000'); return; } // honeypot: pretend success, send nothing
    lastPayload = payload(); send();
  });
  $('#failRetry').addEventListener('click', function () { panel('form'); go(TOTAL, false); send(); });
  $('#failCopy').addEventListener('click', function () {
    var b = $('#failCopy'), txt = toText(lastPayload), orig = t('fl.copy');
    function ok() { b.textContent = t('fl.copied'); setTimeout(function () { b.textContent = orig; }, 1800); }
    try { navigator.clipboard.writeText(txt).then(ok, function () {}); } catch (e) {}
  });
  $('#doneNew').addEventListener('click', function () { form.reset(); $('#severityOut').textContent = '5'; buildAll(); clearErrs(); panel('form'); go(1, false); });

  // Called from the page when a "Book this" or "Book with ..." link is clicked.
  App.prefill = function (o) {
    if ($('#done').hidden === false || $('#fail').hidden === false) { form.reset(); buildAll(); panel('form'); }
    if (o.service) { var r = $('input[name="service"][value="' + o.service + '"]', form); if (r) { r.checked = true; buildSlots(one('time')); } }
    if (o.therapist) $('#therapist').value = o.therapist;
    clearErrs(); go(1, false); updateSummary();
  };

  App.onLang(function () { setDateBounds(); buildAll(); });
  setDateBounds(); buildAll();
})();
