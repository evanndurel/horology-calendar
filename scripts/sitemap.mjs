// Builds public/sitemap.xml and public/robots.txt before each deployment.
// Reads the events from Supabase when the keys are set, otherwise from the seed.
import fs from 'fs';
import { site, loadEvents } from './site.mjs';
import { placeIndex } from './places.mjs';
const events = await loadEvents('id,name,start_date,updated_on,end_date,brands,country,city,city_label,type');
const today = new Date().toISOString().slice(0, 10);
const up = events.filter((e) => e.end_date >= today);
const brands = [...new Set(up.flatMap((e) => e.brands || []))].sort();
const urls = ['/', '/events', '/map', '/agenda', '/brands', '/past', '/guide', '/add', '/about', '/legal', '/organisers', '/watch-fairs'].map((p) => ({ loc: site + p }))
  .concat(up.map((e) => ({ loc: site + '/event/' + e.id, lastmod: e.updated_on })))
  .concat((({ countries, cities }) => [...countries, ...cities])(placeIndex(events)).map((p) => ({ loc: site + '/watch-fairs/' + p.slug })))
  .concat(brands.map((b) => ({ loc: site + '/brands?b=' + encodeURIComponent(b).replace(/'/g, '%27') })));
const x = (s) => s.replace(/&/g, '&amp;');
fs.writeFileSync('public/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + urls.map((u) => '  <url><loc>' + x(u.loc) + '</loc>' + (u.lastmod ? '<lastmod>' + u.lastmod + '</lastmod>' : '') + '</url>').join('\n') + '\n</urlset>\n');
fs.writeFileSync('public/robots.txt', 'User-agent: *\nDisallow: /admin\nDisallow: /account\n\nSitemap: ' + site + '/sitemap.xml\n');
console.log('sitemap:', urls.length, 'pages for', site);
