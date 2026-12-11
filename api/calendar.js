// Live calendar feed: /calendar.ics (rewritten here). People subscribe once in Apple Calendar,
// Google Calendar or Outlook and new or changed fairs appear on their own.
// Filters: ?what=watches|jewellery  ?country=CH  ?type=fairs|jewel|award
import fs from 'fs';

const SITE = (process.env.VITE_SITE_URL || 'https://world-watch-calendar.vercel.app').replace(/\/$/, '');
const FIELDS = 'id,name,start_date,end_date,venue,city,country,country_code,address,description,website,type,domain,dates_tbc,trade_only,updated_on,hidden';

async function events() {
  const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY;
  if (url && key) {
    try {
      const r = await fetch(url + '/rest/v1/events?select=' + FIELDS + '&hidden=eq.false&order=start_date', { headers: { apikey: key } });
      const j = await r.json();
      if (Array.isArray(j) && j.length) return j;
    } catch (x) { /* fall back to the copy shipped with the site */ }
  }
  return JSON.parse(fs.readFileSync(new URL('../src/seed.json', import.meta.url), 'utf8')).filter((e) => !e.hidden);
}

const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const day = (d) => d.replace(/-/g, '');
const next = (d) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10).replace(/-/g, ''); };
// RFC 5545: lines longer than 75 octets are folded, continuation lines start with a space.
function fold(line) {
  const b = Buffer.from(line, 'utf8'); if (b.length <= 75) return line;
  const out = []; let cur = ''; let n = 0;
  for (const ch of line) { const l = Buffer.byteLength(ch); if (n + l > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += l; }
  out.push(cur); return out.join('\r\n ');
}
const domOf = (e) => e.domain || (e.type === 'jewel' ? 'both' : 'watches');

export function buildIcs(list, { name = 'The Watch Calendar', stamp = new Date() } = {}) {
  const now = stamp.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Watch Calendar//Live feed//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:' + esc(name), 'X-WR-CALDESC:' + esc('Watch and jewellery fairs worldwide, checked by The Watch Calendar team. ' + SITE),
    'X-WR-TIMEZONE:UTC', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H'];
  for (const e of list) {
    const place = [e.venue, e.address, e.city, e.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ');
    const page = SITE + '/event/' + e.id;
    const desc = [e.dates_tbc ? 'Dates to be confirmed by the organiser.' : '', e.trade_only ? 'Professionals only.' : '', e.description || '', 'Details: ' + page, e.website ? 'Official site: ' + e.website : ''].filter(Boolean).join('\n\n');
    L.push('BEGIN:VEVENT', 'UID:' + e.id + '@thewatchcalendar.com', 'DTSTAMP:' + now,
      'DTSTART;VALUE=DATE:' + day(e.start_date), 'DTEND;VALUE=DATE:' + next(e.end_date),
      'SUMMARY:' + esc((e.dates_tbc ? '(Dates TBC) ' : '') + e.name), 'LOCATION:' + esc(place), 'DESCRIPTION:' + esc(desc),
      'URL:' + page, 'TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams;
  const what = (q.get('what') || '').toLowerCase(), cc = (q.get('country') || '').toUpperCase(), type = (q.get('type') || '').toLowerCase();
  const from = new Date(Date.now() - 31 * 864e5).toISOString().slice(0, 10);
  let list = (await events()).filter((e) => e.end_date >= from);
  if (what === 'watches') list = list.filter((e) => domOf(e) !== 'jewellery');
  if (what === 'jewellery') list = list.filter((e) => domOf(e) !== 'watches');
  if (/^[A-Z]{2}$/.test(cc)) list = list.filter((e) => e.country_code === cc);
  if (['fairs', 'jewel', 'award'].includes(type)) list = list.filter((e) => e.type === type);
  const name = 'The Watch Calendar' + (what === 'jewellery' ? ' · Jewellery' : what === 'watches' ? ' · Watches' : '') + (cc ? ' · ' + cc : '');
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', 'inline; filename="the-watch-calendar.ics"');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.statusCode = 200;
  res.end(buildIcs(list, { name }));
}
