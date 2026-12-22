// After the build: one small HTML file per event page, with its own title,
// description, share preview (Open Graph) and schema.org Event data, so links
// shared on WhatsApp, LinkedIn or Google show the event and not the home page.
// The page still loads the normal app, which takes over in the browser.
import fs from 'fs';
import { site, loadEvents } from './site.mjs';
import { placeIndex } from './places.mjs';
const base = fs.readFileSync('dist/index.html', 'utf8');
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (u) => !u ? site + '/og.png' : /^https?:/.test(u) ? u : site + (u.startsWith('/') ? '' : '/') + u;
const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const when = (s, e) => { const a = new Date(s + 'T12:00:00Z'), b = new Date((e || s) + 'T12:00:00Z');
  return a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()
    ? (a.getUTCDate() === b.getUTCDate() ? '' : a.getUTCDate() + '–') + b.getUTCDate() + ' ' + MON[b.getUTCMonth()] + ' ' + b.getUTCFullYear()
    : a.getUTCDate() + ' ' + MON[a.getUTCMonth()] + ' – ' + b.getUTCDate() + ' ' + MON[b.getUTCMonth()] + ' ' + b.getUTCFullYear(); };
function page(path, title, desc, image, ld) {
  let h = base;
  const set = (re, val) => { h = h.replace(re, val); };
  set(/<title>[^<]*<\/title>/, '<title>' + esc(title) + '</title>');
  set(/<meta name="description" content="[^"]*">/, '<meta name="description" content="' + esc(desc) + '">');
  set(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(title) + '">');
  set(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(desc) + '">');
  set(/<meta property="og:image" content="[^"]*">/, '<meta property="og:image" content="' + esc(abs(image)) + '">\n<meta property="og:url" content="' + esc(site + path) + '">\n<link rel="canonical" href="' + esc(site + path) + '">'
    + (ld ? '\n<script type="application/ld+json" id="ldjson">' + JSON.stringify(ld).replace(/</g, '\\u003c') + '</script>' : ''));
  return h;
}
const events = await loadEvents('id,name,start_date,end_date,venue,city,city_label,country,address,description,website,organiser,image_url,trade_only,free_entry,dates_tbc,type');
let n = 0;
for (const e of events) {
  if (!/^[a-z0-9-]+$/.test(e.id)) continue;
  const place = [e.venue, e.city].filter(Boolean).join(', ');
  const desc = (when(e.start_date, e.end_date) + (place ? ' · ' + place : '') + '. ' + (e.description || 'Dates, venue and access, checked by our team and linked to the official website.')).slice(0, 300);
  const ld = { '@context': 'https://schema.org', '@type': 'Event', name: e.name, startDate: e.start_date, endDate: e.end_date || e.start_date,
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: e.venue || e.city, address: { '@type': 'PostalAddress', streetAddress: e.address || undefined, addressLocality: e.city, addressCountry: e.country || undefined } },
    image: [abs(e.image_url)], description: e.description || undefined, url: site + '/event/' + e.id,
    organizer: e.organiser ? { '@type': 'Organization', name: e.organiser, url: e.website || undefined } : undefined };
  fs.mkdirSync('dist/event/' + e.id, { recursive: true });
  fs.writeFileSync('dist/event/' + e.id + '/index.html', page('/event/' + e.id, e.name + ' · The Watch Calendar', desc, e.image_url, ld));
  n++;
}
// Country and city pages, and the guide for organisers.
const PI = placeIndex(events);
for (const p of [...PI.countries, ...PI.cities]) {
  const ld = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Watch fairs & events in ' + p.name, url: site + '/watch-fairs/' + p.slug, description: p.desc,
    mainEntity: { '@type': 'ItemList', itemListElement: p.up.map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: site + '/event/' + e.id, name: e.name })) } };
  fs.mkdirSync('dist/watch-fairs/' + p.slug, { recursive: true });
  fs.writeFileSync('dist/watch-fairs/' + p.slug + '/index.html', page('/watch-fairs/' + p.slug, p.title, p.desc, '/og.png', ld));
}
fs.mkdirSync('dist/watch-fairs', { recursive: true });
fs.writeFileSync('dist/watch-fairs/index.html', page('/watch-fairs', 'Watch fairs by country · The Watch Calendar', 'Watch fairs, collector shows, watch weeks and awards around the world, country by country and city by city.', '/og.png'));
fs.mkdirSync('dist/organisers', { recursive: true });
fs.writeFileSync('dist/organisers/index.html', page('/organisers', 'Planning a watch fair? A guide for organisers · The Watch Calendar', 'How to plan a watch fair or watch event: choosing a date without clashes, venue, exhibitors, press and tickets. Then list it for free on The Watch Calendar.', '/og.png'));
console.log('places:', PI.countries.map((p) => p.slug).join(', '), '|', PI.cities.map((p) => p.slug).join(', '));
// The home page: absolute share image and address.
fs.writeFileSync('dist/index.html', page('/', 'Watch Events & Fairs 2027 · The Watch Calendar',
  'The curated, community-built calendar of watch fairs and events worldwide: fairs, shows, watch weeks and awards, each linked to its official source.', '/og.png',
  { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', '@id': site + '/#website', name: 'The Watch Calendar', alternateName: ['TWC', 'Watch Calendar', 'thewatchcalendar.com'], url: site + '/', inLanguage: 'en', publisher: { '@id': site + '/#org' } },
    { '@type': 'Organization', '@id': site + '/#org', name: 'The Watch Calendar', url: site + '/', logo: site + '/icon-512.png', email: 'contact@thewatchcalendar.com',
      description: 'The international calendar of watch fairs, shows, watch weeks and awards, each linked to its official source.',
      parentOrganization: { '@type': 'Organization', name: '289 Consulting' } } ] }));
console.log('prerender:', n, 'event pages for', site);
