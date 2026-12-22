// Country and city pages: same rules as placeIndex() in src/app.js.
export const PLACE_MIN = 3;
export const slugify = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
export function placeIndex(events, today = new Date().toISOString().slice(0, 10)) {
  const co = {}, ci = {};
  for (const e of events) {
    if (e.hidden || e.type === 'auction') continue;
    const c = e.country; if (!c) continue;
    (co[c] = co[c] || { kind: 'country', name: c, slug: slugify(c), ev: [] }).ev.push(e);
    const n = e.city_label || e.city; if (!n || n === c) continue;
    const k = c + '|' + n;
    (ci[k] = ci[k] || { kind: 'city', name: n, country: c, slug: slugify(n), ev: [] }).ev.push(e);
  }
  const keep = (p) => p.ev.length >= PLACE_MIN && p.ev.some((e) => e.end_date >= today);
  const countries = Object.values(co).filter(keep);
  const seen = new Set(countries.map((p) => p.slug));
  const cities = Object.values(ci).filter(keep).filter((p) => !seen.has(p.slug));
  for (const p of [...countries, ...cities]) {
    p.up = p.ev.filter((e) => e.end_date >= today).sort((a, b) => (a.start_date < b.start_date ? -1 : 1));
    p.past = p.ev.filter((e) => e.end_date < today);
    p.where = p.kind === 'city' ? p.name + ', ' + p.country : p.name;
    p.year = p.up.length ? p.up[0].start_date.slice(0, 4) : today.slice(0, 4);
    p.title = 'Watch fairs & events in ' + p.name + ' ' + p.year + ' · The Watch Calendar';
    p.desc = p.up.length + ' upcoming and ' + p.past.length + ' past watch fairs, shows and events in ' + p.where + ': dates, venues and official links' + (p.up.length ? ', including ' + p.up.slice(0, 2).map((e) => e.name).join(' and ') : '') + '.';
  }
  return { countries, cities };
}
