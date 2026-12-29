import { countryName, decide, localVisitor, locate } from './geo.js';
import { rank } from './rank.js';

const { geoId, geo, geos, app, traceEndpoint, minVotes, thinVotes, t, warnings } = JSON.parse(document.getElementById('config').textContent);
const $ = (id) => document.getElementById(id);
const fill = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const country = (g) => g.regionName ?? countryName(g.country, geo.locale);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- the live rating, read from the app ---------- */
async function rating() {
  const box = $('rating'), say = (text, ...more) => box.replaceChildren(el('p', '', text), ...more);
  const visitor = localVisitor(geo) ?? await locate({ geoWorker: new URL('/api/geo', app).href, traceEndpoint });
  const d = visitor?.preview ? { state: 'ok' } : decide(geo, visitor, geos);
  if (d.state === 'unknown' || d.state === 'ask-region') return say(t.rateUnknown);
  if (d.state === 'mismatch') {
    if (!d.target) return say(fill(t.rateAway, { country: country(geo) }));
    const a = el('a', '', fill(t.rateGo, { country: country(d.target) })); a.href = d.target.page;
    return say(fill(t.rateAway, { country: country(geo) }), el('p', '', a));
  }
  try {
    const get = async (u) => { const r = await fetch(new URL(u, app), { credentials: 'omit', signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
    const [{ brands }, tally] = await Promise.all([get('brands.json'), get(`/api/rating?geo=${geoId}`)]);
    const today = new Date().toISOString().slice(0, 10);
    const { ranked } = rank(brands.filter((b) => !b.licenceUntil || b.licenceUntil >= today), tally.brands, minVotes);
    if (!ranked.length) { const a = el('a', 'cta', t.rateVote); a.href = document.querySelector('.go a').href; return say(fill(t.rateNone, { min: minVotes }), a); }
    box.replaceChildren(el('ol', '', ...ranked.slice(0, 10).map(({ b, up, total }, i) => {
      const logo = el('span', 'logo', b.logo ? '' : b.name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase());
      logo.setAttribute('aria-hidden', 'true');
      if (b.logo) { const img = el('img'); img.alt = ''; img.src = new URL(b.logo, app).href; logo.append(img); }
      return el('li', '', el('b', '', i + 1), logo, el('span', '', b.name, el('small', '', fill(t.rateLine, { n: total }) + (total < thinVotes ? ' · ' + t.rateThin : ''))), el('strong', '', Math.round(up / total * 100) + '%'));
    })), el('p', '', t.rateNote));
  } catch { say(t.rateFail); }
}

/* ---------- the practice deck: three cards that explain the three swipes ---------- */
const WAYS = ['M4 12h16M14 6l6 6-6 6', 'M20 12H4M10 6l-6 6 6 6', 'M12 4v16M6 14l6 6 6-6'], OUT = ['translateX(120vw) rotate(24deg)', 'translateX(-120vw) rotate(-24deg)', 'translateY(110vh)'];
let left = [0, 1, 2];
function arrow(d) { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; }
function deal(focus) {
  const cards = left.map((k, i) => { const [a, b] = t.cards[k], c = el('button', `card k${k} p${i}`, arrow(WAYS[k]), el('span', '', el('b', '', a), b)); c.type = 'button'; if (i) { c.tabIndex = -1; c.setAttribute('aria-hidden', 'true'); } else arm(c, k); return c; });
  if (!cards.length) { const again = el('button', 'again', t.again); again.type = 'button'; again.onclick = () => { left = [0, 1, 2]; deal(true); }; cards.push(again); }
  $('deck').replaceChildren(...cards.reverse());
  if (focus) $('deck').lastElementChild.focus({ preventScroll: true });
}
function arm(c, k) {
  let x0, y0, dx = 0, dy = 0, held = false, gone = false;
  const go = async (way) => {
    if (gone) return; gone = true;
    if (!calm.matches) await c.animate([{ transform: c.style.transform || 'none' }, { transform: OUT[way] }], { duration: 320, easing: 'ease-in', fill: 'forwards' }).finished;
    left.shift(); deal(document.activeElement === c);
  };
  c.onpointerdown = (e) => { if (e.button) return; held = true; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; c.setPointerCapture(e.pointerId); c.classList.add('held'); };
  c.onpointermove = (e) => { if (!held) return; dx = e.clientX - x0; dy = Math.max(0, e.clientY - y0); c.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 16}deg)`; };
  c.onpointerup = c.onpointercancel = (e) => { if (!held) return; held = false; c.classList.remove('held'); if (e.type === 'pointerup') { if (dy > Math.abs(dx) && dy > 70) return go(2); if (Math.abs(dx) > 70) return go(dx > 0 ? 0 : 1); } c.style.transform = ''; };
  // A click or a key press throws the card the way it describes.
  c.onclick = () => { if (Math.abs(dx) < 6 && dy < 6) go(k); };
  c.onkeydown = (e) => { const w = ['ArrowRight', 'ArrowLeft', 'ArrowDown'].indexOf(e.key); if (w >= 0) { e.preventDefault(); go(w); } };
}
// A licence that has run out since the page was built is not listed.
const now = new Date().toISOString().slice(0, 10);
for (const li of document.querySelectorAll('.brands [data-until]')) if (li.dataset.until < now) li.remove();
deal();
rating();
// The official texts take turns at random.
if (warnings) document.querySelector('.official b').textContent = warnings[Math.floor(Math.random() * warnings.length)];
