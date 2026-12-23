document.documentElement.classList.add('js');
import { api, DEMO } from './api.js';
import MAP from './map.json';
import { geoNaturalEarth1 } from 'd3-geo';
import { homeGuide, pageGuideBody, tourHTML, TOUR_LEN, guideArt } from './guide.js';

// The black and red look has its own text faces: Schibsted Grotesk for text, Fragment Mono for small
// labels and figures. Fetched only when that look is on.
function edFonts() {
  if (document.getElementById('edfonts')) return;
  const l = document.createElement('link'); l.id = 'edfonts'; l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Fragment+Mono&family=Schibsted+Grotesk:wght@400;500;600&display=swap';
  document.head.appendChild(l);
}
// Two looks: black and red ("edition", default) or navy and gold ("classic"). The header switch or ?theme=edition / ?theme=classic picks one, kept for this browser.
(() => { document.documentElement.dataset.theme = 'edition'; try { localStorage.removeItem('twc-theme'); } catch (x) {} edFonts(); })();
const isEdition = () => document.documentElement.dataset.theme === 'edition';
// Black and red look: colours written into the page by the code (inline styles, drawings) are
// repainted as they appear. The same table makes src/edition-auto.css (scripts/edition-colours.json).
const ED_HEX = {"0F1B2D":"0B0B0B","0A1322":"000000","152338":"1A1A1A","16243A":"161616","1B2C47":"1E1E1E","1F2E45":"2A2A2A","22324A":"262626","26364E":"2E2E2E","2A3A52":"333333","3A414D":"444444","4A5A72":"5C5C5C","5A6170":"666666","8A909A":"8E8E8E","8C9AB0":"9A9A9A","B8C0CC":"C4C4C4","C5CCD6":"CFCFCF","C9D1DC":"D4D4D4","E4CF9F":"FF5B2E","D9C79F":"FF7A52","D4B77E":"FF7A52","C9A86A":"FF8A66","B8975A":"F04A1D","8A7448":"C2381A","8A6A2E":"C2381A","7A5A1E":"A8301A","4A4130":"4A1F14","E9DFC6":"F6D9CF","EADFC6":"F6D9CF","F3E6C4":"FAD9CC","FBF0D9":"FFEDE6","FBF6EA":"FFF3EE","CFC6B4":"D8C8C0","0D1829":"1B1B1B","0E1116":"121212","0E1A2E":"1E1E1E","16263D":"2A2A2A","1B2A42":"2F2F2F","1B2A44":"303030","2C3D5C":"444444","2C5D8F":"5E5E5E","3A4B63":"4E4E4E","3E5070":"575757","4A6785":"686868","8792A3":"959595","E6E9EE":"EAEAEA","E7F0FA":"F0F0F0","6B5320":"8A2A14","7A5B1E":"A8301A","86672A":"C2381A","8A7446":"C2381A","5C4E2E":"5A2619","6B5A33":"6E2C1C","6B5A3A":"6E2C1C","4A3F28":"4A1F14","F0DDB3":"FAD3C6","F1E3C0":"FAD9CC","FBF4E4":"FFF1EC","F6EFE0":"FDEDE7"};
const ED_RGB = {"15,27,45":"11,11,11","10,19,34":"0,0,0","228,207,159":"255,91,46","184,151,90":"240,74,29","201,168,106":"255,138,102","42,58,82":"51,51,51","74,90,114":"92,92,92","34,50,74":"38,38,38","212,183,126":"255,122,82"};
const edCol = (v) => v.replace(/#([0-9a-f]{6})\b/gi, (x, h) => (ED_HEX[h.toUpperCase()] ? '#' + ED_HEX[h.toUpperCase()] : x)).replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/gi, (x, r, g, b) => { const k = r + ',' + g + ',' + b; return ED_RGB[k] ? x.split('(')[0] + '(' + ED_RGB[k] : x; });
const ED_ATTR = ['style', 'fill', 'stroke', 'stop-color', 'color'];
function edFix(root) {
  if (!isEdition() || !root || root.nodeType !== 1) return;
  const list = [root, ...root.querySelectorAll('[style],[fill],[stroke],[stop-color]')];
  for (const el of list) for (const a of ED_ATTR) { const v = el.getAttribute(a); if (v && /#|rgb/i.test(v)) { const n = edCol(v); if (n !== v) el.setAttribute(a, n); } }
}
try { new MutationObserver((ms) => { if (!isEdition()) return; for (const m of ms) { if (m.type === 'attributes') edFix(m.target); else m.addedNodes.forEach(edFix); } }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ED_ATTR }); } catch (x) {}


const D = { map: { base: Object.values(MAP.c).join(''), hi: MAP.c }, box: MAP.box };
const BASE_PATHS = Object.values(MAP.c).map((d) => '<path d="' + d + '"/>').join('');
const PROJ = geoNaturalEarth1().fitExtent([[10, 10], [990, 490]], { type: 'Sphere' });
const SITE = (import.meta.env.VITE_SITE_URL || location.origin).replace(/\/$/, '');
const EV = [];
const byId = {};
let PINS = {};
let CITYLL = {};
const GLM = { ok: null, api: null, failed: false, loading: false };
const MS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const ML = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY = 864e5;
let USER = null; // signed-in member (Supabase Auth)
const T = (s) => Date.UTC(+s.slice(0,4), +s.slice(5,7)-1, +s.slice(8,10));
const ISO = (t) => new Date(t).toISOString().slice(0,10);
const today = () => ISO(Date.now());
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TY = {
  fairs: ['Fairs and Shows','#0F1B2D','#FFFFFF','none'],
  jewel: ['Jewellery & Watches','#4A6785','#FFFFFF','none'],
  award: ['Watch Awards','#C9A86A','#0F1B2D','none']
};
// Categories agreed with 289 Consulting (Nov 2026): trade, public and collectors fairs are one family; auctions are not listed,
// except the GPHG which moves to "Watch awards". Older rows are normalised here so the site is right even before the database is migrated.
const isAward = (r) => r.type === 'award' || /gphg|grand prix d.horlogerie/i.test(r.name || '');
function normType(r) {
  if (isAward(r)) return Object.assign({}, r, { type: 'award', type_label: 'Watch awards' });
  if (r.type === 'jewel') return r;
  const tl = r.type === 'vintage' || r.type === 'fairs' && !r.type_label ? 'Fair or show' : r.type_label;
  return Object.assign({}, r, { type: 'fairs', type_label: tl });
}
const CN = Object.assign({}, MAP.names, { US: 'United States', GB: 'United Kingdom', HK: 'Hong Kong', CZ: 'Czechia', KR: 'South Korea', RU: 'Russia', TW: 'Taiwan', VN: 'Vietnam', AE: 'United Arab Emirates' });
const COUNTRY_LIST = Object.entries(CN).sort((a, b) => a[1].localeCompare(b[1]));
// Database row -> object used by the pages
// Type names are shown in title case (Derek, Dec 2026); the database keeps its own labels.
const TCASE = { 'Public fair': 'Public Fair', 'Trade fair': 'Trade Fair', 'Fair or show': 'Fair or Show', 'Watch week': 'Watch Week', 'Watch awards': 'Watch Awards', 'Jewellery & watches': 'Jewellery & Watches', 'Watch event': 'Watch Event', 'Awards ceremony': 'Awards Ceremony' };
function fromRow(r) {
  return { id: r.id, n: r.name, s: r.start_date, e: r.end_date, venue: r.venue || '', city: r.city, cityLabel: r.city_label || r.city, cc: r.country_code || '', country: r.country,
    t: r.type, tl: TCASE[r.type_label] || r.type_label, exh: r.exhibitors || '', tbc: !!r.dates_tbc, closed: !!r.trade_only, free: !!r.free_entry, site: r.website || '', org: r.organiser || '',
    desc: r.description || '', press: r.press_days || '', pub: r.public_days || '', purl: r.press_url || '', pmail: r.press_email || '', pinfo: r.press_info || '', vurl: r.visitor_url || '', vmail: r.visitor_email || '', dom: r.domain || '', addr: r.address || '', fee: r.fee_amount != null ? +r.fee_amount : null, cur: r.fee_currency || '', brands: r.brands || [], byear: r.brands_year || '', pend: r.pending_change || null, img: r.image_url || '', credit: r.image_credit || '', alt: r.image_alt || '', gal: r.gallery || [],
    lat: r.lat, lon: r.lon, ver: !!r.verified, hidden: !!r.hidden, reviewed: r.reviewed !== false, user: r.source === 'organiser', sub: r.submitted_at || '', upd: r.updated_on || '' };
}
function setEvents(rows) {
  rows = rows.filter((r) => r.type !== 'auction' || isAward(r)).map(normType);
  EV.length = 0; Object.keys(byId).forEach((k) => { delete byId[k]; }); PINS = {};
  CITYLL = {};
  rows.forEach((r) => { const e = fromRow(r); EV.push(e); if (e.lat != null && e.lon != null && !CITYLL[e.city]) CITYLL[e.city] = [e.lon, e.lat]; byId[e.id] = e; if (e.cc && !CN[e.cc]) CN[e.cc] = e.country; });
  EV.forEach((e) => { if (e.lat != null && e.lon != null && !PINS[e.city]) { const [x, y] = PROJ([e.lon, e.lat]); PINS[e.city] = [+x.toFixed(1), +y.toFixed(1), e.cc]; } });
}
async function loadEvents() { setEvents(await api.listEvents()); }
async function geocode(city, country) {
  try {
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 5000);
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&city=' + encodeURIComponent(city) + '&country=' + encodeURIComponent(country), { signal: ctl.signal, headers: { 'Accept-Language': 'en' } });
    clearTimeout(tm); const j = await r.json(); return j && j[0] ? { lat: +(+j[0].lat).toFixed(4), lon: +(+j[0].lon).toFixed(4) } : null;
  } catch (x) { return null; }
}
const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 110);
const mapOK = (e) => !!(PINS[e.city] && e.cc && D.box[e.cc]);
const activeCC = () => [...new Set(mapEvents().map((e) => e.cc))].filter((k) => D.map.hi[k]);
const mapEvents = () => upcoming().filter(mapOK);
const upcoming = () => EV.filter((e) => !e.hidden && e.e >= today()).sort((a,b) => a.s < b.s ? -1 : a.s > b.s ? 1 : 0);
const live = (e) => e.s <= today() && e.e >= today();
function range(s, e) {
  const a = new Date(T(s)), b = new Date(T(e));
  if (s === e) return a.getUTCDate() + ' ' + MS[a.getUTCMonth()] + ' ' + a.getUTCFullYear();
  if (a.getUTCMonth() === b.getUTCMonth()) return a.getUTCDate() + ' – ' + b.getUTCDate() + ' ' + MS[b.getUTCMonth()] + ' ' + b.getUTCFullYear();
  return a.getUTCDate() + ' ' + MS[a.getUTCMonth()] + ' – ' + b.getUTCDate() + ' ' + MS[b.getUTCMonth()] + ' ' + b.getUTCFullYear();
}
function dm(s, e) {
  const a = new Date(T(s)), b = new Date(T(e));
  const days = s === e ? '' + a.getUTCDate() : a.getUTCDate() + '–' + b.getUTCDate();
  const mon = a.getUTCMonth() === b.getUTCMonth() ? MS[a.getUTCMonth()] : MS[a.getUTCMonth()] + '–' + MS[b.getUTCMonth()];
  return { days, mon };
}
function whenOf(e) {
  const t = today();
  if (e.e < t) return 'Past event';
  if (e.s <= t) return 'Happening now';
  const d = Math.round((T(e.s) - T(t)) / DAY);
  return d === 1 ? 'Starts tomorrow' : 'Starts in ' + d + ' days';
}
const dur = (e) => { const d = Math.round((T(e.e) - T(e.s)) / DAY) + 1; return d === 1 ? '1 day' : d + ' days'; };
const place = (e) => (e.venue ? e.venue + ' · ' : '') + e.city + (e.city !== e.country ? ', ' + e.country : '');
const store = {
  get() { try { return JSON.parse(localStorage.getItem('hc-season') || '{}') || {}; } catch (x) { return {}; } },
  set(v) { try { localStorage.setItem('hc-season', JSON.stringify(v)); } catch (x) {} }
};
let saved = store.get();
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
}
const ARR = '<svg class="arr" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const STAR = (on) => '<svg width="20" height="20" viewBox="0 0 24 24" fill="' + (on ? '#B8975A' : 'none') + '" stroke="' + (on ? '#B8975A' : '#8A909A') + '" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z"/></svg>';

function header(active) {
  const l = (h, t, k) => '<a href="' + h + '" class="nl ul' + (active === k ? ' on' : '') + '"' + (active === k ? ' aria-current="page"' : '') + '>' + t + '</a>';
  return '<header class="hd"><div class="wrap-l hdi"><a href="/" class="logo">The Watch Calendar<i class="lgdot">.</i></a><div class="hdr">'
    + '<button class="sbtn meb" id="meb" data-act="me" aria-label="' + (USER ? 'Your account' : 'Sign in') + '" title="' + (USER ? 'Your account' : 'Sign in') + '">' + meInner() + '</button>'
    + '<button class="sbtn tourb" data-act="tour" aria-label="Take the tour of the site" title="Take the tour"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/></svg></button>'
    + '<button class="sbtn" data-act="search" aria-label="Search events (shortcut /)" title="Search (/)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button>'
    + '<button class="menu" data-act="menu" aria-label="Open menu" aria-expanded="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>'
    + '<nav class="nav" id="nav" aria-label="Main"><span class="clock" id="clock">It’s --:-- in Geneva</span>' + l('/events', 'What?', 'events') + l('/map', 'Where?', 'map') + l('/agenda', 'When?', 'agenda') + l('/brands', 'Who?', 'brands') + l('/about', 'About', 'about') + '<button class="nl ul mfb" data-act="fb">Send feedback</button>'
    + '<a href="/add" class="pill' + (active === 'add' ? ' on' : '') + '">Submit Event</a></nav></div></div></header>';
}
function footer(with289) {
  const mq = '<span>Watch events and more</span><i></i><span><em>All in one place</em></span><i></i><span>Built for and with the community</span><i></i>';
  const big = isEdition() && location.pathname !== '/' ? '<div class="ftmq" aria-hidden="true"><div>' + mq + mq + '</div></div>' : '';
  const word = isEdition() ? '<a href="/" class="ftword" aria-label="The Watch Calendar, home"><span>The Watch</span><span><em>Calendar</em><i></i></span></a>' : '';
  const note = '<aside class="betanote" aria-label="About this information"><div class="wrap bn-in"><div class="bn-txt"><span class="bn-k">About this information</span><p>Event details come from public sources and from organisers. The Watch Calendar cannot accept responsibility for their accuracy or completeness. <b>Spot an error?</b> Let us know.</p></div><button class="bn-btn" data-act="fb">Let us know</button></div></aside>';
  return note + big + '<footer class="ft">' + word + '<div class="wrap ftg reveal"><div style="flex:1 1 280px;max-width:360px"><div class="serif" style="font-size:26px">The Watch Calendar</div><p style="margin:14px 0 0;font-size:14px;line-height:1.65;color:var(--muted)">The international calendar for watch fairs, expos and events, built for and with the global community.</p></div>'
    + '<nav aria-label="Explore"><span class="k" style="font-size:11px">Explore</span><a class="ul" href="/">Events</a><a class="ul" href="/agenda">Agenda</a><a class="ul" href="/map">World map</a><a class="ul" href="/past">Past events</a><a class="ul" href="/guide">How it works</a><a class="ul" href="/add">Submit Event</a><a class="ul" href="/watch-fairs">By country</a><a class="ul" href="/organisers">For organisers</a></nav>'
    + '<nav aria-label="Information"><span class="k" style="font-size:11px">Information</span><a class="ul" href="/about">About</a><a class="ul" href="/legal">Legal &amp; privacy</a><a class="ul" href="#feedback" data-act="fb">Send feedback</a><a class="ul" href="/#open-source">Our promise</a></nav></div>'
    + '<div class="wrap ftb"><span>© ' + new Date().getFullYear() + ' The Watch Calendar · Built for and with the community · <a href="/admin" style="color:inherit;text-decoration:underline;text-underline-offset:3px">Admin</a></span>' + (with289 ? '<span style="font-size:12px">An initiative of 289 Consulting</span>' : '') + '</div></footer>';
}

/* ---------------- HOME ---------------- */
const F = { q: '', country: '', month: '', region: '', what: 'all', size: '', type: 'all', open: false, free: false, mine: false, autoMonth: true };
function miniMap() {
  const up = mapEvents(); const cnt = {}, lv = {};
  up.forEach((e) => { cnt[e.city] = (cnt[e.city] || 0) + 1; if (live(e)) lv[e.city] = 1; });
  let pins = '', pulses = '';
  Object.keys(cnt).forEach((c, j) => {
    const [x, y] = PINS[c]; const r = (2.4 + Math.min(cnt[c], 7) * 0.5).toFixed(2);
    if (lv[c]) pulses += '<circle class="pulse" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="#E4CF9F" style="animation-delay:' + (j * 170 % 2400) + 'ms"/>';
    pins += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#E4CF9F" stroke="#0A1322"/>';
  });
  let hi = ''; activeCC().forEach((k) => { hi += '<path d="' + D.map.hi[k] + '" fill="#4A4130" stroke="#8A7448" stroke-width="0.8" vector-effect="non-scaling-stroke"/>'; });
  return '<svg viewBox="150 50 720 250" style="position:absolute;inset:0;width:100%;height:100%" aria-hidden="true"><path d="' + D.map.base + '" fill="#152338" stroke="#26364E" stroke-width="0.6" vector-effect="non-scaling-stroke"/>' + hi + pins + '</svg>' + (pulses ? '<svg viewBox="150 50 720 250" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none" aria-hidden="true">' + pulses + '</svg>' : '');
}
function pageHome() {
  if (isEdition()) return pageHomeEdition();
  const up = upcoming(); const next = up[0];
  const countries = new Set(up.map((e) => e.country)).size;
  const hl = ['watches-and-wonders-geneva-2027-2027-04', 'geneva-watch-days-2027-09', 'dubai-watch-week-2027-11'].map((id) => byId[id]).filter(Boolean);
  const months = [...new Set(up.map((e) => e.s.slice(0, 7)))];
  const ctys = [...new Set(up.map((e) => e.country))].sort();
  return '<section class="dark">' + header('home')
    + '<div class="wrap herogrid"><div class="herotext"><div class="eyebrow in">The international watch events calendar</div>'
    + '<h1 class="big in d1">Watch fairs, shows <span style="white-space:nowrap">and more.</span><br><em class="g">All in one place.</em></h1>'
    + '<p class="lead in d2">Plan which events to attend with dates, venues and direct links to organisers’ websites.</p>'
    + '<div class="in d3" style="margin-top:40px;display:flex;flex-wrap:wrap;gap:14px"><a href="/#calendar" class="btn btn-gold" data-act="scroll">Browse the calendar ' + ARR + '</a><a href="/add" class="btn btn-ghost">Submit Event</a></div>'
    + (next ? '<div class="in d4"><a class="nextup" href="/event/' + next.id + '"><span class="dot"></span><span>Next up · <b>' + esc(next.n) + '</b> · ' + whenOf(next).replace('Starts in', 'in').toLowerCase() + '</span></a></div>' : '')
    + '</div><div class="dial in d2 big">' + heroArt() + '</div></div>'
    + '<div class="stats"><div class="wrap statsg">'
    + '<div class="stat reveal" style="--d:0ms"><div class="n" data-count="' + up.length + '">' + up.length + '</div><div class="l">Upcoming events</div></div>'
    + '<div class="stat reveal" style="--d:130ms"><div class="n" data-count="' + countries + '">' + countries + '</div><div class="l">Countries</div></div>'
    + '<div class="stat reveal" style="--d:260ms"><div class="n"><span data-count="100">100</span>%</div><div class="l">Linked to official sources</div></div>'
    + '<div class="stat reveal" style="--d:390ms"><div class="n" style="font-size:clamp(28px,3vw,42px);line-height:1.2;white-space:nowrap">Checked</div><div class="l">Every listing reviewed by our team</div></div></div></div></section>'
    + '<section class="wrap osrc" id="open-source"><div class="reveal" style="display:flex;flex-wrap:wrap;gap:32px 64px;align-items:flex-start"><div style="flex:1 1 320px"><div class="eyebrow">Built for and with the community</div><h2 class="sec" style="margin-top:20px">If it’s in the calendar, <em class="g">it’s worth it.</em></h2></div><div style="flex:1 1 380px"><p style="margin:0;font-size:17px;line-height:1.75;color:#3A414D">Organisers add their events, and our team checks every listing before it goes live: dates, venue, official source. The exhibitors and the events stay in the spotlight; we stay in the background. Tell us what to improve: the calendar evolves with your feedback.</p><div style="margin-top:28px;display:flex;flex-wrap:wrap;gap:12px"><a href="/add" class="btn btn-navy">Submit Event ' + ARR + '</a><button class="btn btn-line" data-act="fb">Share your feedback</button></div></div></div></section>'
    + homeGuide()
    + '<section class="wrap hl" style="padding-top:112px;padding-bottom:120px"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px"><div><div class="eyebrow reveal">Highlights</div><h2 class="sec reveal">Key dates</h2></div><a href="/events" class="ul" style="font-size:12px;letter-spacing:.16em;text-transform:uppercase">Explore all events</a></div>'
    + '<div class="cards">' + hl.map((e, i) => { const x = dm(e.s, e.e); return '<a href="/event/' + e.id + '" class="card reveal" style="--d:' + i * 140 + 'ms"><div class="k">' + esc(e.tl) + ' · ' + esc(e.city) + '</div><div class="serif" style="margin-top:28px;font-size:56px;line-height:1">' + (e.tbc ? 'TBA' : x.days) + '</div><div class="k" style="margin-top:6px;font-size:14px">' + (e.tbc ? 'Expected ' : '') + ML[+e.s.slice(5, 7) - 1] + ' ' + e.s.slice(0, 4) + '</div><div style="margin-top:auto;padding-top:20px;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:flex-end;gap:16px"><span style="font-size:19px;font-weight:600;line-height:1.35;margin-top:20px;min-height:2.7em;display:flex;align-items:flex-end">' + esc(e.n) + '</span>' + ARR + '</div></a>'; }).join('') + '</div></section>'
    + '<section class="dark"><div class="reveal" style="max-width:760px;margin:0 auto;padding:112px 24px;text-align:center"><div class="k" style="color:var(--gold3)">For organisers</div><h2 class="sec">Organising a watch event?</h2><p style="margin:20px auto 0;font-size:17px;line-height:1.65;color:var(--muted-d);max-width:520px">Submit it in a few minutes and reach brands, press and collectors worldwide. It’s free.</p><a href="/add" class="btn btn-gold" style="margin-top:40px">Submit Event ' + ARR + '</a></div></section>'
    + footer(false);
}
function exhNum(e) { const m = (e.exh || '').match(/\d+/); return m ? +m[0] : null; }
/* ---------------- EXPLORER: What → Where → When ---------------- */
const REGIONS = [['', 'Anywhere'], ['CH', 'Switzerland'], ['EU', 'Europe'], ['ME', 'Middle East'], ['AS', 'Asia & Pacific'], ['AM', 'Americas']];
const RG = { ME: 'AE QA SA BH KW OM JO EG', AS: 'HK SG JP CN TH IN KR TW MY ID AU NZ PH VN MO', AM: 'US CA MX BR AR CL CO' };
function regionOf(cc) { if (cc === 'CH') return 'CH'; for (const k in RG) if (RG[k].split(' ').includes(cc)) return k; return 'EU'; }
const WHAT = [['all', 'Everything', 'Watches and jewellery'], ['watches', 'Watches', 'Watch fairs, watch weeks, awards'], ['jewellery', 'Jewellery', 'Jewellery & watch trade shows']];
const domOf = (e) => e.dom || (e.t === 'jewel' ? 'both' : 'watches');
function whatOk(e) { const d = domOf(e); return F.what === 'all' || (F.what === 'watches' ? d !== 'jewellery' : d !== 'watches'); }
function year12() { const out = []; const d = new Date(); let y = d.getFullYear(), m = d.getMonth(); for (let i = 0; i < 12; i++) { out.push(y + '-' + String(m + 1).padStart(2, '0')); m++; if (m > 11) { m = 0; y++; } } return out; }
const inMonth = (e, k) => e.s.slice(0, 7) <= k && e.e.slice(0, 7) >= k;
const BRANDHINT = '<a class="brandhint" href="/brands"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Looking for a specific brand? <b>Search by brand</b></span> →</a>';
function explorer() {
  return '<section class="wrap xpl" id="events" style="padding-top:56px">'
    + '<div class="xsteps reveal" style="--d:120ms">'
    + '<div class="xstep"><div class="xn"><b>01</b>What?</div><div class="xwhat" id="xwhat"></div></div>'
    + '<div class="xstep"><div class="xn"><b>02</b>Where?</div><div class="xchips" id="xwhere"></div><div class="xwhere2"><label style="flex:1 1 160px"><span class="sr">Country</span><select class="field" data-f="country" id="xcountry"></select></label><a href="/map" class="ul xmap">See on the map ' + ARR + '</a></div></div>'
    + '<div class="xstep"><div class="xn"><b>03</b>When?</div><div class="xmonths" id="xmonths"></div></div>'
    + '</div>'
    + BRANDHINT.replace('class="brandhint"', 'class="brandhint reveal" style="margin-top:20px"')
    + '<div class="xres"><div class="xreshd"><div><p id="count" class="xcount"></p><p id="xsum" class="xsumm"></p></div><div class="xtools"><label class="sgwrap" style="position:relative"><span class="sr">Search</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5A6170" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" style="position:absolute;left:14px;top:14px"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input class="field" data-f="q" type="search" enterkeyhint="search" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sgev" placeholder="Name, city, brand…" value="' + esc(F.q) + '" style="height:44px;border-radius:999px;padding-left:40px;min-width:220px"><div class="sgbox" id="sgev" role="listbox" hidden></div></label><button class="btn btn-gold" data-act="evsearch" style="min-height:44px;padding:0 20px;font-size:13px">Search</button><button class="btn btn-line" data-act="reset" style="min-height:44px;padding:0 18px;font-size:13px">Clear all</button></div></div>'
    + '<div id="list"></div></div></section>';
}
function renderList() {
  const box = document.getElementById('list'); if (!box) return;
  const q = norm(F.q).trim(); const Y = year12();
  const base = upcoming().filter((e) => e.s.slice(0, 7) <= Y[11]);
  const okWhat = (e) => whatOk(e);
  const okWhere = (e) => (!F.region || regionOf(e.cc) === F.region) && (!F.country || e.country === F.country);
  const okQ = (e) => !q || norm([e.n, e.city, e.country, e.org, e.venue, (e.brands || []).join(' ')].join(' ')).includes(q);
  // step 1
  document.getElementById('xwhat').innerHTML = WHAT.map(([k, l, s]) => { const n = base.filter((e) => (k === 'all' || (k === 'watches' ? domOf(e) !== 'jewellery' : domOf(e) !== 'watches')) && okWhere(e) && okQ(e)).length; return '<button class="xw' + (F.what === k ? ' on' : '') + '" data-act="what" data-v="' + k + '" aria-pressed="' + (F.what === k) + '"><b>' + l + '</b><span>' + s + '</span><i>' + n + '</i></button>'; }).join('');
  // step 2
  const w1 = base.filter((e) => okWhat(e) && okQ(e));
  document.getElementById('xwhere').innerHTML = REGIONS.map(([k, l]) => { const n = w1.filter((e) => !k || regionOf(e.cc) === k).length; return '<button class="xc' + (F.region === k ? ' on' : '') + (n ? '' : ' zero') + '" data-act="region" data-v="' + k + '" aria-pressed="' + (F.region === k) + '">' + l + ' <i>' + n + '</i></button>'; }).join('');
  const ctys = [...new Set(w1.filter((e) => !F.region || regionOf(e.cc) === F.region).map((e) => e.country))].sort();
  if (F.country && !ctys.includes(F.country)) F.country = '';
  document.getElementById('xcountry').innerHTML = '<option value="">' + (F.region ? 'All of ' + REGIONS.find((r) => r[0] === F.region)[1] : 'All countries') + '</option>' + ctys.map((c) => '<option' + (F.country === c ? ' selected' : '') + '>' + esc(c) + '</option>').join('');
  // step 3
  const w2 = w1.filter(okWhere);
  const mc = {}; Y.forEach((k) => { mc[k] = w2.filter((e) => inMonth(e, k)).length; });
  document.getElementById('xmonths').innerHTML = '<button class="xm all' + (!F.month ? ' on' : '') + '" data-act="month" data-v="" aria-pressed="' + !F.month + '"><b>Next 12 months</b><i>' + w2.length + '</i></button>'
    + Y.map((k) => '<button class="xm' + (F.month === k ? ' on' : '') + (mc[k] ? '' : ' zero') + '" data-act="month" data-v="' + k + '" aria-pressed="' + (F.month === k) + '"><span>' + MS[+k.slice(5) - 1] + (k.slice(5) === '01' || k === Y[0] ? ' <em>' + k.slice(2, 4) + '</em>' : '') + '</span><i>' + mc[k] + '</i></button>').join('');
  // results
  const list = w2.filter((e) => !F.month || inMonth(e, F.month));
  const mname = (k) => ML[+k.slice(5) - 1] + ' ' + k.slice(0, 4);
  document.getElementById('count').textContent = list.length + (list.length === 1 ? ' event' : ' events');
  document.getElementById('xsum').textContent = [WHAT.find((w) => w[0] === F.what)[1], F.country || REGIONS.find((r) => r[0] === F.region)[1], F.month ? mname(F.month) : 'next 12 months'].join(' · ');
  const months = F.month ? [F.month] : Y;
  const used = {};
  const html = months.map((m) => {
    const evs = list.filter((e) => (F.month ? inMonth(e, m) : e.s.slice(0, 7) === m || (m === Y[0] && e.s.slice(0, 7) < m)) && !used[e.id]);
    evs.forEach((e) => { used[e.id] = 1; });
    if (!evs.length) return F.month || m === Y[0] ? '<section class="month"><div class="mhead"><h3 class="serif" style="margin:0;font-size:34px">' + mname(m) + '</h3><span class="k">No event</span></div><div class="empty" style="margin-top:0">' + (m === Y[0] ? 'Nothing else this month with these choices. ' : 'No event this month with these choices. ') + '<a class="ul" href="/past">See past events</a></div></section>' : '';
    return '<section class="month reveal"><div class="mhead"><h3 class="serif" style="margin:0;font-size:34px">' + mname(m) + '</h3><span class="k">' + evs.length + (evs.length === 1 ? ' event' : ' events') + '</span></div>' + evs.map(rowHtml).join('') + '</section>';
  }).join('');
  box.innerHTML = (list.length || F.month ? html : '<div class="empty">' + (F.q ? 'No event matches “' + esc(F.q) + '” with these choices.' : 'No event matches these choices.') + ' <button class="ul" data-act="reset" style="border:0;background:none;cursor:pointer;color:var(--navy)">Start again</button>' + (F.q ? dymHtml(F.q, sgEvents()) : '') + '</div>') + '<div class="pastl"><a href="/past" class="ul">See past events ' + ARR + '</a></div>';
  observe();
}
function rowHtml(e, i) {
  const x = dm(e.s, e.e);
  return '<div class="row reveal" style="--d:' + Math.min(i, 8) * 60 + 'ms"><a class="rowa" href="/event/' + e.id + '"><div class="date"><div class="d">' + (e.tbc ? 'TBA' : x.days) + '</div><div class="m">' + x.mon + '</div></div>'
    + '<div class="rn" style="flex:999 1 300px;min-width:0"><div style="font-size:18px;font-weight:600">' + esc(e.n) + '</div><div style="margin-top:6px;font-size:14px;color:var(--muted)">' + esc(place(e)) + '</div></div>'
    + '<div class="rt" style="flex:1 1 190px;display:flex;flex-direction:column;gap:6px"><span class="tag" style="color:#3A414D">' + esc(e.tl) + (/jewel/i.test(e.tl) ? '' : domOf(e) === 'both' ? ' · Watches & Jewellery' : domOf(e) === 'jewellery' ? ' · Jewellery' : '') + '</span>'
    + (e.tbc ? '<span class="tag" style="color:#8A3F06">Dates to be announced</span>' : '')
    + (live(e) ? '<span class="tag" style="display:inline-flex;align-items:center;gap:8px;color:#7A5A1E"><span class="dot" style="width:7px;height:7px;background:#B8975A"></span>Happening now</span>' : '')
    + (e.free ? '<span class="tag" style="color:#2F6B4F">Free entry</span>' : '') + (e.closed ? '<span class="tag" style="color:var(--muted)">B2B · professionals only</span>' : e.press && e.pub ? '<span class="tag" style="color:#3A414D" title="Professional days: ' + esc(e.press) + ' · Public days: ' + esc(e.pub) + '">B2B, then B2C public days</span>' : '') + '</div>'
    + '<div class="rex' + (e.exh ? '' : ' none') + '" style="flex:0 0 140px;font-size:14px;color:var(--muted)">' + esc(e.exh || '—') + '</div>' + ARR + '</a>'
    + saveBtn(e.id) + '</div>';
}

/* ---------------- BRANDS ---------------- */
const BR = { q: '' };
const brandKey = (b) => norm(b).replace(/[^a-z0-9]+/g, '');
function brandIndex() {
  const idx = {};
  upcoming().forEach((e) => (e.brands || []).forEach((b) => { const k = brandKey(b); if (!k) return; (idx[k] = idx[k] || { name: b, ev: [] }).ev.push(e); }));
  return idx;
}
function pageBrands() {
  const sel = new URLSearchParams(location.search).get('b') || '';
  const idx = brandIndex(); const one = sel && idx[brandKey(sel)];
  if (one) BR.q = '';
  const head = '<section class="dark">' + header('brands') + '<div class="wrap hcompact"><div class="eyebrow in">Brands</div><h1 class="big in d1">Search events <em class="g">by brand.</em></h1><p class="lead in d2">Look up a brand to see where it is listed as an exhibitor. Exhibitor lists come from event organisers; results depend on the information they share.</p>'
    + '<div class="in d3 brsearch" style="margin-top:28px;max-width:680px;display:flex;flex-wrap:wrap;gap:10px"><label class="sgwrap" style="flex:1 1 320px;display:block;position:relative"><span class="sr">Search a brand</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8C95A3" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" style="position:absolute;left:20px;top:19px"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input class="field" id="brq" type="search" enterkeyhint="search" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sgbr" placeholder="Type a brand name" value="' + esc(sel || BR.q) + '" style="height:56px;border-radius:999px;padding-left:52px;font-size:16px;background:#fff"><div class="sgbox" id="sgbr" role="listbox" hidden></div></label><button class="btn btn-gold" data-act="brsearch" style="min-height:56px;padding:0 26px">Search</button><button class="btn btn-line" data-act="brclear" style="min-height:56px;padding:0 22px">Clear</button></div></div></section>';
  return head + '<main class="wrap" style="padding-top:64px;padding-bottom:120px" id="brbox">' + (one ? brandDetail(one) : '') + '</main>' + footer(false);
}
function brandDetail(b) {
  return '<div class="reveal bdet"><a href="/brands" class="ul" style="font-size:14px">← Back to all brands</a><h2 class="sec" style="margin-top:18px">' + esc(b.name) + '</h2><p style="margin:10px 0 0;color:var(--muted)">' + b.ev.length + (b.ev.length === 1 ? ' upcoming event' : ' upcoming events') + '</p>' + (b.ev.some((e) => e.byear) ? '<p style="margin:8px 0 0;font-size:14px;color:var(--muted)">Best to double-check on the organiser’s website or with the organiser before you make travel arrangements.</p>' : '') + '</div><div style="margin-top:32px">' + b.ev.map(rowHtml).join('') + '</div>'
    + '<p style="margin-top:40px;font-size:14px;color:var(--muted)">Is ' + esc(b.name) + ' exhibiting somewhere else? <button class="lnk" data-act="fb" style="text-decoration:underline;text-underline-offset:3px">Let us know.</button></p>';
}
function renderBrands() {
  const box = document.getElementById('brbox'); if (!box) return;
  const sel = new URLSearchParams(location.search).get('b');
  const idx = brandIndex();
  if (sel && idx[brandKey(sel)]) { box.innerHTML = brandDetail(idx[brandKey(sel)]); observe(); return; }
  const q = brandKey(BR.q); const all = Object.values(idx).sort((a, b) => a.name.localeCompare(b.name));
  const list = all.filter((b) => !q || brandKey(b.name).includes(q));
  if (!all.length) { box.innerHTML = '<div class="empty">Exhibitor lists will appear here as organisers add them.</div>'; return; }
  if (!list.length) { box.innerHTML = '<div class="empty">No upcoming event lists “' + esc(BR.q) + '” yet. <button class="lnk" data-act="fb">Tell us where it exhibits</button>' + dymHtml(BR.q, sgBrands()) + '</div>'; return; }
  const groups = {}; list.forEach((b) => { const L = (norm(b.name).match(/[a-z]/) || ['#'])[0].toUpperCase(); (groups[L] = groups[L] || []).push(b); });
  const nev = new Set(list.flatMap((b) => b.ev.map((e) => e.id))).size; box.innerHTML = '<p style="margin:0 0 28px;color:var(--muted)">' + list.length + (list.length === 1 ? ' brand' : ' brands') + ' · ' + nev + (nev === 1 ? ' event' : ' events') + ' · * exhibitor list from the last edition</p>' + Object.keys(groups).sort().map((L) => '<section class="brg"><h3 class="serif">' + L + '</h3><div class="brl">' + groups[L].map((b) => '<a class="brc" href="/brands?b=' + encodeURIComponent(b.name) + '"><b>' + esc(b.name) + '</b><span>' + b.ev.map((e) => esc(e.n.replace(/ 20\d\d$/, '')) + ' · ' + MS[+e.s.slice(5, 7) - 1] + (e.byear && e.byear !== e.s.slice(0, 4) ? '*' : '')).slice(0, 2).join(' — ') + (b.ev.length > 2 ? ' +' + (b.ev.length - 2) : '') + '</span></a>').join('') + '</div></section>').join('');
}

/* ---------------- SEARCH SUGGESTIONS (Events and Brands) ---------------- */
// Suggestions under a search field while typing, Enter / Search to apply, and "Did you mean…?"
// when nothing matches, including with a typo ("vicensa", "watchitt", "tisot").
function editDist(a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
// 0 = starts with the query, 1 = a word starts with it, 2 = contains it, 3+ = close spelling, -1 = no match
function sgScore(q, label) {
  const t = norm(label); if (!q) return -1;
  if (t.startsWith(q)) return 0;
  if (t.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) return 1;
  if (t.includes(q)) return 2;
  if (q.length < 3) return -1;
  const tol = q.length <= 4 ? 1 : q.length <= 8 ? 2 : 3; let best = 99;
  const starts = [0]; for (let i = 1; i < t.length; i++) if (/[^a-z0-9]/.test(t[i - 1]) && /[a-z0-9]/.test(t[i])) starts.push(i);
  starts.forEach((i) => { for (const L of [q.length - 1, q.length, q.length + 1]) if (L > 0) { const w = t.slice(i, i + L); best = Math.min(best, editDist(q, w) + (L !== q.length ? 0.2 : 0) + (w[0] !== q[0] ? 0.3 : 0)); } });
  return best <= tol ? 2 + best : -1;
}
function sgRank(q, items, n) {
  q = norm(q).trim(); if (!q) return [];
  return items.map((x) => ({ x, s: sgScore(q, x.label) })).filter((o) => o.s >= 0).sort((a, b) => a.s - b.s || a.x.label.length - b.x.label.length).slice(0, n).map((o) => Object.assign({ close: o.s >= 3 }, o.x));
}
function sgEvents() {
  const ev = upcoming(), out = [], seen = new Set(), add = (o) => { const k = o.kind + '|' + norm(o.label); if (!seen.has(k)) { seen.add(k); out.push(o); } };
  ev.forEach((e) => add({ label: e.n, kind: 'Event', id: e.id, sub: place(e) }));
  ev.forEach((e) => { if (e.city) add({ label: e.city, kind: 'City' }); if (e.country) add({ label: e.country, kind: 'Country' }); });
  Object.values(brandIndex()).forEach((b) => add({ label: b.name, kind: 'Brand' }));
  return out;
}
const sgBrands = () => Object.values(brandIndex()).map((b) => ({ label: b.name, kind: 'Brand', sub: b.ev.length + (b.ev.length === 1 ? ' event' : ' events') }));
const SG = { el: null, box: null, items: [], i: -1 };
// The list floats above the page (fixed position) so a short dark header can't cut it off.
function sgBoxFor(input) {
  const id = input.getAttribute('aria-controls'); let box = input.parentNode.querySelector('.sgbox');
  if (box) { document.querySelectorAll('body > .sgbox').forEach((b) => b.remove()); document.body.appendChild(box); }
  else box = id && document.getElementById(id);
  return box;
}
function sgPlace() {
  const box = SG.box, i = SG.el; if (!box || box.hidden || !i || !i.isConnected) { if (box && i && !i.isConnected) box.hidden = true; return; }
  const r = i.getBoundingClientRect();
  box.style.left = Math.round(r.left) + 'px'; box.style.top = Math.round(r.bottom + 8) + 'px'; box.style.width = Math.round(r.width) + 'px';
  box.style.maxHeight = Math.max(160, Math.min(340, innerHeight - r.bottom - 20)) + 'px';
}
window.addEventListener('scroll', sgPlace, { passive: true }); window.addEventListener('resize', sgPlace);
function sgShow(input, items) {
  const box = sgBoxFor(input); if (!box) return; SG.box = box;
  const wasHidden = box.hidden;
  SG.el = input; SG.items = items; SG.i = -1;
  if (!items.length || document.activeElement !== input) { box.hidden = true; input.setAttribute('aria-expanded', 'false'); return; }
  box.innerHTML = items.map((x, i) => '<button type="button" class="sgi" role="option" id="sg' + i + '" data-act="sgpick" data-i="' + i + '"><span><b>' + esc(x.label) + '</b>' + (x.sub ? '<em>' + esc(x.sub) + '</em>' : '') + '</span><i>' + x.kind + '</i></button>').join('');
  box.hidden = false; input.setAttribute('aria-expanded', 'true'); sgPlace();
  // Little room under the field (short window): bring it up so the list has space.
  if (wasHidden) { const r = input.getBoundingClientRect(); if (innerHeight - r.bottom < 220 && r.top > 100) window.scrollBy({ top: r.top - 90, behavior: 'smooth' }); }
}
function sgClose() { document.querySelectorAll('.sgbox').forEach((b) => (b.hidden = true)); SG.items = []; SG.i = -1; if (SG.el) SG.el.setAttribute('aria-expanded', 'false'); }
function sgMark() { document.querySelectorAll('.sgi').forEach((b, i) => b.classList.toggle('on', i === SG.i)); const a = document.getElementById('sg' + SG.i); if (SG.el) SG.el.setAttribute('aria-activedescendant', a ? a.id : ''); if (a) a.scrollIntoView({ block: 'nearest' }); }
function sgUpdate(input) { sgShow(input, input.id === 'brq' ? sgRank(input.value, sgBrands(), 8) : sgRank(input.value, sgEvents(), 8)); }
// Apply a search on the Events page and bring the results into view.
function evSearch(v) {
  const i = document.querySelector('input[data-f="q"]'); if (i && v != null) i.value = v;
  F.q = i ? i.value : (v || ''); F.autoMonth = true; sgClose(); renderList();
  const c = document.getElementById('count'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function brSearch(v) {
  const i = document.getElementById('brq'); if (i && v != null) i.value = v;
  BR.q = i ? i.value : (v || ''); sgClose();
  const hit = sgBrands().find((b) => brandKey(b.label) === brandKey(BR.q));
  if (hit) { go('/brands?b=' + encodeURIComponent(hit.label)); return; }
  if (location.search) history.replaceState({}, '', '/brands'); renderBrands();
}
function sgPick(x) {
  if (!SG.el) return; const isBr = SG.el.id === 'brq';
  if (isBr) { brSearch(x.label); return; }
  if (x.kind === 'Event') { sgClose(); go('/event/' + x.id); return; }
  evSearch(x.label);
}
// "Did you mean…?" buttons for an empty result.
function dymHtml(q, items) {
  const s = sgRank(q, items, 3).filter((x) => norm(x.label) !== norm(q).trim()); if (!s.length) return '';
  return '<div class="dym">Did you mean ' + s.map((x) => '<button class="ul" data-act="dym" data-v="' + esc(x.label) + '">' + esc(x.label) + '</button>').join(', ') + '?</div>';
}
document.addEventListener('keydown', (ev) => {
  const t = ev.target; if (!t || !(t.id === 'brq' || (t.dataset && t.dataset.f === 'q'))) return;
  if (ev.isComposing) return;
  const open = SG.items.length && SG.el === t;
  if (ev.key === 'ArrowDown' && open) { ev.preventDefault(); SG.i = Math.min(SG.items.length - 1, SG.i + 1); sgMark(); }
  else if (ev.key === 'ArrowUp' && open) { ev.preventDefault(); SG.i = Math.max(-1, SG.i - 1); sgMark(); }
  else if (ev.key === 'Escape' && open) { ev.preventDefault(); sgClose(); }
  else if (ev.key === 'Enter') {
    ev.preventDefault();
    if (open && SG.i >= 0) { sgPick(SG.items[SG.i]); return; }
    // Brands: Enter opens the brand when the first suggestion is a clear match ("Tiss" → Tissot).
    if (t.id === 'brq' && open && !SG.items[0].close && SG.items.filter((x) => !x.close).length === 1) { brSearch(SG.items[0].label); return; }
    if (t.id === 'brq') brSearch(); else evSearch();
  }
});
// Safari's predictive text and other input methods can hold a word without firing "input": catch up here.
['keyup', 'compositionend', 'search'].forEach((type) => document.addEventListener(type, (ev) => {
  const t = ev.target; if (!t || ev.key === 'Enter') return;
  if (t.dataset && t.dataset.f === 'q' && F.q !== t.value) { F.q = t.value; F.autoMonth = true; renderList(); sgUpdate(t); }
  if (t.id === 'brq' && BR.q !== t.value) { BR.q = t.value; if (location.search) history.replaceState({}, '', '/brands'); renderBrands(); sgUpdate(t); }
}));
document.addEventListener('focusin', (ev) => { const t = ev.target; if (t && (t.id === 'brq' || (t.dataset && t.dataset.f === 'q')) && t.value) sgUpdate(t); });
document.addEventListener('pointerdown', (ev) => { if (!ev.target.closest || !ev.target.closest('.sgwrap, .sgbox')) sgClose(); });

/* ---------------- EVENT ---------------- */
function gcal(e) { return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(e.n) + '&dates=' + e.s.replace(/-/g, '') + '/' + ISO(T(e.e) + DAY).replace(/-/g, '') + '&location=' + encodeURIComponent(place(e)) + '&details=' + encodeURIComponent(e.site || ''); }
function outlook(e) { return 'https://outlook.live.com/calendar/0/deeplink/compose?subject=' + encodeURIComponent(e.n) + '&startdt=' + e.s + '&enddt=' + ISO(T(e.e) + DAY) + '&allday=true&location=' + encodeURIComponent(place(e)); }
function pageEvent(id) {
  const e = byId[id];
  if (!e) return header('') + '<main class="wrap" style="padding:120px 24px"><h1 class="big">Event not found</h1><p><a href="/" class="ul">Back to the calendar</a></p></main>' + footer(false);
  const on = !!saved[e.id];
  const more = upcoming().filter((x) => x.id !== e.id && x.t === e.t).slice(0, 3);
  const desc = e.desc || (e.n + ' takes place ' + (e.venue ? 'at ' + e.venue + ' ' : '') + 'in ' + e.city + ', ' + e.country + '. Dates, tickets and access conditions are published by the organiser on the official website.');
  const shareUrl = encodeURIComponent(location.href);
  return '<section class="dark">' + header('home') + '<div class="wrap" style="padding-top:48px;padding-bottom:' + (e.img ? 128 : 88) + 'px">'
    + '<a href="/" class="in" style="display:inline-flex;align-items:center;gap:10px;min-height:44px;font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted-d);text-decoration:none"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>Back to calendar</a>'
    + '<div class="eyebrow in d1" style="margin-top:40px">' + esc(e.tl) + ' · ' + esc(e.city) + ' · ' + esc(e.country) + '</div>'
    + '<h1 class="big in d2" style="max-width:920px">' + esc(e.n) + '</h1>'
    + (() => { const x = dm(e.s, e.e); return '<p class="evdate in d3"><span class="evd">' + (e.tbc ? 'TBA' : x.days) + '</span><span class="evm">' + (e.tbc ? 'Expected ' : '') + ML[+e.s.slice(5, 7) - 1] + ' ' + e.s.slice(0, 4) + (e.venue ? '<em>' + esc(e.venue) + '</em>' : '') + '</span></p>'; })()
    + (e.tbc ? '<p class="in d3 tag" style="margin:12px 0 0;color:#E8A15C">Dates not yet announced · coming soon</p>' : '')
    + '<div class="in d3" style="margin-top:18px;display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;font-size:13px;color:var(--muted-d2)">' + (e.ver ? '<span style="display:inline-flex;align-items:center;gap:8px;min-height:30px;padding:0 12px;border-radius:999px;background:rgba(201,168,106,.14);border:1px solid var(--gold2);color:var(--gold)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>Verified listing</span>' : '') + (e.site ? '<a class="ul" href="' + esc(e.site) + '" target="_blank" rel="noopener" style="color:var(--gold)">Official website ↗</a>' : '') + (e.upd ? '<span>Last updated ' + range(e.upd, e.upd) + '</span>' : '') + '</div>'
    + '<div class="in d4" style="margin-top:52px;display:flex;flex-wrap:wrap;align-items:flex-end;gap:32px"><div class="cd" id="cd" data-start="' + (e.tbc ? '' : e.s) + '" data-when="' + esc(whenOf(e)) + '" role="timer" aria-label="Time until the event opens"></div></div></div></section>'
    + (e.img ? '<div class="wrap cover-wrap"><figure class="cover reveal z"><div class="pwin"><img data-act="zoom" data-cover="1" data-id="' + e.id + '" data-i="0" style="cursor:zoom-in" src="' + e.img + '" alt="' + esc(e.alt || e.n) + '" fetchpriority="high" decoding="async"></div><figcaption>Photo ' + esc(e.credit || '') + '</figcaption></figure>' + (e.gal && e.gal.length ? '<div class="gal">' + e.gal.map((g, i) => '<button class="galb reveal" style="--d:' + i * 120 + 'ms" data-act="zoom" data-id="' + e.id + '" data-i="' + i + '" aria-label="Enlarge photo: ' + esc(g.alt) + '"><img src="' + g.src + '" alt="' + esc(g.alt) + '" loading="lazy"></button>').join('') + '</div>' : '') + '</div>' : '')
    + '<main class="wrap" style="padding-top:' + (e.img ? 72 : 96) + 'px;padding-bottom:40px"><div style="display:flex;flex-wrap:wrap;gap:64px;align-items:flex-start">'
    + '<div class="reveal l" style="flex:999 1 520px;min-width:0"><div class="eyebrow">About the event</div><p class="serif" style="margin:26px 0 0;font-size:30px;line-height:1.35">' + esc(desc) + '</p>'
    + '<div style="margin-top:44px;padding:24px 28px;background:var(--surface);border-radius:4px;font-size:14px;line-height:1.65;color:var(--muted)">This listing is published from the organiser’s official information. The organiser is responsible for its content. Always confirm dates and access conditions on the official website. <button class="lnk" data-act="fb" data-v="problem">Report a problem with this listing</button></div>'
    + '<section aria-labelledby="press" class="reveal" style="margin-top:56px;border:1px solid var(--navy);border-radius:4px;overflow:hidden"><div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:22px 28px;background:var(--navy);color:#fff"><h2 id="press" class="serif" style="margin:0;display:flex;align-items:center;gap:12px;font-size:28px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#E4CF9F" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h6M7 13h10M7 16h7"/></svg>For press</h2><span class="k" style="color:var(--gold3);font-size:11px">Media</span></div>'
    + '<dl class="facts" style="margin:0;padding:8px 28px 24px">' + (e.press ? '<div><dt>Trade days</dt><dd>' + esc(e.press) + '</dd></div>' : '') + (e.pub ? '<div><dt>Public days</dt><dd>' + esc(e.pub) + '</dd></div>' : '')
    + '<div><dt>Press accreditation</dt><dd>' + (e.purl ? '<a class="ul" href="' + esc(e.purl) + '" target="_blank" rel="noopener" style="font-weight:600">Request accreditation ↗</a>' + (e.pinfo ? '<span style="display:block;font-size:13px;color:var(--muted);text-align:right;max-width:340px">' + esc(e.pinfo) + '</span>' : '') : e.pinfo ? '<span style="display:block;text-align:right;max-width:360px;line-height:1.55">' + esc(e.pinfo) + '</span>' : e.site ? '<a class="ul" href="' + esc(e.site) + '" target="_blank" rel="noopener">Via the official website ↗</a>' : 'Contact the organiser') + '</dd></div><div><dt>Press contact</dt><dd>' + (e.pmail ? '<a class="ul" href="mailto:' + esc(e.pmail) + '">' + esc(e.pmail) + '</a>' + (e.org ? '<span style="display:block;font-size:13px;color:var(--muted)">' + esc(e.org) + '</span>' : '') : esc(e.org || 'The organiser')) + '</dd></div></dl></section>'
    + (e.brands && e.brands.length ? '<section class="reveal" style="margin-top:56px"><div class="eyebrow">' + (e.brands.length <= 6 ? 'Confirmed brands so far · ' : 'Exhibiting brands · ') + e.brands.length + '</div>' + (e.brands.length <= 6 ? '<p style="margin:12px 0 0;font-size:14px;color:var(--muted)">Brands we have confirmed so far. For the complete exhibitor list, see the organiser’s official website.</p>' : '') + (e.byear && e.byear !== e.s.slice(0, 4) ? '<p style="margin:12px 0 0;font-size:14px;color:var(--muted)">List from the ' + esc(e.byear) + ' edition. The ' + e.s.slice(0, 4) + ' list isn’t published yet.</p>' : '') + '<div class="bchips' + (e.brands.length > 18 ? ' clip' : '') + '" id="bchips" style="margin-top:20px">' + e.brands.slice().sort((a, b) => a.localeCompare(b)).map((b) => '<a class="bchip" href="/brands?b=' + encodeURIComponent(b) + '">' + esc(b) + '</a>').join('') + '</div>' + (e.brands.length > 18 ? '<button class="lnk" style="margin-top:16px" data-act="ballb">Show all ' + e.brands.length + ' brands</button>' : '') + '</section>' : '') + '</div>'
    + '<aside aria-label="Key facts" class="reveal r" style="--d:150ms;flex:1 1 340px;border:1px solid var(--line);border-radius:4px;padding:36px"><div class="k">Key facts</div><dl class="facts">'
    + '<div><dt>Dates</dt><dd>' + (e.tbc ? 'To be announced · expected ' + ML[+e.s.slice(5, 7) - 1] + ' ' + e.s.slice(0, 4) : range(e.s, e.e)) + '</dd></div>' + (e.tbc ? '' : '<div><dt>Duration</dt><dd>' + dur(e) + '</dd></div>') + '<div><dt>Venue</dt><dd>' + esc(e.venue || '—') + (e.addr ? '<span style="display:block;font-size:13px;color:var(--muted)">' + esc(e.addr) + '</span>' : '') + '</dd></div><div><dt>City</dt><dd>' + esc(e.city + ', ' + e.country) + '</dd></div><div><dt>Type</dt><dd>' + esc(e.tl) + (/jewel/i.test(e.tl) ? '' : domOf(e) === 'both' ? ' · Watches &amp; Jewellery' : domOf(e) === 'jewellery' ? ' · Jewellery' : '') + '</dd></div><div><dt>Exhibitors</dt><dd>' + esc(e.exh || '—') + '</dd></div><div><dt>Open to</dt><dd>' + (e.closed ? 'Trade only' : e.press || /trade/i.test(e.tl || '') ? 'Trade &amp; Public' : 'Public') + '</dd></div>' + (e.press ? '<div><dt>Trade days</dt><dd>' + esc(e.press) + '</dd></div>' : '') + (e.pub ? '<div><dt>Public days</dt><dd>' + esc(e.pub) + '</dd></div>' : '') + (!e.closed && (e.free || e.fee != null) ? '<div><dt>Public admission</dt><dd>' + (e.free ? 'Free' : esc(e.cur + ' ' + (e.fee % 1 ? e.fee.toFixed(2) : e.fee))) + '</dd></div>' : '') + (!e.closed && e.vurl ? '<div><dt>Visitor information</dt><dd><a class="ul" href="' + esc(e.vurl) + '" target="_blank" rel="noopener">Visitor page ↗</a></dd></div>' : '') + (!e.closed && e.vmail ? '<div><dt>Visitor contact</dt><dd><a class="ul" href="mailto:' + esc(e.vmail) + '">' + esc(e.vmail) + '</a></dd></div>' : '') + '<div><dt>Organiser</dt><dd>' + esc(e.org || '—') + '</dd></div></dl>'
    + (e.site ? '<a href="' + esc(e.site) + '" target="_blank" rel="noopener" class="btn btn-navy" style="margin-top:28px;width:100%;justify-content:center">Visit official website <svg class="arr" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg></a>' : '')
    + '<div class="k" style="font-size:11px;margin-top:22px">My agenda on The Watch Calendar</div>' + saveBtn(e.id, true) + '<p style="margin:8px 0 0;font-size:12px;color:var(--muted-d2,#8a8a8a)">' + (soonAuth() ? 'Your personal list on this site. Free accounts coming soon.' : 'Your personal list on this site, kept in your free account.') + '</p>' + manageLink(e.id) + placeLinkFor(e)
    + '<div style="margin-top:28px;padding-top:24px;border-top:1px solid var(--line)"><div class="k" style="font-size:11px">Add to my phone or computer</div><p style="margin:6px 0 0;font-size:12px;color:var(--muted-d2,#8a8a8a)">Adds it to the calendar app on your device. No account needed.</p><div style="margin-top:12px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px"><a class="act" target="_blank" rel="noopener" href="' + esc(gcal(e)) + '">Google</a><button class="act" data-act="ics" data-id="' + e.id + '">Apple</button><a class="act" target="_blank" rel="noopener" href="' + esc(outlook(e)) + '">Outlook</a></div></div>'
    + '<div style="margin-top:24px;padding-top:24px;border-top:1px solid var(--line)"><div class="k" style="font-size:11px">Share</div><div style="margin-top:12px;display:flex;gap:8px">'
    + '<a class="act round" target="_blank" rel="noopener" aria-label="Share on LinkedIn" href="https://www.linkedin.com/sharing/share-offsite/?url=' + shareUrl + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/></svg></a>'
    + '<a class="act round" target="_blank" rel="noopener" aria-label="Share on WhatsApp" href="https://wa.me/?text=' + encodeURIComponent(e.n + ' – ' + range(e.s, e.e) + ' ') + shareUrl + '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/></svg></a>'
    + '<button class="act" data-act="copy" style="flex:1 1 auto;border-radius:999px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Copy link</button></div></div></aside></div>'
    + (more.length ? '<section class="reveal" style="margin-top:120px"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:16px"><h2 class="sec" style="margin:0;font-size:44px">You may also like</h2><a href="/" class="ul k">All events</a></div><div style="margin-top:36px;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:24px">'
      + more.map((x, i) => '<a href="/event/' + x.id + '" class="card reveal" style="--d:' + i * 120 + 'ms;min-height:0;padding:28px;gap:10px"><div class="k" style="font-size:11px">' + range(x.s, x.e) + ' · ' + esc(x.city) + '</div><div style="display:flex;justify-content:space-between;align-items:center;gap:12px"><span style="font-size:18px;font-weight:600">' + esc(x.n) + '</span>' + ARR + '</div></a>').join('') + '</div></section>' : '')
    + '</main><div style="height:80px"></div>' + footer(false);
}
/* rolling digits, like the reels of a chronograph totaliser */
function reels(str, n0) { return String(str).split('').map((c) => /\d/.test(c) ? '<span class="rl" aria-hidden="true"><span class="rli" style="--n:' + (n0 == null ? c : n0) + '" data-v="' + c + '">' + '0123456789'.split('').map((x) => '<span>' + x + '</span>').join('') + '</span></span>' : '<span aria-hidden="true">' + c + '</span>').join('') + '<span class="sr">' + str + '</span>'; }
function setReels(el, str) {
  const r = el.querySelectorAll('.rli');
  if (r.length !== String(str).replace(/\D/g, '').length) { el.innerHTML = reels(str); return; }
  let k = 0; String(str).split('').forEach((c) => { if (/\d/.test(c)) { const x = r[k++]; if (x.dataset.v !== c) { x.dataset.v = c; x.style.setProperty('--n', c); } } });
  const sr = el.querySelector('.sr'); if (sr) sr.textContent = str;
}
function heroCD() {
  const now = Date.now();
  const soon = (l) => l.filter((e) => e && T(e.s) + 7 * 3600e3 > now).sort((a, b) => T(a.s) - T(b.s))[0];
  // the flagship fair first; otherwise the next major trade fair
  return soon([byId['watches-and-wonders-geneva-2027-2027-04']]) || soon(upcoming().filter((e) => e.t === 'fairs' && e.closed)) || null;
}
function tickHeroCD() {
  const el = document.getElementById('hcd'); if (!el) return;
  let t = Math.max(0, Math.floor((T(el.dataset.start) + 7 * 3600e3 - Date.now()) / 1000));
  const pad = (x) => (x < 10 ? '0' : '') + x;
  const d = Math.floor(t / 86400); t -= d * 86400; const h = Math.floor(t / 3600); t -= h * 3600; const m = Math.floor(t / 60); const sec = t - m * 60;
  [['d', String(d)], ['h', pad(h)], ['m', pad(m)], ['s', pad(sec)]].forEach(([k, v]) => { const b = el.querySelector('[data-u=' + k + ']'); if (b) setReels(b, v); });
}
function tickCountdown() {
  const el = document.getElementById('cd'); if (!el) return;
  if (!el.dataset.start) { el.innerHTML = ''; return; }
  let t = Math.max(0, Math.floor((T(el.dataset.start) - 2 * 3600e3 + 9 * 3600e3 - Date.now()) / 1000));
  if (t <= 0) { el.innerHTML = el.dataset.when ? '<p class="cdl" style="font-size:28px">' + esc(el.dataset.when) + '</p>' : ''; return; }
  const pad = (x) => (x < 10 ? '0' : '') + x;
  const d = Math.floor(t / 86400); t -= d * 86400; const h = Math.floor(t / 3600); t -= h * 3600; const m = Math.floor(t / 60); const s = t - m * 60;
  el.innerHTML = '<p class="cdl">Starts in</p><div><b>' + d + '</b><span>Days</span></div><div><b>' + pad(h) + '</b><span>Hours</span></div><div><b>' + pad(m) + '</b><span>Minutes</span></div><div><b>' + pad(s) + '</b><span>Seconds</span></div>';
}

/* ---------------- AGENDA ---------------- */
const A = { mi: 0, sel: '', hidden: {} };
function agMonths() { return [...new Set(upcoming().map((e) => e.s.slice(0, 7)))].sort(); }
// Edition home: a full-width serif title with a swinging pocket watch (after July 01), a big numbered
// what / where / when list and a scrolling invitation band (after geex-arts).
function pageHomeEdition() {
  const up = upcoming(); const next = up[0];
  const countries = new Set(up.map((e) => e.country)).size;
  const hl = ['watches-and-wonders-geneva-2027-2027-04', 'geneva-watch-days-2027-09', 'dubai-watch-week-2027-11'].map((id) => byId[id]).filter(Boolean);
  const w = (t, i, cls) => '<span class="ehw' + (cls ? ' ' + cls : '') + '"><span style="--i:' + i + '">' + t + '</span></span>';
  const row = (n, href, word, txt) => '<a class="eli' + (n === 1 ? ' on' : '') + '" href="' + href + '" data-i="' + (n - 1) + '"><span class="elnum">' + n + '</span><span class="elw"><span class="elwi"><span>' + word + '</span><span aria-hidden="true"><em>' + word + '</em></span></span></span><span class="elarr" aria-hidden="true">→</span><span class="eld">' + txt + '</span></a>';
  const prev = (i, art, title, pts, cta, href) => '<div class="elp' + (i === 0 ? ' on' : '') + '" data-i="' + i + '"><div class="elpa">' + guideArt(art) + '</div><div class="elpt"><div class="k">' + title + '</div><ul>' + pts.map((t) => '<li>' + t + '</li>').join('') + '</ul><a href="' + href + '" class="btn btn-gold" tabindex="-1">' + cta + ' ' + ARR + '</a></div></div>';
  const mq = '<span>Watch fairs, shows and more</span><i></i><span><em>All in one place</em></span><i></i><span>Checked by our team</span><i></i>';
  return '<section class="dark ehero">' + header('home')
    + '<div class="ehwrap"><div class="ehdial" aria-hidden="true">' + sketchSVG({ P: '#FFFFFF', G: '#FF5B2E', L: '#8A8A8A', nofig: true }) + '</div>'
    + '<div class="eyebrow in ehey">The international watch events calendar</div>'
    + '<h1 class="ehtitle"><span class="ehl">' + w('Watch', 0) + ' ' + w('fairs,', 1) + ' ' + w('shows', 2) + ' <span style="white-space:nowrap">' + w('and', 3) + ' ' + w('more.', 4) + '</span></span><span class="ehl ehl2">' + w('<em>All in one place.</em>', 5) + '</span></h1>'
    + '<div class="ehfoot"><p class="lead in d2">Plan which events to attend with dates, venues and direct links to organisers’ websites.</p>'
    + '<div class="in d3 ehbtns"><a href="/events" class="btn btn-gold">Browse the calendar ' + ARR + '</a></div>'
    + (next ? '<a class="nextup in d4" href="/event/' + next.id + '"><span class="dot"></span><span>Next up · <b>' + esc(next.n) + '</b> · ' + whenOf(next).replace('Starts in', 'in').toLowerCase() + '</span></a>' : '') + '</div></div>'
    + '<div class="ehstats"><div><b>' + up.length + '</b>upcoming events</div><div><b>' + countries + '</b>countries</div><div><b>100%</b>linked to official sources</div><div><b>48 h</b>to check every new listing</div></div></section>'
    + '<section class="elist" id="calendar"><div class="wrap-l"><div class="eyebrow reveal">Three-way search</div><div class="elgrid"><div class="ellist reveal">'
    + row(1, '/events', 'What?', 'Watches, jewellery or both') + row(2, '/map', 'Where?', 'Spin the globe, pick a country') + row(3, '/agenda', 'When?', 'The whole year, month by month')
    + row(4, '/brands', 'Who?', 'Search by brand').replace('class="eli"', 'class="eli eli-s"')
    + '</div><div class="elprev reveal" aria-hidden="true">'
    + prev(0, 'cal', 'The list', ['Choose watches, jewellery or both', 'Narrow it down by region or month', 'Search a fair, a city or a brand'], 'Find events', '/events')
    + prev(1, 'map', 'The world map', ['Click a red country to fly in', 'Pick a city to see what is on', 'Drag and zoom around the watch world'], 'Open the map', '/map')
    + prev(2, 'ag', 'The agenda', ['Each bar is an event, its length its duration', 'Spot the busy weeks at a glance', 'Add any fair to your own calendar'], 'Open the agenda', '/agenda')
    + prev(3, 'brands', 'The brands', ['Every brand taking part in a fair', 'See where and when each one exhibits', 'From independents to the big houses'], 'Search by brand', '/brands')
    + '</div></div></div></section>'
    + '<section class="dark espin grow"><div class="wrap-l espg"><div class="reveal"><div class="eyebrow">How we work</div><h2 class="sec" style="margin-top:20px">Checked like <em class="g">a movement.</em></h2><p class="lead">Every listing is taken apart before it goes live: dates, venue, official source, who sent it. If one part is wrong, it doesn’t tick.</p><a href="/about" class="btn btn-ghost" style="margin-top:36px">How it works ' + ARR + '</a></div>'
    + '<div class="spin" aria-hidden="true"><div class="spini"><div class="spf">' + dialSVG('spin') + '</div><div class="spb"><img src="/images/movement-sketch.webp" alt="" width="800" height="800" loading="lazy"></div></div><div class="spsh"></div></div></div>'
    + '<p class="espc">Movement drawing: H. C. Brearley, 1919 · public domain</p></section>'
    + '<div class="hlw"><section class="wrap hl" style="padding-top:40px;padding-bottom:120px"><div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px"><div><div class="eyebrow reveal">Highlights</div><h2 class="sec reveal">Key dates</h2></div><a href="/events" class="ul" style="font-size:12px;letter-spacing:.16em;text-transform:uppercase">Explore all events</a></div>'
    + '<div class="cards">' + hl.map((e, i) => { const x = dm(e.s, e.e); return '<a href="/event/' + e.id + '" class="card reveal" style="--d:' + i * 140 + 'ms"><div class="k">' + esc(e.tl) + ' · ' + esc(e.city) + '</div><div class="serif" style="margin-top:28px;font-size:56px;line-height:1">' + (e.tbc ? 'TBA' : x.days) + '</div><div class="k" style="margin-top:6px;font-size:14px">' + (e.tbc ? 'Expected ' : '') + ML[+e.s.slice(5, 7) - 1] + ' ' + e.s.slice(0, 4) + '</div><div style="margin-top:auto;padding-top:20px;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:flex-end;gap:16px"><span style="font-size:17px;font-weight:600;line-height:1.3">' + esc(e.n) + '</span>' + ARR + '</div></a>'; }).join('') + '</div></section></div>'
    + '<section class="emq" aria-label="Organising a watch event? Submit it, it is free."><div class="emqt" aria-hidden="true"><div>' + mq + mq + '</div></div><a href="/add" class="emqc"><span>Submit<br>your event</span></a><p>Organising a watch event? It’s free, and online within 48 hours.</p></section>'
    + footer(false);
}
// A watch dial drawn in code: roman numerals, minute track, small seconds; the hands follow Geneva time.
// Hero: a jump-hour pocket watch (after a "Système breveté" guichet watch). The hour and minutes
// show in two windows, a small seconds dial ticks below, and the bow lets it hang and swing.
function guichetSVG() {
  const T = {}; try { new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: false }).formatToParts(new Date()).forEach((x) => { T[x.type] = +x.value; }); } catch (x) { const n = new Date(); T.hour = n.getHours(); T.minute = n.getMinutes(); T.second = n.getSeconds(); }
  const hh = String((T.hour % 12) || 12), mm = String(T.minute).padStart(2, '0');
  let o = '';
  // bow (ring to hang it), pendant and knurled crown
  o += '<ellipse cx="200" cy="-58" rx="40" ry="34" stroke-width="5"/><ellipse cx="200" cy="-58" rx="31" ry="25" stroke-width="1.2"/>';
  o += '<rect x="181" y="-34" width="38" height="30" rx="7" stroke-width="2.2"/>' + [186, 191, 196, 201, 206, 211].map((x) => '<line x1="' + x + '" y1="-31" x2="' + x + '" y2="-7" stroke-width="1"/>').join('');
  o += '<path d="M188 -4 L188 8 Q200 14 212 8 L212 -4" stroke-width="2.2"/>';
  // case: two rims and a fine reeded band
  o += '<circle cx="200" cy="200" r="196" stroke-width="5"/><circle cx="200" cy="200" r="184" stroke-width="1.4"/>';
  for (let k = 0; k < 120; k++) { const a = k * 3 * Math.PI / 180; o += '<line x1="' + (200 + 189 * Math.sin(a)).toFixed(1) + '" y1="' + (200 - 189 * Math.cos(a)).toFixed(1) + '" x2="' + (200 + 193 * Math.sin(a)).toFixed(1) + '" y2="' + (200 - 193 * Math.cos(a)).toFixed(1) + '" stroke-width=".7"/>'; }
  o += '<circle cx="200" cy="200" r="170" stroke-width=".8"/>';
  // inscription with an oval cartouche, as on old "système breveté" dials
  o += '<path id="gArc" d="M70 190 A132 132 0 0 1 330 190" stroke="none"/>';
  o += '<g fill="currentColor" stroke="none" font-family="Gloock,Georgia,serif" font-size="19"><text><textPath href="#gArc" startOffset="21%" text-anchor="middle">Calendrier</textPath></text><text><textPath href="#gArc" startOffset="79%" text-anchor="middle">Genève</textPath></text></g>';
  o += '<ellipse cx="200" cy="82" rx="27" ry="15" stroke-width="1.3"/><text x="200" y="88" text-anchor="middle" fill="currentColor" stroke="none" font-family="Gloock,Georgia,serif" font-size="15">TWC</text>';
  // engraved sprays left and right: a stem of dots with small leaves
  const spray = (sx) => { let g = ''; for (let k = 0; k < 15; k++) { const t = k / 14, y = 132 + t * 150, x = 200 + sx * (92 + Math.sin(t * Math.PI * 1.6) * 16); g += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (k % 3 ? 1.3 : 2.1) + '" fill="currentColor" stroke="none"/>'; if (k % 3 === 1) { const lx = x + sx * 13; g += '<path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + ' Q' + (x + sx * 9).toFixed(1) + ' ' + (y - 10).toFixed(1) + ' ' + lx.toFixed(1) + ' ' + (y - 4).toFixed(1) + ' Q' + (x + sx * 7).toFixed(1) + ' ' + (y + 2).toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + 'Z" stroke-width=".9"/>'; } } return g + '<circle cx="' + (200 + sx * 98) + '" cy="208" r="4" fill="var(--gold)" stroke="none"/>'; };
  o += spray(-1) + spray(1);
  // the guichet: an arched frame with two windows
  o += '<path d="M152 270 L152 140 Q152 110 200 104 Q248 110 248 140 L248 270 Z" stroke-width="2.4"/><path d="M160 262 L160 142 Q160 117 200 112 Q240 117 240 142 L240 262 Z" stroke-width=".8"/>';
  o += '<rect x="170" y="130" width="60" height="58" rx="3" stroke-width="1.6"/><rect x="170" y="196" width="60" height="58" rx="3" stroke-width="1.6"/>';
  o += '<g fill="currentColor" stroke="none" font-family="Gloock,Georgia,serif" font-size="48" text-anchor="middle"><text class="dg dg-h" x="200" y="177">' + hh + '</text><text class="dg dg-m" x="200" y="243">' + mm + '</text></g>';
  // small seconds
  o += '<circle cx="200" cy="312" r="27" stroke-width="1.2"/><circle cx="200" cy="312" r="20" stroke-width=".6" stroke-dasharray="1 4.2"/>';
  o += '<line class="dh-s" x1="200" y1="318" x2="200" y2="290" stroke="var(--gold)" stroke-width="1.6" style="transform-origin:200px 312px;transform:rotate(' + T.second * 6 + 'deg)"/><circle cx="200" cy="312" r="2.6" fill="var(--gold)" stroke="none"/>';
  return '<svg class="dial-hero" viewBox="0 -200 400 600" fill="none" stroke="currentColor">' + o + '</svg>';
}
function dialSVG(k) {
  const T = {}; try { new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: false }).formatToParts(new Date()).forEach((x) => { T[x.type] = +x.value; }); } catch (x) { const n = new Date(); T.hour = n.getHours(); T.minute = n.getMinutes(); T.second = n.getSeconds(); }
  const aH = (T.hour % 12) * 30 + T.minute * .5, aM = T.minute * 6 + T.second * .1, aS = T.second * 6;
  const R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  let t = '';
  for (let i = 0; i < 60; i++) { const a = i * 6 * Math.PI / 180, r1 = 182, r2 = i % 5 ? 174 : 166; t += '<line x1="' + (200 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (200 - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (200 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (200 - r2 * Math.cos(a)).toFixed(1) + '" stroke-width="' + (i % 5 ? .8 : 1.6) + '"/>'; }
  const num = R.map((n, i) => { if (i === 6) return ''; const a = i * 30 * Math.PI / 180; return '<text x="' + (200 + 138 * Math.sin(a)).toFixed(1) + '" y="' + (200 - 138 * Math.cos(a) + 10).toFixed(1) + '" text-anchor="middle" transform="rotate(' + i * 30 + ' ' + (200 + 138 * Math.sin(a)).toFixed(1) + ' ' + (200 - 138 * Math.cos(a)).toFixed(1) + ')">' + n + '</text>'; }).join('');
  let pocket = '';
  if (k === 'hero') {
    pocket = '<rect x="189" y="-16" width="22" height="22" rx="3" stroke-width="2"/><rect x="181" y="-40" width="38" height="26" rx="6" stroke-width="2"/>' + [187, 193, 199, 205, 211].map((x) => '<line x1="' + x + '" y1="-37" x2="' + x + '" y2="-17" stroke-width=".8"/>').join('')
      + '<ellipse cx="200" cy="-62" rx="30" ry="24" stroke-width="3"/>';
    for (let j = 0; j < 8; j++) { const y = -92 - j * 14; pocket += j % 2 ? '<ellipse cx="200" cy="' + y + '" rx="3.2" ry="9" stroke-width="2.2"/>' : '<ellipse cx="200" cy="' + y + '" rx="6.5" ry="9" stroke-width="2.2"/>'; }
  }
  return '<svg class="dial-' + k + '" viewBox="' + (k === 'hero' ? '0 -200 400 600' : '0 0 400 400') + '" fill="none" stroke="currentColor">' + pocket + '<circle cx="200" cy="200" r="196" stroke-width="1"/><circle cx="200" cy="200" r="188" stroke-width="2.5"/><circle cx="200" cy="200" r="160" stroke-width=".6" stroke-dasharray="2 5"/>' + t
    + '<g fill="currentColor" stroke="none" font-family="Inter,system-ui,sans-serif" font-size="30">' + num + '</g>'
    + '<text x="200" y="128" text-anchor="middle" fill="currentColor" stroke="none" font-family="Inter,system-ui,sans-serif" font-style="italic" font-size="17">The Watch Calendar</text><text x="200" y="146" text-anchor="middle" fill="currentColor" stroke="none" font-size="7.5" letter-spacing="3" opacity=".7">GENÈVE</text>'
    + '<circle cx="200" cy="278" r="34" stroke-width="1"/><circle cx="200" cy="278" r="26" stroke-width=".6" stroke-dasharray="1 4"/><line class="dh-s" x1="200" y1="284" x2="200" y2="250" stroke="var(--gold)" stroke-width="1.4" style="transform-origin:200px 278px;transform:rotate(' + aS + 'deg)"/><circle cx="200" cy="278" r="2.5" fill="var(--gold)" stroke="none"/>'
    + '<path class="dh-h" d="M200 214 L194 200 L200 112 L206 200 Z" fill="currentColor" stroke="none" style="transform-origin:200px 200px;transform:rotate(' + aH + 'deg)"/><path class="dh-m" d="M200 218 L196 200 L200 52 L204 200 Z" fill="currentColor" stroke="none" style="transform-origin:200px 200px;transform:rotate(' + aM + 'deg)"/><circle cx="200" cy="200" r="6" fill="var(--gold)" stroke="none"/></svg>';
}
// Black and red look: a slowly turning dial behind the title of every inner page.
function edDecor() {
  if (!isEdition() || location.pathname === '/') return;
  const sec = document.querySelector('#app section.dark'); if (!sec || sec.querySelector('.hwm')) return;
  sec.classList.add('edh');
  sec.insertAdjacentHTML('beforeend', '<div class="hwm" aria-hidden="true">' + dialSVG('wm') + '</div>');
  const P = location.pathname, ev = P.startsWith('/event/') && byId[decodeURIComponent(P.slice(7))];
  const word = ev ? ev.city : { '/events': 'Events', '/agenda': 'Agenda', '/map': 'World', '/brands': 'Brands', '/about': 'About', '/add': 'Submit', '/past': 'Archive', '/guide': 'Guide', '/account': 'Account', '/organisers': 'Organisers', '/watch-fairs': 'World' }[P] || (P.startsWith('/watch-fairs/') && (placeBySlug(P.slice(13)) || {}).name);
  if (word && !['/events', '/agenda', '/map', '/brands', '/past'].includes(P)) sec.insertAdjacentHTML('beforeend', '<div class="edbig" aria-hidden="true"><span>' + esc(word) + ' · ' + esc(word) + ' · ' + esc(word) + '</span></div>');
}
// Black and red look, motion after geex-arts: panels slide over each other and the one underneath
// sinks back; big outlined words drift sideways; the event photo opens up as it reaches the middle.
function edMotion() {
  if (!isEdition()) return;
  const H = innerHeight;
  const st = [...document.querySelectorAll('#app .stk')];
  st.forEach((el, i) => {
    const h = el.offsetHeight; el.style.top = Math.min(0, H - h) + 'px'; el.style.zIndex = 2 + i;
    const nx = st[i + 1]; let c = 0;
    if (nx) { const t = nx.getBoundingClientRect().top; c = Math.max(0, Math.min(1, (H * .6 - t) / (H * .6))); }
    el.style.setProperty('--c', c.toFixed(3));
  });
  document.querySelectorAll('#app .edbig').forEach((el) => {
    const r = el.getBoundingClientRect(); const k = (r.top + r.height / 2) / H; el.style.setProperty('--k', k.toFixed(3));
  });
  document.querySelectorAll('#app .grow').forEach((el) => { const r = el.getBoundingClientRect(); const g = Math.max(0, Math.min(1, (H - r.top) / (H * .7))); el.style.setProperty('--g', g.toFixed(3)); });
  const cv = document.querySelector('#app .cover-wrap');
  if (cv) { const r = cv.getBoundingClientRect(); const k = Math.max(0, Math.min(1, 1 - (r.top - H * .15) / (H * .6))); cv.style.setProperty('--o', k.toFixed(3)); }
}
let edRaf = 0;
const edTick = () => { if (!edRaf) edRaf = requestAnimationFrame(() => { edRaf = 0; edMotion(); }); };
window.addEventListener('scroll', edTick, { passive: true });
window.addEventListener('resize', edTick);
// Black and red look, after danilodemarco.com: a curtain crosses the screen between pages,
// link labels roll up on hover, and page titles arrive letter by letter.
const ED_NAMES = { '/': 'Home', '/events': 'Events', '/agenda': 'Agenda', '/map': 'World map', '/brands': 'Brands', '/about': 'About', '/add': 'Submit Event', '/past': 'Archive', '/guide': 'How it works', '/account': 'Account', '/admin': 'Admin', '/legal': 'Legal', '/organisers': 'For organisers', '/watch-fairs': 'Watch fairs by country' };
function edCurtain(href) {
  let c = document.getElementById('edcur');
  if (!c) { document.body.insertAdjacentHTML('beforeend', '<div id="edcur" aria-hidden="true"><div class="edcw"></div><i></i></div>'); c = document.getElementById('edcur'); }
  const path = href.split('#')[0].split('?')[0], ev = path.startsWith('/event/') && byId[decodeURIComponent(path.slice(7))];
  c.querySelector('.edcw').textContent = ev ? ev.n : (ED_NAMES[path] || 'The Watch Calendar');
  c.className = 'in';
  setTimeout(() => { go(href); scrollTo(0, 0); c.className = 'out'; setTimeout(() => { c.className = ''; }, 700); }, 560);
}
function edRoll(root) {
  root.querySelectorAll('.nl, .btn, .ft nav a, .elarr').forEach((a) => {
    if (a.dataset.rl || a.classList.contains('elarr')) return; a.dataset.rl = '1';
    const tn = [...a.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); if (!tn) return;
    const t = tn.textContent.trim(); const sp = document.createElement('span'); sp.className = 'rlx';
    sp.innerHTML = '<span>' + esc(t) + '</span><span aria-hidden="true">' + esc(t) + '</span>'; a.replaceChild(sp, tn); if (/\s$/.test(tn.textContent)) sp.after(' ');
  });
}
function edSplit(root) {
  root.querySelectorAll('h1.big, h2.sec').forEach((h) => {
    if (h.dataset.sp) return; h.dataset.sp = '1'; let i = 0;
    const walk = (n) => { [...n.childNodes].forEach((c) => {
      if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) { f.append(w); return; } const ws = document.createElement('span'); ws.className = 'spw'; [...w].forEach((ch) => { const cs = document.createElement('span'); cs.className = 'spc'; cs.style.setProperty('--ci', i++); cs.textContent = ch; ws.append(cs); }); f.append(ws); }); c.replaceWith(f); }
      else if (c.nodeType === 1 && !c.matches('svg')) walk(c);
    }); };
    walk(h); h.setAttribute('aria-label', h.textContent);
  });
}
let elTimer = 0;
function elSet(i) {
  document.querySelectorAll('#app .eli').forEach((a) => a.classList.toggle('on', +a.dataset.i === i));
  document.querySelectorAll('#app .elp').forEach((p) => p.classList.toggle('on', +p.dataset.i === i));
}
function elInit() {
  clearInterval(elTimer); const box = document.querySelector('#app .ellist'); if (!box) return;
  let hold = false;
  box.querySelectorAll('.eli').forEach((a) => { const f = () => { hold = true; elSet(+a.dataset.i); }; a.addEventListener('mouseenter', f); a.addEventListener('focus', f); });
  box.addEventListener('mouseleave', () => { hold = false; });
  elTimer = setInterval(() => { if (hold || !document.body.contains(box)) return; const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const cur = +(box.querySelector('.eli.on') || { dataset: { i: 0 } }).dataset.i; elSet((cur + 1) % 3); }, 4200);
}
function tickDials() {
  if (!document.querySelector('.dh-h, .dh-s')) return;
  const P = {}; try { new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: 'numeric', minute: 'numeric', second: 'numeric', hour12: false }).formatToParts(new Date()).forEach((x) => { P[x.type] = +x.value; }); } catch (x) { const n = new Date(); P.hour = n.getHours(); P.minute = n.getMinutes(); P.second = n.getSeconds(); }
  const h = (P.hour % 12) * 30 + P.minute * .5, m = P.minute * 6 + P.second * .1, sc = P.second * 6;
  // hands always move forward: at the top of the minute the second hand carries on past 360°
  const turn = (sel, a) => document.querySelectorAll(sel).forEach((e) => { const p = e.dataset.a ? +e.dataset.a : a; const n = p + ((a - p % 360) % 360 + 360) % 360; e.dataset.a = n; e.style.transform = 'rotate(' + n + 'deg)'; });
  turn('.dh-h', h); turn('.dh-m', m); turn('.dh-s', sc);
  const gh = String((P.hour % 12) || 12), gm = String(P.minute).padStart(2, '0');
  document.querySelectorAll('.dg-h').forEach((e) => { if (e.textContent !== gh) e.textContent = gh; });
  document.querySelectorAll('.dg-m').forEach((e) => { if (e.textContent !== gm) e.textContent = gm; });
}
setInterval(tickDials, 1000);
function pageAgenda() {
  return '<section class="dark">' + header('agenda') + '<div class="wrap-l" style="padding-top:72px;padding-bottom:56px"><div class="eyebrow in">Agenda</div><h1 class="big in d1">Every fair, <em class="g">at a glance.</em></h1><div id="aghead"></div></div></section><main class="wrap-l" style="padding-top:48px;padding-bottom:120px" id="agbody"></main>' + footer(false);
}
function renderAgenda() {
  const months = agMonths(); A.mi = Math.max(0, Math.min(months.length - 1, A.mi));
  const ym = months[A.mi]; const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  const ms = Date.UTC(y, m - 1, 1), me = Date.UTC(y, m, 0);
  const vis = (e) => !A.hidden[e.t];
  const up = upcoming();
  const inM = up.filter((e) => T(e.s) <= me && T(e.e) >= ms && vis(e));
  if (!A.sel || !inM.some((e) => e.id === A.sel)) A.sel = inM[0] ? inM[0].id : '';
  const counts = months.map((k) => up.filter((e) => e.s.slice(0, 7) === k && vis(e)).length);
  const mx = Math.max(1, ...counts);
  document.getElementById('aghead').innerHTML = '<div style="margin-top:52px;display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px"><div style="display:flex;align-items:center;gap:18px"><button class="navb" data-act="agprev" aria-label="Previous month"' + (A.mi === 0 ? ' disabled' : '') + '><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg></button><h2 aria-live="polite" class="serif" style="margin:0;min-width:min(330px,52vw);text-align:center;font-size:clamp(34px,5vw,56px);line-height:1;color:var(--gold)">' + ML[m - 1] + ' ' + y + '</h2><button class="navb" data-act="agnext" aria-label="Next month"' + (A.mi === months.length - 1 ? ' disabled' : '') + '><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div><p style="margin:0;font-size:14px;color:var(--muted-d)">' + inM.length + (inM.length === 1 ? ' event this month' : ' events this month') + '</p></div>'
    + '<div class="strip" role="group" aria-label="Jump to a month">' + months.map((k, j) => { const mm = +k.slice(5); return '<button class="sm' + (j === A.mi ? ' on' : '') + '" data-act="agm" data-v="' + j + '" aria-pressed="' + (j === A.mi) + '" aria-label="' + ML[mm - 1] + ' ' + k.slice(0, 4) + ', ' + counts[j] + ' events"><span style="height:72px;width:100%;display:flex;align-items:flex-end;justify-content:center"><span class="h" style="height:' + Math.max(4, Math.round(counts[j] / mx * 68)) + 'px;animation-delay:' + j * 60 + 'ms"></span></span><span class="serif" style="font-size:22px;line-height:1">' + counts[j] + '</span><span style="font-size:11px;letter-spacing:.14em;text-transform:uppercase">' + MS[mm - 1] + (mm === 1 || j === 0 ? ' ’' + k.slice(2, 4) : '') + '</span></button>'; }).join('') + '</div>';
  const dowI = (new Date(ms).getUTCDay() + 6) % 7; let ws = ms - dowI * DAY; let weeks = '';
  const t0 = today();
  while (ws <= me) {
    const we = ws + 6 * DAY; let bg = '';
    for (let k = 0; k < 7; k++) { const t = ws + k * DAY; const dt = new Date(t); const out = dt.getUTCMonth() !== m - 1; const isT = ISO(t) === t0; bg += '<div class="' + (out ? 'out' : k >= 5 ? 'we' : '') + (isT ? ' today' : '') + '"><span>' + dt.getUTCDate() + '</span>' + (isT ? '<span style="margin-left:8px;width:auto;height:auto;background:none;color:#8A6A2E;font-size:10px;letter-spacing:.16em;text-transform:uppercase">Today</span>' : '') + '</div>'; }
    const lst = up.filter((e) => T(e.s) <= we && T(e.e) >= ws && vis(e)).sort((a, b) => (T(a.s) - T(b.s)) || (T(b.e) - T(a.e)));
    const laneEnd = [];
    const bars = lst.map((e, n) => {
      const s = Math.max(T(e.s), ws), en = Math.min(T(e.e), we);
      let lane = laneEnd.findIndex((x) => x < s); if (lane < 0) { lane = laneEnd.length; laneEnd.push(en); } else laneEnd[lane] = en;
      const col = Math.round((s - ws) / DAY) + 1, span = Math.round((en - s) / DAY) + 1; const c = TY[e.t];
      const cl = T(e.s) < ws, cr = T(e.e) > we; const isS = e.id === A.sel;
      return '<button class="ebar" data-act="agsel" data-id="' + e.id + '" title="' + esc(e.n + ', ' + range(e.s, e.e)) + '" style="grid-column:' + col + ' / span ' + span + ';grid-row:' + (lane + 1) + ';margin:0 ' + (cr ? 0 : 4) + 'px 0 ' + (cl ? 0 : 4) + 'px;border-radius:' + (cl ? 0 : 6) + 'px ' + (cr ? 0 : 6) + 'px ' + (cr ? 0 : 6) + 'px ' + (cl ? 0 : 6) + 'px;background:' + c[1] + ';color:' + c[2] + ';animation-delay:' + n * 40 + 'ms;box-shadow:' + (isS ? '0 0 0 2px #fff,0 0 0 4px #B8975A' : c[3]) + (e.tbc ? ';background-image:repeating-linear-gradient(135deg,transparent 0 8px,rgba(255,255,255,.18) 8px 12px)' : '') + '">' + (cl ? '← ' : '') + esc(e.n) + '</button>';
    }).join('');
    weeks += '<div class="wk">' + (lst.length >= 4 ? '<span class="busy"><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>Busy week · ' + lst.length + ' events</span>' : '') + '<div class="wkbg" aria-hidden="true">' + bg + '</div><div class="wkfg" style="--mh:' + Math.max(130, 60 + laneEnd.length * 35) + 'px;--mhm:' + Math.max(64, 40 + laneEnd.length * 23) + 'px">' + bars + '</div></div>';
    ws += 7 * DAY;
  }
  const se = byId[A.sel];
  const legend = Object.keys(TY).map((k) => '<button class="leg' + (A.hidden[k] ? ' off' : '') + '" data-act="agleg" data-v="' + k + '" aria-pressed="' + !A.hidden[k] + '"><span class="sw" style="background:' + TY[k][1] + ';box-shadow:' + TY[k][3] + '"></span>' + TY[k][0] + '</button>').join('');
  document.getElementById('agbody').innerHTML = '<div role="group" aria-label="Show event types" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><span class="k" style="font-size:11px;margin-right:8px">Show</span>' + legend + '</div>'
    + '<div style="margin-top:32px;display:flex;flex-wrap:wrap;gap:40px;align-items:flex-start"><div style="flex:999 1 720px;min-width:0;overflow-x:auto"><div class="cal"><div class="dow" aria-hidden="true">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => '<div>' + d + '</div>').join('') + '</div>' + weeks + '</div></div>'
    + '<aside aria-label="Event details" style="flex:1 1 300px;display:flex;flex-direction:column;gap:32px">'
    + (se ? '<div class="pane"><span style="display:inline-flex;align-items:center;min-height:28px;padding:0 12px;border-radius:999px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;background:' + TY[se.t][1] + ';color:' + TY[se.t][2] + ';box-shadow:' + TY[se.t][3] + '">' + esc(se.tl) + '</span><h3 class="serif" style="margin:20px 0 0;font-size:32px;line-height:1.1">' + esc(se.n) + '</h3><p style="margin:12px 0 0;font-size:16px;font-weight:600">' + range(se.s, se.e) + '</p><div style="margin-top:14px;display:inline-flex;align-items:center;gap:10px;font-size:13px;color:var(--muted)"><span class="dot" style="width:7px;height:7px;background:#B8975A"></span>' + whenOf(se) + '</div>'
      + '<dl class="facts"><div><dt>Duration</dt><dd>' + dur(se) + '</dd></div><div><dt>Where</dt><dd>' + esc(place(se)) + '</dd></div><div><dt>Exhibitors</dt><dd>' + esc(se.exh || '—') + '</dd></div></dl>' + (se.tbc ? '<p class="tag" style="margin:16px 0 0;color:#8A3F06">Dates to be confirmed</p>' : '')
      + '<a href="/event/' + se.id + '" class="btn btn-navy" style="margin-top:24px;width:100%;justify-content:center;min-height:50px;font-size:14px">View event ' + ARR + '</a><a href="' + esc(gcal(se)) + '" target="_blank" rel="noopener" class="btn btn-line" style="margin-top:10px;width:100%;justify-content:center;min-height:46px;font-size:13px">Add to my calendar</a></div>' : '<div class="pane" style="color:var(--muted)">No event this month for the selected types.</div>')
    + '<div><div class="k" style="font-size:11px;padding-bottom:12px;border-bottom:1px solid var(--ink)">In ' + ML[m - 1] + ' ' + y + '</div>'
    + inM.map((e) => '<button class="li' + (e.id === A.sel ? ' on' : '') + '" data-act="agsel" data-id="' + e.id + '"><span style="flex:0 0 auto;width:8px;height:8px;border-radius:2px;background:' + TY[e.t][1] + ';box-shadow:' + TY[e.t][3] + '"></span><span style="flex:0 0 52px;font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums">' + dm(e.s, e.e).days + ' ' + dm(e.s, e.e).mon.split('–')[0] + '</span><span style="flex:1 1 auto;min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(e.n) + '</span></button>').join('') + '</div></aside></div>';
}

/* ---------------- MAP ---------------- */
const M = { country: '', city: '', ev: '', all: false };
function pageMap() {
  let hi = '';
  let glow = '';
  activeCC().forEach((k) => { hi += '<path class="cty" data-act="mc" data-v="' + k + '" data-cc="' + k + '" d="' + D.map.hi[k] + '" vector-effect="non-scaling-stroke" stroke-linejoin="round"><title>' + CN[k] + '</title></path>'; glow += '<path d="' + D.map.hi[k] + '" fill="#8A7448"/>'; });
  const cnt = {}; mapEvents().forEach((e) => { cnt[e.city] = (cnt[e.city] || 0) + 1; });
  let pins = '';
  Object.keys(cnt).forEach((c, j) => {
    const [x, y] = PINS[c];
    pins += '<g class="pin" data-act="mcity" data-v="' + esc(c) + '" data-city="' + esc(c) + '"><title>' + esc(c) + ' – ' + cnt[c] + (cnt[c] === 1 ? ' event' : ' events') + '</title><circle class="pr pulse" cx="' + x + '" cy="' + y + '" fill="none" stroke="#E4CF9F" style="animation-delay:' + (j * 170 % 2400) + 'ms"/><circle class="ph" cx="' + x + '" cy="' + y + '" fill="#000" fill-opacity="0"/><circle class="pc" cx="' + x + '" cy="' + y + '" fill="#E4CF9F" stroke="#0A1322"/><text class="lbl" font-family="Inter,sans-serif" font-weight="600" fill="#fff" paint-order="stroke" stroke="#0A1322">' + esc(c) + (cnt[c] > 1 ? ' · ' + cnt[c] : '') + '</text></g>';
  });
  return '<div class="dark" style="min-height:100vh">' + header('map') + '<main class="wrap-l" style="padding-top:64px;padding-bottom:96px"><div class="eyebrow in">World map</div>'
    + '<div class="in d1" style="margin-top:4px;display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px"><h1 class="big">The watch world, <em class="g">mapped.</em></h1><p style="margin:0;font-size:15px;color:var(--muted-d);max-width:380px;line-height:1.6">Choose a country, then a ' + (isEdition() ? 'red' : 'gold') + ' dot to see what is happening there.</p></div>'
    + '<div class="in d2" style="margin-top:44px;display:flex;flex-wrap:wrap;gap:32px;align-items:stretch"><div style="flex:999 1 720px;min-width:0;display:flex;flex-direction:column;gap:18px">'
    + '<nav aria-label="Map breadcrumb" id="crumbs" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;min-height:32px"></nav>'
    + '<div class="mapwrap"><div class="mapbox" id="mapbox">' + (useGL() ? '<div class="glmap" id="glmap"></div>' : '<svg class="ml" viewBox="0 0 1000 500" aria-hidden="true"><g class="zg"><g fill="#152338" stroke="#26364E" stroke-width="0.7" vector-effect="non-scaling-stroke" stroke-linejoin="round" class="nss">' + BASE_PATHS + '</g>' + hi + '</g></svg><svg class="ml glow" viewBox="0 0 1000 500" aria-hidden="true"><g class="zg">' + glow + '</g></svg><svg class="ml pl" viewBox="0 0 1000 500" aria-hidden="true"><g class="zg">' + pins + '</g></svg>') + '<div class="hint" id="mhint" aria-hidden="true" style="left:' + (PINS.Geneva ? PINS.Geneva[0] / 10 : 50) + '%;top:' + (PINS.Geneva ? PINS.Geneva[1] / 5 : 50) + '%"><span class="tap"></span><span class="tap t2"></span><svg class="hpoint" width="30" height="30" viewBox="0 0 24 24" fill="#FFFFFF" stroke="#0A1322" stroke-width="1.2" stroke-linejoin="round"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10l.5-.1a1.5 1.5 0 0 1 2.5 1.1l.3-.1a1.4 1.4 0 0 1 2.2 1.1l.2 0a1.4 1.4 0 0 1 2 1.3V17a5 5 0 0 1-5 5h-1.6a5 5 0 0 1-4-2l-3.1-4.2a1.4 1.4 0 0 1 2.1-1.8L9 15z"/></svg><span class="hbub">Start here · <b>Geneva</b> · ' + (cnt.Geneva || 0) + ' events</span></div>'
    + '<div class="hint2" aria-hidden="true"><span class="dot"></span>Click a ' + (isEdition() ? 'red' : 'gold') + ' country or dot to explore</div>'
    + '<div id="callout"></div><button id="worldbtn" data-act="mworld" class="btn btn-ghost" style="display:none;position:absolute;top:16px;right:16px;min-height:40px;padding:0 16px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;background:rgba(10,19,34,.85);z-index:4">World view</button></div>'
    + '<div class="mleg" style="position:absolute;left:18px;bottom:16px;display:flex;flex-wrap:wrap;gap:8px 18px;font-size:12px;color:#d0d0d0;pointer-events:none;background:rgba(11,11,11,.72);padding:8px 12px;border-radius:8px"><span style="display:inline-flex;align-items:center;gap:8px"><span style="width:14px;height:10px;border-radius:2px;background:' + (isEdition() ? '#4A1F14' : '#4A4130') + ';box-shadow:inset 0 0 0 1px ' + (isEdition() ? '#C2381A' : '#8A7448') + '"></span>Country with events</span><span style="display:inline-flex;align-items:center;gap:8px"><span style="width:9px;height:9px;border-radius:50%;background:' + (isEdition() ? '#FF5B2E' : '#E4CF9F') + '"></span>City with events (bigger = more events)</span><span style="display:inline-flex;align-items:center;gap:8px"><span style="width:9px;height:9px;border-radius:50%;background:#fff;box-shadow:0 0 0 3px rgba(255,91,46,.45)"></span>Event on right now</span></div></div>'
    + '<div role="group" aria-label="Choose a country" id="chips" style="display:flex;flex-wrap:wrap;gap:8px"></div></div>'
    + '<aside aria-label="Details" aria-live="polite" id="mpanel" style="flex:1 1 340px;border:1px solid var(--line-d);border-radius:6px;padding:32px;background:var(--navy2)"></aside></div></main>'
    + footer(false).replace('<footer class="ft">', '<footer class="ft" style="border-color:var(--line-d)">').replace(/color:var\(--ink\)/g, 'color:#C5CCD6').replace('class="ftb"', 'class="ftb" style="border-color:var(--line-d)"') + '</div>';
}
function renderCallout(byCity, pos) {
  const co = document.getElementById('callout');
  if (M.city && byCity[M.city] && !M.all) {
    const { left, top } = pos(M.city); const below = top < 50; const list = byCity[M.city];
    co.innerHTML = '<div class="callout' + (below ? ' below' : '') + '" role="dialog" aria-label="' + esc(M.city) + '" style="left:' + Math.max(14, Math.min(86, left)) + '%;top:' + top + '%;max-height:calc(' + (below ? 100 - top : top) + '% - 34px)">'
      + '<div style="flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px 10px;border-bottom:1px solid #EFEDE8"><div><div class="k" style="font-size:10px;color:#8A6A2E">' + list.length + (list.length === 1 ? ' event here' : ' events here') + '</div><div class="serif" style="margin-top:4px;font-size:24px;line-height:1">' + esc(M.city) + '</div></div><button data-act="mclose" aria-label="Close" style="width:32px;height:32px;border:0;border-radius:50%;background:#F3F2EE;cursor:pointer;display:inline-flex;align-items:center;justify-content:center"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<div style="flex:1 1 auto;min-height:0;overflow-y:auto;padding:6px 0">' + list.slice(0, 3).map((e) => '<button class="cev' + (e.id === M.ev ? ' on' : '') + '" data-act="mev" data-v="' + e.id + '"><span style="flex:0 0 auto;width:3px;align-self:stretch;border-radius:2px;background:' + TY[e.t][1] + '"></span><span style="display:flex;flex-direction:column;gap:3px"><span style="font-size:14px;font-weight:600;line-height:1.3">' + esc(e.n) + '</span><span style="font-size:12px;color:var(--muted)">' + range(e.s, e.e) + (e.venue ? ' · ' + esc(e.venue) : '') + '</span></span></button>').join('') + '</div>'
      + (list.length > 3 ? '<button data-act="mall" style="flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;min-height:46px;padding:0 16px;border:0;border-top:1px solid #EFEDE8;border-radius:0 0 6px 6px;background:#FAF9F7;font-size:12px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--navy);cursor:pointer">See all ' + list.length + ' events ' + ARR + '</button>' : '')
      + '<span aria-hidden="true" style="position:absolute;left:50%;' + (below ? 'top:-7px' : 'bottom:-7px') + ';width:14px;height:14px;margin-left:-7px;background:#fff;transform:rotate(45deg)"></span></div>';
  } else co.innerHTML = '';
}
function useGL() { if (GLM.failed) return false; if (GLM.ok === null) { try { const c = document.createElement('canvas'); GLM.ok = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (x) { GLM.ok = false; } } return GLM.ok; }
function startGL(el) {
  if (GLM.loading) return; GLM.loading = true;
  import('./worldmap.js').then((m) => m.createWorldMap(el, {
    onCountry: (cc) => { M.touched = true; Object.assign(M, { country: cc, city: '', ev: '', all: false }); updateMap(); },
    onMove: (byUser) => { if (byUser) { const h = document.getElementById('mhint'); if (h) h.remove(); } if (GLM.pos) GLM.pos(); },
    onCity: (c) => { M.touched = true; const lst = upcoming().filter((e) => e.city === c); const small = document.getElementById('mapbox').clientWidth < 560; Object.assign(M, { country: lst[0] ? lst[0].cc : M.country, city: c, ev: small ? '' : (lst.length === 1 ? lst[0].id : ''), all: false }); updateMap(); },
  })).then((api) => {
    GLM.loading = false;
    if (!document.body.contains(el)) { api.destroy(); return; }
    GLM.api = api; GLM.el = el;
    const h = document.getElementById('mhint'); if (h && CITYLL.Geneva) { const p = api.project(CITYLL.Geneva[0], CITYLL.Geneva[1]); h.style.left = (p.x / p.w * 100) + '%'; h.style.top = (p.y / p.h * 100) + '%'; }
    updateMap();
  }).catch((x) => { console.warn('WebGL map unavailable, using the SVG map', x); GLM.loading = false; GLM.failed = true; if (location.pathname === '/map') route(); });
}
function updateMap() {
  const up = mapEvents(); const byC = {}, byCity = {};
  up.forEach((e) => { (byC[e.cc] = byC[e.cc] || []).push(e); (byCity[e.city] = byCity[e.city] || []).push(e); });
  let k = 1, tx = 0, ty = 0;
  if (M.country) {
    let [[x0, y0], [x1, y1]] = D.box[M.country];
    Object.keys(byCity).filter((n) => PINS[n][2] === M.country).forEach((n) => { const [px, py] = PINS[n]; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); });
    const bw = Math.max(18, (x1 - x0) * 1.35), bh = Math.max(9, (y1 - y0) * 1.35);
    k = Math.max(1, Math.min(40, Math.min(1000 / bw, 500 / bh)));
    tx = Math.min(0, Math.max(1000 - 1000 * k, 500 - k * (x0 + x1) / 2));
    ty = Math.min(0, Math.max(500 - 500 * k, 250 - k * (y0 + y1) / 2));
  }
  const glEl = document.getElementById('glmap');
  const zgs = document.querySelectorAll('#mapbox .zg'); if (!zgs.length && !glEl) return;
  document.getElementById('mapbox').classList.toggle('idle', !M.country && !M.touched);
  let place = (x, y) => ({ left: (k * x + tx) / 10, top: (k * y + ty) / 5 });
  if (glEl) {
    if (!GLM.api) { startGL(glEl); return; }
    const cities = Object.keys(byCity).filter((n) => CITYLL[n]).map((n) => ({ city: n, cc: byCity[n][0].cc, lon: CITYLL[n][0], lat: CITYLL[n][1], count: byCity[n].length, live: byCity[n].some(live), act: n === M.city }));
    let bounds = null;
    if (M.country && GLM.api.boxes[M.country]) {
      let [[a, b2], [c2, d2]] = GLM.api.boxes[M.country];
      cities.filter((x) => x.cc === M.country).forEach((x) => { a = Math.min(a, x.lon); c2 = Math.max(c2, x.lon); b2 = Math.min(b2, x.lat); d2 = Math.max(d2, x.lat); });
      const padX = Math.max(0, 1.2 - (c2 - a)) / 2, padY = Math.max(0, 0.8 - (d2 - b2)) / 2;
      bounds = [[a - padX, b2 - padY], [c2 + padX, d2 + padY]];
    }
    document.getElementById('callout').innerHTML = '';
    GLM.api.update({ hasCountries: new Set(Object.keys(byC)), country: M.country, cities, bounds, sheet: !!(M.city && !M.all) }, () => { if (document.getElementById('glmap')) { const pf = (n) => { const p = GLM.api.project(CITYLL[n][0], CITYLL[n][1]); return { left: p.x / p.w * 100, top: p.y / p.h * 100 }; }; renderCallout(byCity, pf);
      // keep the city card attached to its point while the visitor zooms or drags the map
      GLM.pos = () => { const c = document.querySelector('#callout .callout'); if (!c || !M.city || !CITYLL[M.city]) return; const q = pf(M.city); c.style.left = Math.max(14, Math.min(86, q.left)) + '%'; c.style.top = q.top + '%'; c.style.visibility = (q.top < 0 || q.top > 100 || q.left < 0 || q.left > 100) ? 'hidden' : ''; }; } });
  } else {
  const nt = 'translate(' + tx + 'px,' + ty + 'px) scale(' + k + ')';
  if (zgs[0].style.transform && zgs[0].style.transform !== nt) { const mbx = document.getElementById('mapbox'); mbx.classList.remove('swap'); void mbx.offsetWidth; mbx.classList.add('swap'); }
  zgs.forEach((g) => { g.style.transform = nt; });
  }
  if (!glEl) {
  document.querySelectorAll('.cty').forEach((p) => {
    const c = p.dataset.cc, has = !!byC[c], on = c === M.country;
    p.classList.toggle('has', has);
    p.setAttribute('fill', on ? '#5C4E2E' : has ? (M.country ? '#2A2E2C' : '#4A4130') : '#152338');
    p.setAttribute('stroke', on ? '#E4CF9F' : has ? (M.country ? '#4A4636' : '#8A7448') : '#26364E');
    p.setAttribute('stroke-width', on ? '1.6' : '0.8');
  });
  document.querySelectorAll('.pin').forEach((g) => {
    const n = g.dataset.city, [x, y, c] = PINS[n], cnt = (byCity[n] || []).length;
    const mine = !M.country || c === M.country, act = n === M.city;
    const r = (3 + Math.min(cnt, 7) * 0.6) / (M.country ? Math.pow(k, 0.92) : 1) * (act ? 1.25 : 1);
    g.style.opacity = mine ? 1 : 0.2; g.style.transition = 'opacity .6s';
    const pr = g.querySelector('.pr'); pr.style.r = r + 'px'; pr.style.strokeWidth = (1.2 / k) + 'px';
    pr.style.display = (byCity[n] || []).some(live) ? '' : 'none';
    g.querySelector('.ph').style.r = (r + (M.country ? 10 / k : 6)) + 'px';
    const pc = g.querySelector('.pc'); pc.style.r = r + 'px'; pc.style.strokeWidth = (1.2 / k) + 'px'; pc.setAttribute('fill', act ? '#fff' : '#E4CF9F');
    const t = g.querySelector('.lbl'); t.setAttribute('x', x + r + 4 / k); t.setAttribute('y', y + 4 / k); t.setAttribute('font-size', 13 / k); t.setAttribute('stroke-width', 3 / k); t.style.opacity = M.country && c === M.country ? 1 : 0;
  });
  }
  document.getElementById('worldbtn').style.display = M.country ? 'inline-flex' : 'none';
  const crumb = (txt, act, on) => '<button class="crumb' + (on ? ' on' : '') + '" data-act="' + act + '">' + esc(txt) + '</button>';
  const se = byId[M.ev];
  document.getElementById('crumbs').innerHTML = crumb('World', 'mworld', !M.country) + (M.country ? '<span aria-hidden="true" style="color:#4A5A72">/</span>' + crumb(CN[M.country], 'mback', !se) : '') + (se ? '<span aria-hidden="true" style="color:#4A5A72">/</span><span class="k" style="color:var(--gold);font-size:12px">' + esc(se.n) + '</span>' : '');
  const codes = Object.keys(byC).sort((a, b) => byC[b].length - byC[a].length || CN[a].localeCompare(CN[b]));
  document.getElementById('chips').innerHTML = codes.map((c) => '<button class="chip' + (c === M.country ? ' on' : '') + '" data-act="mc" data-v="' + c + '" aria-pressed="' + (c === M.country) + '">' + CN[c] + '<i>' + byC[c].length + '</i></button>').join('');
  if (!glEl) renderCallout(byCity, (n) => place(PINS[n][0], PINS[n][1]));

  const panel = document.getElementById('mpanel');
  if (se) {
    panel.innerHTML = '<div class="pane" style="border:0;padding:0"><button class="crumb" data-act="mback" style="display:inline-flex;align-items:center;gap:8px">← ' + esc(CN[M.country]) + '</button><div style="margin-top:18px"><span style="display:inline-flex;align-items:center;min-height:26px;padding:0 12px;border-radius:999px;font-size:10px;letter-spacing:.16em;text-transform:uppercase;background:' + TY[se.t][1] + ';color:' + TY[se.t][2] + '">' + esc(se.tl) + '</span></div><h2 class="serif" style="margin:18px 0 0;font-size:36px;line-height:1.08">' + esc(se.n) + '</h2><p style="margin:12px 0 0;font-size:16px;font-weight:600;color:var(--gold)">' + range(se.s, se.e) + '</p><div style="margin-top:12px;display:inline-flex;align-items:center;gap:10px;font-size:13px;color:var(--muted-d)"><span class="dot"></span>' + whenOf(se) + '</div>'
      + '<dl class="facts" style="--line:var(--line-d)"><div style="border-color:var(--line-d)"><dt style="color:var(--muted-d2)">Where</dt><dd>' + esc((se.venue ? se.venue + ', ' : '') + se.city) + '</dd></div><div style="border-color:var(--line-d)"><dt style="color:var(--muted-d2)">Duration</dt><dd>' + dur(se) + '</dd></div><div style="border-color:var(--line-d)"><dt style="color:var(--muted-d2)">Exhibitors</dt><dd>' + esc(se.exh || '—') + '</dd></div></dl>'
      + '<a href="/event/' + se.id + '" class="btn btn-gold" style="margin-top:24px;width:100%;justify-content:center;font-size:14px">View event page ' + ARR + '</a></div>';
  } else if (M.country) {
    const showCity = !!(M.city && byCity[M.city]); const lst = showCity ? byCity[M.city] : byC[M.country] || [];
    panel.innerHTML = '<div class="pane" style="border:0;padding:0">' + (showCity ? '<button class="crumb" data-act="mback" style="margin-bottom:14px">← All of ' + esc(CN[M.country]) + '</button>' : '') + '<div class="k" style="font-size:11px;color:var(--gold3)">' + esc(showCity ? CN[M.country] : [...new Set(lst.map((e) => e.city))].join(' · ')) + '</div><h2 class="serif" style="margin:14px 0 0;font-size:48px;line-height:1">' + esc(showCity ? M.city : CN[M.country]) + '</h2><p style="margin:12px 0 0;font-size:14px;color:var(--muted-d)">' + lst.length + (lst.length === 1 ? ' upcoming event' : ' upcoming events') + '</p><div style="margin-top:24px;border-top:1px solid var(--line-d)">'
      + lst.map((e) => { const x = dm(e.s, e.e); return '<button class="drow" data-act="mev" data-v="' + e.id + '"><span style="flex:0 0 58px"><span class="serif" style="display:block;font-size:24px;line-height:1;color:var(--gold)">' + x.days + '</span><span style="display:block;margin-top:4px;font-size:10px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted-d2)">' + x.mon + ' ' + e.s.slice(0, 4) + '</span></span><span style="flex:1 1 auto;min-width:0"><span style="display:block;font-size:14px;font-weight:600;line-height:1.35">' + esc(e.n) + '</span><span style="display:block;margin-top:4px;font-size:12px;color:var(--muted-d2)">' + esc(e.city + ' · ' + e.tl) + '</span></span>' + ARR + '</button>'; }).join('') + '</div></div>';
  } else {
    const mx = Math.max(...codes.map((c) => byC[c].length));
    panel.innerHTML = '<div class="pane" style="border:0;padding:0"><div class="k" style="font-size:11px;color:var(--gold3)">Worldwide</div><h2 class="serif" style="margin:14px 0 0;font-size:40px;line-height:1.05">' + up.length + ' events in ' + codes.length + ' countries</h2><p style="margin:12px 0 0;font-size:14px;line-height:1.6;color:var(--muted-d)">Select a country on the map or in this list.</p><div style="margin-top:28px;display:flex;flex-direction:column;gap:2px">'
      + codes.slice(0, 9).map((c) => '<button class="drow" data-act="mc" data-v="' + c + '" style="padding:0 8px;min-height:44px;border:0;border-radius:4px"><span style="flex:0 0 128px;font-size:14px">' + CN[c] + '</span><span style="flex:1 1 auto;height:4px;border-radius:2px;background:var(--line-d);position:relative;overflow:hidden"><span style="position:absolute;left:0;top:0;bottom:0;width:' + Math.round(byC[c].length / mx * 100) + '%;background:var(--gold2)"></span></span><span class="serif" style="flex:0 0 24px;text-align:right;font-size:20px;color:var(--gold)">' + byC[c].length + '</span><span class="drarr" aria-hidden="true">→</span></button>').join('') + '</div></div>';
  }
}

/* ---------------- ADD ---------------- */
const FIELDS_OF_ACTIVITY = ['Brand', 'Retailer', 'Journalist', 'Content creator', 'Organiser', 'Agency', 'Collector', 'Other'];
const EXH_RANGES = ['Fewer than 20', '20 – 50', '50 – 100', '100 – 250', 'More than 250'];
const CURRENCIES = ['CHF', 'EUR', 'USD', 'GBP', 'AED', 'QAR', 'SAR', 'HKD', 'SGD', 'JPY', 'CNY', 'THB', 'INR', 'AUD', 'CAD'];
const ADD = { photos: [], geo: null };
function tipDone(f) {
  const n = f.tn.value.trim();
  f.outerHTML = '<div style="margin-top:48px;padding:36px;background:var(--surface);border-radius:4px"><h3 class="serif" style="margin:0;font-size:32px">Thank you!</h3><p style="margin:12px 0 0;font-size:16px;line-height:1.7;color:var(--muted)">We’ve received ' + (n ? '“' + esc(n) + '”' : 'your tip') + '. Our team will check it with the organiser and add it to the calendar if everything is in order.</p><div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:24px"><a href="/add" class="btn btn-navy">Share another event</a><a href="/events" class="btn btn-line">Back to the calendar ' + ARR + '</a></div></div>';
}
function tipHtml() {
  const opt = (t) => ' <span style="font-weight:400;color:var(--muted)">(' + t + ')</span>';
  return '<main style="max-width:820px;margin:0 auto;padding:96px 24px 120px" id="tiproot" class="addpane" hidden><div class="eyebrow" style="color:var(--gold-ink)">B · I know of an event</div><h2 class="sec" style="margin-top:18px">Tell us what we’ve <em class="g">missed</em></h2><p style="margin:16px 0 0;font-size:16px;line-height:1.7;color:var(--muted);max-width:620px">A few details are enough. We take every tip in good faith, check it against official sources and contact the organiser before anything goes live.</p>'
    + '<form id="tipf" novalidate style="display:flex;flex-direction:column;gap:22px;margin-top:48px">'
    + '<label class="lbl2">Event name *<input class="field" name="tn" required maxlength="140" placeholder="e.g. Watch Week Lisbon 2027"></label>'
    + '<div class="frow" style="gap:20px"><label class="lbl2" style="flex:1 1 220px">City *<input class="field" name="tc" required maxlength="80"></label><label class="lbl2" style="flex:1 1 220px">Country<input class="field" name="tco" maxlength="80"></label></div>'
    + '<label class="lbl2">When is it? *<input class="field" name="tw" required maxlength="80" placeholder="Exact dates, or roughly: e.g. early March 2027"></label>'
    + '<label class="lbl2"><span>Link' + opt('official website, article or social post') + '</span><input class="field" name="tl" type="url" maxlength="300" placeholder="https://"></label>'
    + '<label class="lbl2"><span>Anything else' + opt('optional') + '</span><textarea class="field" name="tx" rows="4" maxlength="1200" style="height:auto;padding:14px 16px;line-height:1.6" placeholder="Organiser, venue, who it is for…"></textarea></label>'
    + '<label class="lbl2"><span>Your email' + opt('optional, not shown publicly') + '</span><input class="field" name="te" type="email" maxlength="200" placeholder="So we can thank you when it’s online"></label>'
    + '<label class="hp" aria-hidden="true">Leave empty<input name="tw2" tabindex="-1" autocomplete="off"></label>'
    + '<p class="err" id="tiperr" role="alert" style="margin:0"></p><button class="btn btn-navy" type="submit" style="align-self:flex-start;min-height:56px;padding:0 34px">Send the event ' + ARR + '</button></form></main>';
}
function pageAdd() {
  ADD.photos = []; ADD.geo = null;
  const L = (t, n) => '<legend class="serif" style="padding:0;margin-bottom:28px;font-size:36px"><span style="font-size:20px;color:var(--gold-ink);margin-right:14px">' + n + '</span>' + t + '</legend>';
  const FS = 'margin:0;padding:0;border:0;display:flex;flex-direction:column;gap:22px';
  const opt = (s) => ' <span style="font-weight:400;color:var(--muted)">(' + s + ')</span>';
  const chips = (name, list, type, req, checked) => '<div style="display:flex;flex-wrap:wrap;gap:10px">' + list.map(([v, l], i) => '<label class="chipr"><input type="' + (type || 'radio') + '" name="' + name + '" value="' + v + '"' + (req ? ' required' : '') + (checked === i ? ' checked' : '') + ' style="accent-color:#0F1B2D;margin:0">' + l + '</label>').join('') + '</div>';
  return '<section class="dark">' + header('add') + '<div class="wrap" style="padding-top:88px;padding-bottom:80px"><div class="eyebrow in">Submit Event</div><h1 class="big in d1">Share a watch <em class="g">event</em></h1><p class="lead in d2">Organising a fair, or know of one we haven’t listed yet? It’s free, and our team checks every submission within 48 hours.</p>'
    + '<div class="pathpick in d3"><button class="apk" data-act="addpath" data-v="org"><span class="apkn serif">A</span><span class="apkt serif">I’m the organiser</span><span class="apkd">List my event with all the details: dates, venue, photos and press accreditation.</span><span class="apkc">Submit my event ' + ARR + '</span></button>'
    + '<button class="apk" data-act="addpath" data-v="tip"><span class="apkn serif">B</span><span class="apkt serif">I know of an event</span><span class="apkd">Not the organiser? Tell us about a fair, a show or a watch week that’s missing. We’ll check it with the organiser and add it.</span><span class="apkc">Tell us about it ' + ARR + '</span></button></div>'
    + (PUB.require_account && !USER ? '<p class="in d3" style="margin-top:24px;padding:16px 20px;border:1px solid rgba(255,255,255,.25);border-radius:4px;max-width:620px">To protect organisers from impersonation, adding an event requires a free account. <button class="lnk" data-act="me" style="color:#fff">Sign in with your email</button></p>' : '')
    + '</div></section>'
    + tipHtml()
    + '<main style="max-width:820px;margin:0 auto;padding:96px 24px 120px" id="addroot" class="addpane" hidden><div class="eyebrow" style="color:var(--gold-ink)">A · I’m the organiser</div><ol class="addsteps addsteps-l">' + ['The Event', 'Admission', 'Location', 'Photos', 'Accreditation', 'Contact'].map((t, i) => '<li><span class="serif">0' + (i + 1) + '</span>' + t + '</li>').join('') + '</ol><form id="addf" novalidate style="display:flex;flex-direction:column;gap:72px;margin-top:64px">'
    // 01 event
    + '<fieldset style="' + FS + '">' + L('The Event', '01')
    + '<label class="lbl2">Event name *<input class="field" name="name" required maxlength="140" placeholder="e.g. Geneva Watch Days 2027"></label>'
    + '<div class="frow" style="gap:20px"><label class="lbl2" style="flex:1 1 220px">Start date *<input class="field" type="date" name="start" required></label><label class="lbl2" style="flex:1 1 220px">End date *<input class="field" type="date" name="end" required></label></div>'
    + '<fieldset style="margin:0;padding:0;border:0"><legend class="lgd">Domain *</legend>' + chips('dom', [['watches', 'Watches'], ['jewellery', 'Jewellery'], ['both', 'Watches &amp; Jewellery']], 'radio', true, 0) + '</fieldset>'
    + '<fieldset style="margin:0;padding:0;border:0"><legend class="lgd">Type *</legend>' + chips('ty', [['Fair or show', 'Fair or Show'], ['Watch week', 'Watch Week'], ['Exhibition', 'Exhibition'], ['Watch awards', 'Awards Ceremony'], ['Other', 'Other']], 'radio', true, 0) + '<p style="margin:12px 0 0;font-size:12px;line-height:1.6;color:var(--muted)"><b style="font-weight:600">Fair or Show:</b> brands exhibit on stands, under one roof, for a few days. <b style="font-weight:600">Watch Week:</b> a city-wide programme of presentations, often across several venues. <b style="font-weight:600">Exhibition:</b> a display of watches in a museum or gallery, usually over weeks or months.</p></fieldset>'
    + '<label class="lbl2">Short description<textarea class="field" rows="4" maxlength="300" name="desc" placeholder="One or two sentences about the event"></textarea><span id="cc" style="align-self:flex-end;font-size:12px;font-weight:400;color:var(--muted)">0 / 300</span></label>'
    + '<label class="lbl2" data-adapt="noaward">Number of exhibitors<select class="field" name="exh"><option value="">Choose a range</option>' + EXH_RANGES.map((r) => '<option>' + r + '</option>').join('') + '</select></label>'
    + '<label class="lbl2" data-adapt="noaward">Exhibiting brands' + opt('optional, one per line or separated by commas') + '<textarea class="field" rows="3" name="brands" maxlength="4000" placeholder="e.g. Czapek, H. Moser &amp; Cie, Louis Erard"></textarea><span style="font-size:12px;font-weight:400;color:var(--muted)">Visitors looking for a brand on the Brands page will find your event.</span></label>'
    + '</fieldset>'
    // 02 visitors
    + '<fieldset class="reveal" style="' + FS + '" data-adapt="noaward">' + L('Admission', '02')
        + '<fieldset style="margin:0;padding:0;border:0"><legend class="lgd">Open to *</legend>' + chips('aud', [['b2b', 'Trade only'], ['both', 'Trade &amp; Public'], ['b2c', 'Public']], 'radio', true, 1) + '</fieldset>'
    + '<div class="frow" style="gap:20px"><label class="lbl2" style="flex:1 1 220px" data-adapt="pro">Trade days<input class="field" name="pro" maxlength="80" placeholder="e.g. 5 – 8 April"></label><label class="lbl2" style="flex:1 1 220px" data-adapt="pub">Public days<input class="field" name="pub" maxlength="80" placeholder="e.g. 9 – 11 April"></label></div>'
    + '<div data-adapt="pub"><fieldset style="margin:0;padding:0;border:0"><legend class="lgd">Admission for the public</legend>' + chips('adm', [['free', 'Free'], ['paid', 'Paid']], 'radio', false, 0) + '</fieldset>'
    + '<div class="frow" style="gap:20px;margin-top:14px" data-adapt="paid"><label class="lbl2" style="flex:1 1 160px">Ticket price<input class="field" name="fee" type="number" min="0" step="0.5" placeholder="e.g. 70"></label><label class="lbl2" style="flex:1 1 140px">Currency<select class="field" name="cur">' + CURRENCIES.map((c) => '<option>' + c + '</option>').join('') + '</select></label></div>'
    + '<div class="frow" style="gap:20px;margin-top:22px"><label class="lbl2" style="flex:1 1 220px">Link to official website' + opt('visitor information or tickets') + '<input class="field" name="vurl" type="url" maxlength="500" placeholder="https://"></label><label class="lbl2" style="flex:1 1 220px">Main contact email' + opt('for visitors, shown publicly') + '<input class="field" name="vmail" type="email" maxlength="200" placeholder="info@…"></label></div></div>'
    + '</fieldset>'
    // 03 location
    + '<fieldset class="reveal" style="' + FS + '">' + L('Location', '03')
    + '<div class="frow" style="gap:20px"><label class="lbl2" style="flex:1 1 220px">City *<input class="field" name="city" required></label><label class="lbl2" style="flex:1 1 220px">Country *<select class="field" name="country" required><option value="">Select a country</option>' + COUNTRY_LIST.map(([k, c]) => '<option value="' + k + '">' + esc(c) + '</option>').join('') + '</select></label></div>'
    + '<label class="lbl2">Venue *<input class="field" name="venue" required placeholder="e.g. Palexpo"></label>'
    + '<label class="lbl2">Address' + opt('please edit as needed') + '<input class="field" name="addr" maxlength="300" placeholder="Street, postcode"><span id="addrhint" style="font-size:12px;font-weight:400;color:var(--muted)"></span></label>'
    + '<label class="lbl2">Address line 2' + opt('optional: building, hall, floor') + '<input class="field" name="addr2" maxlength="150" placeholder="e.g. Hall 2, Level 1"></label>'
    + '</fieldset>'
    // 04 photos
    + '<fieldset class="reveal" style="' + FS + '">' + L('Photos', '04')
    + '<p style="margin:-12px 0 0;font-size:14px;color:var(--muted);line-height:1.6">Up to 4 photos of the event or the venue. The first one becomes the cover. Only send photos you are allowed to publish.</p>'
    + '<div class="addph" id="addph"></div><label class="lbl2">Photo credit' + opt('who took the photos') + '<input class="field" name="credit" maxlength="120" placeholder="e.g. © Geneva Watch Days"></label>'
    + '</fieldset>'
    // 05 press
    + '<fieldset class="reveal" style="' + FS + '">' + L('Accreditation', '05')
    + '<label class="lbl2">Press accreditation page' + opt('link to the form media should use') + '<input class="field" name="purl" type="url" maxlength="500" placeholder="https://…/press"></label>'
    + '<label class="lbl2">Or explain how to get accredited' + opt('if there is no online form') + '<textarea class="field" rows="3" name="pinfo" maxlength="600" placeholder="e.g. Send your press card and the name of your media to press@… before 1 March."></textarea></label>'
    + '<label class="lbl2">Press contact email' + opt('shown publicly') + '<input class="field" name="pmail" type="email" maxlength="200" placeholder="press@…"></label>'
    + '</fieldset>'
    // 06 contact
    + '<fieldset class="reveal" style="' + FS + '">' + L('Contact', '06')
    + '<div class="frow" style="gap:20px"><label class="lbl2" style="flex:1 1 220px">Organiser name *<input class="field" name="org" required maxlength="140"></label><label class="lbl2" style="flex:1 1 220px">Official website *<input class="field" type="url" name="site" required placeholder="https://"></label></div>'
    + '<label class="lbl2">Main contact email *<input class="field" type="email" name="email" required placeholder="Not shown publicly" value="' + esc(USER ? USER.email : '') + '"><span style="font-size:12px;font-weight:400;color:var(--muted)">Use an address on your official domain (e.g. name@your-event.com): we use it to check that you represent the event.</span></label>'
    + '<label class="lbl2">Contact email for exhibitors' + opt('optional, not shown publicly') + '<input class="field" type="email" name="exhemail" placeholder="e.g. exhibitors@your-event.com"><span style="font-size:12px;font-weight:400;color:var(--muted)">If brands should write to a different address to book a stand, put it here: our team will pass it on to brands who ask.</span></label>'
    + '<label class="hp" aria-hidden="true">Leave empty<input name="website2" tabindex="-1" autocomplete="off"></label></fieldset>'
    + '<div class="reveal" style="display:flex;flex-direction:column;gap:24px"><div style="padding:28px;background:var(--surface);border-radius:4px"><label style="display:flex;align-items:flex-start;gap:14px;font-size:14px;line-height:1.65;cursor:pointer"><input type="checkbox" name="ok" required style="width:18px;height:18px;margin:3px 0 0;flex:0 0 auto;accent-color:#0F1B2D"><span>I confirm that the information I’ve provided is accurate and that I’m authorised to submit it.</span></label><p style="margin:12px 0 0 32px;font-size:13px;line-height:1.6;color:var(--muted)">Event information is supplied by organisers. To the extent permitted by law, The Watch Calendar accepts no liability for errors, omissions or inaccuracies.</p></div>'
    + '<p class="err" id="adderr" role="alert" style="margin:0"></p><button class="btn btn-navy" type="submit" id="addbtn" style="align-self:flex-start;min-height:56px;padding:0 34px">Submit for review ' + ARR + '</button><p style="margin:0;font-size:13px;line-height:1.6;color:var(--muted)">Please allow us 48 hours for verification. By submitting, you agree to our <a class="ul" href="/legal">terms and privacy notice</a>. Your email is only used to contact you about this listing.</p></div></form></main>' + footer(false);
}
function addPhotosHtml() {
  return ADD.photos.map((p, i) => '<div class="gth"><img src="' + p + '" alt=""><button type="button" data-act="addphdel" data-i="' + i + '" aria-label="Remove photo">×</button>' + (i === 0 ? '<span class="addcov">Cover</span>' : '') + '</div>').join('')
    + (ADD.photos.length < 4 ? '<label class="drop addpick"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add photos</span><input type="file" id="addfiles" accept="image/jpeg,image/png,image/webp" multiple hidden></label>' : '');
}
function addAdapt() {
  const f = document.getElementById('addf'); if (!f) return;
  const ty = (f.querySelector('input[name=ty]:checked') || {}).value, aud = (f.querySelector('input[name=aud]:checked') || {}).value, adm = (f.querySelector('input[name=adm]:checked') || {}).value;
  const show = { noaward: ty !== 'Watch awards', pro: aud !== 'b2c', pub: aud !== 'b2b', paid: adm === 'paid' };
  f.querySelectorAll('[data-adapt]').forEach((el) => { el.hidden = !show[el.dataset.adapt]; });
  const ph = document.getElementById('addph'); if (ph && !ph.dataset.ok) { ph.innerHTML = addPhotosHtml(); ph.dataset.ok = '1'; }
}
let addGeoT = null;
function addGeo() {
  clearTimeout(addGeoT);
  addGeoT = setTimeout(async () => {
    const f = document.getElementById('addf'); if (!f) return;
    const venue = f.venue.value.trim(), city = f.city.value.trim(), cc = f.country.value; if (!venue || !city || !cc) return;
    const h = document.getElementById('addrhint'); if (h) h.textContent = 'Looking for the address…';
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&q=' + encodeURIComponent(venue + ', ' + city) + '&countrycodes=' + cc.toLowerCase(), { headers: { 'Accept-Language': 'en' } });
      const j = await r.json(); const x = j && j[0];
      if (!x) { if (h) h.textContent = 'Address not found automatically: you can type it.'; ADD.geo = null; return; }
      const a = x.address || {}; const line = [[a.road, a.house_number].filter(Boolean).join(' '), [a.postcode, a.city || a.town || a.village || city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      ADD.geo = { lat: +x.lat, lon: +x.lon };
      if (!f.addr.dataset.touched) f.addr.value = line || x.display_name.split(',').slice(0, 3).join(',');
      if (h) h.textContent = '✓ Found on the map. Change the address if needed.';
    } catch (e) { if (h) h.textContent = ''; }
  }, 700);
}
async function saveSub(f) {
  if (PUB.require_account && !USER) { toast('Please sign in first: it confirms your email address'); openAuth('add'); throw new Error('Please sign in first.'); }
  const ty = (f.querySelector('input[name=ty]:checked') || {}).value || 'Fair or show';
  const dom = (f.querySelector('input[name=dom]:checked') || {}).value || 'watches';
  const aud = (f.querySelector('input[name=aud]:checked') || {}).value || 'both';
  const adm = (f.querySelector('input[name=adm]:checked') || {}).value || 'free';
  const type = ty === 'Watch awards' ? 'award' : dom === 'watches' ? 'fairs' : 'jewel';
  const cc = f.country.value; const country = CN[cc] || cc; const n = f.name.value.trim(); const city = f.city.value.trim();
  const pos = ADD.geo || await geocode(city, country);
  const id = slugify(n + ' ' + f.start.value.slice(0, 7)) + '-' + Math.random().toString(36).slice(2, 6);
  const photos = [];
  for (const p of ADD.photos) { try { photos.push(await api.uploadPending(p)); } catch (x) {} }
  const brands = [...new Set(f.brands.value.split(/[\n,;]+/).map((b) => b.trim()).filter((b) => b.length > 1 && b.length < 80))].slice(0, 200);
  const pub = aud !== 'b2b' && ty !== 'Watch awards';
  const row = { id, name: n, start_date: f.start.value, end_date: f.end.value, venue: f.venue.value.trim() || null, address: [f.addr.value.trim(), f.addr2.value.trim()].filter(Boolean).join(', ') || null, city, country_code: cc, country,
    type, type_label: ty === 'Other' ? 'Watch event' : ty, domain: dom, exhibitors: ty !== 'Watch awards' && f.exh.value ? f.exh.value + ' exhibitors' : null,
    trade_only: aud === 'b2b', free_entry: pub && adm === 'free', fee_amount: pub && adm === 'paid' && f.fee.value !== '' ? +f.fee.value : null, fee_currency: pub && adm === 'paid' && f.fee.value !== '' ? f.cur.value : null,
    website: f.site.value.trim(), organiser: f.org.value.trim(), description: f.desc.value.trim() || null,
    press_days: aud !== 'b2c' ? f.pro.value.trim() || null : null, public_days: pub ? f.pub.value.trim() || null : null,
    press_url: f.purl.value.trim() || null, press_info: f.pinfo.value.trim() || null, press_email: f.pmail.value.trim() || null, visitor_url: pub && f.vurl.value.trim() ? f.vurl.value.trim() : null, visitor_email: pub && f.vmail.value.trim() ? f.vmail.value.trim() : null, brands,
    image_url: photos[0] || null, image_credit: photos[0] ? (f.credit.value.trim() || null) : null, image_alt: photos[0] ? n : null, gallery: photos.slice(1).map((src) => ({ src, alt: n })),
    lat: pos ? pos.lat : null, lon: pos ? pos.lon : null };
  await api.addEvent(row, f.email.value.trim(), { exhibitor_email: f.exhemail.value.trim() || null, role: 'Organiser' });
  await loadEvents(); if (USER) await loadMe();
  return byId[row.id] || fromRow(row);
}
function addDone(ev0) {
  const name = ev0.n;
  document.getElementById('addroot').innerHTML = '<div class="in" style="padding:72px 40px;border:1px solid var(--line);border-radius:4px;text-align:center"><svg width="72" height="72" viewBox="0 0 64 64" fill="none" aria-hidden="true" style="margin:0 auto"><circle class="ck-c" cx="32" cy="32" r="28" stroke="#B8975A" stroke-width="1.5"/><path class="ck-p" d="M21 33l7.5 7.5L44 25" stroke="#0F1B2D" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><h2 class="serif in d3" style="margin:28px 0 0;font-size:48px">Thank you</h2><p class="in d4" style="margin:14px auto 0;font-size:16px;line-height:1.65;color:var(--muted);max-width:460px">' + (PUB.moderation !== false && !USER ? '“' + esc(name) + '” has been sent to our team. We check every listing before it goes live, usually within 48 hours, and will write to you if anything needs a detail.' : '“' + esc(name) + '” is now live in the calendar. Our team reviews every new listing and may contact you if something needs checking.') + '</p><div style="margin-top:36px;display:flex;flex-wrap:wrap;justify-content:center;gap:12px">' + (ev0.id && !(PUB.moderation !== false && !USER) ? '<a href="/event/' + ev0.id + '" class="btn btn-navy">See your listing ' + ARR + '</a>' : '<a href="/" class="btn btn-navy">Back to the calendar ' + ARR + '</a>') + '<a href="/add" data-act="reload" class="btn btn-line">Add another event</a></div></div>';
  if (USER && isOwner(ev0.id)) { const r = document.getElementById('addroot').firstElementChild; if (r) r.insertAdjacentHTML('beforeend', '<div style="margin-top:28px"><a href="/account/event/' + ev0.id + '" class="btn btn-navy">Add photos and details ' + ARR + '</a></div>'); }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ---------------- PAST EVENTS ---------------- */
let PQ = '';
const pastList = () => EV.filter((e) => !e.hidden && e.e < today()).sort((a, b) => (a.s > b.s ? -1 : a.s < b.s ? 1 : 0));
function pagePast() {
  const all = pastList();
  return '<section class="dark">' + header('past') + '<div class="wrap hcompact"><div class="eyebrow in">Archive</div><h1 class="big in d1">Past <em class="g">events.</em></h1>'
    + '<p class="lead in d2" style="max-width:600px">The fairs, shows and events of the last eighteen months: ' + all.length + ' events in ' + new Set(all.map((e) => e.cc)).size + ' countries, each with its dates and official link.</p></div></section>'
    + '<main class="wrap" style="padding-top:56px;padding-bottom:120px"><div class="pastbar"><label style="flex:1 1 360px;position:relative"><span class="sr">Search past events</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5A6170" stroke-width="1.6" stroke-linecap="round" aria-hidden="true" style="position:absolute;left:16px;top:15px"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input class="field" id="pq" type="search" placeholder="Search a past event, a city or an organiser" value="' + esc(PQ) + '" autocomplete="off" style="padding-left:44px;width:100%"></label><a href="/#calendar" class="btn btn-line">Upcoming events ' + ARR + '</a></div><div id="pastl"></div></main>' + footer(false);
}
function renderPast() {
  const el = document.getElementById('pastl'); if (!el) return;
  const q = PQ.trim().toLowerCase();
  const list = pastList().filter((e) => !q || (e.n + ' ' + e.city + ' ' + e.country + ' ' + (e.org || '') + ' ' + e.tl).toLowerCase().includes(q));
  if (!list.length) { el.innerHTML = '<div class="empty">No past event matches “' + esc(PQ) + '”.</div>'; return; }
  const by = {}; list.forEach((e) => { const k = e.s.slice(0, 7); (by[k] = by[k] || []).push(e); });
  el.innerHTML = Object.keys(by).map((k) => '<section class="month"><div class="mhead"><h2 class="serif">' + ML[+k.slice(5) - 1] + ' ' + k.slice(0, 4) + '</h2><span class="k">' + by[k].length + (by[k].length > 1 ? ' events' : ' event') + '</span></div>'
    + by[k].map((e) => { const x = dm(e.s, e.e); return '<div class="row past"><a class="rowa" href="/event/' + e.id + '"><div class="date"><div class="d">' + (e.tbc ? 'TBA' : x.days) + '</div><div class="m">' + x.mon + '</div></div>'
      + '<div class="rn" style="flex:999 1 300px;min-width:0"><div style="font-size:18px;font-weight:600">' + esc(e.n) + '</div><div style="margin-top:4px;font-size:14px;color:var(--muted)">' + esc(place(e)) + '</div></div>'
      + '<div class="rt" style="flex:1 1 190px;display:flex;flex-direction:column;gap:6px"><span class="tag" style="color:#3A414D">' + esc(e.tl) + '</span><span class="tag" style="color:var(--muted)">Ended</span></div>' + ARR + '</a></div>'; }).join('') + '</section>').join('');
}
document.addEventListener('input', (ev) => { if (ev.target && ev.target.id === 'pq') { PQ = ev.target.value; renderPast(); } });

/* ---------------- COUNTRY & CITY PAGES (search engines) ---------------- */
// One page per country and per city with at least PLACE_MIN listed events (upcoming and past),
// so searches like "watch fairs in Switzerland" or "watch events Geneva" land on the calendar.
// The build script scripts/places.mjs uses the same rules to write the static pages and the sitemap.
const PLACE_MIN = 3;
const placeSlug = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const COUNTRY_LINE = {
  'Switzerland': 'The heart of fine watchmaking, from Geneva to Basel and Zurich.',
  'United States': 'A busy calendar of collector shows, trade fairs and watch weeks across the country.',
  'United Kingdom': 'A lively scene of collector fairs and independent British watchmaking.',
  'Germany': 'Trade fairs, collector shows and the watchmaking towns of the Black Forest.',
  'France': 'Salons for collectors and the trade, from Paris to Lyon and Bordeaux.',
  'Italy': 'Jewellery and watch fairs, from Vicenza to Milan.',
  'Japan': 'Watch fairs and exhibitions in Tokyo and beyond.',
  'Hong Kong': 'One of the world’s leading markets for watches and jewellery.'
};
function placeIndex() {
  const pub = EV.filter((e) => !e.hidden);
  const co = {}, ci = {};
  pub.forEach((e) => {
    const c = e.country; if (!c) return;
    (co[c] = co[c] || { kind: 'country', name: c, slug: placeSlug(c), ev: [] }).ev.push(e);
    const n = e.cityLabel || e.city; if (!n || n === c) return;
    const k = c + '|' + n;
    (ci[k] = ci[k] || { kind: 'city', name: n, country: c, slug: placeSlug(n), ev: [] }).ev.push(e);
  });
  const t = today(), keep = (p) => p.ev.length >= PLACE_MIN && p.ev.some((e) => e.e >= t);
  const countries = Object.values(co).filter(keep).sort((a, b) => b.ev.length - a.ev.length || a.name.localeCompare(b.name));
  const cities = Object.values(ci).filter(keep).sort((a, b) => b.ev.length - a.ev.length || a.name.localeCompare(b.name));
  const seen = new Set(countries.map((p) => p.slug)); // a city never takes a country's address (Hong Kong, Singapore)
  return { countries, cities: cities.filter((p) => !seen.has(p.slug)) };
}
function placeBySlug(slug) { const I = placeIndex(); return I.countries.find((p) => p.slug === slug) || I.cities.find((p) => p.slug === slug) || null; }
function placeUrl(p) { return '/watch-fairs/' + p.slug; }
function placeRows(list, past) {
  return list.map((e) => { const x = dm(e.s, e.e); return '<div class="row' + (past ? ' past' : '') + '"><a class="rowa" href="/event/' + e.id + '"><div class="date"><div class="d">' + (e.tbc ? 'TBA' : x.days) + '</div><div class="m">' + x.mon + ' ' + e.s.slice(2, 4) + '</div></div>'
    + '<div class="rn" style="flex:999 1 300px;min-width:0"><div style="font-size:18px;font-weight:600">' + esc(e.n) + '</div><div style="margin-top:4px;font-size:14px;color:var(--muted)">' + esc(place(e)) + '</div></div>'
    + '<div class="rt" style="flex:1 1 190px;display:flex;flex-direction:column;gap:6px"><span class="tag" style="color:#3A414D">' + esc(e.tl) + '</span><span class="tag" style="color:var(--muted)">' + (past ? 'Ended' : esc(whenOf(e))) + '</span></div>' + ARR + '</a></div>'; }).join('');
}
const placeChips = (list, cur) => '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:16px">' + list.filter((p) => !cur || p.slug !== cur.slug).map((p) => '<a class="plchip" href="' + placeUrl(p) + '">' + esc(p.name) + '<i>' + p.ev.length + '</i></a>').join('') + '</div>';
function placeTexts(p) {
  const t = today(), up = p.ev.filter((e) => e.e >= t), past = p.ev.filter((e) => e.e < t);
  const where = p.kind === 'city' ? p.name + ', ' + p.country : p.name;
  const title = 'Watch fairs & events in ' + p.name + ' ' + (up.length ? up.map((e) => e.s.slice(0, 4)).sort()[0] : new Date().getFullYear()) + ' · The Watch Calendar';
  const desc = up.length + ' upcoming and ' + past.length + ' past watch fairs, shows and events in ' + where + ': dates, venues and official links' + (up.length ? ', including ' + up.slice(0, 2).map((e) => e.n).join(' and ') : '') + '.';
  return { up, past, where, title, desc };
}
function pagePlace(p) {
  const I = placeIndex(), X = placeTexts(p);
  const up = X.up.slice().sort((a, b) => (a.s < b.s ? -1 : 1)), past = X.past.slice().sort((a, b) => (a.s > b.s ? -1 : 1));
  const line = p.kind === 'country' ? (COUNTRY_LINE[p.name] ? COUNTRY_LINE[p.name] + ' ' : '') : '';
  const lead = line + up.length + ' upcoming and ' + past.length + ' past watch ' + (up.length + past.length > 1 ? 'events' : 'event') + ' in ' + esc(X.where) + ', each linked to its official source.';
  const country = p.kind === 'city' && I.countries.find((c) => c.name === p.country);
  const kids = p.kind === 'country' ? I.cities.filter((c) => c.country === p.name) : [];
  const crumbs = '<a class="ul" href="/watch-fairs">All countries</a>' + (country ? ' · <a class="ul" href="' + placeUrl(country) + '">' + esc(country.name) + '</a>' : '');
  return '<section class="dark">' + header('') + '<div class="wrap" style="padding-top:88px;padding-bottom:72px"><div class="eyebrow in">Watch fairs by ' + p.kind + ' · ' + esc(p.name) + '</div><h1 class="big in d1">Watch fairs &amp; events <em class="g">in ' + esc(p.name) + '.</em></h1>'
    + '<p class="lead in d2" style="max-width:640px">' + lead + '</p><p class="in d2 plcrumb" style="margin:18px 0 0;font-size:13px">' + crumbs + '</p></div></section>'
    + '<main class="wrap" style="padding-top:56px;padding-bottom:120px">'
    + '<section class="month"><div class="mhead"><h2 class="serif">Upcoming</h2><span class="k">' + up.length + (up.length === 1 ? ' event' : ' events') + '</span></div>' + (up.length ? placeRows(up, false) : '<div class="empty">No upcoming event listed yet.</div>') + '</section>'
    + (past.length ? '<section class="month" style="margin-top:56px"><div class="mhead"><h2 class="serif">Past events</h2><span class="k">' + past.length + (past.length === 1 ? ' event' : ' events') + '</span></div>' + placeRows(past, true) + '</section>' : '')
    + (kids.length ? '<section style="margin-top:72px"><div class="eyebrow">Cities in ' + esc(p.name) + '</div>' + placeChips(kids) + '</section>' : '')
    + '<section style="margin-top:56px"><div class="eyebrow">Browse other countries</div>' + placeChips(I.countries, p) + '</section>'
    + '<div style="margin-top:56px;display:flex;flex-wrap:wrap;gap:12px"><a href="/map" class="btn btn-line">See them on the world map ' + ARR + '</a><a href="/add" class="btn btn-line">Organising an event here? Submit it ' + ARR + '</a></div>'
    + '</main>' + footer(false);
}
function pagePlaces() {
  const I = placeIndex();
  return '<section class="dark">' + header('') + '<div class="wrap" style="padding-top:88px;padding-bottom:72px"><div class="eyebrow in">Watch fairs by country</div><h1 class="big in d1">Watch fairs around <em class="g">the world.</em></h1>'
    + '<p class="lead in d2" style="max-width:640px">Watch fairs, collector shows, watch weeks and awards, country by country and city by city.</p></div></section>'
    + '<main class="wrap" style="padding-top:56px;padding-bottom:120px"><section><div class="eyebrow">Countries</div>' + placeChips(I.countries) + '</section>'
    + '<section style="margin-top:56px"><div class="eyebrow">Cities</div>' + placeChips(I.cities) + '</section></main>' + footer(false);
}
function placeLinkFor(e) {
  const I = placeIndex(), c = I.cities.find((p) => p.country === e.country && p.name === (e.cityLabel || e.city)), k = I.countries.find((p) => p.name === e.country);
  const l = [c, k].filter(Boolean).map((p) => '<a class="ul" href="' + placeUrl(p) + '">More watch events in ' + esc(p.name) + ' →</a>');
  return l.length ? '<div style="margin-top:22px;display:flex;flex-direction:column;gap:8px;font-size:14px">' + l.join('') + '</div>' : '';
}

/* ---------------- FOR ORGANISERS ---------------- */
function pageOrganisers() {
  const steps = [
    ['Pick your date', 'Check the agenda before you commit. A date that clashes with a major show in the same region, or with Watches and Wonders week, will cost you exhibitors, press and visitors.'],
    ['Choose the format and venue', 'Public fair, trade-only, or trade days followed by public days. Think about size, access from the airport or station, table layout, lighting and security.'],
    ['Build the exhibitor list', 'Aim for a clear identity: independents, microbrands, vintage dealers or the full market. Confirm a first group of names early: they bring the others.'],
    ['Open tickets and press accreditation', 'Set up ticketing and a simple press page with a contact. Journalists plan months ahead, especially around the big Swiss dates.'],
    ['Get listed and tell people', 'List the event on The Watch Calendar, share the exhibitor list as soon as it is public, and keep the dates identical everywhere.']
  ];
  const check = [['12 to 6 months before', 'Date checked against the agenda · venue booked · first exhibitors confirmed · website live'], ['6 to 3 months before', 'Tickets open · press page and contact · listed on The Watch Calendar · exhibitor list published'], ['The last month', 'Table plan · press accreditations · reminders to visitors · photographer booked'], ['After the event', 'Photos and figures shared · next year’s date announced and updated on your listing']];
  return '<section class="dark">' + header('') + '<div class="wrap" style="padding-top:88px;padding-bottom:72px"><div class="eyebrow in">For organisers</div><h1 class="big in d1">Planning a watch fair? <em class="g">Start with the calendar.</em></h1>'
    + '<p class="lead in d2" style="max-width:640px">A practical guide to planning a watch fair, watch week or collector show, and to putting it in front of collectors, brands and press worldwide.</p>'
    + '<div class="in d2" style="margin-top:28px;display:flex;flex-wrap:wrap;gap:12px"><a href="/add" class="btn btn-gold">Submit your event ' + ARR + '</a><a href="/agenda" class="btn btn-line">Check the agenda for clashes ' + ARR + '</a></div></div></section>'
    + '<main class="wrap" style="padding-top:72px;padding-bottom:120px"><div class="eyebrow reveal">How to plan a watch fair</div><h2 class="sec reveal">Five steps that make <em class="g">the difference.</em></h2>'
    + '<div style="margin-top:40px;display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:40px 28px">' + steps.map(([t, d], i) => '<div class="reveal" style="--d:' + i * 100 + 'ms;padding-top:24px;border-top:1px solid var(--line)"><div class="serif" style="font-size:40px;line-height:1;color:var(--gold2)">0' + (i + 1) + '</div><h3 style="margin:20px 0 0;font-size:19px;font-weight:600">' + t + '</h3><p style="margin:10px 0 0;font-size:15px;line-height:1.7;color:var(--muted)">' + d + '</p></div>').join('') + '</div>'
    + '<div class="eyebrow reveal" style="margin-top:104px">Checklist</div><h2 class="sec reveal">From first idea to <em class="g">opening day.</em></h2>'
    + '<div style="margin-top:32px">' + check.map(([k, v]) => '<div class="reveal" style="display:flex;flex-wrap:wrap;gap:8px 32px;padding:20px 0;border-top:1px solid var(--line)"><div style="flex:0 0 220px;font-weight:600">' + k + '</div><div style="flex:1 1 320px;color:var(--muted);line-height:1.7">' + v + '</div></div>').join('') + '</div>'
    + '<section class="reveal z" style="margin-top:104px;padding:clamp(28px,5vw,56px);background:var(--surface);border-radius:4px;display:flex;flex-wrap:wrap;gap:48px"><div style="flex:1 1 360px"><h2 class="serif" style="margin:0;font-size:36px">List your event, free</h2><p style="margin:16px 0 0;font-size:16px;line-height:1.75;color:#3A414D">Collectors, brands, retailers and press use The Watch Calendar to plan their year. Listing takes a few minutes and every event is shown the same way: no advertising, no paid placement.</p><a href="/add" class="btn btn-navy" style="margin-top:24px">Submit your event ' + ARR + '</a></div>'
    + '<div style="flex:1 1 360px"><h2 class="serif" style="margin:0;font-size:36px">Already listed?</h2><p style="margin:16px 0 0;font-size:16px;line-height:1.75;color:#3A414D">Link to your listing from your website or social media. Visitors find your dates, and your event is easier to find on search engines. Every listing has its own address, ready to share. Not sure where yours is? Write to us.</p></div></section>'
    + '</main>' + footer(false);
}

/* ---------------- ABOUT ---------------- */
function pageAbout() {
  return '<section class="dark" style="overflow:hidden">' + header('about') + '<div class="wrap" style="padding-top:96px;padding-bottom:104px;display:flex;flex-wrap:wrap;align-items:center;gap:56px"><div style="flex:999 1 520px;min-width:0"><div class="eyebrow in">About</div><h1 class="big in d1">The calendar the <em class="g">watch world</em> can trust.</h1><p class="lead in d2">Watch fairs, watch weeks, jewellery shows and awards are spread across dozens of websites. The Watch Calendar brings them together in one place, checked by our team, for brands, press, retailers and collectors.</p></div>'
    + '<div class="in d2" style="flex:1 1 260px;display:flex;justify-content:center"><svg viewBox="0 0 400 400" style="width:100%;max-width:330px" aria-hidden="true"><defs><path id="ar" d="M200,200 m-170,0 a170,170 0 1,1 340,0 a170,170 0 1,1 -340,0"/></defs><circle cx="200" cy="200" r="190" fill="none" stroke="#1F2E45"/><circle cx="200" cy="200" r="150" fill="none" stroke="#1F2E45"/><g class="ring" style="animation-duration:200s"><text font-family="Inter,sans-serif" font-size="11" letter-spacing="4.4" fill="#B8975A"><textPath href="#ar">BRANDS · PRESS · RETAILERS · COLLECTORS · ORGANISERS · BRANDS · PRESS · RETAILERS · COLLECTORS · </textPath></text></g><text x="200" y="196" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="64" fill="#E4CF9F">One</text><text x="200" y="228" text-anchor="middle" font-family="Inter,sans-serif" font-size="10" letter-spacing="3.5" fill="#B8C0CC">CALENDAR FOR ALL</text></svg></div></div></section>'
    + '<main class="wrap" style="padding-top:112px;padding-bottom:40px"><div class="eyebrow reveal">The film</div><h2 class="sec reveal">The Watch Calendar in <em class="g">1 minute 40.</em></h2><div class="reveal" style="position:relative;margin:40px 0 128px;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:#000;aspect-ratio:16/9"><video id="film" src="/media/the-watch-calendar.mp4" poster="/media/film-poster.jpg" playsinline preload="none" style="width:100%;height:100%;display:block;background:#000"></video><button data-act="film" aria-label="Play the film" style="position:absolute;inset:0;width:100%;height:100%;border:0;padding:0;margin:0;cursor:pointer;background:url(/media/film-poster.jpg) center/cover no-repeat"></button></div><div class="eyebrow reveal">How it works</div><h2 class="sec reveal">Simple by design</h2><div style="margin-top:48px;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:24px">'
    + [['01', 'Added by organisers', 'Organisers submit their events for free, in a few minutes, with photos, press contacts and public days.'], ['02', 'Checked by our team', 'Every listing is reviewed within 48 hours before it goes live: dates, venue, official source and who submitted it.'], ['03', 'Found in three questions', 'What, where, when: brands, press, retailers and collectors find the right event in a few clicks.']].map(([n, t, d], i) => '<div class="step reveal" style="--d:' + i * 150 + 'ms"><div class="serif" style="font-size:48px;line-height:1;color:var(--gold2)">' + n + '</div><h3 style="margin:28px 0 0;font-size:19px;font-weight:600">' + t + '</h3><p style="margin:12px 0 0;font-size:15px;line-height:1.7;color:var(--muted)">' + d + '</p></div>').join('')
    + '</div><div class="eyebrow reveal" style="margin-top:128px">Our principles</div><h2 class="sec reveal">What you can count on</h2><div style="margin-top:48px;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:40px 32px">'
    + [['Official sources', 'Each event links to its organiser’s own website.'], ['Neutral', 'No advertising and no paid placement. Every event is shown the same way.'], ['Built with the community', 'Organisers add their events, visitors tell us what to improve, and our team keeps the quality. The exhibitors stay in the spotlight.'], ['B2B first', 'Built for brands, retailers and press, and open to the public. Professional and public days are shown separately.']].map(([t, d], i) => '<div class="reveal" style="--d:' + i * 120 + 'ms;padding-top:28px;border-top:1px solid var(--line)"><h3 class="serif" style="margin:0;font-size:26px">' + t + '</h3><p style="margin:12px 0 0;font-size:15px;line-height:1.7;color:var(--muted)">' + d + '</p></div>').join('')
    + '</div><section class="reveal z" style="margin-top:128px;padding:clamp(28px,5vw,56px);background:var(--surface);border-radius:4px;display:flex;flex-wrap:wrap;gap:48px"><div style="flex:1 1 360px"><h2 class="serif" style="margin:0;font-size:36px">Responsibility</h2><p style="margin:16px 0 0;font-size:16px;line-height:1.75;color:#3A414D">Event information is published by each organiser, who remains responsible for its content. We may edit or remove listings that are inaccurate. Always check dates and access conditions on the official website before travelling.</p></div><div style="flex:1 1 360px"><h2 class="serif" style="margin:0;font-size:36px">Contact</h2><p style="margin:16px 0 0;font-size:16px;line-height:1.75;color:#3A414D">Spotted an error or a missing event? ' + (import.meta.env.VITE_CONTACT_EMAIL ? 'Write to us at <a class="ul" href="mailto:' + import.meta.env.VITE_CONTACT_EMAIL + '">' + import.meta.env.VITE_CONTACT_EMAIL + '</a>' : 'Tell the 289 Consulting team through the <button class="ul" data-act="fb" style="all:unset;cursor:pointer;text-decoration:underline">Feedback</button> form') + '.</p></div></section></main>'
    + '<section class="dark" style="margin-top:112px"><div class="reveal" style="max-width:760px;margin:0 auto;padding:104px 24px;text-align:center"><h2 class="sec" style="margin:0">Organising a watch event?</h2><a href="/add" class="btn btn-gold" style="margin-top:36px">Submit Event ' + ARR + '</a></div></section>' + footer(true);
}

/* ---------------- LEGAL ---------------- */
function pageLegal() {
  const sec = (t, h) => '<section class="reveal" style="padding-top:40px;margin-top:40px;border-top:1px solid var(--line)"><h2 class="serif" style="margin:0;font-size:32px">' + t + '</h2><div class="legal">' + h + '</div></section>';
  const C = import.meta.env.VITE_CONTACT_EMAIL || '';
  const MAIL = C ? '<a class="ul" href="mailto:' + C + '">' + C + '</a>' : 'the 289 Consulting team through the <button class="ul" data-act="fb" style="all:unset;cursor:pointer;text-decoration:underline">Feedback</button> form';
  return '<section class="dark">' + header('') + '<div class="wrap" style="padding-top:88px;padding-bottom:72px"><div class="eyebrow in">Legal</div><h1 class="big in d1">Legal notice &amp; <em class="g">privacy</em></h1><p class="lead in d2">Last updated ' + range('2026-12-16', '2026-12-16') + '.</p></div></section>'
    + '<main style="max-width:820px;margin:0 auto;padding:40px 24px 120px">'
    + sec('Publisher', '<p>The Watch Calendar is published by 289 Consulting, Switzerland. Contact: ' + MAIL + '.</p><p>The website is hosted by Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, United States. Event data is stored with Supabase Inc. in a European data centre.</p>')
    + sec('Listings and responsibility', '<p>The Watch Calendar is a free, independent calendar. Event information is published by each organiser, or compiled by our team from official sources. The organiser remains responsible for the content of their listing.</p><p>We review new listings and may edit or remove any listing that is inaccurate, misleading, unrelated to watchmaking or that infringes third-party rights. Dates, venues and access conditions can change: always check the official website before travelling.</p><p>Names, logos and images belong to their respective owners and are shown for information only, with credit, or with the organiser’s permission.</p>')
    + sec('Personal data', '<p><strong>Organisers.</strong> When you submit an event, we store the contact email you give us. It is never published and is only used to contact you about your listing. We keep it as long as the listing is online, then delete it.</p><p><strong>Visitors.</strong> We do not use advertising or tracking cookies. To understand how the calendar is used, we count visits anonymously: the page viewed, the type of device, the browser language and time zone, the site you came from and, only if you choose to answer, your profile (brand, retailer, journalist…). We do not store IP addresses or any information that identifies you. Browsers set to “Do Not Track” are not counted.</p><p><strong>Members.</strong> If you create an account, we keep your email address, the name and profile you give us, the events you save and the listings you manage. We use them only to run your account and, if you ask for it, to send a monthly email. You can delete your account and all this data at any time from your account page.</p><p><strong>Feedback.</strong> Messages sent with the Feedback button are read by our team only. Your email is optional and used only to answer you.</p><p>You can ask us to access, correct or delete your data at any time by writing to ' + MAIL + '. Our processing follows the Swiss Federal Act on Data Protection (FADP) and, for visitors in the European Union, the GDPR.</p>')
    + sec('Maps', '<p>Country outlines come from Natural Earth (public domain). City coordinates are looked up with OpenStreetMap Nominatim (© OpenStreetMap contributors).</p>')
    + '</main>' + footer(true);
}
function pageNotFound() {
  return '<section class="dark">' + header('') + '<div class="wrap" style="padding-top:120px;padding-bottom:140px;text-align:center"><div class="eyebrow in">404</div><h1 class="big in d1">This page is not on the <em class="g">calendar.</em></h1><p class="lead in d2" style="margin-left:auto;margin-right:auto">The event may have been removed or the link may be wrong.</p><a href="/" class="btn btn-gold in d3" style="margin-top:36px">Back to the calendar ' + ARR + '</a></div></section>' + footer(false);
}

/* ---------------- SEARCH ---------------- */
const S = { i: 0, items: [] };
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function mark(text, q) {
  if (!q) return esc(text);
  const i = norm(text).indexOf(q); if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
}
function openSearch() {
  let o = document.getElementById('srch');
  if (!o) {
    o = document.createElement('div'); o.id = 'srch'; o.className = 'srch'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Search');
    o.innerHTML = '<div class="srch-in"><div class="srow"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label for="sq" class="sr">Search</label><input id="sq" type="search" autocomplete="off" placeholder="Search events, cities, countries, organisers"><button data-act="sclose" aria-label="Close search">Esc</button></div><div id="sres" role="listbox" aria-label="Results"></div><div class="sfoot"><span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div></div>';
    document.body.appendChild(o);
    o.addEventListener('click', (e) => { if (e.target === o) closeSearch(); });
  }
  o.hidden = false; document.body.style.overflow = 'hidden';
  const inp = document.getElementById('sq'); inp.value = ''; renderSearch(''); inp.focus(); setTimeout(() => inp.focus(), 30);
}
function closeSearch() { const o = document.getElementById('srch'); if (o) o.hidden = true; document.body.style.overflow = ''; }
function renderSearch(raw) {
  const q = norm(raw).trim(); const up = upcoming(); let html = ''; S.items = [];
  const item = (k, v, inner) => { S.items.push({ k, v }); return '<button class="sitem" role="option" data-act="sgo" data-k="' + k + '" data-v="' + esc(v) + '" data-i="' + (S.items.length - 1) + '">' + inner + '</button>'; };
  const evItem = (e) => { const x = dm(e.s, e.e); return item('event', e.id, '<span class="sd">' + x.days + '<small>' + x.mon + ' ' + e.s.slice(2, 4) + '</small></span><span class="st"><b>' + mark(e.n, q) + '</b><span>' + mark(place(e), q) + ' · ' + esc(e.tl) + '</span></span>' + (live(e) ? '<span class="dot" style="width:7px;height:7px"></span>' : '')); };
  const pinIc = '<span class="ic"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg></span>';
  if (!q) {
    html += '<div class="sgrp">Coming up</div>' + up.slice(0, 5).map(evItem).join('');
    const cs = {}; up.filter(mapOK).forEach((e) => { cs[e.cc] = (cs[e.cc] || 0) + 1; });
    html += '<div class="sgrp">Explore by country</div>' + Object.keys(cs).sort((a, b) => cs[b] - cs[a]).slice(0, 4).map((c) => item('country', c, pinIc + '<span class="st"><b>' + CN[c] + '</b><span>' + cs[c] + ' upcoming events · view on the map</span></span>')).join('');
  } else {
    const sc = (e) => { const n = norm(e.n); let s = 0; if (n.startsWith(q)) s += 6; else if (n.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) s += 4; else if (n.includes(q)) s += 3; if (norm(e.city).startsWith(q) || norm(e.country).startsWith(q)) s += 2.5; else if (norm(e.city + ' ' + e.country).includes(q)) s += 1.5; if (norm(e.venue + ' ' + e.org + ' ' + e.tl).includes(q)) s += 1; return s; };
    const evs = up.map((e) => [sc(e), e]).filter((x) => x[0] > 0).sort((a, b) => b[0] - a[0] || (a[1].s < b[1].s ? -1 : 1)).slice(0, 7).map((x) => x[1]);
    const places = {};
    up.filter(mapOK).forEach((e) => { if (norm(e.country).includes(q)) places['country|' + e.cc] = (places['country|' + e.cc] || 0) + 1; if (norm(e.city).includes(q) && norm(e.city) !== norm(e.country)) places['city|' + e.city] = (places['city|' + e.city] || 0) + 1; });
    const pk = Object.keys(places).slice(0, 4);
    if (pk.length) html += '<div class="sgrp">Places</div>' + pk.map((k) => { const [kind, v] = k.split('|'); const name = kind === 'country' ? CN[v] : v; return item(kind, v, pinIc + '<span class="st"><b>' + mark(name, q) + '</b><span>' + (kind === 'city' ? esc(byCityCountry(v)) + ' · ' : '') + places[k] + (places[k] === 1 ? ' upcoming event' : ' upcoming events') + ' · view on the map</span></span>'); }).join('');
    if (evs.length) html += '<div class="sgrp">Events</div>' + evs.map(evItem).join('');
    if (!pk.length && !evs.length) html = '<div class="sempty">No result for “' + esc(raw.trim()) + '”. Try a fair name, a city or a country.<br><a href="/add" class="ul" data-act="sclose">Organising this event? Add it to the calendar</a></div>';
  }
  document.getElementById('sres').innerHTML = html; S.i = 0; markActive();
}
function byCityCountry(c) { const e = EV.find((x) => x.city === c); return e ? e.country : ''; }
function markActive() { document.querySelectorAll('#sres .sitem').forEach((n, i) => { n.classList.toggle('on', i === S.i); n.setAttribute('aria-selected', i === S.i); if (i === S.i) n.scrollIntoView({ block: 'nearest' }); }); }
function goSearch(k, v) {
  closeSearch();
  if (k === 'event') { go('/event/' + v); return; }
  if (k === 'country') Object.assign(M, { country: v, city: '', ev: '', all: false, touched: true });
  if (k === 'city') { const lst = upcoming().filter((e) => e.city === v); Object.assign(M, { country: PINS[v][2], city: v, ev: lst.length === 1 ? lst[0].id : '', all: false, touched: true }); }
  if (location.pathname === '/map') updateMap(); else go('/map');
}
document.addEventListener('keydown', (ev) => {
  const o = document.getElementById('srch'); const open = o && !o.hidden;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((ev.target.tagName || ''));
  if (!open && ((ev.key === '/' && !typing) || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k'))) { ev.preventDefault(); openSearch(); return; }
  if (!open) { if (ev.key === 'Escape') { const o = document.getElementById('admedit'); if (o) o.remove(); document.querySelectorAll('.lbx').forEach((x) => x.remove()); } return; }
  if (ev.key === 'Escape') { ev.preventDefault(); closeSearch(); return; }
  if (ev.key === 'ArrowDown') { ev.preventDefault(); S.i = Math.min(S.items.length - 1, S.i + 1); markActive(); }
  if (ev.key === 'ArrowUp') { ev.preventDefault(); S.i = Math.max(0, S.i - 1); markActive(); }
  if (ev.key === 'Enter' && S.items[S.i]) { ev.preventDefault(); goSearch(S.items[S.i].k, S.items[S.i].v); }
});

/* ---------------- LITTLE LUXURIES ---------------- */
// a soft gold reflection follows the pointer on cards, like light on a polished case
document.addEventListener('pointermove', (ev) => {
  const c = ev.target.closest && ev.target.closest('.hl .card, .way'); if (!c) return;
  const r = c.getBoundingClientRect(); c.style.setProperty('--mx', (ev.clientX - r.left) + 'px'); c.style.setProperty('--my', (ev.clientY - r.top) + 'px');
}, { passive: true });
// the event cover drifts slightly slower than the page
function parallax() {
  const im = document.querySelector('.pwin img'); if (!im) return;
  const r = im.parentNode.getBoundingClientRect(); const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
  im.style.transform = 'translate3d(0,' + (k * -7).toFixed(2) + '%,0) scale(1.14)';
}
window.addEventListener('scroll', () => requestAnimationFrame(parallax), { passive: true });

/* ---------------- ACCOUNTS ----------------
   Members sign in with an email link (Supabase Auth). Profiles, saved events, listings they manage
   and requests to manage a listing are stored in the database (see supabase/update-2026-12-10-accounts-feedback.sql). */
const ROLES = [['brand', 'Brand'], ['retailer', 'Retailer'], ['journalist', 'Journalist'], ['creator', 'Content creator'], ['organiser', 'Organiser'], ['lover', 'Watch lover']];
let AUTHNEXT = '', AUTHMAIL = '';
const PERSON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.4-4 4.4-6 8-6s6.6 2 8 6"/></svg>';
const STAR2 = '<svg width="18" height="18" viewBox="0 0 24 24" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21l1.5-7L2 9.3l7-.8z"/></svg>';
// Member accounts: secure sign-in by email link (Supabase Auth), profile, saved events, events managed.
function storeUser() { renderMe(); }
async function loadMe() {
  let m = null; try { m = await api.me(); } catch (x) { m = null; }
  if (!m) { USER = null; renderMe(); return null; }
  const p = m.profile || {};
  USER = { id: m.id, email: m.email, name: p.first_name || '', last: p.last_name || '', role: p.role || '', cc: p.country || '', interests: p.interests || [], news: !!p.newsletter, saved: m.saved || [], owned: m.owned || [], claims: m.claims || {}, since: (p.created_at || m.created_at || today()).slice(0, 10), profile: !!m.profile };
  renderMe(); return USER;
}
function initials() { return USER ? ((USER.name || USER.email).trim()[0] + ((USER.last || '').trim()[0] || '')).toUpperCase() : ''; }
function meInner() { return USER ? '<span class="mei">' + esc(initials()) + '</span>' : PERSON; }
function renderMe() {
  const b = document.getElementById('meb'); if (b) { b.innerHTML = meInner(); b.title = b.ariaLabel = USER ? 'Your account' : 'Sign in'; b.classList.toggle('in', !!USER); }
  document.querySelectorAll('[data-act=save]').forEach((x) => { const on = isSaved(x.dataset.id); x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); const l = x.querySelector('.svl'); if (l) l.textContent = on ? 'Saved to My agenda' : 'Save to My agenda'; });
}
const isSaved = (id) => !!(USER && USER.saved && USER.saved.includes(id));
const mySaved = () => (USER ? USER.saved.map((id) => byId[id]).filter((e) => e && !e.hidden && e.e >= today()).sort((a, b) => (a.s < b.s ? -1 : 1)) : []);
function saveBtn(id, big) {
  const on = isSaved(id);
  return big ? '<button class="btn btn-line svb" data-act="save" data-id="' + id + '" aria-pressed="' + on + '" style="margin-top:12px;width:100%;justify-content:center">' + STAR2 + '<span class="svl">' + (on ? 'Saved to My agenda' : 'Save to My agenda') + '</span></button>'
    : '<button class="star" data-act="save" data-id="' + id + '" aria-pressed="' + on + '" aria-label="Save to My agenda" title="Save to My agenda">' + STAR2 + '</button>';
}
async function toggleSave(id) {
  const on = !isSaved(id);
  if (on) USER.saved.push(id); else USER.saved = USER.saved.filter((x) => x !== id);
  renderMe(); toast(on ? 'Saved to My agenda' : 'Removed from My agenda');
  try { await api.setSaved(id, on); } catch (x) { toast('Could not save, please try again'); if (on) USER.saved = USER.saved.filter((y) => y !== id); else USER.saved.push(id); renderMe(); }
  if (location.pathname === '/account') { app.innerHTML = pageAccount(); observe(); }
}
const ACCT_SOON = false; // accounts open once the sign-in emails are wired (Infomaniak SMTP)
function soonAuth() { return ACCT_SOON && !/signin/.test(location.hash) && !location.pathname.startsWith('/admin'); }
function openAuth(why) {
  let o = document.getElementById('auth');
  if (!o) { o = document.createElement('div'); o.id = 'auth'; o.className = 'tour auth'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'atitle'); o.dataset.act = 'abg'; document.body.appendChild(o); document.documentElement.style.overflow = 'hidden'; }
  o.innerHTML = '<div class="tcard acard"><button class="tx" data-act="aclose" aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="abody">'
    + '<div class="amark" aria-hidden="true">W<i>.</i></div>'
    + '<h2 id="atitle">' + (why === 'save' ? 'Keep this event in <em>your agenda.</em>' : 'Your watch world, <em>saved.</em>') + '</h2>'
    + '<p>' + (soonAuth() ? 'Soon, a free account will let you save events' : 'Create a free account to save events') + ', build your own agenda and manage the events you organise.</p>'
    + (soonAuth() ? '' : '<label class="alab" for="au-email">Email address</label><input class="ain" id="au-email" type="email" autocomplete="email" placeholder="name@company.com" value="' + esc(AUTHMAIL) + '"><p class="aerr" id="aerr" role="alert"></p>'
    + '<button class="abtn anv" data-act="aemail">Continue with email</button>'
    + '<p class="afine">No password needed: we email you a secure sign-in link. Free, and you can delete your account anytime.</p>')
    + (soonAuth() ? '<p class="afine" style="margin-top:6px"><b style="color:#FF5B2E;letter-spacing:.08em;text-transform:uppercase;font-size:12px">Coming soon</b><br>Accounts open in the next few weeks. Until then, the whole calendar is free to browse, and you can still submit an event without an account.</p><button class="abtn anv" data-act="aclose">Back to the calendar</button>' : '')
    + '</div></div>';
  setTimeout(() => { const i = document.getElementById('au-email'); if (i) i.focus(); }, 60);
}
function closeAuth() { authUnwatch(); const o = document.getElementById('auth'); if (!o) return; o.classList.add('out'); document.documentElement.style.overflow = ''; setTimeout(() => o.remove(), 200); }
async function authEmail() {
  const i = document.getElementById('au-email'); const v = (i.value || '').trim(); const er = document.getElementById('aerr');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { er.textContent = 'Enter a valid email address, like name@company.com'; i.focus(); return; }
  AUTHMAIL = v.toLowerCase();
  try { localStorage.setItem('twc-next', AUTHNEXT || ''); } catch (x) {}
  const b = document.querySelector('[data-act=aemail]'); if (b) { b.disabled = true; b.textContent = 'Sending…'; }
  try { await api.sendLink(AUTHMAIL, location.origin + (location.pathname.startsWith('/admin') ? '/account' : location.pathname)); }
  catch (x) { if (b) { b.disabled = false; b.textContent = 'Continue with email'; } er.textContent = /rate|seconds|many/i.test((x && x.message) || '') ? 'Too many emails sent just now. Please wait a minute and try again.' : 'We could not send the email (' + ((x && x.message) || 'error') + ').'; return; }
  if (DEMO) { await loadMe(); authSigned(); return; }
  document.querySelector('#auth .abody').innerHTML = '<div class="amail" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg></div>'
    + '<h2 id="atitle">Check your <em>inbox.</em></h2><p>We sent a sign-in link to <b>' + esc(AUTHMAIL) + '</b>. Open it on this device: you will come straight back here, signed in.</p>'
    + '<p class="afine">Nothing after a minute? Look in your spam folder, or <button class="alnk" data-act="aemail2">send it again</button>.<br>Wrong address? <button class="alnk" data-act="me">Use another email</button></p>';
  authWatch();
}
// The email link opens in a new tab. When the visitor signs in there, this tab (still on "Check your inbox")
// notices it through the shared browser storage and updates itself instead of staying stuck.
let AUTHWATCH = null;
function authWatch() {
  authUnwatch();
  const check = async () => {
    if (!document.querySelector('#auth #atitle') || !/inbox/i.test(document.getElementById('atitle').textContent)) { authUnwatch(); return; }
    let ses = null; try { ses = await api.session(); } catch (x) {}
    if (!ses) return;
    authUnwatch(); await loadMe();
    const o = document.getElementById('auth'); if (!o) return;
    o.querySelector('.abody').innerHTML = '<div class="tstep">Signed in</div><h2 id="atitle">You’re <em>signed in.</em></h2><p>Your account opened in the other tab. You can close it, or carry on here.</p><button class="abtn anv" data-act="aclose">Continue here</button>';
  };
  const onStore = (ev) => { if (!ev.key || /auth-token/.test(ev.key)) check(); };
  const onVis = () => { if (!document.hidden) check(); };
  window.addEventListener('storage', onStore); document.addEventListener('visibilitychange', onVis); window.addEventListener('focus', onVis);
  const iv = setInterval(check, 4000);
  AUTHWATCH = () => { window.removeEventListener('storage', onStore); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('focus', onVis); clearInterval(iv); };
}
function authUnwatch() { if (AUTHWATCH) { AUTHWATCH(); AUTHWATCH = null; } }

function authSigned() {
  // Signed in for the first time: complete the profile.
  let o = document.getElementById('auth'); if (!o) { openAuth(); o = document.getElementById('auth'); }
  const cs = [...new Set(upcoming().map((e) => e.cc))].map((c) => [c, CN[c]]).concat([['CH', CN.CH], ['FR', CN.FR]]).filter((x, i, a) => x[1] && a.findIndex((y) => y[0] === x[0]) === i).sort((a, b) => a[1].localeCompare(b[1]));
  o.querySelector('.abody').innerHTML = '<div class="tstep">Your email is confirmed</div><h2 id="atitle">Tell us <em>about you.</em></h2><p>So we can suggest the events that matter to you.</p>'
    + '<div class="a2"><div><label class="alab" for="au-name">First name</label><input class="ain" id="au-name" autocomplete="given-name"></div><div><label class="alab" for="au-last">Last name</label><input class="ain" id="au-last" autocomplete="family-name"></div></div>'
    + '<div class="alab">I am a…</div><div class="achips">' + ROLES.map(([k, l]) => '<button class="achip" data-act="arole" data-v="' + k + '">' + l + '</button>').join('') + '</div>'
    + '<label class="alab" for="au-cc">Country</label><select class="ain" id="au-cc"><option value="">Choose…</option>' + cs.map(([c, n]) => '<option value="' + c + '">' + esc(n) + '</option>').join('') + '<option value="other">Other</option></select>'
    + '<div class="alab">I’m interested in</div><div class="achips">' + Object.entries(TY).map(([k, v]) => '<button class="achip" data-act="aint" data-v="' + k + '">' + v[0] + '</button>').join('') + '</div>'
    + '<label class="acheck"><input type="checkbox" id="au-news"> Send me a short monthly email with the upcoming events</label>'
    + '<p class="aerr" id="aerr" role="alert"></p><button class="abtn anv" data-act="afinish">Create my account</button>';
  setTimeout(() => { const i = document.getElementById('au-name'); if (i) i.focus(); }, 60);
}
async function authFinish() {
  const name = document.getElementById('au-name').value.trim(); const role = (document.querySelector('[data-act=arole].on') || {}).dataset;
  if (!name) { document.getElementById('aerr').textContent = 'Add your first name to continue.'; document.getElementById('au-name').focus(); return; }
  const cc = document.getElementById('au-cc').value;
  try {
    await api.saveProfile({ first_name: name.slice(0, 80), last_name: document.getElementById('au-last').value.trim().slice(0, 80) || null, role: role ? role.v : null, country: cc && cc !== 'other' ? cc : null, interests: [...document.querySelectorAll('[data-act=aint].on')].map((b) => b.dataset.v), newsletter: document.getElementById('au-news').checked });
  } catch (x) { document.getElementById('aerr').textContent = 'Could not save your profile (' + ((x && x.message) || 'error') + ').'; return; }
  await loadMe(); finishLogin('Welcome, ' + name.split(' ')[0] + '.');
}
async function finishLogin(msg) {
  let next = AUTHNEXT; try { next = next || localStorage.getItem('twc-next') || ''; localStorage.removeItem('twc-next'); } catch (x) {}
  AUTHNEXT = '';
  if (next && byId[next] && !isSaved(next)) { try { await api.setSaved(next, true); USER.saved.push(next); msg += ' Event saved to My agenda.'; } catch (x) {} }
  renderMe(); closeAuth(); toast(msg);
  if (location.pathname.startsWith('/account') || location.pathname.startsWith('/event/')) route();
}
// Back from the email link: finish the sign-in.
async function afterSignIn() {
  if (!USER) return;
  if (!USER.profile) { openAuth(); authSigned(); return; }
  let next = ''; try { next = localStorage.getItem('twc-next'); } catch (x) {}
  if (next !== null) finishLogin('Welcome back, ' + USER.name.split(' ')[0] + '.');
}
function recommend() {
  const want = new Set(USER.interests && USER.interests.length ? USER.interests : ({ journalist: ['fairs', 'award'], creator: ['fairs', 'award'], brand: ['fairs', 'jewel'], retailer: ['fairs', 'jewel'], organiser: ['fairs'], lover: ['fairs'] }[USER.role] || ['fairs']));
  return upcoming().filter((e) => !isSaved(e.id) && want.has(e.t)).sort((a, b) => (b.cc === USER.cc) - (a.cc === USER.cc) || (a.s < b.s ? -1 : 1)).slice(0, 3);
}
function accRow(e, saved) {
  const x = dm(e.s, e.e);
  return '<div class="arow"><a href="/event/' + e.id + '" class="arowa"><span class="ard"><span class="serif">' + x.days + '</span><span>' + x.mon + ' ' + e.s.slice(0, 4) + '</span></span><span class="arn"><b>' + esc(e.n) + '</b><span>' + esc(e.city) + ' · ' + esc(e.tl) + '</span></span></a>' + saveBtn(e.id) + '</div>';
}
const isOwner = (id) => !!(USER && (USER.owned || []).includes(id));
function manageLink(id) {
  if (!USER) return '';
  if (isOwner(id)) return '<a href="/account/event/' + id + '" class="btn btn-gold" style="margin-top:12px;width:100%;justify-content:center">Manage this listing ' + ARR + '</a>';
  if (USER.claims[id] === 'pending') return '<p style="margin:16px 0 0;font-size:13px;color:var(--muted);text-align:center">Your request to manage this listing is being checked by our team.</p>';
  return '<button class="alnk" data-act="claim" data-id="' + id + '" style="display:block;margin:16px auto 0;font-size:13px;color:var(--muted)">Are you the organiser? Manage this listing</button>';
}
function completion(e) {
  const c = [['A cover photo', !!e.img], ['At least two more photos', (e.gal || []).length >= 2], ['A description of 120+ characters', (e.desc || '').length >= 120], ['The venue', !!e.venue], ['Number of exhibitors', !!e.exh], ['Professional or public days', !!(e.press || e.pub)], ['Official website', !!e.site], ['Organiser name', !!e.org]];
  return { pct: Math.round(c.filter((x) => x[1]).length / c.length * 100), todo: c.filter((x) => !x[1]).map((x) => x[0]) };
}
let ACM = 0; // month offset of "My calendar"
function myCalendar(list) {
  const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + ACM);
  const y = base.getFullYear(), m = base.getMonth(); const first = (new Date(y, m, 1).getDay() + 6) % 7; const n = new Date(y, m + 1, 0).getDate();
  const iso = (d) => y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  let cells = ''; for (let k = 0; k < first; k++) cells += '<div class="mcd off"></div>';
  for (let d = 1; d <= n; d++) {
    const ds = iso(d); const on = list.filter((e) => e.s <= ds && e.e >= ds);
    cells += '<div class="mcd' + (ds === today() ? ' tdy' : '') + (on.length ? ' has' : '') + '"><span class="mcn">' + d + '</span>' + on.slice(0, 2).map((e) => '<a href="/event/' + e.id + '" class="mce" style="background:' + TY[e.t][1] + ';color:' + TY[e.t][2] + '" title="' + esc(e.n) + '">' + (e.s === ds || d === 1 ? esc(e.n) : '&nbsp;') + '</a>').join('') + (on.length > 2 ? '<span class="mcm">+' + (on.length - 2) + '</span>' : '') + '</div>';
  }
  return '<div class="mcal"><div class="mch"><button class="sbtn mcb" data-act="acm" data-v="-1" aria-label="Previous month">‹</button><b>' + ML[m] + ' ' + y + '</b><button class="sbtn mcb" data-act="acm" data-v="1" aria-label="Next month">›</button></div>'
    + '<div class="mcg">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => '<div class="mcw">' + w + '</div>').join('') + cells + '</div></div>';
}
function pageAccount() {
  if (!USER) {
    return '<section class="dark">' + header('account') + '<div class="wrap" style="padding-top:88px;padding-bottom:96px"><div class="eyebrow in">Your account</div><h1 class="big in d1">Your watch world, <em class="g">saved.</em></h1><p class="lead in d2" style="max-width:560px">Save events, build your own agenda and manage the events you organise. Free, no password.</p><button class="btn btn-gold in d3" data-act="me" style="margin-top:36px">' + (soonAuth() ? 'Accounts coming soon' : 'Sign in or create an account') + '</button></div></section>' + footer(false);
  }
  const mine = mySaved(); const rec = recommend(); const role = (ROLES.find((r) => r[0] === USER.role) || [, ''])[1];
  const owned = (USER.owned || []).map((id) => byId[id]).filter(Boolean);
  const pend = Object.keys(USER.claims || {}).filter((id) => USER.claims[id] === 'pending' && byId[id]).map((id) => byId[id]);
  const org = USER.role === 'organiser' || owned.length || pend.length;
  const next = mine[0]; const days = next ? Math.max(0, Math.ceil((T(next.s) - Date.now()) / DAY)) : 0;
  return '<section class="dark">' + header('account') + '<div class="wrap" style="padding-top:80px;padding-bottom:72px"><div class="eyebrow in">Your account</div>'
    + '<div class="in d1" style="display:flex;flex-wrap:wrap;align-items:center;gap:22px;margin-top:6px"><span class="abig" aria-hidden="true">' + esc(initials()) + '</span><h1 class="big" style="margin:0">Hello, <em class="g">' + esc(USER.name) + '.</em></h1></div>'
    + '<p class="lead in d2" style="margin-top:18px">' + [role, USER.cc && CN[USER.cc], 'member since ' + range(USER.since, USER.since)].filter(Boolean).map(esc).join(' · ') + '</p>'
    + '<div class="astats in d3"><div><b>' + mine.length + '</b><span>saved events</span></div><div><b>' + (next ? days : '–') + '</b><span>' + (next ? 'days to ' + esc(next.n) : 'no event saved yet') + '</span></div>' + (org ? '<div><b>' + owned.length + '</b><span>events you manage</span></div>' : '<div><b>' + new Set(mine.map((e) => e.cc)).size + '</b><span>countries</span></div>') + '</div>'
    + '<nav class="anav in d3" aria-label="Account sections"><a href="#mycal" data-act="gjump" data-v="mycal">My calendar</a>' + (org ? '<a href="#myevents" data-act="gjump" data-v="myevents">My events</a>' : '') + '<a href="#profile" data-act="gjump" data-v="profile">Profile</a></nav>'
    + '</div></section>'
    + '<main class="wrap apage">'
    // calendar of saved events
    + '<section class="asec reveal" id="mycal"><div class="ahd"><div><div class="eyebrow">My calendar</div><h2 class="sec">Your saved events</h2></div>' + (mine.length ? '<button class="btn btn-line" data-act="icsall">Add all to my calendar app</button>' : '') + '</div>'
    + (mine.length ? '<div class="acal"><div id="mycalg">' + myCalendar(mine) + '</div><div class="alist acol">' + mine.map((e) => accRow(e)).join('') + '</div></div>'
      : '<div class="aempty"><p class="serif">Nothing saved yet.</p><p>Tap ★ on any event: it appears here, in your own calendar, and you can add them all to Google, Apple or Outlook in one click.</p><a href="/#calendar" class="btn btn-navy">Browse events ' + ARR + '</a></div>')
    + '</section>'
    // organiser space
    + (org ? '<section class="asec reveal" id="myevents"><div class="ahd"><div><div class="eyebrow">My events</div><h2 class="sec">Events you organise</h2></div><a href="/add" class="btn btn-navy">Add a new event ' + ARR + '</a></div>'
      + (owned.length ? '<div class="ocards">' + owned.map((e) => { const c = completion(e); const x = dm(e.s, e.e); return '<article class="ocard"><a href="/account/event/' + e.id + '" class="ocov"' + (e.img ? ' style="background-image:url(' + JSON.stringify(e.img).slice(1, -1).replace(/"/g, '%22') + ')"' : '') + '>' + (e.img ? '' : '<span>Add a cover photo</span>') + '<i class="ost' + (e.hidden ? ' off' : '') + '">' + (e.hidden ? 'Hidden' : 'Published') + '</i></a><div class="obody"><div class="k" style="font-size:10px">' + esc(e.tl) + ' · ' + esc(e.city) + '</div><h3>' + esc(e.n) + '</h3><p>' + x.days + ' ' + x.mon + ' ' + e.s.slice(0, 4) + '</p><div class="omtr" title="Listing ' + c.pct + '% complete"><span style="width:' + c.pct + '%"></span></div><div class="omtl">Listing ' + c.pct + '% complete' + (c.todo.length ? ' · next: ' + esc(c.todo[0].toLowerCase()) : '') + '</div><div class="oact"><a href="/account/event/' + e.id + '" class="btn btn-navy">Edit</a><a href="/event/' + e.id + '" class="btn btn-line">View</a></div></div></article>'; }).join('') + '</div>' : '<div class="aempty"><p class="serif">No event yet.</p><p>Add a new event, or claim one that is already listed so you can complete it with photos and details.</p></div>')
      + (pend.length ? '<div class="alab" style="margin-top:28px">Waiting for confirmation</div><div class="alist">' + pend.map((e) => '<div class="arow"><a href="/event/' + e.id + '" class="arowa"><span class="arn"><b>' + esc(e.n) + '</b><span>' + esc(e.city) + ' · our team is checking that you organise it</span></span></a></div>').join('') + '</div>' : '')
      + '<div class="claim"><label class="alab" for="cl-q">Already listed? Claim your event</label><input class="ain" id="cl-q" placeholder="Type the name of your event" autocomplete="off"><div id="cl-r"></div></div>'
      + '</section>' : '')
    + (rec.length ? '<section class="asec reveal"><div class="ahd"><div><div class="eyebrow">Picked for you</div><h2 class="sec">You might like</h2></div></div><div class="alist">' + rec.map((e) => accRow(e)).join('') + '</div></section>' : '')
    // profile
    + '<section class="asec reveal" id="profile"><div class="ahd"><div><div class="eyebrow">Profile</div><h2 class="sec">Your details</h2></div></div><div class="aform">'
    + '<div class="a2"><div><label class="alab" for="pf-name">First name</label><input class="ain" id="pf-name" value="' + esc(USER.name) + '"></div><div><label class="alab" for="pf-last">Last name</label><input class="ain" id="pf-last" value="' + esc(USER.last || '') + '"></div></div>'
    + '<label class="alab" for="pf-mail">Email address</label><input class="ain" id="pf-mail" type="email" value="' + esc(USER.email) + '" readonly aria-describedby="pf-mailh"><p class="afine" id="pf-mailh" style="text-align:left;margin-top:6px">This is the address you sign in with. To change it, write to us through Feedback.</p>'
    + '<div class="alab">I am a…</div><div class="achips">' + ROLES.map(([k, l]) => '<button class="achip' + (USER.role === k ? ' on' : '') + '" data-act="arole" data-v="' + k + '">' + l + '</button>').join('') + '</div>'
    + '<div class="alab">I’m interested in</div><div class="achips">' + Object.entries(TY).map(([k, v]) => '<button class="achip' + ((USER.interests || []).includes(k) ? ' on' : '') + '" data-act="aint" data-v="' + k + '">' + v[0] + '</button>').join('') + '</div>'
    + '<label class="acheck"><input type="checkbox" id="pf-news"' + (USER.news ? ' checked' : '') + '> Send me a short monthly email with the upcoming events</label>'
    + '<div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:28px"><button class="btn btn-navy" data-act="accsave">Save changes</button><button class="btn btn-line" data-act="signout">Sign out</button></div>'
    + '<button class="alnk adel" data-act="delacc">Delete my account</button></div></section>'
    + '</main>' + footer(false);
}
async function accSave() {
  const r = document.querySelector('[data-act=arole].on');
  const p = { first_name: (document.getElementById('pf-name').value.trim() || USER.name).slice(0, 80), last_name: document.getElementById('pf-last').value.trim().slice(0, 80) || null, role: r ? r.dataset.v : (USER.role || null), country: USER.cc || null, interests: [...document.querySelectorAll('[data-act=aint].on')].map((b) => b.dataset.v), newsletter: document.getElementById('pf-news').checked };
  try { await api.saveProfile(p); await loadMe(); toast('Profile saved'); app.innerHTML = pageAccount(); observe(); } catch (x) { toast('Could not save: ' + ((x && x.message) || 'error')); }
}
async function claimEvent(id) {
  try { await api.claim(id); USER.claims[id] = 'pending'; toast('Request sent. Our team will confirm that you organise this event, usually within 48 hours.'); route(); }
  catch (x) { toast(/duplicate|unique/i.test((x && x.message) || '') ? 'You have already asked to manage this listing.' : 'Could not send the request (' + ((x && x.message) || 'error') + ').'); }
}

/* ---------- event editor (organisers) ---------- */
let ED = null;
function pageEditor(id) {
  const e = byId[id];
  if (!USER || !e || !isOwner(id)) return '<section class="dark">' + header('account') + '<div class="wrap" style="padding:96px 24px"><h1 class="big">This listing is not <em class="g">yours yet.</em></h1><p class="lead">Sign in and claim it from your account.</p><a class="btn btn-gold" href="/account" style="margin-top:28px">Go to my account</a></div></section>' + footer(false);
  ED = { id, img: e.img, alt: e.alt, credit: e.credit, gal: (e.gal || []).map((g) => Object.assign({}, g)) };
  const types = [['fairs', 'Fairs and Shows'], ['jewel', 'Jewellery & Watches'], ['award', 'Watch Awards']];
  const f = (lab, idd, val, attrs) => '<label class="alab" for="' + idd + '">' + lab + '</label><input class="ain" id="' + idd + '" value="' + esc(val || '') + '"' + (attrs || '') + '>';
  const c = completion(e);
  return '<section class="dark">' + header('account') + '<div class="wrap" style="padding-top:56px;padding-bottom:56px"><a href="/account#myevents" class="crumb in" style="text-decoration:none">← My events</a>'
    + '<div class="in d1" style="margin-top:22px;display:flex;flex-wrap:wrap;align-items:center;gap:16px"><h1 class="big" style="margin:0;font-size:clamp(36px,5vw,60px)">' + esc(e.n) + '</h1><span class="ost big' + (e.hidden ? ' off' : '') + '">' + (e.hidden ? 'Hidden' : 'Published') + '</span></div>'
    + '<p class="lead in d2" style="margin-top:12px">Complete your listing: visitors trust events with photos and a clear description.</p></div></section>'
    + '<main class="wrap edw">'
    + '<div class="edf">'
    + '<fieldset class="eds"><legend>Essentials</legend>' + f('Event name', 'ed-n', e.n)
    + '<div class="a2"><div>' + f('First day', 'ed-s', e.s, ' type="date"') + '</div><div>' + f('Last day', 'ed-e', e.e, ' type="date"') + '</div></div>'
    + '<label class="acheck"><input type="checkbox" id="ed-tbc"' + (e.tbc ? ' checked' : '') + '> Dates still to be confirmed</label>'
    + '<label class="alab" for="ed-t">Type</label><select class="ain" id="ed-t">' + types.map(([k, l]) => '<option value="' + k + '"' + (e.t === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>'
    + f('Official website', 'ed-site', e.site, ' type="url" placeholder="https://"') + f('Organiser', 'ed-org', e.org)
    + '<p class="afine" style="text-align:left">For everyone’s safety, a new name, new dates, a new website or new press links are checked by our team before they appear (usually within 48 hours).</p>'
    + (e.pend ? '<p class="edpend">Waiting for our team: ' + Object.keys(e.pend).map((k) => esc(CHG_L[k] || k) + ' → <b>' + esc(String(e.pend[k] == null ? '(empty)' : e.pend[k])) + '</b>').join(' · ') + '</p>' : '') + '</fieldset>'
    + '<fieldset class="eds"><legend>Place</legend>' + f('Venue', 'ed-venue', e.venue, ' placeholder="Palexpo"') + f('Address', 'ed-addr', e.addr, ' placeholder="Route François-Peyrot 30, 1218 Le Grand-Saconnex"') + '<div class="a2"><div>' + f('City', 'ed-city', e.city, ' disabled') + '</div><div>' + f('Country', 'ed-cc', e.country, ' disabled') + '</div></div><p class="afine" style="text-align:left">To change the city, write to the 289 Consulting team: the event moves on the map.</p></fieldset>'
    + '<fieldset class="eds"><legend>Visitors</legend>' + f('Number of exhibitors', 'ed-exh', e.exh, ' placeholder="120 exhibitors"') + f('Trade days', 'ed-press', e.press, ' placeholder="5 – 8 April"') + f('Public days', 'ed-pub', e.pub, ' placeholder="9 – 11 April"') + f('Visitor information link', 'ed-vurl', e.vurl, ' type="url" placeholder="https://"') + f('Visitor contact email (shown publicly)', 'ed-vmail', e.vmail, ' type="email" placeholder="info@…"') + f('Press accreditation page', 'ed-purl', e.purl, ' type="url" placeholder="https://…/press"') + f('Press contact email (shown publicly)', 'ed-pmail', e.pmail, ' type="email" placeholder="press@…"')
    + '<label class="alab" for="ed-pinfo">How to get press accreditation</label><textarea class="ain eta" id="ed-pinfo" rows="3" maxlength="600" placeholder="If there is no online form: who to write to, what to send, deadline…">' + esc(e.pinfo) + '</textarea>'
    + '<label class="acheck"><input type="checkbox" id="ed-closed"' + (e.closed ? ' checked' : '') + '> Trade only</label><label class="acheck"><input type="checkbox" id="ed-free"' + (e.free ? ' checked' : '') + '> Free entry</label>'
    + '<div class="a2"><div>' + f('Public admission fee', 'ed-fee', e.fee != null ? e.fee : '', ' type="number" min="0" step="any" placeholder="Leave empty if free"') + '</div><div><label class="alab" for="ed-cur">Currency</label><select class="ain" id="ed-cur">' + CURRENCIES.map((c) => '<option' + ((e.cur || 'CHF') === c ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></div></div></fieldset>'
    + '<fieldset class="eds"><legend>Exhibiting brands</legend><label class="alab" for="ed-brands">One brand per line</label><textarea class="ain eta" id="ed-brands" rows="6" maxlength="6000" placeholder="Czapek\nH. Moser &amp; Cie\nLouis Erard">' + esc((e.brands || []).join('\n')) + '</textarea><p class="afine" style="text-align:left">Visitors searching for a brand on the Brands page will find your event.</p></fieldset>'
    + '<fieldset class="eds"><legend>Story</legend><label class="alab" for="ed-desc">Description</label><textarea class="ain eta" id="ed-desc" rows="7" maxlength="1500" placeholder="What makes your event worth the trip? Who exhibits, what can visitors see or buy, any highlights…">' + esc(e.desc) + '</textarea><div class="afine" style="text-align:right" id="ed-cnt">' + (e.desc || '').length + ' / 1500</div></fieldset>'
    + '<fieldset class="eds"><legend>Photos</legend><div class="alab">Cover photo</div><label class="drop" id="ed-coverbox">' + coverInner() + '<input type="file" id="ed-cover" accept="image/*" hidden></label>'
    + '<div class="a2"><div>' + f('Photo description (for accessibility)', 'ed-alt', e.alt) + '</div><div>' + f('Photo credit', 'ed-credit', e.credit, ' placeholder="© Organiser"') + '</div></div>'
    + '<div class="alab">Gallery <span style="text-transform:none;letter-spacing:0">(up to 6)</span></div><div class="galed" id="ed-gal">' + galInner() + '</div></fieldset>'
    + '</div>'
    + '<aside class="edp"><div class="edpc"><div class="k" style="font-size:10px">Preview</div><div class="edcv" id="ed-pv"' + (e.img ? ' style="background-image:url(' + JSON.stringify(e.img).slice(1, -1).replace(/"/g, '%22') + ')"' : '') + '></div><div class="k" style="font-size:10px;margin-top:14px">' + esc(e.tl) + ' · ' + esc(e.city) + '</div><div class="serif" style="font-size:24px;margin-top:6px;line-height:1.15" id="ed-pn">' + esc(e.n) + '</div>'
    + '<div class="omtr" style="margin-top:18px"><span style="width:' + c.pct + '%"></span></div><div class="omtl">Listing ' + c.pct + '% complete</div>' + (c.todo.length ? '<ul class="edtodo">' + c.todo.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p class="omtl" style="color:#3B6D11">Everything is filled in. Beautiful.</p>')
    + '<button class="btn btn-navy" data-act="edsave" style="margin-top:22px;width:100%;justify-content:center">Save changes</button><a href="/event/' + id + '" class="btn btn-line" style="margin-top:10px;width:100%;justify-content:center">View the event page</a>'
    + '<button class="alnk" data-act="edhide" style="display:block;margin:18px auto 0;font-size:13px">' + (e.hidden ? 'Publish again' : 'Hide from the calendar') + '</button>'
    + '</div></aside></main>' + footer(false);
}
function coverInner() { return ED.img ? '<img src="' + ED.img + '" alt=""><span class="dropx">Change photo</span>' : '<span class="dropi"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/></svg><b>Add a cover photo</b><span>Click or drop an image · landscape works best</span></span>'; }
function galInner() { return ED.gal.map((g, i) => '<div class="gth"><img src="' + g.src + '" alt=""><button data-act="edgaldel" data-i="' + i + '" aria-label="Remove photo">×</button></div>').join('') + (ED.gal.length < 6 ? '<label class="gth gadd"><span>+ Add photos</span><input type="file" id="ed-galin" accept="image/*" multiple hidden></label>' : ''); }
function readImage(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1400 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.8)); }; im.onerror = rej; im.src = r.result; }; r.onerror = rej; r.readAsDataURL(file); });
}
async function edFiles(files, cover) {
  const list = [...files].filter((f) => /^image\//.test(f.type)); if (!list.length) return;
  if (cover) { ED.img = await readImage(list[0]); document.getElementById('ed-coverbox').firstChild && (document.getElementById('ed-coverbox').innerHTML = coverInner() + '<input type="file" id="ed-cover" accept="image/*" hidden>'); const pv = document.getElementById('ed-pv'); if (pv) pv.style.backgroundImage = 'url(' + ED.img + ')'; }
  else { for (const f of list.slice(0, 6 - ED.gal.length)) ED.gal.push({ src: await readImage(f), alt: '' }); document.getElementById('ed-gal').innerHTML = galInner(); }
}
document.addEventListener('change', (ev) => {
  const t = ev.target; if (!t || !t.id) return;
  if (t.id === 'ed-cover' && t.files.length) edFiles(t.files, true);
  if (t.id === 'ed-galin' && t.files.length) edFiles(t.files, false);
});
document.addEventListener('input', (ev) => {
  const t = ev.target; if (!t || !t.id) return;
  if (t.id === 'ed-desc') { const c = document.getElementById('ed-cnt'); if (c) c.textContent = t.value.length + ' / 1500'; }
  if (t.id === 'ed-n') { const n = document.getElementById('ed-pn'); if (n) n.textContent = t.value; }
  if (t.id === 'cl-q') {
    const q = t.value.trim().toLowerCase(); const r = document.getElementById('cl-r'); if (!r) return;
    const hits = q.length < 2 ? [] : EV.filter((e) => !e.hidden && !isOwner(e.id) && (e.n + ' ' + e.city + ' ' + (e.org || '')).toLowerCase().includes(q)).slice(0, 5);
    r.innerHTML = hits.map((e) => '<div class="clr"><span><b>' + esc(e.n) + '</b><small>' + esc(e.city) + ' · ' + range(e.s, e.e) + '</small></span><button class="btn btn-line" data-act="claim" data-id="' + e.id + '">This is my event</button></div>').join('') + (q.length >= 2 && !hits.length ? '<p class="afine" style="text-align:left">No match. <a class="ul" href="/add">Add it as a new event</a>.</p>' : '');
  }
});
['dragover', 'drop'].forEach((k) => document.addEventListener(k, (ev) => { const box = ev.target.closest && ev.target.closest('#ed-coverbox,.gadd'); if (!box) return; ev.preventDefault(); if (k === 'drop') edFiles(ev.dataTransfer.files, box.id === 'ed-coverbox'); }));
async function edSave(extra) {
  const v = (id) => (document.getElementById(id) || {}).value; const ck = (id) => !!(document.getElementById(id) || {}).checked;
  const TL = { fairs: 'Fair or show', jewel: 'Jewellery & watches', award: 'Watch awards' };
  const patch = { name: v('ed-n').trim() || byId[ED.id].n, start_date: v('ed-s'), end_date: v('ed-e') < v('ed-s') ? v('ed-s') : v('ed-e'), dates_tbc: ck('ed-tbc'), type: v('ed-t'), type_label: TL[v('ed-t')], website: v('ed-site').trim(), organiser: v('ed-org').trim(), venue: v('ed-venue').trim() || null,
    exhibitors: v('ed-exh').trim() || null, press_days: v('ed-press').trim() || null, public_days: v('ed-pub').trim() || null, visitor_url: v('ed-vurl').trim() || null, visitor_email: v('ed-vmail').trim() || null, press_url: v('ed-purl').trim() || null, press_email: v('ed-pmail').trim() || null, trade_only: ck('ed-closed'), free_entry: ck('ed-free'), description: v('ed-desc').trim() || null, address: v('ed-addr').trim() || null, press_info: v('ed-pinfo').trim() || null,
    fee_amount: v('ed-fee') === '' ? null : Math.max(0, +v('ed-fee')), fee_currency: v('ed-fee') === '' ? null : v('ed-cur'), brands: [...new Set(v('ed-brands').split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 400),
    image_url: ED.img || null, image_alt: v('ed-alt').trim() || null, image_credit: v('ed-credit').trim() || null, gallery: ED.gal, updated_on: today() };
  Object.assign(patch, extra || {});
  try {
    if (ED.img && ED.img.startsWith('data:')) patch.image_url = await api.uploadPhoto(ED.id, ED.img);
    for (const g of patch.gallery) if (g.src && g.src.startsWith('data:')) g.src = await api.uploadPhoto(ED.id, g.src);
    await api.updateEvent(ED.id, patch);
  } catch (x) { toast('Could not save: ' + ((x && x.message) || 'error')); return; }
  await loadEvents(); const pd = byId[ED.id] && byId[ED.id].pend; toast(extra && 'hidden' in extra ? (extra.hidden ? 'Hidden from the calendar' : 'Published again') : pd ? 'Saved. Some changes wait for our team' : 'Changes saved'); app.innerHTML = pageEditor(ED.id); observe();
}
function downloadIcs(list, name) {
  const ev = list.map((e) => ['BEGIN:VEVENT', 'UID:' + e.id + '@thewatchcalendar', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART;VALUE=DATE:' + e.s.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + ISO(T(e.e) + DAY).replace(/-/g, ''), 'SUMMARY:' + e.n.replace(/,/g, '\\,'), 'LOCATION:' + place(e).replace(/,/g, '\\,'), 'URL:' + (e.site || ''), 'END:VEVENT'].join('\r\n'));
  const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Watch Calendar//EN', 'X-WR-CALNAME:My watch agenda'].concat(ev, ['END:VCALENDAR']).join('\r\n');
  const url = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); const l = document.createElement('a'); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/* ---------------- TOUR ---------------- */
let TOURI = 0, tourFocus = null;
function openTour(i) {
  tipSeen();
  TOURI = Math.max(0, Math.min(TOUR_LEN - 1, i));
  let o = document.getElementById('tour');
  if (!o) { tourFocus = document.activeElement; o = document.createElement('div'); o.id = 'tour'; o.className = 'tour'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'ttitle'); o.dataset.act = 'tbg'; document.body.appendChild(o); document.documentElement.style.overflow = 'hidden'; }
  o.innerHTML = tourHTML(TOURI);
  const b = o.querySelector('[data-act=tnext]') || o.querySelector('.tnav [data-act=tclose]') || o.querySelector('.tx'); if (b) b.focus({ preventScroll: true });
}
function closeTour() {
  const o = document.getElementById('tour'); if (!o) return;
  o.classList.add('out'); document.documentElement.style.overflow = '';
  setTimeout(() => o.remove(), 200); if (tourFocus && tourFocus.focus) tourFocus.focus({ preventScroll: true });
}
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'au-email') { ev.preventDefault(); authEmail(); return; }
  if (ev.key === 'Escape' && document.getElementById('auth')) { closeAuth(); return; }
  if (!document.getElementById('tour')) return;
  if (ev.key === 'Escape') { ev.preventDefault(); closeTour(); }
  else if (ev.key === 'ArrowRight') { ev.preventDefault(); openTour(TOURI + 1); }
  else if (ev.key === 'ArrowLeft') { ev.preventDefault(); openTour(TOURI - 1); }
}, true);
function tipSeen() {}

/* ---------------- ADMIN ---------------- */
// The desk: requests to review, every listing, audience figures, people who submitted events, settings.
const ADMIN_LOGIN = 'desk@thewatchcalendar.com';
const ADMF = { q: '', f: 'all' };
const AUTH = { ok: false, email: '', contacts: {}, checked: false };
const ADM = { tab: 'req', days: 30, stats: null, statsDays: 0, statsErr: '', pq: '', prole: '', emailLogin: false, subs: null, fb: [], fbf: 'new', members: [], claims: [] };
const SROLES = ['Brand', 'Retailer', 'Journalist', 'Content creator', 'Organiser'];
const VROLES = ['Brand', 'Retailer', 'Journalist', 'Content creator', 'Organiser', 'Collector', 'Just curious'];
const VROLE_L = { Collector: 'Watch collector', 'Just curious': 'Just curious' };
function admUnlocked() { return AUTH.ok; }

/* Anti-impersonation: compare the contact email with the official website */
const FREEMAIL = ['gmail', 'googlemail', 'outlook', 'hotmail', 'live', 'msn', 'yahoo', 'ymail', 'icloud', 'me', 'mac', 'gmx', 'proton', 'protonmail', 'pm', 'aol', 'orange', 'free', 'wanadoo', 'sfr', 'laposte', 'bluewin', 'hispeed', 'web', 't-online', 'qq', '163', '126', 'yandex', 'mail', 'zoho', 'tutanota', 'libero', 'virgilio'];
const hostOf = (u) => { try { return new URL(/^https?:/i.test(u) ? u : 'https://' + u).hostname.replace(/^www\./, '').toLowerCase(); } catch (x) { return ''; } };
const regDom = (h) => { const p = String(h || '').split('.').filter(Boolean); if (p.length < 2) return h || ''; const two = /^(co|com|org|net|ac|gov|or|ne)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2; return p.slice(two ? -3 : -2).join('.'); };
function lev(a, b) { const m = a.length, n = b.length; if (Math.abs(m - n) > 3) return 9; let prev = Array.from({ length: n + 1 }, (_, j) => j); for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; } return prev[n]; }
function trustCheck(email, site) {
  const ed = regDom((String(email || '').split('@')[1] || '').toLowerCase()); if (!ed) return null;
  const sd = regDom(hostOf(site || '')); const en = ed.split('.')[0], sn = sd.split('.')[0];
  if (FREEMAIL.includes(en)) return ['warn', 'Personal email address', 'Ask for an address at the organiser’s own domain, or call them using the phone number on the official website.'];
  if (!sd) return ['warn', 'No website to compare', 'The email domain is ' + ed + '. Check it against the organiser’s official website.'];
  if (ed === sd) return ['ok', 'Email matches the official website', ed];
  if (en === sn || lev(en, sn) <= 2 || (en.length > 4 && sn.includes(en)) || (sn.length > 4 && en.includes(sn))) return ['bad', 'Look-alike domain', ed + ' is close to ' + sd + ' but not the same. This is how impersonation usually looks: confirm by phone before approving.'];
  return ['warn', 'Different domain', 'Email at ' + ed + ', website at ' + sd + '. This can be an agency: check who they are.'];
}
const trustHtml = (email, site, extra) => { const r = trustCheck(email, site); const x = extra ? '<span class="tb ok">' + extra + '</span>' : ''; return r ? '<div class="tbs">' + x + '<span class="tb ' + r[0] + '" title="' + esc(r[2]) + '">' + (r[0] === 'ok' ? '✓ ' : r[0] === 'bad' ? '⚠ ' : '! ') + r[1] + '</span></div>' + (r[0] !== 'ok' ? '<p class="tbn">' + esc(r[2]) + '</p>' : '') : x ? '<div class="tbs">' + x + '</div>' : ''; };
const CHG_L = { website: 'Official website', name: 'Event name', start_date: 'First day', end_date: 'Last day', press_url: 'Press accreditation page', press_email: 'Press contact email' };
const CHG_K = { website: 'site', name: 'n', start_date: 's', end_date: 'e', press_url: 'purl', press_email: 'pmail' };
async function admSet(id, patch) {
  const row = {}; const map = { ver: 'verified', hid: 'hidden', rev: 'reviewed' };
  Object.keys(patch).forEach((k) => { if (map[k]) row[map[k]] = patch[k]; });
  if (patch.edit) { const E = patch.edit; Object.assign(row, { name: E.n, start_date: E.s, end_date: E.e, venue: E.venue || null, city: E.city, city_label: null, organiser: E.org || null, exhibitors: E.exh || null, website: E.site || null, press_url: E.purl || null, press_email: E.pmail || null, description: E.desc || null, address: E.addr || null, press_info: E.pinfo || null, domain: E.dom || null, brands: E.brands || [], fee_amount: E.fee, fee_currency: E.fee != null ? (E.cur || 'CHF') : null, dates_tbc: E.tbc, free_entry: E.free, trade_only: E.closed, lat: E.lat, lon: E.lon }); }
  try { await api.updateEvent(id, row); await loadEvents(); } catch (x) { toast('Could not save: ' + (x && x.message ? x.message : 'error')); throw x; }
}
const admChanges = () => EV.filter((e) => e.pend && Object.keys(e.pend).length);
const admPending = () => EV.filter((e) => e.user && !e.reviewed).sort((a, b) => (a.sub < b.sub ? 1 : -1));
const contactOf = (id) => { const c = AUTH.contacts[id]; if (!c) return null; return typeof c === 'string' ? { email: c } : c; };
const nf = (n) => (n == null ? '–' : Number(n).toLocaleString('en-GB'));
function admLogin(head) {
  return head + '<form id="admlog" class="in d2 admlog">'
    + (ADM.emailLogin ? '<label><span class="sr">Email</span><input class="field" type="email" name="email" placeholder="Email" autocomplete="username" required></label>' : '')
    + '<label><span class="sr">Access code</span><input class="field" type="password" name="pw" placeholder="' + (ADM.emailLogin ? 'Password' : 'Access code') + '" autocomplete="current-password" required autofocus></label>'
    + '<button class="btn btn-gold" type="submit">Enter ' + ARR + '</button></form>'
    + '<p class="err" id="admerr" role="alert" style="margin:12px 0 0"></p>'
    + '<p class="in d3" style="margin:18px 0 0;font-size:13px;color:var(--muted-d2)">Restricted to The Watch Calendar team. <button class="lnk" data-act="admmode">' + (ADM.emailLogin ? 'Use the access code' : 'Sign in with an email instead') + '</button></p>'
    + (DEMO ? '<p class="in d3" style="margin:8px 0 0;font-size:13px;color:var(--gold)">Demo mode (no database connected): the code is “demo”.</p>' : '')
    + '</div></section>' + footer(false);
}
function pageAdmin() {
  const head = '<section class="dark">' + header('') + '<div class="wrap-l" style="padding-top:64px;padding-bottom:' + (admUnlocked() ? 0 : 72) + 'px"><div class="eyebrow in">Admin</div><h1 class="big in d1">The <em class="g">desk</em></h1>';
  if (!admUnlocked()) return admLogin(head);
  const pend = admPending(); const pclaims = ADM.claims.filter((c) => c.status === 'pending').concat(admChanges()); const fbn = ADM.fb.filter((f) => f.status === 'new').length;
  const live = EV.filter((e) => !e.hidden && e.e >= today());
  const S = ADM.stats;
  const k = [[pend.length + pclaims.length, 'Requests waiting', 'req'], [live.length, 'Live listings', 'events'], [S ? S.visitors : null, 'Visitors · ' + ADM.days + ' days', 'aud'], [ADM.members.length, 'Members', 'people']];
  const tabs = [['req', 'Requests', pend.length + pclaims.length], ['events', 'Events'], ['aud', 'Audience'], ['live', 'Live'], ['people', 'People'], ['fb', 'Feedback', fbn], ['set', 'Settings']];
  const body = { req: admReq, events: admEvents, aud: admAud, live: admLive, people: admPeople, fb: admFeedback, set: admSettings }[ADM.tab] || admReq;
  return head + '<div class="adm-k in d2">' + k.map(([n, l, tb]) => '<button data-act="admtab" data-v="' + tb + '"><b>' + nf(n) + '</b><span>' + l + '</span></button>').join('') + '</div>'
    + '<nav class="admtabs" role="tablist" aria-label="Admin sections">' + tabs.map(([v, l, n]) => '<button role="tab" data-act="admtab" data-v="' + v + '" aria-selected="' + (ADM.tab === v) + '" class="' + (ADM.tab === v ? 'on' : '') + '">' + l + (n ? ' <i>' + n + '</i>' : '') + '</button>').join('') + '</nav></div></section>'
    + '<main class="wrap-l admmain">' + body() + '</main>' + footer(false);
}
/* Requests: organisers' submissions waiting for a decision */
function admReq() {
  const pend = admPending(); const mod = PUB.moderation !== false;
  const done = EV.filter((e) => e.user && e.reviewed).sort((a, b) => ((a.upd || '') < (b.upd || '') ? 1 : -1)).slice(0, 8);
  const mem = {}; ADM.members.forEach((m) => { mem[m.id] = m; });
  const pc = ADM.claims.filter((c) => c.status === 'pending' && byId[c.event_id]);
  const chg = admChanges();
  const chgHtml = chg.length ? '<h3 class="admh3">Changes waiting for approval</h3><p class="admsub" style="margin-top:6px">Organisers can edit their listing freely, except the name, dates, official website and press links: those wait for you, so nobody can redirect visitors to a fake page.</p><div class="admlist" style="margin-top:12px">' + chg.map((e) => '<article class="adm-card"><div class="admcm"><div class="admtop"><span class="as n">Change request</span></div><h3><a class="ul" href="/event/' + e.id + '">' + esc(e.n) + '</a></h3><table class="atable chg"><thead><tr><th>Field</th><th>Now</th><th>Asked</th></tr></thead><tbody>' + Object.keys(e.pend).map((k) => '<tr><td>' + esc(CHG_L[k] || k) + '</td><td class="admmut">' + esc(String(e[CHG_K[k]] == null ? '–' : e[CHG_K[k]])) + '</td><td><b>' + esc(String(e.pend[k] == null ? '(empty)' : e.pend[k])) + '</b></td></tr>').join('') + '</tbody></table>' + (e.pend.website ? trustHtml('x@' + hostOf(e.pend.website), e.site).replace('Email matches the official website', 'Same domain as before') : '') + '</div><div class="admca"><button class="abtn pri" data-act="admchg" data-v="1" data-id="' + e.id + '">Apply</button><button class="abtn warn" data-act="admchg" data-v="0" data-id="' + e.id + '">Refuse</button></div></article>').join('') + '</div>' : '';
  const claimsHtml = pc.length ? '<h3 class="admh3">Organisers asking to manage a listing</h3><div class="admlist" style="margin-top:12px">' + pc.map((c) => { const m = mem[c.user_id] || {}; const e = byId[c.event_id]; const role = (ROLES.find((r) => r[0] === m.role) || [, ''])[1];
    return '<article class="adm-card"><div class="admcm"><div class="admtop"><span class="as n">Manage request</span><span class="admmut">' + range(c.created_at.slice(0, 10), c.created_at.slice(0, 10)) + '</span>' + (role ? '<span class="as u">' + esc(role) + '</span>' : '') + '</div><h3>' + esc([m.first_name, m.last_name].filter(Boolean).join(' ') || m.email || 'A member') + '</h3><p class="admmut" style="margin:6px 0 0">' + (m.email ? '<a class="ul" href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a> · ' : '') + 'wants to manage <a class="ul" href="/event/' + e.id + '">' + esc(e.n) + '</a> (' + esc(e.org || 'organiser not listed') + ')</p>' + (c.message ? '<p style="margin:12px 0 0">“' + esc(c.message) + '”</p>' : '') + trustHtml(m.email, e.site, '✓ Email verified at sign-in') + '<p class="admwarn" style="background:#F3F1EC;color:var(--muted)">Once approved, this person can edit the listing and its photos. Changes to the name, dates, website or press links still come back to you for approval.</p></div>'
      + '<div class="admca"><button class="abtn pri" data-act="admclaim" data-v="1" data-id="' + c.id + '">Approve</button><button class="abtn warn" data-act="admclaim" data-v="0" data-id="' + c.id + '">Refuse</button></div></article>'; }).join('') + '</div>' : '';
  return '<div class="admhd"><div><h2 class="sec" style="font-size:40px">Requests</h2><p class="admsub">' + (mod ? 'Events submitted through “Submit Event”. <strong>Nothing is public until you approve it.</strong>' : 'Moderation is off: new events go live immediately. Check them here.') + '</p></div></div>'
    + '<div class="admlist">' + (pend.length ? pend.map(admCard).join('') : '<div class="admempty"><b>' + (pc.length || chg.length ? 'No new event.' : 'All clear.') + '</b><span>New requests will appear here as soon as someone submits an event.</span></div>') + '</div>' + claimsHtml + chgHtml
    + (done.length ? '<h3 class="admh3">Recently handled</h3><div class="ascroll"><table class="atable"><tbody>' + done.map((e) => '<tr class="' + (e.hidden ? 'hid' : '') + '"><td><a class="ul" href="/event/' + e.id + '" style="font-weight:600">' + esc(e.n) + '</a><div class="admmut">' + esc(place(e)) + ' · ' + range(e.s, e.e) + '</div></td><td>' + (e.hidden ? '<span class="as h">Rejected</span>' : e.ver ? '<span class="as v">Published · verified</span>' : '<span class="as n">Published</span>') + '</td><td style="text-align:right"><button class="abtn" data-act="admundo" data-id="' + e.id + '">Undo</button></td></tr>').join('') + '</tbody></table></div>' : '');
}
function admCard(e) {
  const c = contactOf(e.id); const site = e.site || '';
  const mail = c ? 'mailto:' + encodeURIComponent(c.email) + '?subject=' + encodeURIComponent('Your event on The Watch Calendar: ' + e.n) + '&body=' + encodeURIComponent('Hello,\n\nThank you for adding “' + e.n + '” to The Watch Calendar.\n\n' + 'It is now online: ' + SITE + '/event/' + e.id + '\n\nBest regards,\nThe Watch Calendar team') : '';
  const miss = [!e.desc && 'description', !e.venue && 'venue', !mapOK(e) && 'map position', !e.exh && 'exhibitors'].filter(Boolean);
  return '<article class="adm-card"><div class="admcm"><div class="admtop"><span class="as n">New request</span><span class="admmut">Received ' + (e.sub ? range(e.sub.slice(0, 10), e.sub.slice(0, 10)) : '') + '</span>' + (c && c.role ? '<span class="as u">' + esc(c.role === 'Community' ? 'Shared by a visitor' : c.role === 'Organiser' ? 'From the organiser' : c.role) + '</span>' : '') + '</div>'
    + '<h3>' + esc(e.n) + '</h3><p class="admmut" style="margin:6px 0 0">' + range(e.s, e.e) + ' · ' + esc([e.venue, e.city, e.country].filter(Boolean).join(', ')) + '</p>'
    + '<dl><dt>Category</dt><dd>' + esc(e.tl) + (e.exh ? ' · ' + esc(e.exh) : '') + (e.free ? ' · Free entry' : '') + (e.closed ? ' · Professionals only' : '') + '</dd>'
    + (e.press || e.pub ? '<dt>Days</dt><dd>' + [e.press && 'Pro ' + esc(e.press), e.pub && 'Public ' + esc(e.pub)].filter(Boolean).join(' · ') + '</dd>' : '')
    + '<dt>Organiser</dt><dd>' + esc(e.org || '–') + '</dd>'
    + '<dt>Contact</dt><dd>' + (c ? '<a class="ul" href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' + (c.exhibitor_email ? '<br><span class="admmut">Exhibitors:</span> <a class="ul" href="mailto:' + esc(c.exhibitor_email) + '">' + esc(c.exhibitor_email) + '</a>' : '') : '<span class="admmut">No email given</span>') + '</dd>'
    + '<dt>Website</dt><dd>' + (site ? '<a class="ul" href="' + esc(site) + '" target="_blank" rel="noopener">' + esc(site.replace(/^https?:\/\/(www\.)?/, '')) + '</a>' : '–') + '</dd>'
    + (e.desc ? '<dt>Description</dt><dd>' + esc(e.desc) + '</dd>' : '') + '</dl>' + (c ? trustHtml(c.email, site) : '<div class="tbs"><span class="tb warn">! No contact email</span></div>')
    + (miss.length ? '<p class="admwarn">Missing: ' + miss.join(', ') + '. You can complete it with “Edit”.</p>' : '') + '</div>'
    + '<div class="admca"><button class="abtn pri" data-act="admok" data-id="' + e.id + '">Approve</button><button class="abtn gold" data-act="admokv" data-id="' + e.id + '">Approve &amp; verify</button><button class="abtn" data-act="admedit" data-id="' + e.id + '">Edit</button><a class="abtn" href="/event/' + e.id + '">Preview</a>' + (mail ? '<a class="abtn" href="' + mail + '">Email organiser</a>' : '') + '<button class="abtn warn" data-act="admno" data-id="' + e.id + '">Reject</button></div></article>';
}
/* Events: every listing */
function admEvents() {
  return '<div class="admhd"><div><h2 class="sec" style="font-size:40px">All events</h2><p class="admsub">Every listing, with its status. Changes are live for everyone as soon as you save them.</p></div><a class="abtn pri" href="/add">Submit an event</a></div>'
    + '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-top:24px"><div class="tabs" role="group" aria-label="Status">' + [['all', 'Upcoming'], ['unv', 'Not verified'], ['ver', 'Verified'], ['sub', 'From organisers'], ['todo', 'Incomplete'], ['hid', 'Hidden'], ['past', 'Past']].map(([v, l]) => '<button class="tab' + (ADMF.f === v ? ' on' : '') + '" data-act="admf" data-v="' + v + '" aria-pressed="' + (ADMF.f === v) + '">' + l + '</button>').join('') + '</div>'
    + '<label><span class="sr">Filter listings</span><input class="field" id="admq" type="search" placeholder="Name, city, organiser" value="' + esc(ADMF.q) + '" style="height:44px;border-radius:999px;padding:0 18px;min-width:240px"></label></div>'
    + '<div class="ascroll" style="margin-top:20px"><table class="atable"><thead><tr><th>Dates</th><th>Event</th><th class="hm">City</th><th class="hm">Details</th><th>Status</th><th><span class="sr">Actions</span></th></tr></thead><tbody id="admrows"></tbody></table></div>';
}
const admGaps = (e) => [!e.img && 'photo', !e.desc && 'description', !e.venue && 'venue', !mapOK(e) && 'map'].filter(Boolean);
function renderAdmRows() {
  const b = document.getElementById('admrows'); if (!b) return;
  const q = norm(ADMF.q).trim();
  const rows = EV.slice().sort((a, c) => (a.s < c.s ? -1 : 1)).filter((e) => {
    const past = e.e < today();
    if (ADMF.f === 'past') { if (!past) return false; } else if (past) return false;
    if (ADMF.f === 'unv' && (e.ver || e.hidden)) return false;
    if (ADMF.f === 'ver' && !e.ver) return false;
    if (ADMF.f === 'sub' && !e.user) return false;
    if (ADMF.f === 'hid' && !e.hidden) return false;
    if (ADMF.f === 'todo' && !admGaps(e).length) return false;
    return !q || norm(e.n + ' ' + e.city + ' ' + e.country + ' ' + e.org).includes(q);
  });
  b.innerHTML = rows.length ? rows.map((e) => { const g = admGaps(e); return '<tr class="' + (e.hidden ? 'hid' : '') + '"><td style="white-space:nowrap">' + range(e.s, e.e) + '</td><td><a class="ul" href="/event/' + e.id + '" style="font-weight:600">' + esc(e.n) + '</a>' + (e.user ? ' <span class="as n">organiser</span>' : '') + '</td><td class="hm">' + esc(e.city) + '</td>'
    + '<td class="hm">' + (g.length ? '<span class="admmut">No ' + g.join(', ') + '</span>' : '<span class="admok">Complete</span>') + '</td>'
    + '<td>' + (e.user && !e.reviewed ? '<span class="as n">Waiting</span>' : e.hidden ? '<span class="as h">Hidden</span>' : e.ver ? '<span class="as v">Verified</span>' : '<span class="as u">Not verified</span>') + (e.tbc ? ' <span class="as u">TBC</span>' : '') + '</td>'
    + '<td><div class="adm-act" style="justify-content:flex-end;flex-wrap:nowrap"><button class="abtn" data-act="admver" data-id="' + e.id + '">' + (e.ver ? 'Unverify' : 'Verify') + '</button><button class="abtn" data-act="admedit" data-id="' + e.id + '">Edit</button><button class="abtn warn" data-act="admhide" data-id="' + e.id + '">' + (e.hidden ? 'Show' : 'Hide') + '</button></div></td></tr>'; }).join('')
    : '<tr><td colspan="6" style="color:var(--muted)">No listing matches.</td></tr>';
}
/* Audience: anonymous figures */
function bars(list, label, total) {
  if (!list || !list.length) return '<p class="admmut" style="margin:14px 0 0">No data yet.</p>';
  const max = Math.max.apply(null, list.map((x) => x.n)); const sum = total || list.reduce((s, x) => s + x.n, 0);
  return '<ul class="abars">' + list.map((x) => '<li><span class="abl">' + esc(label ? label(x.k) : x.k) + '</span><span class="abt"><i style="width:' + Math.max(2, Math.round(x.n / max * 100)) + '%"></i></span><span class="abn">' + nf(x.n) + ' <em>' + Math.round(x.n / Math.max(1, sum) * 100) + '%</em></span></li>').join('') + '</ul>';
}
function dayChart(days) {
  const N = ADM.days; const map = {}; (days || []).forEach((d) => { map[d.d] = d; });
  const pts = []; for (let i = N - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); pts.push({ d, v: map[d] ? map[d].v : 0, u: map[d] ? map[d].u : 0 }); }
  const max = Math.max(4, Math.max.apply(null, pts.map((p) => p.v))); const W = 1000, H = 180, bw = W / pts.length;
  return '<svg class="achart" viewBox="0 0 ' + W + ' ' + (H + 22) + '" preserveAspectRatio="none" role="img" aria-label="Page views per day">'
    + [0.5, 1].map((f) => '<line x1="0" x2="' + W + '" y1="' + (H - H * f) + '" y2="' + (H - H * f) + '" stroke="#E7E3DA" stroke-width="1"/>').join('')
    + pts.map((p, i) => { const h = Math.round(p.v / max * (H - 6)); const hu = Math.round(p.u / max * (H - 6)); return '<g><title>' + p.d + ': ' + p.v + ' views, ' + p.u + ' visitors</title><rect x="' + (i * bw + bw * 0.18) + '" y="' + (H - h) + '" width="' + bw * 0.64 + '" height="' + h + '" fill="#D9C79F"/><rect x="' + (i * bw + bw * 0.18) + '" y="' + (H - hu) + '" width="' + bw * 0.64 + '" height="' + hu + '" fill="#0F1B2D"/></g>'; }).join('')
    + '<text x="0" y="' + (H + 18) + '" font-size="12" fill="#8A8578">' + pts[0].d.slice(5).split('-').reverse().join('/') + '</text><text x="' + W + '" y="' + (H + 18) + '" font-size="12" fill="#8A8578" text-anchor="end">Today</text></svg>'
    + '<div class="alegend"><span><i style="background:#0F1B2D"></i>Visitors</span><span><i style="background:#D9C79F"></i>Page views</span><span class="admmut">Busiest: ' + nf(max) + ' views</span></div>';
}
function admAud() {
  const S = ADM.stats;
  const per = '<div class="tabs" role="group" aria-label="Period">' + [[1, 'Live · 24 h'], [7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '12 months']].map(([d, l]) => '<button class="tab' + (ADM.days === d ? ' on' : '') + '" data-act="admdays" data-v="' + d + '" aria-pressed="' + (ADM.days === d) + '">' + l + '</button>').join('') + '</div>';
  const top = '<div class="admhd"><div><h2 class="sec" style="font-size:40px">Audience</h2><p class="admsub">Who comes to the calendar and what they look at. Anonymous figures, without cookies or IP addresses; your own visits are not counted.' + (ADM.days === 1 ? ' <b>Live: last 24 hours, refreshed every 30 seconds' + (ADM.statsAt ? ' (updated ' + ADM.statsAt + ')' : '') + '.</b>' : '') + '</p></div>' + per + '</div>';
  if (ADM.statsErr) return top + '<div class="admempty"><b>Statistics are not available yet.</b><span>' + esc(ADM.statsErr) + '</span></div>';
  if (!S) { if (ADM.statsDays !== ADM.days) admLoadStats(); return top + '<div class="admempty"><b>Loading…</b></div>'; }
  const kp = [[S.visitors, 'Visitors'], [S.views, 'Page views'], [S.event_views, 'Event pages read'], [S.outs, 'Clicks to official sites'], [S.ics, 'Added to a calendar'], [S.saves, 'Events saved']];
  const tz = (k) => (k === '?' ? 'Unknown' : k.split('/').pop().replace(/_/g, ' ') + (k.includes('/') ? ' · ' + k.split('/')[0] : ''));
  const ev = (S.events || []).filter((x) => byId[x.id]);
  const rolesTotal = (S.roles || []).reduce((s, x) => s + x.n, 0);
  return top + '<div class="akpis">' + kp.map(([n, l]) => '<div><b>' + nf(n) + '</b><span>' + l + '</span></div>').join('') + '</div>'
    + '<section class="apanel" style="margin-top:20px"><h3>Every day</h3>' + dayChart(S.by_day) + '</section>'
    + '<div class="agrid">'
    + '<section class="apanel wide"><h3>Most viewed events</h3>' + (ev.length ? '<div class="ascroll"><table class="atable"><thead><tr><th>Event</th><th style="text-align:right">Views</th><th style="text-align:right">Official site</th><th style="text-align:right" class="hm">Calendar</th><th style="text-align:right" class="hm">Saved</th></tr></thead><tbody>' + ev.map((x) => '<tr><td><a class="ul" href="/event/' + x.id + '">' + esc(byId[x.id].n) + '</a></td><td style="text-align:right">' + nf(x.v) + '</td><td style="text-align:right">' + nf(x.o) + '</td><td style="text-align:right" class="hm">' + nf(x.c) + '</td><td style="text-align:right" class="hm">' + nf(x.s) + '</td></tr>').join('') + '</tbody></table></div>' : '<p class="admmut">No data yet.</p>') + '</section>'
    + '<section class="apanel"><h3>Who they are</h3><p class="admmut" style="margin:6px 0 0">' + (rolesTotal ? nf(rolesTotal) + ' visitors answered “What brings you here?”' : 'Visitors can say who they are in a short, optional question.') + '</p>' + bars(S.roles, (k) => VROLE_L[k] || k) + '</section>'
    + '<section class="apanel"><h3>Where they are</h3>' + bars(S.zones, tz) + '</section>'
    + '<section class="apanel"><h3>How they found the site</h3>' + bars(S.refs) + '</section>'
    + '<section class="apanel"><h3>What they search for</h3>' + bars(S.searches) + '</section>'
    + '<section class="apanel"><h3>Devices</h3>' + bars(S.devices, (k) => k.charAt(0).toUpperCase() + k.slice(1)) + '<h3 style="margin-top:28px">Languages</h3>' + bars(S.langs, (k) => k.toUpperCase()) + '</section>'
    + '<section class="apanel"><h3>Pages</h3>' + bars(S.pages, (k) => ({ '/': 'Home', '/agenda': 'Agenda', '/map': 'Map', '/past': 'Past events', '/guide': 'Guide', '/about': 'About', '/add': 'Submit Event', '/legal': 'Legal', '/account': 'Account' }[k] || k)) + '</section>'
    + '</div>';
}
async function admLoadStats() {
  const d = ADM.days; ADM.statsDays = d;
  try { const s = await api.stats(d); if (ADM.days !== d) return; ADM.stats = s; ADM.statsErr = ''; ADM.statsAt = new Date().toLocaleTimeString('en-GB'); }
  catch (x) { ADM.statsErr = (x && /function|does not exist|schema cache/.test(x.message || '') ? 'The statistics module is not installed in the database yet.' : 'Could not load the figures (' + ((x && x.message) || 'error') + ').'); }
  if (location.pathname === '/admin') admRefresh();
}
setInterval(() => { if (location.pathname === '/admin' && ADM.tab === 'aud' && ADM.days === 1 && !document.hidden) admLoadStats(); }, 30000);

/* Live: launch-day monitor (traffic per minute + gauges on the real limits) */
const LIVE = { d: null, site: [], db: [], at: '', err: '', busy: false };
const LIM = { mailDay: 200, mailHour: 300 };
function lvState(v, warn, bad) { return v == null ? 'na' : v >= bad ? 'bad' : v >= warn ? 'warn' : 'ok'; }
function lvGauge(title, val, max, warn, bad, unit, note) {
  const st = lvState(val, warn, bad); const W = 220, cx = 110, cy = 112, r = 88;
  const ang = (x) => Math.PI * (1 - Math.min(Math.max(x, 0), max) / max);
  const pt = (x, rr) => [cx + rr * Math.cos(ang(x)), cy - rr * Math.sin(ang(x))];
  const arc = (a, b, col) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" stroke="' + col + '" stroke-width="16" fill="none"/>'; };
  const [nx, ny] = pt(val == null ? 0 : val, r - 22);
  return '<div class="lv-g lv-' + st + '"><div class="lv-gt">' + title + '</div><svg viewBox="0 0 ' + W + ' 130" width="100%">'
    + arc(0, warn, '#2E7D4F') + arc(warn, bad, '#D9A21B') + arc(bad, max, '#C2381A')
    + (val == null ? '' : '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="7" fill="#fff"/>')
    + '</svg><div class="lv-gv">' + (val == null ? '—' : nf(Math.round(val))) + '<small>' + unit + '</small></div><div class="lv-gn">' + note + '</div></div>';
}
function lvSpark(arr, max) {
  if (arr.length < 2) return '';
  const W = 300, H = 40; const m = Math.max(max, ...arr);
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="40" preserveAspectRatio="none"><polyline fill="none" stroke="#FF5B2E" stroke-width="2" points="' + arr.map((v, i) => (i * W / (arr.length - 1)).toFixed(1) + ',' + (H - 2 - v / m * (H - 4)).toFixed(1)).join(' ') + '"/></svg>';
}
function liveInner() {
  const d = LIVE.d;
  if (LIVE.err && !d) return '<div class="admempty"><b>Live data unavailable.</b><span>' + esc(LIVE.err) + '</span></div>';
  if (!d) return '<div class="admempty"><b>Loading…</b></div>';
  const site = LIVE.site[LIVE.site.length - 1], db = LIVE.db[LIVE.db.length - 1];
  const sts = [lvState(d.mails_24h, LIM.mailDay * 0.6, LIM.mailDay * 0.9), lvState(d.mails_1h, LIM.mailHour * 0.6, LIM.mailHour * 0.9), lvState(site, 500, 1500), lvState(db, 800, 2000)];
  const worst = sts.includes('bad') ? 'bad' : sts.includes('warn') ? 'warn' : 'ok';
  const why = [];
  if (sts[0] !== 'ok') why.push('sign-in emails close to the daily mailbox limit');
  if (sts[1] !== 'ok') why.push('many sign-in emails this hour');
  if (sts[2] !== 'ok') why.push('the site is responding slowly');
  if (sts[3] !== 'ok') why.push('the database is responding slowly');
  const msg = { ok: 'The site is handling the traffic comfortably.', warn: 'Keep an eye on it: ' + why.join(', ') + '.', bad: 'Problem: ' + why.join(', ') + '.' }[worst];
  const pm = d.per_min || []; const mx = Math.max(5, ...pm.map((x) => x.v));
  const W = 900, H = 220, bw = W / 60;
  const bars = pm.map((x, i) => { const h = x.v / mx * (H - 20); return '<rect x="' + (i * bw + 1).toFixed(1) + '" y="' + (H - h).toFixed(1) + '" width="' + (bw - 2).toFixed(1) + '" height="' + h.toFixed(1) + '" fill="' + (i === pm.length - 1 ? '#FF5B2E' : '#C2381A') + '"><title>' + x.t.slice(11, 16) + ' UTC · ' + x.v + ' visitors · ' + x.p + ' views</title></rect>'; }).join('');
  const chart = '<svg viewBox="0 0 ' + W + ' ' + (H + 22) + '" width="100%" class="lv-ch">' + bars
    + '<line x1="0" x2="' + W + '" y1="' + (H - (mx / mx) * (H - 20)).toFixed(1) + '" y2="' + (H - (mx / mx) * (H - 20)).toFixed(1) + '" stroke="#333" stroke-dasharray="4 4"/>'
    + '<text x="0" y="' + (H + 18) + '" fill="#8A8578" font-size="13">−60 min</text><text x="' + W / 2 + '" y="' + (H + 18) + '" fill="#8A8578" font-size="13" text-anchor="middle">−30 min</text><text x="' + W + '" y="' + (H + 18) + '" fill="#8A8578" font-size="13" text-anchor="end">now</text>'
    + '<text x="4" y="14" fill="#8A8578" font-size="13">' + mx + ' visitors / min</text></svg>';
  const k = [[d.live5, 'On the site now', 'last 5 minutes'], [d.hour_vis, 'Last hour', 'visitors'], [d.today_vis, 'Today', nf(d.today_views) + ' page views'], [d.users, 'Accounts', '+' + nf(d.new_users_24h) + ' in 24 h'], [d.feedback_24h, 'Error reports', 'last 24 h']];
  return '<div class="lv-st lv-' + worst + '"><i></i><div><b>' + { ok: 'All good', warn: 'Watch', bad: 'Problem' }[worst] + '</b><span>' + msg + '</span></div><em>Updated ' + esc(LIVE.at) + ' · every 15 s</em></div>'
    + '<div class="lv-k">' + k.map(([n, l, s2]) => '<div><b>' + nf(n) + '</b><span>' + l + '</span><small>' + s2 + '</small></div>').join('') + '</div>'
    + '<div class="lv-card"><div class="lv-h">Visitors per minute, last hour</div>' + chart + '</div>'
    + '<div class="lv-gs">'
    + lvGauge('Sign-in emails · 24 h', d.mails_24h, LIM.mailDay, LIM.mailDay * 0.6, LIM.mailDay * 0.9, ' / ' + LIM.mailDay, 'Mailbox limit (Infomaniak). Red = new accounts may stop receiving their link for a few hours.')
    + lvGauge('Sign-in emails · 1 h', d.mails_1h, LIM.mailHour, LIM.mailHour * 0.6, LIM.mailHour * 0.9, ' / ' + LIM.mailHour, 'Supabase limit per hour.')
    + lvGauge('Site response', site, 3000, 500, 1500, ' ms', 'Time to load a page from the site. Green under 0.5 s.' + lvSpark(LIVE.site, 1500))
    + lvGauge('Database response', db, 4000, 800, 2000, ' ms', 'Time for the event data to answer. Green under 0.8 s.' + lvSpark(LIVE.db, 2000))
    + '</div><p class="admsub" style="margin-top:18px">Traffic itself is not a risk at this scale: the site is served from Vercel’s global network. Video bandwidth is on the <a href="https://vercel.com/evann-durel-s-projects/world-watch-calendar.vercel.app/usage" target="_blank" rel="noopener">Vercel usage page</a>. Sign-in emails are counted at most once per person per window, so the real number can be slightly higher.</p>';
}
function admLive() {
  if (!LIVE.d && !LIVE.busy) setTimeout(liveTick, 0);
  return '<div class="admhd"><div><h2 class="sec" style="font-size:40px">Live</h2><p class="admsub">Launch monitor: traffic minute by minute and the limits that could cause trouble. Keep this tab open, it refreshes by itself.</p></div></div><div id="livebox">' + liveInner() + '</div>';
}
async function liveTick() {
  if (LIVE.busy) return; LIVE.busy = true;
  try {
    let t = performance.now();
    try { await fetch('/robots.txt?ping=' + Date.now(), { cache: 'no-store' }); LIVE.site.push(Math.round(performance.now() - t)); } catch (e) { LIVE.site.push(3000); }
    t = performance.now(); const d = await api.live(); LIVE.db.push(Math.round(performance.now() - t));
    LIVE.site = LIVE.site.slice(-40); LIVE.db = LIVE.db.slice(-40);
    LIVE.d = d; LIVE.err = ''; LIVE.at = new Date().toLocaleTimeString('en-GB');
  } catch (x) { LIVE.err = (x && x.message) || 'error'; }
  LIVE.busy = false;
  const box = document.getElementById('livebox'); if (box) box.innerHTML = liveInner();
}
setInterval(() => { if (location.pathname === '/admin' && ADM.tab === 'live' && !document.hidden) liveTick(); }, 15000);
/* People: everyone who submitted an event, with their profile */
function admPeopleRows() {
  return Object.keys(AUTH.contacts).map((id) => Object.assign({ id, ev: byId[id] }, contactOf(id))).filter((p) => p.email).sort((a, b) => ((a.created_at || '') < (b.created_at || '') ? 1 : -1));
}
function admPeople() {
  const all = admPeopleRows(); const q = norm(ADM.pq).trim();
  const rows = all.filter((p) => (!ADM.prole || p.role === ADM.prole) && (!q || norm([p.email, p.exhibitor_email, p.role, p.ev && p.ev.n, p.ev && p.ev.org].join(' ')).includes(q)));
  const cnt = {}; all.forEach((p) => { const r = p.role || 'Not given'; cnt[r] = (cnt[r] || 0) + 1; });
  return '<div class="admhd"><div><h2 class="sec" style="font-size:40px">People</h2><p class="admsub">Organisers who submitted an event, then members with an account below. Everyone who submitted an event, with the profile they chose. These emails are private: never published, only used about their listing.</p></div>'
    + '<div class="adm-act"><button class="abtn" data-act="admcsv">Export CSV</button><button class="abtn" data-act="admcopy">Copy emails</button></div></div>'
    + '<div class="akpis small">' + [[all.length, 'Contacts']].concat(SROLES.map((r) => [cnt[r] || 0, r])).map(([n, l]) => '<div><b>' + nf(n) + '</b><span>' + l + '</span></div>').join('') + '</div>'
    + '<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-top:24px"><div class="tabs" role="group" aria-label="Profile">' + [['', 'Everyone']].concat(SROLES.map((r) => [r, r])).map(([v, l]) => '<button class="tab' + (ADM.prole === v ? ' on' : '') + '" data-act="admprole" data-v="' + esc(v) + '" aria-pressed="' + (ADM.prole === v) + '">' + l + '</button>').join('') + '</div>'
    + '<label><span class="sr">Search people</span><input class="field" id="admpq" type="search" placeholder="Email, event, organiser" value="' + esc(ADM.pq) + '" style="height:44px;border-radius:999px;padding:0 18px;min-width:240px"></label></div>'
    + '<div class="ascroll" style="margin-top:20px"><table class="atable"><thead><tr><th>Received</th><th>Contact</th><th>Profile</th><th>Event</th><th class="hm">Exhibitors’ contact</th><th class="hm">Status</th></tr></thead><tbody>'
    + (rows.length ? rows.map((p) => { const e = p.ev; return '<tr><td style="white-space:nowrap">' + (p.created_at ? range(p.created_at.slice(0, 10), p.created_at.slice(0, 10)) : '–') + '</td><td><a class="ul" href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a></td><td>' + (p.role ? '<span class="as u">' + esc(p.role) + '</span>' : '<span class="admmut">–</span>') + '</td><td>' + (e ? '<a class="ul" href="/event/' + e.id + '">' + esc(e.n) + '</a><div class="admmut">' + esc(e.org || '') + '</div>' : '<span class="admmut">Deleted listing</span>') + '</td><td class="hm">' + (p.exhibitor_email ? '<a class="ul" href="mailto:' + esc(p.exhibitor_email) + '">' + esc(p.exhibitor_email) + '</a>' : '<span class="admmut">–</span>') + '</td><td class="hm">' + (!e ? '' : !e.reviewed ? '<span class="as n">Waiting</span>' : e.hidden ? '<span class="as h">Rejected</span>' : '<span class="as v">Published</span>') + '</td></tr>'; }).join('') : '<tr><td colspan="6" style="color:var(--muted)">' + (all.length ? 'Nobody matches.' : 'Nobody has submitted an event yet.') + '</td></tr>')
    + '</tbody></table></div>'
    + admMembers()
    + '<p class="admmut" style="margin-top:20px;font-size:13px">Visitors who only browse stay anonymous: their profiles (brand, retailer, journalist…) are counted in Audience, without any email.</p>';
}
/* Feedback from visitors */
function admFeedback() {
  const K = { idea: 'Idea', problem: 'Problem', missing: 'Missing event', other: 'Other' };
  const list = ADM.fb.filter((f) => ADM.fbf === 'all' || f.status === ADM.fbf);
  const cnt = (st) => ADM.fb.filter((f) => f.status === st).length;
  return '<div class="admhd"><div><h2 class="sec" style="font-size:40px">Feedback</h2><p class="admsub">What visitors tell you through the “Feedback” button. Mark a message as done once you have acted on it.</p></div></div>'
    + '<div class="tabs" role="group" aria-label="Status" style="margin-top:24px">' + [['new', 'New · ' + cnt('new')], ['done', 'Done · ' + cnt('done')], ['all', 'All · ' + ADM.fb.length]].map(([v, l]) => '<button class="tab' + (ADM.fbf === v ? ' on' : '') + '" data-act="admfbf" data-v="' + v + '" aria-pressed="' + (ADM.fbf === v) + '">' + l + '</button>').join('') + '</div>'
    + '<div class="afb">' + (list.length ? list.map((f) => '<article class="' + (f.status === 'done' ? 'done' : '') + '"><div class="admtop"><span class="as ' + (f.kind === 'problem' ? 'h' : f.kind === 'idea' ? 'v' : 'n') + '">' + K[f.kind] + '</span><span class="admmut">' + new Date(f.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + (f.page ? ' · from <a class="ul" href="' + esc(f.page) + '">' + esc(f.page) + '</a>' : '') + '</span></div>'
      + '<p class="msg">' + esc(f.message) + '</p>'
      + '<div class="adm-act" style="margin-top:16px">' + (f.email ? '<a class="abtn" href="mailto:' + esc(f.email) + '?subject=' + encodeURIComponent('Your feedback on The Watch Calendar') + '&body=' + encodeURIComponent('Hello,\n\nThank you for your message:\n“' + f.message.slice(0, 400) + '”\n\n') + '">Reply to ' + esc(f.email) + '</a>' : '<span class="admmut" style="align-self:center">No email left</span>')
      + '<button class="abtn' + (f.status === 'done' ? '' : ' pri') + '" data-act="admfbdone" data-id="' + f.id + '">' + (f.status === 'done' ? 'Reopen' : 'Mark as done') + '</button><button class="abtn warn" data-act="admfbdel" data-id="' + f.id + '">Delete</button></div></article>').join('')
      : '<div class="admempty"><b>' + (ADM.fb.length ? 'Nothing here.' : 'No feedback yet.') + '</b><span>Messages sent with the “Feedback” button on the site appear here.</span></div>') + '</div>';
}
function admMembers() {
  const L = ADM.members; const rl = (k) => (ROLES.find((r) => r[0] === k) || [, ''])[1];
  const cnt = {}; L.forEach((m) => { const r = rl(m.role) || 'Not given'; cnt[r] = (cnt[r] || 0) + 1; });
  return '<div class="admhd" style="margin-top:72px"><div><h2 class="sec" style="font-size:34px">Members</h2><p class="admsub">People who created an account (email confirmed by link). ' + L.filter((m) => m.newsletter).length + ' accept the monthly email.</p></div><div class="adm-act"><button class="abtn" data-act="admmcsv">Export members (CSV)</button></div></div>'
    + '<div class="akpis small">' + [[L.length, 'Members']].concat(ROLES.map((r) => [cnt[r[1]] || 0, r[1]])).map(([n, l]) => '<div><b>' + nf(n) + '</b><span>' + l + '</span></div>').join('') + '</div>'
    + '<div class="ascroll" style="margin-top:20px"><table class="atable"><thead><tr><th>Joined</th><th>Name</th><th>Email</th><th>Profile</th><th class="hm">Country</th><th class="hm" style="text-align:right">Saved</th><th class="hm" style="text-align:right">Manages</th><th class="hm">Monthly email</th></tr></thead><tbody>'
    + (L.length ? L.map((m) => '<tr><td style="white-space:nowrap">' + (m.created_at ? range(m.created_at.slice(0, 10), m.created_at.slice(0, 10)) : '–') + '</td><td>' + esc([m.first_name, m.last_name].filter(Boolean).join(' ') || '–') + (m.first_name ? '' : ' <span class="as u">profile not completed</span>') + '</td><td><a class="ul" href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a></td><td>' + (m.role ? '<span class="as u">' + esc(rl(m.role)) + '</span>' : '<span class="admmut">–</span>') + '</td><td class="hm">' + esc(m.country ? (CN[m.country] || m.country) : '–') + '</td><td class="hm" style="text-align:right">' + nf(m.saves) + '</td><td class="hm" style="text-align:right">' + nf(m.owns) + '</td><td class="hm">' + (m.newsletter ? 'Yes' : '<span class="admmut">No</span>') + '</td></tr>').join('') : '<tr><td colspan="8" style="color:var(--muted)">No member yet.</td></tr>')
    + '</tbody></table></div>';
}
function admMembersCsv() {
  const q = (x) => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; const rl = (k) => (ROLES.find((r) => r[0] === k) || [, ''])[1];
  const rows = ADM.members.map((m) => [m.created_at ? m.created_at.slice(0, 10) : '', m.first_name, m.last_name, m.email, rl(m.role), m.country, (m.interests || []).join(' '), m.newsletter ? 'yes' : 'no', m.saves, m.owns].map(q).join(','));
  const u = URL.createObjectURL(new Blob(['﻿' + ['joined,first_name,last_name,email,profile,country,interests,monthly_email,saved,manages'].concat(rows).join('\n')], { type: 'text/csv' })); const a = document.createElement('a'); a.href = u; a.download = 'the-watch-calendar-members.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}
/* Settings */
function admSettings() {
  const sw = (key, title, text, def) => { const on = def === false ? PUB[key] === true : PUB[key] !== false; return '<div class="aset"><div><b>' + title + '</b><p>' + text + '</p></div><button class="aswitch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '" data-act="admset" data-v="' + key + '"><i></i><span class="sr">' + title + '</span></button></div>'; };
  return '<div class="admhd"><div><h2 class="sec" style="font-size:40px">Settings</h2><p class="admsub">Signed in as ' + esc(AUTH.email === ADMIN_LOGIN ? 'the desk' : AUTH.email) + '.</p></div></div>'
    + '<section class="apanel" style="margin-top:28px">'
    + sw('moderation', 'Approve new events before they go live', 'When this is on, events added by visitors wait in Requests until you approve them. When it is off, they are published straight away, like Wikipedia.')
    + sw('ask_role', 'Ask visitors who they are', 'A small, optional question on the site (“What brings you here?”: brand, retailer, journalist, content creator, organiser, collector). Answers are anonymous and feed the Audience tab.')
    + sw('require_account', 'Only signed-in members can add an event', 'Stronger protection against impersonation: the person adding an event must first confirm their email address. Leave it off to keep adding an event as easy as possible.', false)
    + '</section>'
    + '<section class="apanel"><h3>Access code</h3><p class="admmut" style="margin:6px 0 0">The code used to open this desk. Choose at least 8 characters and keep it for the team only.</p>'
    + '<form id="admcode" class="admlog" style="margin-top:16px"><label><span class="sr">New code</span><input class="field" type="password" name="c1" placeholder="New code" minlength="8" autocomplete="new-password" required></label><label><span class="sr">Repeat the new code</span><input class="field" type="password" name="c2" placeholder="Repeat it" minlength="8" autocomplete="new-password" required></label><button class="abtn pri" type="submit">Change the code</button></form><p class="err" id="admcerr" role="alert" style="margin:10px 0 0"></p></section>'
    + '<section class="apanel"><h3>Shortcuts</h3><div class="adm-act" style="margin-top:14px"><a class="abtn" href="/">Open the site</a><a class="abtn" href="/add">Submit an event</a><button class="abtn" data-act="admsubs">Old newsletter list (CSV)</button><button class="abtn warn" data-act="admout">Sign out</button></div></section>';
}
function admEdit(id) {
  const e = byId[id]; if (!e) return;
  const fld = (k, l, type, extra) => '<label class="lbl2" style="flex:1 1 220px">' + l + '<input class="field" name="' + k + '" type="' + (type || 'text') + '" value="' + esc(e[k] || '') + '"' + (extra || '') + '></label>';
  const ck = (k, l) => '<label class="chipr"><input type="checkbox" name="' + k + '"' + (e[k] ? ' checked' : '') + ' style="accent-color:#0F1B2D;margin:0">' + l + '</label>';
  const o = document.createElement('div'); o.className = 'adm-edit'; o.id = 'admedit';
  o.innerHTML = '<form id="admef" data-id="' + id + '" role="dialog" aria-modal="true" aria-label="Edit listing"><div style="display:flex;justify-content:space-between;align-items:center;gap:16px"><h2 class="serif" style="margin:0;font-size:30px">Edit listing</h2><button type="button" class="abtn" data-act="admclose">Close</button></div>'
    + '<div class="frow" style="gap:16px">' + fld('n', 'Event name') + '</div><div class="frow" style="gap:16px">' + fld('s', 'Start', 'date') + fld('e', 'End', 'date') + '</div>'
    + '<div class="frow" style="gap:16px">' + fld('venue', 'Venue') + fld('city', 'City') + '</div><div class="frow" style="gap:16px">' + fld('org', 'Organiser') + fld('exh', 'Exhibitors') + '</div>'
    + '<div class="frow" style="gap:16px">' + fld('site', 'Official website', 'url') + '</div><div class="frow" style="gap:16px">' + fld('purl', 'Press accreditation page', 'url') + fld('pmail', 'Press contact email', 'email') + '</div>'
    + '<div class="frow" style="gap:16px;align-items:flex-end">' + fld('lat', 'Latitude (map)', 'number', ' step="any"') + fld('lon', 'Longitude (map)', 'number', ' step="any"') + '<button type="button" class="abtn" data-act="admgeo" style="margin-bottom:4px">Find from city</button></div>'
    + '<div class="frow" style="gap:16px">' + fld('addr', 'Address') + '</div>'
    + '<div class="frow" style="gap:16px"><label class="lbl2" style="flex:1 1 160px">Domain<select class="field" name="dom">' + [['', '—'], ['watches', 'Watches'], ['jewellery', 'Jewellery'], ['both', 'Watches & Jewellery']].map(([v, l]) => '<option value="' + v + '"' + ((e.dom || '') === v ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></label><label class="lbl2" style="flex:1 1 120px">Public admission<input class="field" name="fee" type="number" min="0" step="any" placeholder="Free" value="' + (e.fee != null ? e.fee : '') + '"></label><label class="lbl2" style="flex:0 1 110px">Currency<select class="field" name="cur">' + CURRENCIES.map((c) => '<option' + ((e.cur || 'CHF') === c ? ' selected' : '') + '>' + c + '</option>').join('') + '</select></label></div>'
    + '<label class="lbl2">How to get press accreditation<textarea class="field" name="pinfo" rows="2" maxlength="600">' + esc(e.pinfo || '') + '</textarea></label>'
    + '<label class="lbl2">Exhibiting brands <span style="font-weight:400;color:var(--muted)">(one per line)</span><textarea class="field" name="brands" rows="4" maxlength="6000">' + esc((e.brands || []).join('\n')) + '</textarea></label>'
    + '<label class="lbl2">Description<textarea class="field" name="desc" rows="3" maxlength="1500">' + esc(e.desc || '') + '</textarea></label>'
    + '<div style="display:flex;flex-wrap:wrap;gap:10px">' + ck('tbc', 'Dates to be confirmed') + ck('free', 'Free entry') + ck('closed', 'Trade only') + '</div>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:8px"><button type="button" class="abtn" data-act="admclose">Cancel</button><button type="submit" class="abtn pri">Save changes</button></div>'
    + '<section class="ahist"><h3>History</h3><div id="admhist" class="admmut">Loading…</div></section></form>';
  document.body.appendChild(o); o.addEventListener('click', (x) => { if (x.target === o) o.remove(); });
  setTimeout(() => o.querySelector('input').focus(), 30);
  admHist(id);
}
async function admHist(id) {
  const box = document.getElementById('admhist'); if (!box) return;
  let rows = []; try { rows = await api.changes(id); } catch (x) { box.textContent = 'History not available.'; return; }
  ADM.hist = rows || [];
  if (!ADM.hist.length) { box.textContent = 'No change recorded yet.'; return; }
  const mem = {}; ADM.members.forEach((m) => { mem[m.id] = m; });
  const val = (v) => { const s = v == null ? '–' : typeof v === 'object' ? JSON.stringify(v) : String(v); return esc(s.length > 60 ? s.slice(0, 60) + '…' : s); };
  box.innerHTML = ADM.hist.map((h, i) => { const who = h.by_admin ? 'The team' : (mem[h.user_id] ? (mem[h.user_id].email || 'Organiser') : 'Organiser');
    const f = h.fields.filter((k) => !/^(gallery|pending_change)$/.test(k));
    return '<div class="ahrow"><div><b>' + esc(who) + '</b> <span>' + new Date(h.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</span><ul>' + (f.length ? f : h.fields).slice(0, 6).map((k) => '<li>' + esc(k.replace(/_/g, ' ')) + ': <s>' + val(h.before[k]) + '</s> → ' + val(h.after[k]) + '</li>').join('') + '</ul></div><button type="button" class="abtn" data-act="admrevert" data-i="' + i + '" data-id="' + id + '">Revert</button></div>'; }).join('');
}

async function admLoad() {
  const s = await api.session(); AUTH.checked = true;
  if (!s) { Object.assign(AUTH, { ok: false, email: '', contacts: {} }); return; }
  AUTH.email = s.email || ''; AUTH.ok = await api.isAdmin();
  if (AUTH.ok) {
    try { localStorage.setItem('twc-notrack', '1'); } catch (x) {}
    await loadEvents(); try { AUTH.contacts = await api.contacts(); } catch (x) { AUTH.contacts = {}; }
    ADM.stats = null; ADM.statsDays = 0; admLoadStats();
    const [fb, mem, cl] = await Promise.all([api.feedback().catch(() => []), api.members().catch(() => []), api.claims().catch(() => [])]); ADM.fb = fb || []; ADM.members = mem || []; ADM.claims = cl || [];
  }
}
function admRefresh() { const y = window.scrollY; route(); window.scrollTo(0, y); }
function admCsv() {
  const q = (s) => '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"';
  const rows = admPeopleRows().map((p) => [p.created_at ? p.created_at.slice(0, 10) : '', p.email, p.role || '', p.exhibitor_email || '', p.ev ? p.ev.n : '', p.ev ? p.ev.org : '', p.ev ? (p.ev.hidden ? (p.ev.reviewed ? 'rejected' : 'waiting') : 'published') : 'deleted'].map(q).join(','));
  const csv = ['received,email,profile,exhibitors_email,event,organiser,status'].concat(rows).join('\n');
  const u = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); const a = document.createElement('a'); a.href = u; a.download = 'the-watch-calendar-contacts.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000);
}

/* ---------------- FEEDBACK ---------------- */
const FBK = [['idea', 'Suggest an improvement'], ['problem', 'Report a problem'], ['missing', 'Flag a missing event'], ['other', 'Something else']];
let FBKIND = 'idea';
function openFeedback(kind) {
  if (kind) FBKIND = kind;
  let o = document.getElementById('fbm');
  if (!o) { o = document.createElement('div'); o.id = 'fbm'; o.className = 'tour auth'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'fbt'); o.dataset.act = 'fbbg'; document.body.appendChild(o); document.documentElement.style.overflow = 'hidden'; }
  o.innerHTML = '<div class="tcard acard"><button class="tx" data-act="fbclose" aria-label="Close"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><div class="abody" style="text-align:left">'
    + '<h2 id="fbt">Help us make it <em>better.</em></h2><p>Have an idea? Spotted an error or a missing event? We’d love to hear from you.</p>'
    + '<div class="achips" role="group" aria-label="Type of feedback" style="margin-top:22px">' + FBK.map(([k, l]) => '<button class="achip' + (FBKIND === k ? ' on' : '') + '" data-act="fbkind" data-v="' + k + '" aria-pressed="' + (FBKIND === k) + '">' + l + '</button>').join('') + '</div>'
    + '<label class="alab" for="fb-msg">Your message</label><textarea class="ain eta" id="fb-msg" rows="5" maxlength="2000" placeholder="' + ({ idea: 'What would make the calendar more useful for you?', problem: location.pathname.startsWith('/event/') ? 'What is wrong with this listing? Wrong dates, a fake organiser, a broken link…' : 'What happened, and on which page?', missing: 'Name of the event, dates and city, with a link if you have one', other: 'Tell us anything' })[FBKIND] + '"></textarea>'
    + '<label class="alab" for="fb-mail">Leave your email if you’d like a reply</label><input class="ain" id="fb-mail" type="email" autocomplete="email" placeholder="name@company.com" value="' + esc(USER ? USER.email : '') + '">'
    + '<p class="aerr" id="fberr" role="alert"></p><button class="abtn anv" data-act="fbsend">Send feedback</button></div></div>';
  setTimeout(() => { const i = document.getElementById('fb-msg'); if (i) i.focus(); }, 60);
}
function closeFeedback() { const o = document.getElementById('fbm'); if (!o) return; o.classList.add('out'); document.documentElement.style.overflow = ''; setTimeout(() => o.remove(), 200); }
async function sendFeedback() {
  const m = document.getElementById('fb-msg'), e = document.getElementById('fb-mail'), er = document.getElementById('fberr');
  const msg = m.value.trim(), mail = e.value.trim();
  if (msg.length < 3) { er.textContent = 'Write a few words first.'; m.focus(); return; }
  if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) { er.textContent = 'This email address does not look right.'; e.focus(); return; }
  const b = document.querySelector('[data-act=fbsend]'); b.disabled = true; b.textContent = 'Sending…';
  try { await api.sendFeedback({ kind: FBKIND, message: msg.slice(0, 2000), email: mail || null, page: location.pathname.slice(0, 200), sid: SID }); }
  catch (x) { b.disabled = false; b.textContent = 'Send feedback'; er.textContent = (x && x.message && /Thank you/.test(x.message)) ? x.message : 'Could not send your message. Please try again.'; return; }
  document.querySelector('#fbm .abody').innerHTML = '<div class="amail" aria-hidden="true"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><h2 id="fbt">Thank <em>you.</em></h2><p>Your message is with the team.' + (mail ? ' We will answer at ' + esc(mail) + ' if needed.' : '') + '</p><button class="abtn anv" data-act="fbclose">Close</button>';
}
function fbButton() {
  let b = document.getElementById('fbbtn'); const hide = location.pathname.startsWith('/admin');
  if (!b) { b = document.createElement('button'); b.id = 'fbbtn'; b.className = 'fbbtn'; b.dataset.act = 'fb'; b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><span>Feedback</span>'; document.body.appendChild(b); }
  b.hidden = hide;
}

/* ---------------- AUDIENCE (anonymous, no cookies) ---------------- */
const PUB = { moderation: true, ask_role: true };
const SID = (() => { try { let s = localStorage.getItem('twc-sid'); if (!s) { s = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); localStorage.setItem('twc-sid', s); } return s; } catch (x) { return 'n' + Math.random().toString(36).slice(2, 14); } })();
const REF = (() => { try { const h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; return h === location.hostname ? '' : h; } catch (x) { return ''; } })();
function myRole() { try { return localStorage.getItem('twc-role') || null; } catch (x) { return null; } }
function track(kind, o) {
  if (DEMO || AUTH.ok || location.pathname.startsWith('/admin') || navigator.doNotTrack === '1') return;
  try { if (localStorage.getItem('twc-notrack')) return; } catch (x) {}
  const w = window.innerWidth; let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (x) {}
  api.track(Object.assign({ kind, path: location.pathname.slice(0, 200), sid: SID, device: w < 700 ? 'mobile' : w < 1100 ? 'tablet' : 'desktop', lang: (navigator.language || '').slice(0, 12), tz: tz.slice(0, 60), ref: REF.slice(0, 120), role: myRole() }, o || {}));
}
let roleT = null, viewsSeen = 0;
function maybeAskRole() {
  if (PUB.ask_role === false || myRole() || location.pathname.startsWith('/admin') || location.pathname === '/add' || document.getElementById('rolecard')) return;
  try { if (localStorage.getItem('twc-role-x') || localStorage.getItem('twc-notrack')) return; } catch (x) { return; }
  viewsSeen++; clearTimeout(roleT);
  roleT = setTimeout(() => {
    if (document.getElementById('rolecard') || document.querySelector('.tour.on, .ld, #auth')) return;
    const c = document.createElement('div'); c.id = 'rolecard'; c.className = 'rolecard'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'What brings you here?');
    c.innerHTML = '<button class="rcx" data-act="rolex" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><p class="rck">One quick question</p><p class="rct">What brings you to The Watch Calendar?</p><div class="rcc">' + VROLES.map((r) => '<button data-act="rolepick" data-v="' + r + '">' + (VROLE_L[r] || r) + '</button>').join('') + '</div><p class="rcf">Anonymous. It helps us shape the calendar.</p>';
    document.body.appendChild(c); requestAnimationFrame(() => c.classList.add('on'));
  }, viewsSeen > 1 ? 4000 : 30000);
}
function closeRole(save) { const c = document.getElementById('rolecard'); if (c) { c.classList.remove('on'); setTimeout(() => c.remove(), 300); } if (save) try { localStorage.setItem('twc-role-x', '1'); } catch (x) {} }

/* ---------------- HERO ART ---------------- */
function heroArt() { return sketchSVG(); }
function sketchSVG(pal) {
  const C = 200, Y = 250, now = new Date(), P = (pal && pal.P) || '#E9DFC6', G = (pal && pal.G) || '#D4B77E', L = (pal && pal.L) || '#3E5070';
  let d = 0; const D = (s) => { const v = d; d += s; return v; };
  const ci = (cx, cy, r, w, op, dl, col) => '<circle class="sk" pathLength="1" cx="' + cx + '" cy="' + cy + '" r="' + r + '" stroke="' + (col || P) + '" stroke-width="' + w + '" stroke-opacity="' + op + '" fill="none" style="--d:' + dl + 'ms"/>';
  const dbl = (cx, cy, r, w, dl, col) => ci(cx, cy, r, w, .9, dl, col) + ci(cx + .7, cy - .5, r + .6, w * .6, .4, dl + 140, col);
  const ln = (x1, y1, x2, y2, w, op, dl, col, extra) => '<line class="sk" pathLength="1" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + (col || P) + '" stroke-width="' + w + '" stroke-opacity="' + op + '" style="--d:' + dl + 'ms"' + (extra || '') + '/>';
  const tx = (x, y, s, fs, dl, extra) => '<text class="skt" x="' + x + '" y="' + y + '" text-anchor="middle" dominant-baseline="central" font-size="' + fs + '" fill="' + P + '" style="--d:' + dl + 'ms"' + (extra || '') + '>' + s + '</text>';
  const pol = (cx, cy, r, a) => [cx + r * Math.sin(a * Math.PI / 180), cy - r * Math.cos(a * Math.PI / 180)].map((v) => +v.toFixed(2));
  let o = '';
  // construction lines (technical drawing)
  const g0 = D(0);
  o += '<g stroke-dasharray="2 5">' + ln(C, 6, C, 470, .8, .9, g0, L).replace('class="sk"', 'class="skt"') + ln(4, Y, 396, Y, .8, .9, g0, L).replace('class="sk"', 'class="skt"') + '</g>';
  o += ci(C, Y, 196, .7, .5, D(150), L);
  // bow + pendant
  o += dbl(C, 40, 22, 1.6, D(120)) + dbl(C, 40, 15, 1, D(80));
  o += '<path class="sk" pathLength="1" d="M190 62 L188 74 L212 74 L210 62" stroke="' + P + '" stroke-width="1.4" fill="url(#hat)" style="--d:' + D(120) + 'ms"/>';
  o += '<path class="sk" pathLength="1" d="M186 74 h28 v-0 l2 4 h-32 z M184 78 h32 v4 h-32 z" stroke="' + P + '" stroke-width="1.2" fill="none" style="--d:' + D(120) + 'ms"/>';
  // case
  o += dbl(C, Y, 180, 2, D(260)) + dbl(C, Y, 172, 1.2, D(200));
  o += '<path d="M' + pol(C, Y, 176, 60).join(' ') + ' A176 176 0 0 1 ' + pol(C, Y, 176, 230).join(' ') + '" stroke="url(#hat)" stroke-width="8" fill="none" class="sk" pathLength="1" style="--d:' + D(200) + 'ms"/>';
  // month ring
  const mo = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  o += ci(C, Y, 160, 1, .7, D(160)) + ci(C, Y, 140, 1, .7, D(160));
  let mt = ''; const md = D(0);
  for (let i = 0; i < 12; i++) { const a = i * 30, [x1, y1] = pol(C, Y, 140, a + 15), [x2, y2] = pol(C, Y, 160, a + 15); mt += ln(x1, y1, x2, y2, .8, .6, md + i * 40); const [x, y] = pol(C, Y, 150, a); mt += tx(x, y, mo[i], 7.4, md + 300 + i * 50, ' letter-spacing="1.2" transform="rotate(' + a + ' ' + x + ' ' + y + ')"' + (i === now.getMonth() ? ' fill="' + G + '"' : '')); }
  o += mt; D(500);
  const ma = now.getMonth() * 30; const [pa, pb] = pol(C, Y, 166, ma), [pc, pd] = pol(C, Y, 161, ma - 2.6), [pe, pf] = pol(C, Y, 161, ma + 2.6);
  o += '<path class="sk" pathLength="1" d="M' + pa + ' ' + pb + ' L' + pc + ' ' + pd + ' L' + pe + ' ' + pf + ' Z" stroke="' + G + '" fill="' + G + '" fill-opacity=".5" stroke-width="1.2" style="--d:' + D(120) + 'ms"/>';
  // chapter ring with roman numerals
  o += ci(C, Y, 134, .8, .5, D(120)) + ci(C, Y, 112, .8, .5, D(120));
  const rn = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; let rt = ''; const rd = D(0);
  for (let i = 0; i < 60; i++) { const [x1, y1] = pol(C, Y, 134, i * 6), [x2, y2] = pol(C, Y, i % 5 ? 130 : 127, i * 6); rt += ln(x1, y1, x2, y2, i % 5 ? .6 : 1, .7, rd + i * 12); }
  for (let i = 0; i < 12; i++) { if (i === 3 || i === 9 || i === 6) continue; const [x, y] = pol(C, Y, 120, i * 30); rt += tx(x, y, rn[i], 11, rd + 500 + i * 60, ' font-family="Inter,system-ui,sans-serif" transform="rotate(' + i * 30 + ' ' + x + ' ' + y + ')"'); }
  o += rt; D(900);
  // moon phase aperture (top)
  const ph = (((Date.now() / 864e5 - 10962.76) % 29.530589) + 29.530589) % 29.530589 / 29.530589;
  const mx = C, my = 186, mr = 19, k = Math.cos(2 * Math.PI * ph), wax = ph < .5;
  const lit = 'M' + mx + ' ' + (my - mr) + ' A' + mr + ' ' + mr + ' 0 0 ' + (wax ? 1 : 0) + ' ' + mx + ' ' + (my + mr) + ' A' + (Math.abs(k) * mr).toFixed(2) + ' ' + mr + ' 0 0 ' + ((wax ? (ph < .25 ? 0 : 1) : (ph < .75 ? 0 : 1))) + ' ' + mx + ' ' + (my - mr) + ' Z';
  o += '<path class="sk" pathLength="1" d="M' + (C - 40) + ' 202 A40 40 0 0 1 ' + (C + 40) + ' 202 Z" stroke="' + P + '" stroke-width="1.2" fill="none" style="--d:' + D(160) + 'ms"/>';
  o += '<circle cx="' + mx + '" cy="' + my + '" r="' + mr + '" fill="url(#hat)" class="skt" style="--d:' + D(0) + 'ms"/>' + ci(mx, my, mr, 1, .9, D(140), G);
  o += '<path d="' + lit + '" fill="' + G + '" fill-opacity=".85" class="skt" style="--d:' + D(200) + 'ms"/>';
  o += '<g class="skt" style="--d:' + D(0) + 'ms" fill="' + P + '"><circle cx="' + (C - 30) + '" cy="194" r="1.2"/><circle cx="' + (C + 29) + '" cy="192" r="1"/><circle cx="' + (C - 24) + '" cy="178" r=".8"/><circle cx="' + (C + 24) + '" cy="176" r="1.1"/></g>';
  o += tx(C, 210, 'LUNA', 5.4, D(80), ' letter-spacing="2.4"');
  // day subdial (left) and date subdial (right)
  const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const sub = (cx, n, lab, cur, title) => { let s = dbl(cx, Y, 34, 1.1, D(160)) + ci(cx, Y, 25, .6, .5, D(80)); const b = D(0);
    for (let i = 0; i < n; i++) { const a = i * 360 / n, [x1, y1] = pol(cx, Y, 34, a), [x2, y2] = pol(cx, Y, 30, a); s += ln(x1, y1, x2, y2, .7, .7, b + i * 18); }
    lab.forEach(([i, l]) => { const a = i * 360 / n, [x, y] = pol(cx, Y, 18.5, a); s += tx(x, y, l, n > 7 ? 6 : 5.4, b + 400 + i * 20, ' letter-spacing=".6"'); });
    D(n * 18 + 200);
    const a = cur * 360 / n, [hx, hy] = pol(cx, Y, 29, a);
    s += ln(cx, Y, hx, hy, 1.4, 1, D(160), G) + '<circle cx="' + cx + '" cy="' + Y + '" r="2.4" fill="' + G + '" class="skt" style="--d:' + d + 'ms"/>';
    s += tx(cx, Y + 44, title, 5.4, D(60), ' letter-spacing="2" fill-opacity=".7"'); return s; };
  o += sub(C - 72, 7, days.map((l, i) => [i, l]), now.getDay(), 'DIES');
  o += sub(C + 72, 31, [[0, '1'], [4, '5'], [9, '10'], [14, '15'], [19, '20'], [24, '25'], [30, '31']], now.getDate() - 1, 'DATUM');
  // sky chart (bottom)
  o += dbl(C, 322, 32, 1.1, D(180));
  const st = [[-14, -18], [-6, -22], [3, -19], [10, -12], [16, -4], [22, 4], [12, 8], [-20, 2], [-12, 12], [-2, 20], [8, 22], [-24, -8], [18, -16], [0, -6], [-8, 4], [6, 2], [26, -2], [-16, 22]];
  o += '<g class="sky"><g class="skt" style="--d:' + D(120) + 'ms">' + st.map(([x, y], i) => '<circle cx="' + (C + x) + '" cy="' + (322 + y) + '" r="' + (i % 4 ? .9 : 1.5) + '" fill="' + P + '"/>').join('') + '</g>'
    + '<path class="sk" pathLength="1" d="M' + (C - 14) + ' 304 L' + (C - 6) + ' 300 L' + (C + 3) + ' 303 L' + (C + 10) + ' 310 L' + (C + 16) + ' 318 L' + (C + 22) + ' 326 L' + (C + 12) + ' 330 Z" stroke="' + G + '" stroke-width=".8" stroke-opacity=".8" fill="none" style="--d:' + D(200) + 'ms"/></g>';
  o += tx(C, 362, 'COELUM', 5.4, D(60), ' letter-spacing="2" fill-opacity=".7"');
  o += tx(C, 228, 'The Watch', 11, D(80), ' font-family="Inter,system-ui,sans-serif" font-style="italic"');
  // relief: hatched inner shadows (light from top-left) + domed crystal highlight
  const arcBand = (cx, cy, r1, r2, a1, a2) => { const [x1, y1] = pol(cx, cy, r2, a1), [x2, y2] = pol(cx, cy, r2, a2), [x3, y3] = pol(cx, cy, r1, a2), [x4, y4] = pol(cx, cy, r1, a1); return 'M' + x1 + ' ' + y1 + ' A' + r2 + ' ' + r2 + ' 0 0 1 ' + x2 + ' ' + y2 + ' L' + x3 + ' ' + y3 + ' A' + r1 + ' ' + r1 + ' 0 0 0 ' + x4 + ' ' + y4 + ' Z'; };
  const sh = D(120);
  o += '<g class="skt" style="--d:' + sh + 'ms" fill="url(#hat)">'
    + '<path d="' + arcBand(C, Y, 106, 112, 70, 250) + '"/>'
    + '<path d="' + arcBand(C - 72, Y, 29, 34, 70, 250) + '"/><path d="' + arcBand(C + 72, Y, 29, 34, 70, 250) + '"/><path d="' + arcBand(C, 322, 27, 32, 70, 250) + '"/>'
    + '<path d="' + arcBand(C, Y, 160, 166, 80, 240) + '"/></g>';
  o += '<path class="sk" pathLength="1" d="M' + pol(C, Y, 150, 282).join(' ') + ' A150 150 0 0 1 ' + pol(C, Y, 150, 342).join(' ') + '" stroke="#fff" stroke-opacity=".28" stroke-width="3" fill="none" style="--d:' + D(160) + 'ms"/>';
  o += '<path class="sk" pathLength="1" d="M' + pol(C, Y, 143, 290).join(' ') + ' A143 143 0 0 1 ' + pol(C, Y, 143, 318).join(' ') + '" stroke="#fff" stroke-opacity=".18" stroke-width="1.6" fill="none" style="--d:' + D(120) + 'ms"/>';
  o += '<path class="sk" pathLength="1" d="M' + pol(C, Y, 178, 290).join(' ') + ' A178 178 0 0 1 ' + pol(C, Y, 178, 350).join(' ') + '" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" fill="none" style="--d:' + D(120) + 'ms"/>';
  // breguet hands, real Geneva time
  o += '<g filter="url(#hs)"><g class="wh2" id="hh"><g class="skt" style="--d:' + D(200) + 'ms" stroke="' + G + '" fill="none" stroke-linecap="round"><path d="M200 266 L200 199 M200 186 L200 172" stroke-width="2.6"/><circle cx="200" cy="192.5" r="6.5" stroke-width="2"/></g></g>';
  o += '<g class="wh2" id="mh"><g class="skt" style="--d:' + D(120) + 'ms" stroke="' + G + '" fill="none" stroke-linecap="round"><path d="M200 270 L200 160 M200 148 L200 128" stroke-width="2"/><circle cx="200" cy="154" r="5.5" stroke-width="1.7"/></g></g></g>';
  o += '<g class="wsec" style="animation-delay:-' + (now.getSeconds() + now.getMilliseconds() / 1000).toFixed(2) + 's"><g class="skt" style="--d:' + d + 'ms"><path d="M200 278 L200 118" stroke="' + G + '" stroke-width=".9" stroke-linecap="round"/><circle cx="200" cy="270" r="3" fill="none" stroke="' + G + '" stroke-width=".9"/></g></g>';
  o += '<circle cx="200" cy="250" r="4" fill="' + G + '" class="skt" style="--d:' + d + 'ms"/><circle cx="200" cy="250" r="1.4" fill="#0F1B2D" class="skt" style="--d:' + d + 'ms"/>';
  // crown at 3 o'clock? (pendant at top already) + dimension note
  const nd = D(200);
  if (!(pal && pal.nofig)) o += '<g stroke="' + L + '" stroke-width=".8">' + ln(20, 450, 380, 450, .8, 1, nd, L) + ln(20, 444, 20, 456, .8, 1, nd, L) + ln(380, 444, 380, 456, .8, 1, nd, L) + '</g>';
  if (!(pal && pal.nofig)) o += '<text class="skt" x="200" y="463" text-anchor="middle" font-size="9" font-style="italic" font-family="Inter,system-ui,sans-serif" fill="#8C9AB0" style="--d:' + (nd + 300) + 'ms">Fig. 1 — Astronomical calendar · Ø 46 mm</text>';
  return '<svg class="skw" viewBox="0 0 400 470" role="img" aria-label="Pencil drawing of an astronomical calendar watch showing the time in Geneva, the day, date, month and moon phase"><defs>'
    + '<filter id="pen" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="3" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -0.9 1.2" result="ga"/><feComposite in="d" in2="ga" operator="in"/></filter>'
    + '<filter id="hs" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="4" stdDeviation="1.6" flood-color="#000" flood-opacity=".75"/></filter><pattern id="hat" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><line x1="0" y1="0" x2="0" y2="4" stroke="' + P + '" stroke-opacity=".38" stroke-width="1"/></pattern></defs>'
    + '<g filter="url(#pen)" stroke-linecap="round" font-family="Inter,sans-serif">' + o + '</g></svg>';
}
function heroStart() {}

/* ---------------- ROUTER & BEHAVIOUR ---------------- */
let io;
function observe() {
  if (!introDone) { setTimeout(observe, 200); return; }
  if (io) io.disconnect();
  if (!('IntersectionObserver' in window)) { document.querySelectorAll('.reveal').forEach((n) => n.classList.add('vis')); return; }
  io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('vis'); io.unobserve(x.target); } }), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.reveal').forEach((n) => io.observe(n));
}
function countUp() {
  const els = [...document.querySelectorAll('[data-count]')]; if (!els.length) return;
  els.forEach((el) => { el.innerHTML = reels(el.dataset.count, 0); });
  const reduce = false;
  // once the reels have stopped, swap them for plain text so the digits sit with their natural spacing (a "1" is narrower than a "0")
  const settle = () => els.forEach((el) => { el.textContent = el.dataset.count; });
  const run = () => { let k = 0; els.forEach((el) => el.querySelectorAll('.rli').forEach((x) => { x.style.transitionDelay = (k++ * 110) + 'ms'; x.classList.add('slow'); x.style.setProperty('--n', x.dataset.v); })); setTimeout(settle, 1900 + k * 110 + 150); };
  if (reduce) { settle(); return; }
  const go = () => { if (!introDone) { setTimeout(go, 200); return; } setTimeout(run, 250); };
  const box = els[0].closest('.stats') || els[0];
  if (!('IntersectionObserver' in window)) { go(); return; }
  const o = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { o.disconnect(); go(); } }, { threshold: 0.6 });
  o.observe(box);
}
function tickClock() {
  const parts = {};
  try { new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()).forEach((p) => { parts[p.type] = p.value; }); } catch (x) { const d = new Date(); parts.hour = String(d.getHours()).padStart(2, '0'); parts.minute = String(d.getMinutes()).padStart(2, '0'); }
  const c = document.getElementById('clock'); if (c) { const H = +parts.hour; c.textContent = 'It’s ' + ((H % 12) || 12) + ':' + parts.minute + ' ' + (H < 12 ? 'am' : 'pm') + ' in Geneva'; }
  const hh = document.getElementById('hh'), mh = document.getElementById('mh');
  if (hh && mh) { const h = +parts.hour % 12, m = +parts.minute, s = new Date().getSeconds(); hh.style.transform = 'rotate(' + (h * 30 + m * 0.5) + 'deg)'; mh.style.transform = 'rotate(' + (m * 6 + s * 0.1) + 'deg)'; }
}
function setMeta(title, desc) {
  document.title = title;
  const m = document.querySelector('meta[name="description"]'); if (m && desc) m.setAttribute('content', desc);
  let c = document.querySelector('link[rel="canonical"]'); if (!c) { c = document.createElement('link'); c.rel = 'canonical'; document.head.appendChild(c); }
  c.href = SITE + location.pathname;
  const old = document.getElementById('ldjson'); if (old) old.remove();
}
function eventJsonLd(e) {
  const s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'ldjson';
  s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Event', name: e.n, startDate: e.s, endDate: e.e, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: e.venue || e.city, address: { '@type': 'PostalAddress', addressLocality: e.cityLabel || e.city, addressCountry: e.cc || e.country } },
    description: e.desc || (e.tl + ' in ' + e.city + ', ' + e.country), url: SITE + '/event/' + e.id, image: e.img ? [SITE + e.img] : [SITE + '/og.png'],
    organizer: e.org ? { '@type': 'Organization', name: e.org, url: e.site || undefined } : undefined, isAccessibleForFree: e.free || undefined }).replace(/</g, '\\u003c');
  document.head.appendChild(s);
}
function go(path) { if (path !== location.pathname + location.search + location.hash) history.pushState({}, '', path); route(); }
function route() {
  sgClose(); document.querySelectorAll("body > .sgbox").forEach((b) => b.remove());
  const p = location.pathname.replace(/\/+$/, '') || '/';
  const app = document.getElementById('app');
  const H = 'The Watch Calendar';
  app.classList.toggle('home', p === '/');
  const changed = lastPath !== null && lastPath !== p; lastPath = p;
  if (changed && introDone && !(false)) {
    app.classList.remove('pgin'); void app.offsetWidth; app.classList.add('pgin');
    const sw = document.createElement('div'); sw.className = 'sweep'; document.body.appendChild(sw); setTimeout(() => sw.remove(), 900);
  }
  if (GLM.api && p !== '/map') { GLM.api.destroy(); GLM.api = null; }
  if (p.startsWith('/event/')) { const id = decodeURIComponent(p.slice(7)); const e = byId[id]; app.innerHTML = pageEvent(id); setMeta((e ? e.n + ' · ' : 'Event not found · ') + H, e ? e.n + ': ' + range(e.s, e.e) + ', ' + place(e) + '. ' + (e.desc || 'Dates, venue and official website.') : ''); if (e) eventJsonLd(e); tickCountdown(); }
  else if (p === '/agenda') { app.innerHTML = pageAgenda(); renderAgenda(); setMeta('Agenda · ' + H, 'Month-by-month agenda of watch fairs, collector shows, watch weeks and awards worldwide.'); }
  else if (p === '/map') { if (GLM.api) { GLM.api.destroy(); GLM.api = null; } app.innerHTML = pageMap(); updateMap(); setMeta('World map · ' + H, 'Explore watch fairs and events around the world on an interactive map.'); }
  else if (p === '/add') { app.innerHTML = pageAdd(); addAdapt(); window.__addT = Date.now(); setMeta('Submit Event · ' + H, 'Organisers: list your watch fair or event for free in a few minutes.'); const f = document.getElementById('addf'); if (USER && f && f.email) f.email.value = USER.email; }
  else if (p.startsWith('/account/event/')) { app.innerHTML = pageEditor(decodeURIComponent(p.slice(15))); setMeta('Manage your event · ' + H, ''); }
  else if (p === '/account') { app.innerHTML = pageAccount(); setMeta('Your account · ' + H, 'Your account on The Watch Calendar: saved events and profile.'); }
  else if (p === '/watch-fairs') { app.innerHTML = pagePlaces(); setMeta('Watch fairs by country · ' + H, 'Watch fairs, collector shows, watch weeks and awards around the world, country by country and city by city.'); }
  else if (p.startsWith('/watch-fairs/')) { const pl = placeBySlug(p.slice(13)); if (pl) { const X = placeTexts(pl); app.innerHTML = pagePlace(pl); setMeta(X.title, X.desc); } else { app.innerHTML = pagePlaces(); setMeta('Watch fairs by country · ' + H); } }
  else if (p === '/organisers') { app.innerHTML = pageOrganisers(); setMeta('Planning a watch fair? A guide for organisers · ' + H, 'How to plan a watch fair or watch event: choosing a date without clashes, venue, exhibitors, press and tickets. Then list it for free on The Watch Calendar.'); }
  else if (p === '/past') { app.innerHTML = pagePast(); renderPast(); setMeta('Past events · ' + H, 'The watch fairs, shows and events of the last eighteen months, with their dates and official links.'); }
  else if (p === '/guide') { app.innerHTML = pageGuideBody(header, footer); setMeta('How it works · ' + H, 'A two-minute guide to The Watch Calendar: the world map, the calendar, the agenda, event pages and adding your own event.'); }
  else if (p === '/events') { app.innerHTML = '<section class="dark">' + header('events') + '<div class="wrap hcompact"><div class="eyebrow in">Events</div><h1 class="big in d1">Find your next <em class="g">watch event.</em></h1><p class="lead in d2">Watches or jewellery, then narrow it down by place and month.</p></div></section>' + explorer() + footer(false); renderList(); setMeta('Events · ' + H, 'Every upcoming watch and jewellery event, filtered by what, where and when.'); }
  else if (p === '/brands') { app.innerHTML = pageBrands(); renderBrands(); setMeta('Brands · ' + H, 'Find every watch fair and watch week where your favourite brand exhibits.'); }
  else if (p === '/about') { app.innerHTML = pageAbout(); setMeta('About · ' + H, 'A curated, community-built calendar for the watch world. An initiative of 289 Consulting.'); }
  else if (p === '/legal') { app.innerHTML = pageLegal(); setMeta('Legal & privacy · ' + H, 'Legal notice, terms of publication and privacy policy of The Watch Calendar.'); }
  else if (p === '/admin') { if (!AUTH.checked) { AUTH.checked = true; admLoad().then(() => { if (AUTH.ok) route(); }); } app.innerHTML = pageAdmin(); renderAdmRows(); setMeta('Admin · ' + H); }
  else if (p === '/') { app.innerHTML = pageHome(); heroStart(); renderList(); setMeta('Watch Events & Fairs 2027 · ' + H, 'The curated, community-built calendar of watch fairs and events worldwide: fairs, shows, watch weeks and awards, each linked to its official source.'); countUp(); }
  else { app.innerHTML = pageNotFound(); setMeta('Page not found · ' + H); }
  if (!firstLoad) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  if (p === '/brands' && document.querySelector('#brbox .bdet')) { const bb = document.getElementById('brbox'); if (bb) bb.scrollIntoView({ behavior: 'instant', block: 'start' }); }
  tickClock(); tickHeroCD(); observe(); parallax();
  firstLoad = false;
  edDecor();
  elInit();
  if (isEdition()) { edRoll(document); edSplit(document.getElementById('app')); }
  edMotion(); setTimeout(edMotion, 400);
  tickDials();
  fbButton();
  if (p !== '/admin') { track('view', { event_id: p.startsWith('/event/') && byId[decodeURIComponent(p.slice(7))] ? decodeURIComponent(p.slice(7)).slice(0, 160) : null }); }
  if (location.hash === '#calendar' || location.hash === '#open-source') { const c = document.getElementById(location.hash.slice(1)); if (c) setTimeout(() => c.scrollIntoView({ behavior: 'smooth' }), 60); }
}
let firstLoad = true;
let lastPath = null;
let introDone = true;
document.addEventListener('click', (ev) => {
  const ln = ev.target.closest('a[href^="/"]');
  if (ln && !ev.defaultPrevented && ev.button === 0 && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey && !ln.target && !ln.hasAttribute('download') && !ln.closest('[data-act]:not(a)') && !ln.closest('.tour')) {
    const href = ln.getAttribute('href');
    if (!/\.(xml|txt|png|jpg|ics|csv)$/.test(href)) {
      ev.preventDefault(); const n = document.getElementById('nav'); if (n) n.classList.remove('open');
      if ((href === '/#calendar' || href === '/#open-source') && location.pathname === '/') { history.replaceState({}, '', href); const c = document.getElementById(href.slice(2)); if (c) c.scrollIntoView({ behavior: 'smooth' }); return; }
      if (ln.dataset.act === 'reload') { route(); return; }
      if (isEdition() && !false && href.split('#')[0] !== location.pathname) { edCurtain(href); return; }
      go(href); return;
    }
  }
  const out = ev.target.closest('a[href^="http"]');
  if (out && !out.href.startsWith(location.origin)) { const host = out.closest('[data-id]'); const eid = location.pathname.startsWith('/event/') ? decodeURIComponent(location.pathname.slice(7)) : host ? host.dataset.id : null; if (eid && byId[eid]) track('out', { event_id: eid }); }
  const t = ev.target.closest('[data-act]'); if (!t) return;
  const a = t.dataset.act, v = t.dataset.v;
  if (a === 'theme') { const on = !isEdition(); if (on) document.documentElement.dataset.theme = 'edition'; else delete document.documentElement.dataset.theme; try { localStorage.setItem('twc-theme', on ? 'edition' : 'classic'); } catch (x) {} document.querySelectorAll('.themeb').forEach((b) => { b.setAttribute('aria-label', 'Switch colours: ' + (on ? 'navy and gold' : 'black and red')); b.title = on ? 'Navy and gold' : 'Black and red'; }); if (on) edFonts(); route(); if (on) edFix(document.body); return; }
  if (a === 'search') { openSearch(); return; }
  if (a === 'zoom') { const e = byId[t.dataset.id], gl = [{ src: e.img, alt: e.alt }].concat(e.gal || []), g = gl[+t.dataset.i + (t.dataset.cover ? 0 : 1)]; const o = document.createElement('div'); o.className = 'lbx'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', g.alt); o.innerHTML = '<img src="' + g.src + '" alt="' + esc(g.alt) + '"><p>Photo ' + esc(e.credit || '') + ' · click to close</p>'; o.addEventListener('click', () => o.remove()); document.body.appendChild(o); return; }
  if (a === 'admf') { ADMF.f = v; document.querySelectorAll('[data-act=admf]').forEach((b) => { b.classList.toggle('on', b.dataset.v === v); b.setAttribute('aria-pressed', b.dataset.v === v); }); renderAdmRows(); return; }
  if (a === 'fb') { ev.preventDefault(); openFeedback(t.dataset.v); return; }
  if (a === 'fbbg') { if (ev.target === t) closeFeedback(); return; }
  if (a === 'fbclose') { closeFeedback(); return; }
  if (a === 'fbkind') { FBKIND = v; document.querySelectorAll('[data-act=fbkind]').forEach((b) => { b.classList.toggle('on', b === t); b.setAttribute('aria-pressed', b === t); }); const m = document.getElementById('fb-msg'); if (m) m.placeholder = ({ idea: 'What would make the calendar more useful for you?', problem: 'What happened, and on which page?', missing: 'Name of the event, dates and city, with a link if you have one', other: 'Tell us anything' })[v]; return; }
  if (a === 'fbsend') { sendFeedback(); return; }
  if (a === 'addpath') { const tip = v === 'tip'; document.querySelectorAll('[data-act=addpath]').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); const show = document.getElementById(tip ? 'tiproot' : 'addroot'), hide = document.getElementById(tip ? 'addroot' : 'tiproot'); hide.hidden = true; show.hidden = false; show.querySelectorAll('.reveal').forEach((x) => x.classList.add('vis')); show.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (a === 'admfbf') { ADM.fbf = v; admRefresh(); return; }
  if (a === 'admfbdone') { const f = ADM.fb.find((x) => String(x.id) === t.dataset.id); const st = f.status === 'done' ? 'new' : 'done'; api.setFeedback(f.id, { status: st }).then(() => { f.status = st; toast(st === 'done' ? 'Marked as done' : 'Reopened'); admRefresh(); }, (x) => toast('Could not save: ' + ((x && x.message) || 'error'))); return; }
  if (a === 'admfbdel') { if (!t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'Click again to delete'; return; } const id = +t.dataset.id; api.delFeedback(id).then(() => { ADM.fb = ADM.fb.filter((x) => x.id !== id); admRefresh(); }); return; }
  if (a === 'ballb') { document.getElementById('bchips').classList.remove('clip'); t.remove(); return; }
  if (a === 'admchg') { const e = byId[t.dataset.id]; if (!e || !e.pend) return; const yes = v === '1'; const patch = yes ? Object.assign({}, e.pend, { pending_change: null, updated_on: today() }) : { pending_change: null }; api.updateEvent(e.id, patch).then(() => loadEvents()).then(() => { toast(yes ? 'Change applied' : 'Change refused'); admRefresh(); }, (x) => toast('Could not save: ' + ((x && x.message) || 'error'))); return; }
  if (a === 'admrevert') { const h = (ADM.hist || [])[+t.dataset.i]; if (!h) return; const patch = {}; h.fields.forEach((k) => { patch[k] = h.before[k]; }); api.updateEvent(t.dataset.id, patch).then(() => loadEvents()).then(() => { toast('Change reverted'); admHist(t.dataset.id); }, (x) => toast('Could not revert: ' + ((x && x.message) || 'error'))); return; }
  if (a === 'admclaim') { const c = ADM.claims.find((x) => String(x.id) === t.dataset.id); const yes = v === '1'; api.decideClaim(c, yes).then(() => { c.status = yes ? 'approved' : 'rejected'; toast(yes ? 'Approved: the organiser can now edit the listing' : 'Request refused'); admRefresh(); }, (x) => toast('Could not save: ' + ((x && x.message) || 'error'))); return; }
  if (a === 'admmcsv') { admMembersCsv(); return; }
  if (a === 'admtab') { ADM.tab = v; if (v === 'aud' && !ADM.stats) admLoadStats(); admRefresh(); if (v === 'live') liveTick(); return; }
  if (a === 'admok' || a === 'admokv') { const e = byId[t.dataset.id]; t.disabled = true; admSet(e.id, a === 'admokv' ? { hid: false, rev: true, ver: true } : { hid: false, rev: true }).then(() => { toast('“' + e.n + '” is now live'); admRefresh(); }, () => { t.disabled = false; }); return; }
  if (a === 'admno') { const e = byId[t.dataset.id]; if (!t.dataset.sure) { t.dataset.sure = '1'; t.textContent = 'Click again to reject'; return; } admSet(e.id, { hid: true, rev: true }).then(() => { toast('Request rejected'); admRefresh(); }, () => {}); return; }
  if (a === 'admundo') { admSet(t.dataset.id, { hid: true, rev: false, ver: false }).then(() => { toast('Back in Requests'); admRefresh(); }, () => {}); return; }
  if (a === 'admdays') { ADM.days = +v; ADM.stats = null; admLoadStats(); admRefresh(); return; }
  if (a === 'admprole') { ADM.prole = v; admRefresh(); return; }
  if (a === 'admset') { const k = v, nv = k === 'require_account' ? PUB[k] !== true : PUB[k] === false; api.setSetting(k, nv).then(() => { PUB[k] = nv; toast(nv ? 'Turned on' : 'Turned off'); admRefresh(); }, (x) => toast('Could not save: ' + ((x && x.message) || 'error'))); return; }
  if (a === 'admcsv') { admCsv(); return; }
  if (a === 'admcopy') { const m = [...new Set(admPeopleRows().map((p) => p.email))].join(', '); if (navigator.clipboard) navigator.clipboard.writeText(m).then(() => toast(m ? 'Emails copied' : 'No email yet')); return; }
  if (a === 'admmode') { ADM.emailLogin = !ADM.emailLogin; route(); return; }
  if (a === 'rolepick') { try { localStorage.setItem('twc-role', v); } catch (x) {} track('role', { role: v }); closeRole(false); toast('Thank you!'); return; }
  if (a === 'rolex') { closeRole(true); return; }
  if (a === 'admver') { const e = byId[t.dataset.id], was = e.ver; admSet(e.id, { ver: !was, rev: true }).then(() => { toast(was ? 'Verification removed' : 'Listing verified'); admRefresh(); }, () => {}); return; }
  if (a === 'admhide') { const e = byId[t.dataset.id], was = e.hidden; admSet(e.id, { hid: !was, rev: true }).then(() => { toast(was ? 'Listing restored' : 'Listing hidden from the site'); admRefresh(); }, () => {}); return; }
  if (a === 'admedit') { admEdit(t.dataset.id); return; }
  if (a === 'admclose') { const o = document.getElementById('admedit'); if (o) o.remove(); return; }
  if (a === 'admsubs') { api.subscribers().then((list) => { const csv = 'email,signed_up\n' + list.map((s) => s.email + ',' + (s.created_at || '').slice(0, 10)).join('\n'); const u = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); const l = document.createElement('a'); l.href = u; l.download = 'world-watch-calendar-newsletter.csv'; document.body.appendChild(l); l.click(); l.remove(); toast(list.length + ' subscribers exported'); }, () => toast('Could not load the list')); return; }
  if (a === 'admout') { api.signOut().then(() => { Object.assign(AUTH, { ok: false, email: '', contacts: {} }); return loadEvents(); }).then(() => route()); return; }
  if (a === 'admgeo') { const f = document.getElementById('admef'); toast('Looking up ' + f.city.value + '…'); geocode(f.city.value, (byId[f.dataset.id] || {}).country || '').then((p) => { if (p) { f.lat.value = p.lat; f.lon.value = p.lon; toast('Coordinates found'); } else toast('City not found, enter coordinates manually'); }); return; }
  if (a === 'sclose') { closeSearch(); return; }
  if (a === 'sgo') { goSearch(t.dataset.k, t.dataset.v); return; }
  if (a === 'menu') { const n = document.getElementById('nav'); const o = n.classList.toggle('open'); t.setAttribute('aria-expanded', o); return; }
  if (a === 'film') { const v = document.getElementById('film'); if (v) { t.remove(); v.controls = true; v.play().catch(() => {}); } return; }
  if (a === 'me') { if (USER) go('/account'); else openAuth(); return; }
  if (a === 'save') { ev.preventDefault(); const id = t.dataset.id; track('save', { event_id: id }); if (!USER) { AUTHNEXT = id; openAuth('save'); return; } toggleSave(id); return; }
  if (a === 'abg') { if (ev.target === t) closeAuth(); return; }
  if (a === 'aclose') { closeAuth(); return; }
  if (a === 'aemail') { authEmail(); return; }
  if (a === 'aemail2') { openAuth(); authEmail(); return; }
  if (a === 'arole') { document.querySelectorAll('[data-act=arole]').forEach((b) => b.classList.toggle('on', b === t)); return; }
  if (a === 'aint') { t.classList.toggle('on'); return; }
  if (a === 'afinish') { authFinish(); return; }
  if (a === 'accsave') { accSave(); return; }
  if (a === 'signout') { api.signOut().then(() => { USER = null; Object.assign(AUTH, { ok: false, email: '', contacts: {} }); renderMe(); toast('Signed out'); go('/'); }); return; }
  if (a === 'delacc') { if (t.dataset.sure) { api.deleteMe().then(() => { USER = null; renderMe(); toast('Your account and your data have been deleted'); go('/'); }, (x) => toast('Could not delete the account (' + ((x && x.message) || 'error') + ')')); } else { t.dataset.sure = '1'; t.textContent = 'Click again to delete for good'; } return; }
  if (a === 'acm') { ACM += +t.dataset.v; const g = document.getElementById('mycalg'); if (g) g.innerHTML = myCalendar(mySaved()); return; }
  if (a === 'claim') { if (!USER) { openAuth(); return; } claimEvent(t.dataset.id); return; }
  if (a === 'edsave') { edSave(); return; }
  if (a === 'edhide') { edSave({ hidden: !byId[ED.id].hidden }); return; }
  if (a === 'edgaldel') { ED.gal.splice(+t.dataset.i, 1); document.getElementById('ed-gal').innerHTML = galInner(); return; }
  if (a === 'tour') { ev.preventDefault(); openTour(0); return; }
  if (a === 'tnext') { openTour(TOURI + 1); return; }
  if (a === 'tprev') { openTour(TOURI - 1); return; }
  if (a === 'tclose' || a === 'tbg') { if (a === 'tbg' && ev.target !== t) return; closeTour(); return; }
  if (a === 'tgo') { ev.preventDefault(); closeTour(); const h = t.getAttribute('href'); if (h === '/#calendar' && location.pathname === '/') { const c = document.getElementById('calendar'); if (c) c.scrollIntoView({ behavior: 'smooth' }); } else go(h); return; }
  if (a === 'gjump') { ev.preventDefault(); const c = document.getElementById(v); if (c) { c.scrollIntoView({ behavior: 'smooth' }); history.replaceState({}, '', '#' + v); } return; }
  if (a === 'scroll') { ev.preventDefault(); const c = document.getElementById('calendar'); if (c) c.scrollIntoView({ behavior: 'smooth' }); return; }
  if (a === 'type') { F.type = v; F.autoMonth = true; renderList(); return; }
  if (a === 'addphdel') { ADD.photos.splice(+t.dataset.i, 1); const ph = document.getElementById('addph'); if (ph) ph.innerHTML = addPhotosHtml(); return; }
  if (a === 'what') { F.what = v; renderList(); return; }
  if (a === 'region') { F.region = v; F.country = ''; renderList(); return; }
  if (a === 'month') { F.month = v; renderList(); return; }
  if (a === 'mtab') { F.month = v; F.autoMonth = false; renderList(); if (t.dataset.top) { const w = document.querySelector('.mtabs-wrap'); if (w) window.scrollTo({ top: w.getBoundingClientRect().top + window.scrollY - 8, behavior: 'smooth' }); } return; }
  if (a === 'tog') { F[v] = !F[v]; F.autoMonth = true; renderList(); return; }
  if (a === 'sgpick') { const x = SG.items[+t.dataset.i]; if (x) sgPick(x); return; }
  if (a === 'evsearch') { evSearch(); return; }
  if (a === 'brsearch') { brSearch(); return; }
  if (a === 'brclear') { BR.q = ''; const i = document.getElementById('brq'); if (i) { i.value = ''; i.focus(); } sgClose(); if (location.search) history.replaceState({}, '', '/brands'); renderBrands(); return; }
  if (a === 'dym') { if (document.getElementById('brq')) brSearch(t.dataset.v); else evSearch(t.dataset.v); return; }
  if (a === 'reset') { const qi = document.querySelector('input[data-f="q"]'); if (qi) qi.value = ''; sgClose(); Object.assign(F, { q: '', country: '', month: '', region: '', what: 'all', size: '', type: 'all', open: false, free: false, mine: false, autoMonth: true }); renderList(); return; }
  if (a === 'star') { const id = t.dataset.id; if (saved[id]) delete saved[id]; else { saved[id] = 1; track('save', { event_id: id }); } store.set(saved); toast(saved[id] ? 'Saved' : 'Removed'); if (document.getElementById('list')) renderList(); else route(); return; }
  if (a === 'copy') { try { navigator.clipboard.writeText(location.href).then(() => toast('Link copied'), () => toast('Copy the address from your browser bar')); } catch (x) { toast('Copy the address from your browser bar'); } return; }
  if (a === 'icsall') { const l = mySaved(); if (!l.length) return; downloadIcs(l, 'my-watch-agenda.ics'); return; }
  if (a === 'ics') { track('ics', { event_id: t.dataset.id }); const e = byId[t.dataset.id]; const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Watch Calendar//EN', 'BEGIN:VEVENT', 'UID:' + e.id + '@thewatchcalendar', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z', 'DTSTART;VALUE=DATE:' + e.s.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + ISO(T(e.e) + DAY).replace(/-/g, ''), 'SUMMARY:' + e.n.replace(/,/g, '\\,'), 'LOCATION:' + place(e).replace(/,/g, '\\,'), 'URL:' + (e.site || ''), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); const url = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); const l = document.createElement('a'); l.href = url; l.download = e.id + '.ics'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); return; }
  if (a === 'agprev') { A.mi--; A.sel = ''; renderAgenda(); return; }
  if (a === 'agnext') { A.mi++; A.sel = ''; renderAgenda(); return; }
  if (a === 'agm') { A.mi = +v; A.sel = ''; renderAgenda(); return; }
  if (a === 'agsel') { A.sel = t.dataset.id; renderAgenda(); return; }
  if (a === 'agleg') { A.hidden[v] = !A.hidden[v]; A.sel = ''; renderAgenda(); return; }
  if (/^m(c|city|ev|world|back|close|all)$/.test(a)) M.touched = true;
  if (a === 'mc') { Object.assign(M, { country: v, city: '', ev: '', all: false }); updateMap(); return; }
  if (a === 'mcity') { const c = t.dataset.city; const lst = upcoming().filter((e) => e.city === c); const small = document.getElementById('mapbox').clientWidth < 560; Object.assign(M, { country: PINS[c][2], city: c, ev: lst.length === 1 ? lst[0].id : '', all: small && lst.length > 1 }); updateMap(); if (small) setTimeout(() => document.getElementById('mpanel').scrollIntoView({ behavior: 'smooth', block: 'start' }), 300); return; }
  if (a === 'mev') { const e = byId[v]; Object.assign(M, { country: e.cc, city: e.city, ev: e.id }); updateMap(); return; }
  if (a === 'mworld') { Object.assign(M, { country: '', city: '', ev: '', all: false }); updateMap(); return; }
  if (a === 'mback') { Object.assign(M, { city: '', ev: '', all: false }); updateMap(); return; }
  if (a === 'mclose') { Object.assign(M, { city: '', ev: '', all: false }); updateMap(); return; }
  if (a === 'mall') { Object.assign(M, { all: true, ev: '' }); updateMap(); return; }
  if (a === 'reload') { ev.preventDefault(); route(); return; }
});
document.addEventListener('input', (ev) => {
  const f = ev.target.dataset && ev.target.dataset.f;
  if (f) { F[f] = ev.target.value; F.autoMonth = true; renderList(); if (f === 'q') sgUpdate(ev.target); }
  if (ev.target.id === 'sq') { renderSearch(ev.target.value); clearTimeout(window.__sqT); const qv = ev.target.value.trim(); if (qv.length >= 3) window.__sqT = setTimeout(() => track('search', { q: qv.slice(0, 80) }), 1500); return; }
  if (ev.target.id === 'brq') { BR.q = ev.target.value; if (location.search) history.replaceState({}, '', '/brands'); renderBrands(); sgUpdate(ev.target); return; }
  if (ev.target.id === 'admpq') { ADM.pq = ev.target.value; const y = window.scrollY; route(); window.scrollTo(0, y); const i = document.getElementById('admpq'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } return; }
  if (ev.target.id === 'admq') { ADMF.q = ev.target.value; renderAdmRows(); return; }
  if (ev.target.form && ev.target.form.id === 'addf' && ev.target.name === 'addr') ev.target.dataset.touched = '1';
  if (ev.target.name === 'desc') { const c = document.getElementById('cc'); if (c) c.textContent = ev.target.value.length + ' / 300'; }
});
document.addEventListener('change', async (ev) => {
  const t = ev.target;
  if (t.form && t.form.id === 'addf' && /^(ty|aud|adm|dom)$/.test(t.name)) addAdapt();
  if (t.form && t.form.id === 'addf' && /^(venue|city|country)$/.test(t.name)) addGeo();
  if (t.id === 'addfiles') { const list = [...t.files].filter((x) => /^image\//.test(x.type) && x.size < 15e6).slice(0, 4 - ADD.photos.length); for (const x of list) ADD.photos.push(await readImage(x)); const ph = document.getElementById('addph'); if (ph) ph.innerHTML = addPhotosHtml(); }
});
document.addEventListener('change', (ev) => { const f = ev.target.dataset && ev.target.dataset.f; if (f && !(f === 'q' && F.q === ev.target.value)) { F[f] = ev.target.value; F.autoMonth = true; renderList(); } });
document.addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (ev.target.id === 'nlf') { const i = ev.target.querySelector('input'); if (!i.value || !i.checkValidity()) { i.focus(); toast('Please enter a valid email'); return; } const nf = ev.target; api.subscribe(i.value.trim()).then(() => { nf.innerHTML = '<div style="display:flex;align-items:center;gap:16px;padding:20px 24px;border-radius:4px;background:var(--surface)"><svg width="36" height="36" viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle class="ck-c" cx="32" cy="32" r="28" stroke="#B8975A" stroke-width="2"/><path class="ck-p" d="M21 33l7.5 7.5L44 25" stroke="#0F1B2D" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><div><div style="font-size:16px;font-weight:600">You’re on the list.</div><div style="margin-top:4px;font-size:14px;color:var(--muted)">We’ll send you the next monthly overview.</div></div></div>'; }).catch(() => toast('Sorry, please try again later')); return; }
  if (ev.target.id === 'admlog') { const f = ev.target; document.getElementById('admerr').textContent = ''; const em = ADM.emailLogin && f.email ? f.email.value.trim() : (DEMO ? 'demo@thewatchcalendar.test' : ADMIN_LOGIN); api.signIn(em, f.pw.value).then(admLoad).then(() => { if (!AUTH.ok) { api.signOut(); document.getElementById('admerr').textContent = 'This account is not on the team list.'; } else { USER = null; renderMe(); ADM.tab = admPending().length ? 'req' : ADM.tab; route(); } }, () => { document.getElementById('admerr').textContent = ADM.emailLogin ? 'Wrong email or password.' : 'Wrong code.'; f.pw.select(); }); return; }
  if (ev.target.id === 'admcode') { const f = ev.target, e = document.getElementById('admcerr'); e.textContent = ''; if (f.c1.value !== f.c2.value) { e.textContent = 'The two codes are different.'; return; } api.setCode(f.c1.value).then(() => { f.reset(); toast('New code saved'); }, (x) => { e.textContent = 'Could not change the code (' + ((x && x.message) || 'error') + ').'; }); return; }
  if (ev.target.id === 'admef') { const f = ev.target, id = f.dataset.id, ed = {}; ['n', 's', 'e', 'venue', 'city', 'org', 'exh', 'site', 'purl', 'pmail', 'desc', 'addr', 'pinfo', 'dom', 'cur'].forEach((k) => { ed[k] = f[k].value.trim(); }); ed.fee = f.fee.value === '' ? null : Math.max(0, +f.fee.value); ed.brands = [...new Set(f.brands.value.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 400); ed.lat = f.lat.value === '' ? null : +f.lat.value; ed.lon = f.lon.value === '' ? null : +f.lon.value; ['tbc', 'free', 'closed'].forEach((k) => { ed[k] = f[k].checked; }); if (!ed.n || !ed.s || !ed.e || ed.e < ed.s) { toast('Check the name and dates'); return; } ed.cityLabel = ed.city; admSet(id, { edit: ed, rev: true }).then(() => { const o = document.getElementById('admedit'); if (o) o.remove(); toast('Listing updated'); admRefresh(); }, () => {}); return; }
  if (ev.target.id === 'tipf') { ev.preventDefault(); const f = ev.target; const er = document.getElementById('tiperr'); const bad = [...f.querySelectorAll('[required],[type=url],[type=email]')].find((x) => (x.required && !x.value.trim()) || !x.checkValidity()); if (bad) { er.textContent = bad.required && !bad.value.trim() ? 'Please fill in the event name, the city and when it takes place.' : 'Please check this field.'; bad.focus(); return; } if (f.tw2.value) return tipDone(f);
    const g = (n) => f[n].value.trim(); const msg = ['Event: ' + g('tn'), 'Where: ' + [g('tc'), g('tco')].filter(Boolean).join(', '), 'When: ' + g('tw'), g('tl') && 'Link: ' + g('tl'), g('tx') && 'Notes: ' + g('tx')].filter(Boolean).join('\n');
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true; er.textContent = '';
    api.sendFeedback({ kind: 'missing', message: msg.slice(0, 2000), email: g('te') || null, page: '/add', sid: SID }).then(() => tipDone(f), (x) => { btn.disabled = false; er.textContent = 'Could not send: ' + ((x && x.message) || 'please try again'); }); return; }
  if (ev.target.id === 'addf') { const f = ev.target; const bad = [...f.querySelectorAll('[required]')].find((x) => x.type === 'checkbox' ? !x.checked : x.type === 'radio' ? !f.querySelector('[name=' + x.name + ']:checked') : !x.value || !x.checkValidity()); if (bad) { document.getElementById('adderr').textContent = 'Please complete the required fields (*) and tick the confirmation box.'; bad.focus(); return; } if (f.end.value < f.start.value) { document.getElementById('adderr').textContent = 'The end date must be after the start date.'; f.end.focus(); return; } if (f.website2.value || Date.now() - (window.__addT || 0) < 4000) { addDone({ n: f.name.value, id: '' }); return; } // bots: honeypot filled or form sent too fast
    const btn = document.getElementById('addbtn'); btn.disabled = true; btn.style.opacity = .6; document.getElementById('adderr').textContent = '';
    saveSub(f).then(addDone).catch((x) => { btn.disabled = false; btn.style.opacity = 1; document.getElementById('adderr').textContent = 'Sorry, the event could not be published (' + (x && x.message ? x.message : 'network error') + '). Please check the dates and website, then try again.'; }); }
});
window.addEventListener('popstate', () => route());
window.addEventListener('scroll', () => { const h = document.documentElement; const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight); document.getElementById('prog').style.width = (p * 100) + '%'; }, { passive: true });
setInterval(() => { tickClock(); tickCountdown(); tickHeroCD(); }, 1000);
async function boot() {
  // Start the intro straight away (first visit of the home page in this browser session), while the events load underneath.
  let seen = false; try { seen = sessionStorage.getItem('hc-intro') === '1'; sessionStorage.setItem('hc-intro', '1'); } catch (x) {}
  const intro = !seen && location.pathname === '/' && !window.__authReturn; // no intro when arriving from a sign-in link
  const t0 = Date.now(); let l = null;
  if (intro) {
    const word = 'The Watch Calendar'.split('').map((c, i) => c === ' ' ? '<span>&#160;</span>' : '<span class="ch" style="animation-delay:' + (150 + i * 60) + 'ms">' + c + '</span>').join('');
    l = document.createElement('div'); l.className = 'ld'; l.setAttribute('role', 'status'); l.setAttribute('aria-label', 'Loading The Watch Calendar');
    l.innerHTML = '<div class="bar"></div><div class="ldin" style="padding:0 16px"><div class="word" aria-hidden="true">' + word + '</div><div class="sub">The international watch events calendar</div></div>';
    introDone = false; document.documentElement.classList.add('intro'); document.body.appendChild(l);
  }
  try { await loadEvents(); } catch (x) { if (l) l.remove(); document.documentElement.classList.remove('intro'); document.getElementById('app').innerHTML = '<div style="padding:120px 24px;text-align:center;font-family:Inter,sans-serif"><h1 style="font-weight:500">The Watch Calendar</h1><p>The calendar could not be loaded. Please refresh the page in a moment.</p></div>'; return; }
  try { Object.assign(PUB, await api.settings()); } catch (x) {}
  try { await loadMe(); } catch (x) {}
  setTimeout(afterSignIn, intro ? 3200 : 250);
  if (location.pathname === '/admin') { try { await admLoad(); } catch (x) {} }
  if (!intro) { firstLoad = false; route(); return; }
  route();
  // After the name: a quick "hello" in the languages of the watch world, then the site appears.
  let closed = false;
  const close = () => { if (closed) return; closed = true; l.classList.add('out'); document.documentElement.classList.remove('intro'); introDone = true; setTimeout(() => l.remove(), 800); };
  // The gold full stop of "Welcome." grows into a navy circle that fills the screen, then the site appears underneath.
  const burst = () => {
    if (closed) return;
    const dot = l.querySelector('.hw.last em'); if (!dot) { close(); return; }
    const r = dot.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.bottom - r.height * 0.28;
    const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    // two discs: a gold one leads, the navy one follows just behind, so a thin gold wave runs to the edges
    const b = document.createElement('div'); b.className = 'burst'; b.style.left = cx + 'px'; b.style.top = cy + 'px';
    const g = document.createElement('div'); g.className = 'bgold'; b.appendChild(g);
    const n = document.createElement('div'); n.className = 'bnavy'; b.appendChild(n);
    document.body.appendChild(b); l.querySelector('.hw.last').classList.add('away');
    const S = far / 6 + 4, E = 'cubic-bezier(.7,0,.2,1)';
    if (g.animate) {
      g.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.8)', offset: 0.15 }, { transform: 'scale(' + S + ')' }], { duration: 820, easing: E, fill: 'forwards' });
      n.animate([{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: 0.18 }, { transform: 'scale(' + S + ')' }], { duration: 860, easing: E, fill: 'forwards' });
    } else { g.style.transform = n.style.transform = 'scale(' + S + ')'; }
    setTimeout(() => {
      closed = true; l.remove(); document.documentElement.classList.remove('intro'); introDone = true;
      b.classList.add('fade'); setTimeout(() => b.remove(), 700);
    }, 880);
  };
  l.addEventListener('click', close);
  setTimeout(() => {
    if (closed) return;
    const HI = [['Hello', 'en'], ['Bonjour', 'fr'], ['Hallo', 'de'], ['Ciao', 'it'], ['Hola', 'es'], ['Olá', 'pt'], ['Привет', 'ru'], ['Merhaba', 'tr'], ['مرحبا', 'ar'], ['नमस्ते', 'hi'], ['สวัสดี', 'th'], ['你好', 'zh'], ['こんにちは', 'ja'], ['안녕하세요', 'ko']];
    const box = l.querySelector('.ldin'); box.classList.add('gone');
    const h = document.createElement('div'); h.className = 'hello'; h.setAttribute('aria-hidden', 'true'); l.appendChild(h);
    let i = 0;
    const step = () => {
      if (closed) return;
      if (i < HI.length) { h.innerHTML = '<span class="hw" lang="' + HI[i][1] + '">' + HI[i][0] + '</span>'; i++; setTimeout(step, i === 1 ? 520 : i < 4 ? 260 : 150); }
      else { h.innerHTML = '<span class="hw last">Welcome<em>.</em></span>'; setTimeout(burst, 750); }
    };
    setTimeout(step, 250);
  }, Math.max(0, 2000 - (Date.now() - t0)));
}
boot();
