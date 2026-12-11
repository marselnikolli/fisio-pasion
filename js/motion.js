/* All animation lives here. Needs GSAP + ScrollTrigger and is skipped for visitors who prefer reduced motion.
   Without it the page is fully visible: nothing is hidden in CSS. */
(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  gsap.registerPlugin(ScrollTrigger);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return gsap.utils.toArray(s, r); };
  var once = function (trigger, start) { return { trigger: trigger, start: start || 'top 85%', once: true }; };

  /* ---------- 1. load: logo builds, headline rises, spine stacks ---------- */
  var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.from('.brand .dot', { scale: 0, transformOrigin: '50% 50%', duration: 0.45, stagger: 0.06, ease: 'back.out(3)' }, 0)
    .from('.brand .sw', { opacity: 0, scale: 0.4, transformOrigin: '50% 100%', duration: 0.7, stagger: 0.12 }, 0.25)
    .from('.brand .wl', { opacity: 0, x: function (i) { return i ? 10 : -10; }, duration: 0.6, stagger: 0.1 }, 0.1)
    .from('.brand .tag', { opacity: 0, y: 4, duration: 0.5 }, 0.55)
    .from('.nav a, .lang, .bar > .btn', { opacity: 0, y: -10, duration: 0.5, stagger: 0.06 }, 0.2)
    .from('.display > span', { clipPath: 'inset(0 0 100% 0)', y: 36, duration: 1, stagger: 0.14, clearProps: 'clipPath,transform' }, 0.2)
    .from('.hero-copy .lead, .hero-copy .actions > *', { opacity: 0, y: 18, duration: 0.7, stagger: 0.1 }, 0.7)
    .from('.spine-fig .tk', { opacity: 0, duration: 0.5, stagger: 0.008 }, 0.1)
    .from('.spine-fig .arc', { opacity: 0, duration: 0.8 }, 0.1)
    .from('.spine .vert', { opacity: 0, y: -16, duration: 0.45, stagger: 0.035, ease: 'power2.out' }, 0.25)
    .from('.spine-fig .lab', { opacity: 0, x: -10, duration: 0.5, stagger: 0.12 }, 1.2)
    .from('.needle', { opacity: 0, duration: 0.6 }, 1.4)
    .from('.facts', { opacity: 0, y: 36, duration: 0.8 }, 1)
    .from('.fact svg', { scale: 0, duration: 0.5, stagger: 0.1, ease: 'back.out(3)' }, 1.3);

  /* ---------- 2. the dial needle: range of motion as you scroll the hero ---------- */
  var needle = $('.needle');
  if (needle) {
    gsap.fromTo(needle, { rotation: -62, svgOrigin: '236 320' }, {
      rotation: 62, svgOrigin: '236 320', ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom 20%', scrub: 0.7 }
    });
  }

  /* ---------- 3. header: progress line, hide on scroll down, active section ---------- */
  var header = $('#header');
  gsap.to('#scrollBar', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });
  ScrollTrigger.create({
    start: 'top -400',
    onUpdate: function (self) { header.classList.toggle('hide', self.direction === 1 && !header.matches(':focus-within')); },
    onLeaveBack: function () { header.classList.remove('hide'); }
  });
  $$('.nav a').forEach(function (a) {
    var sec = $(a.getAttribute('href'));
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: function (self) { a.classList.toggle('active', self.isActive); }
    });
  });

  /* ---------- 4. section titles ---------- */
  $$('.h2, .statement').forEach(function (el) {
    gsap.from(el, { clipPath: 'inset(0 0 100% 0)', y: 28, duration: 0.9, ease: 'power3.out', clearProps: 'clipPath,transform', scrollTrigger: once(el, 'top 88%') });
  });

  /* ---------- 5. services: rows rise, session-length bars grow ---------- */
  gsap.set('.svc', { autoAlpha: 0, y: 26 });
  ScrollTrigger.batch('.svc', {
    start: 'top 92%', once: true,
    onEnter: function (els) {
      gsap.to(els, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.09, ease: 'power2.out', overwrite: true });
      gsap.from(els.map(function (e) { return $('.du i', e); }), { scaleX: 0, transformOrigin: '0 50%', duration: 0.8, delay: 0.25, stagger: 0.09, ease: 'power2.out' });
    }
  });

  /* ---------- 6. the four steps: each circle pops, then the line to the next one draws ---------- */
  var steps = $$('.steps4 li');
  gsap.set(steps, { '--p': 0 });
  var st = gsap.timeline({ scrollTrigger: once('.steps4', 'top 82%') });
  steps.forEach(function (li, i) {
    var one = gsap.timeline();
    one.from($('.n', li), { scale: 0, duration: 0.4, ease: 'back.out(3)' })
       .from([$('h3', li), $('p', li)], { opacity: 0, y: 14, duration: 0.4, stagger: 0.08 }, '<0.1')
       .to(li, { '--p': 1, duration: 0.45, ease: 'none' }, '>-0.2');
    st.add(one, i * 0.4);
  });

  /* ---------- 7. packages: rows in, session dots fill left to right ---------- */
  var plan = { scrollTrigger: once('.plan', 'top 80%') };
  gsap.from('.plan-rows li', Object.assign({ y: 22, opacity: 0, duration: 0.6, stagger: 0.14, ease: 'power2.out' }, plan));
  gsap.from('.plan .dots', Object.assign({ clipPath: 'inset(0 100% 0 0)', duration: 0.9, stagger: 0.2, delay: 0.2, ease: 'power2.inOut', clearProps: 'clipPath' }, plan));
  gsap.from('.plan > .btn', Object.assign({ opacity: 0, y: 14, duration: 0.5, delay: 0.7 }, plan));

  /* ---------- 7b. clinic photos ---------- */
  gsap.from('.gl figure', { y: 40, opacity: 0, duration: 0.8, stagger: 0.14, ease: 'power3.out', clearProps: 'all', scrollTrigger: once('.gl', 'top 85%') });

  /* ---------- 8. team and contact ---------- */
  var team = { scrollTrigger: once('.team', 'top 80%') };
  gsap.from('.team-tabs [role=tab]', Object.assign({ x: -24, opacity: 0, duration: 0.55, stagger: 0.08, ease: 'power2.out', clearProps: 'all' }, team));
  gsap.from('.team-card', Object.assign({ opacity: 0, y: 30, duration: 0.8, delay: 0.2, ease: 'power3.out', clearProps: 'all' }, team));
  gsap.from('.contact-list > div', { y: 20, opacity: 0, duration: 0.6, stagger: 0.1, ease: 'power2.out', scrollTrigger: once('.contact-list', 'top 85%') });

  /* ---------- 9. small things people trigger themselves ---------- */
  // logo: the spine ripples when you point at it
  var brand = $('.brand'), ripple;
  brand.addEventListener('mouseenter', function () {
    if (ripple && ripple.isActive()) return;
    ripple = gsap.timeline().to('.brand .dot', { scale: 1.5, transformOrigin: '50% 50%', duration: 0.18, stagger: 0.05, ease: 'power2.out' })
      .to('.brand .dot', { scale: 1, duration: 0.3, stagger: 0.05, ease: 'power2.inOut' }, '>-0.25');
  });
  // main button: leans slightly toward the pointer
  if (window.matchMedia('(hover: hover)').matches) {
    $$('.hero .actions .btn, .bar > .btn').forEach(function (b) {
      var qx = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3' }), qy = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3' });
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.22); qy((e.clientY - r.top - r.height / 2) * 0.3);
      });
      b.addEventListener('mouseleave', function () { qx(0); qy(0); });
    });
  }

  /* layout shifts once fonts arrive or the language changes, so re-measure the triggers */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
  if (window.FisioApp) window.FisioApp.onLang(function () { ScrollTrigger.refresh(); });
})();
