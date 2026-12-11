// Shared by the build scripts: the public address of the site and the list of events.
import fs from 'fs';
export const env = { ...process.env };
try { for (const l of fs.readFileSync('.env', 'utf8').split('\n')) { const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !env[m[1]]) env[m[1]] = m[2]; } } catch (x) {}
export const site = (env.VITE_SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL : 'https://world-watch-calendar.vercel.app')).replace(/\/$/, '');
export async function loadEvents(fields) {
  if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
    try {
      const r = await fetch(env.VITE_SUPABASE_URL + '/rest/v1/events?select=' + fields + '&hidden=eq.false', { headers: { apikey: env.VITE_SUPABASE_ANON_KEY } });
      const ev = await r.json(); if (!Array.isArray(ev)) throw new Error(JSON.stringify(ev));
      if (ev.length) return ev;
    } catch (x) { console.warn('could not read Supabase, using seed', x.message); }
  }
  return JSON.parse(fs.readFileSync('src/seed.json', 'utf8')).filter((e) => !e.hidden);
}
