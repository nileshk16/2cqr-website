/* Shared behaviour for every page: menu, blog filter, forms, ROI calculator. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const closeMenus = keep => $$('.nav .open').forEach(d => { if (d !== keep) { d.classList.remove('open'); $('button', d).setAttribute('aria-expanded', 'false'); } });
document.addEventListener('click', e => {
  const b = e.target.closest('.nav>div>button'), g = e.target.closest('.burger');
  if (b) { const d = b.parentNode, on = d.classList.toggle('open'); b.setAttribute('aria-expanded', on); closeMenus(d); }
  else if (g) g.setAttribute('aria-expanded', $('.nav').classList.toggle('show'));
  else if (!e.target.closest('.mega') || e.target.closest('a')) { closeMenus(); if (e.target.closest('.nav a')) $('.nav').classList.remove('show'); }
  const s = e.target.closest('[data-strip]'); if (s) { const off = $('.strip').classList.toggle('off'); s.textContent = off ? '\u25B6' : '\u275A\u275A'; s.setAttribute('aria-label', off ? 'Play' : 'Pause'); }
  const m = e.target.closest('#more'); if (m) { shown += 24; list(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

let shown = 24;
function list() {
  const q = $('#blog-search'); if (!q) return;
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean), cat = $('#blog-topic').value; let n = 0;
  $$('#posts .card').forEach(c => {
    const t = c.textContent.toLowerCase(), ok = words.every(w => t.includes(w)) && (!cat || c.dataset.c.split('|').includes(cat));
    c.hidden = !ok || ++n > shown;
  });
  $('#more').hidden = n <= shown; $('#count').textContent = n + (n === 1 ? ' article' : ' articles');
}
document.addEventListener('input', e => {
  if (e.target.closest('.tools')) { shown = 24; list(); }
  if (e.target.closest('#roi')) roi();
});

function roi() {
  const f = $('#roi'); if (!f) return;
  const v = n => Math.max(0, parseFloat(f.elements[n].value) || 0), rs = x => '₹' + Math.round(x).toLocaleString('en-IN');
  const labour = v('hours') * v('salary') * 12 * .9, shrink = v('shrink') * .4;   // same formulas as the current calculator
  $('#o1').textContent = rs(labour); $('#o2').textContent = rs(shrink); $('#o3').textContent = rs(labour + shrink);
  $('#o4').textContent = labour ? (v('cost') / labour).toFixed(1) + ' years' : 'Enter hours and salary';
}
/* Load the optional visitor check only when an enquiry form is used. */
let visitorCheck;
document.addEventListener('focusin', e => {
  if (!e.target.closest?.('form.lead') || !document.documentElement.dataset.check || visitorCheck) return;
  visitorCheck = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = () => resolve(window.turnstile || null);
    script.onerror = () => resolve(null);
    document.head.append(script);
  });
});
async function visitorToken() {
  const key = document.documentElement.dataset.check;
  if (!key) return '';
  const api = await visitorCheck;
  if (!api) throw new Error('Visitor check unavailable');
  const spot = document.body.appendChild(document.createElement('div'));
  return new Promise((resolve, reject) => {
    let id, timer;
    const finish = (value) => {
      clearTimeout(timer);
      if (id !== undefined) { try { api.remove(id); } catch {} }
      spot.remove();
      if (value) resolve(value); else reject(new Error('Visitor check failed'));
    };
    timer = setTimeout(() => finish(''), 60000);
    try { id = api.render(spot, { sitekey: key, appearance: 'interaction-only', callback: finish, 'error-callback': () => finish('') }); }
    catch { finish(''); }
  });
}
async function send(f, box, rows) {
  const b = $('button', f), say = (title, more) => { box.replaceChildren(Object.assign(document.createElement('strong'), { textContent: title }), Object.assign(document.createElement('div'), { textContent: more })); box.hidden = false; box.scrollIntoView({ block: 'nearest' }); };
  if (b.disabled) return;
  b.disabled = true;
  try {
    const human = await visitorToken();
    const r = await fetch('/enquiry.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...Object.fromEntries(rows), website: f.elements.website.value, human }) });
    if (!r.ok || r.redirected) throw r.status;
    const result = await r.json();
    if (result.ok !== true) throw r.status;
    f.reset(); say('Thank you. We have received your enquiry.', 'Our team will contact you soon.');
  } catch (e) {
    say('Your enquiry was not sent.', e === 429 ? 'Please try again later, or call or WhatsApp us on the number shown on this page.' : 'Please try again, or call or WhatsApp us on the number shown on this page.');
  }
  b.disabled = false;
}
document.addEventListener('submit', e => {
  const f = e.target.closest('form.lead'); if (!f) return;
  e.preventDefault();
  const box = $('.done', f), rows = [...new FormData(f)].filter(([k, v]) => k !== 'website' && v);
  if ('send' in document.documentElement.dataset) { send(f, box, rows); return; }   // the review copy only shows what would be sent
  box.replaceChildren(Object.assign(document.createElement('strong'), { textContent: 'Test only. Nothing was sent.' }),
    Object.assign(document.createElement('div'), { textContent: 'On the live site, this enquiry will go to the four 2cqr email addresses:' }));
  const dl = document.createElement('dl');
  rows.forEach(([k, v]) => dl.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })));
  box.append(dl); box.hidden = false; box.scrollIntoView({ block: 'nearest' });
});
/* Moving parts on the home page: the slider and the sectors row. Both stop on hover, focus or Pause. */
let timers = [];
function mover(box, count, go, every) {
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches; let at = 0, paused = still, hold = false;
  const btn = $('[data-pause]', box), label = () => { btn.textContent = paused ? '\u25B6' : '\u275A\u275A'; btn.setAttribute('aria-label', paused ? 'Play' : 'Pause'); };
  const to = n => { at = (n + count) % count; go(at); };
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('pause' in b.dataset) { paused = !paused; label(); }
    else if (b.dataset.go) to(at + +b.dataset.go); else if (b.dataset.to) to(+b.dataset.to);
  });
  box.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hold = true; }); box.addEventListener('pointerleave', () => { hold = false; });
  timers.push(setInterval(() => { if (!paused && !hold && !document.hidden && !box.contains(document.activeElement)) to(at + 1); }, every));
  label(); return { sync: n => { at = n; } };
}
function home() {
  timers.forEach(clearInterval); timers = [];
  const s = $('#slider'), f = $('.flow'); if (!s || !f) return;
  // the other slides are fetched after the page has loaded, so the first one appears sooner
  const rest = () => setTimeout(() => $$('.pics img[data-src]', s).forEach(i => { if (i.dataset.srcset) { i.sizes = '100vw'; i.srcset = i.dataset.srcset; } i.src = i.dataset.src; i.removeAttribute('data-src'); }), 1500);
  if (document.readyState === 'complete') rest(); else addEventListener('load', rest, { once: true });
  const mark = n => ['.pics img', '.cap', '.dots button'].forEach(q => $$(q, s).forEach((x, i) => x.classList.toggle('on', i === n)));
  mark(0); mover(s, $$('.cap', s).length, mark, 5500);
  const cards = $$('.sec', f), mid = c => c.offsetLeft - f.offsetLeft + c.offsetWidth / 2 - f.clientWidth / 2;
  const grid = () => f.scrollWidth <= f.clientWidth + 2, light = b => cards.forEach((c, i) => c.classList.toggle('on', i === b));
  const m = mover($('#sectors'), cards.length, n => grid() ? light(n) : f.scrollTo({ left: mid(cards[n]), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }), 3500);
  let wait; const near = () => { let b = 0; if (grid()) { light(0); return 0; } cards.forEach((c, i) => { if (Math.abs(mid(c) - f.scrollLeft) < Math.abs(mid(cards[b]) - f.scrollLeft)) b = i; }); cards.forEach((c, i) => c.classList.toggle('on', i === b)); return b; };
  f.addEventListener('scroll', () => { near(); clearTimeout(wait); wait = setTimeout(() => m.sync(near()), 160); }, { passive: true }); near();
}
window.siteReady = () => { home(); window.reportReady?.(); shown = 24; list(); roi(); };
siteReady();
}
