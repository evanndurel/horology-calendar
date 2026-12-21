// Data access for The Watch Calendar.
// With VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY set, everything goes to the
// Supabase database. Without them the site runs in "demo mode" from the bundled
// seed data, and changes are kept in the visitor's own browser only.
import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const DEMO = !URL || !KEY;

// Past events are kept for 18 months (for the admin "Past" filter).
const since = () => new Date(Date.now() - 548 * 864e5).toISOString().slice(0, 10);

function supabaseApi() {
  const sb = createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  return {
    async listEvents() {
      return ok(await sb.from('events').select('*').gte('end_date', since()).order('start_date', { ascending: true }).limit(2000));
    },
    async addEvent(row, email, extra) {
      // Until supabase/update-2026-11-20-categories.sql has been run, the database only knows the old
      // categories and has no public_days column: fall back gracefully instead of rejecting the listing.
      let r = await sb.from('events').insert(row);
      if (r.error && /public_days/.test(r.error.message || '')) { const x = Object.assign({}, row); delete x.public_days; if (row.public_days) x.press_days = [row.press_days && 'Pro ' + row.press_days, 'Public ' + row.public_days].filter(Boolean).join(' · ').slice(0, 80); row = x; r = await sb.from('events').insert(row); }
      if (r.error && r.error.code === '23514' && /type/.test(r.error.message || '')) r = await sb.from('events').insert(Object.assign({}, row, { type: row.type === 'award' ? 'auction' : row.type === 'jewel' ? 'jewel' : row.trade_only ? 'trade' : 'public' }));
      ok(r);
      if (email) {
        const c = Object.assign({ event_id: row.id, email }, extra || {});
        let q = await sb.from('submission_contacts').insert(c);
        if (q.error && extra) q = await sb.from('submission_contacts').insert({ event_id: row.id, email: email + (extra.exhibitor_email ? ' (exhibitors: ' + extra.exhibitor_email + ')' : '') });
        if (q.error) console.warn('contact not saved', q.error.message);
      }
    },
    async updateEvent(id, patch) {
      const rows = ok(await sb.from('events').update(patch).eq('id', id).select('id'));
      if (!rows || !rows.length) throw new Error('not allowed');
    },
    async subscribe(email) {
      const { error } = await sb.from('subscribers').insert({ email: email.toLowerCase() });
      if (error && error.code !== '23505') throw error; // 23505 = already subscribed
    },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); },
    async session() { const { data } = await sb.auth.getSession(); return data.session ? { email: data.session.user.email } : null; },
    async isAdmin() { const { data, error } = await sb.rpc('is_admin'); return !error && data === true; },
    async contacts() {
      let r = await sb.from('submission_contacts').select('event_id,email,exhibitor_email,role,created_at');
      if (r.error) r = await sb.from('submission_contacts').select('event_id,email');
      const o = {}; ok(r).forEach((x) => { o[x.event_id] = x; }); return o;
    },
    async subscribers() { return ok(await sb.from('subscribers').select('email,created_at').order('created_at')); },
    track(row) { sb.from('visits').insert(row).then(() => {}, () => {}); },
    async stats(days) { return ok(await sb.rpc('admin_stats', { days })); },
    async live() { return ok(await sb.rpc('admin_live')); },
    async settings() { const { data, error } = await sb.from('site_settings').select('key,value'); if (error) return { moderation: false, ask_role: false }; const o = {}; data.forEach((x) => { o[x.key] = x.value; }); return o; },
    async setSetting(key, value) { ok(await sb.from('site_settings').upsert({ key, value, updated_at: new Date().toISOString() })); },
    async setCode(code) { ok(await sb.auth.updateUser({ password: code })); },
    // --- members ---
    async sendLink(email, redirect) { ok(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirect, shouldCreateUser: true } })); },
    async me() {
      const { data } = await sb.auth.getSession(); const u = data.session && data.session.user; if (!u) return null;
      if (u.email === 'desk@thewatchcalendar.com') return null; // the shared admin desk login is not a member
      const [p, sv, ow, cl] = await Promise.all([
        sb.from('profiles').select('*').eq('id', u.id).maybeSingle(),
        sb.from('saved_events').select('event_id').eq('user_id', u.id),
        sb.from('event_owners').select('event_id').eq('user_id', u.id),
        sb.from('event_claims').select('event_id,status').eq('user_id', u.id),
      ]);
      const claims = {}; (cl.data || []).forEach((c) => { claims[c.event_id] = c.status; });
      return { id: u.id, email: u.email, created_at: u.created_at, profile: p.data || null, saved: (sv.data || []).map((x) => x.event_id), owned: (ow.data || []).map((x) => x.event_id), claims };
    },
    async saveProfile(p) { const { data } = await sb.auth.getUser(); ok(await sb.from('profiles').upsert(Object.assign({ id: data.user.id, updated_at: new Date().toISOString() }, p))); },
    async setSaved(event_id, on) { const { data } = await sb.auth.getUser(); const uid = data.user.id; if (on) { const r = await sb.from('saved_events').insert({ user_id: uid, event_id }); if (r.error && r.error.code !== '23505') throw r.error; } else ok(await sb.from('saved_events').delete().eq('user_id', uid).eq('event_id', event_id)); },
    async claim(event_id, message) { const { data } = await sb.auth.getUser(); ok(await sb.from('event_claims').insert({ user_id: data.user.id, event_id, message: message || null })); },
    async uploadPending(dataUrl) {
      const blob = await (await fetch(dataUrl)).blob(); const path = 'pending/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + '.jpg';
      ok(await sb.storage.from('event-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
      return sb.storage.from('event-photos').getPublicUrl(path).data.publicUrl;
    },
    async changes(event_id) { return ok(await sb.from('event_changes').select('*').eq('event_id', event_id).order('at', { ascending: false }).limit(30)); },
    async uploadPhoto(event_id, dataUrl) {
      const blob = await (await fetch(dataUrl)).blob(); const path = event_id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.jpg';
      ok(await sb.storage.from('event-photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
      return sb.storage.from('event-photos').getPublicUrl(path).data.publicUrl;
    },
    async deleteMe() { ok(await sb.rpc('delete_me')); await sb.auth.signOut(); },
    // --- feedback ---
    async sendFeedback(row) { ok(await sb.from('feedback').insert(row)); },
    async feedback() { return ok(await sb.from('feedback').select('*').order('at', { ascending: false }).limit(500)); },
    async setFeedback(id, patch) { ok(await sb.from('feedback').update(patch).eq('id', id)); },
    async delFeedback(id) { ok(await sb.from('feedback').delete().eq('id', id)); },
    // --- admin: members and organiser requests ---
    async members() { return ok(await sb.rpc('admin_members')); },
    async claims() { return ok(await sb.from('event_claims').select('*').order('created_at', { ascending: false })); },
    async decideClaim(c, yes) {
      if (yes) { const r = await sb.from('event_owners').insert({ user_id: c.user_id, event_id: c.event_id }); if (r.error && r.error.code !== '23505') throw r.error; }
      ok(await sb.from('event_claims').update({ status: yes ? 'approved' : 'rejected', decided_at: new Date().toISOString() }).eq('id', c.id));
    },
    async removeOwner(user_id, event_id) { ok(await sb.from('event_owners').delete().eq('user_id', user_id).eq('event_id', event_id)); },
  };
}

function demoApi() {
  const K = 'hc-demo-v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (x) { return {}; } };
  const save = (s) => { try { localStorage.setItem(K, JSON.stringify(s)); } catch (x) {} };
  const state = () => { const s = load(); s.added = s.added || []; s.patch = s.patch || {}; s.contacts = s.contacts || {}; s.subs = s.subs || []; return s; };
  const today = () => new Date().toISOString().slice(0, 10);
  let signed = (() => { try { return sessionStorage.getItem('hc-demo-admin') === '1'; } catch (x) { return false; } })();
  return {
    async listEvents() {
      const s = state();
      const SEED = (await import('./seed.json')).default;
      return SEED.concat(s.added).map((r) => Object.assign({}, r, s.patch[r.id] || {}))
        .filter((r) => (signed || !r.hidden) && r.end_date >= since()).sort((a, b) => (a.start_date < b.start_date ? -1 : 1));
    },
    async addEvent(row, email, extra) {
      const s = state();
      s.added.push(Object.assign({ verified: false, hidden: !signed && (s.settings || {}).moderation !== false, reviewed: signed, source: signed ? 'team' : 'organiser', submitted_at: new Date().toISOString(), updated_on: today(), gallery: [] }, row));
      if (email) s.contacts[row.id] = Object.assign({ email }, extra || {}); save(s);
    },
    async updateEvent(id, patch) { const me = state().me; if (!signed && !(me && me.owned.includes(id))) throw new Error('not allowed'); const s = state(); s.patch[id] = Object.assign(s.patch[id] || {}, patch, { updated_on: today() }); save(s); },
    async subscribe(email) { const s = state(); if (!s.subs.find((x) => x.email === email)) s.subs.push({ email, created_at: new Date().toISOString() }); save(s); },
    async signIn(email, password) { if (email !== 'demo@thewatchcalendar.test' || password !== 'demo') throw new Error('Invalid login'); signed = true; try { sessionStorage.setItem('hc-demo-admin', '1'); } catch (x) {} },
    async signOut() { signed = false; try { sessionStorage.removeItem('hc-demo-admin'); } catch (x) {} },
    async session() { return signed ? { email: 'demo@thewatchcalendar.test' } : null; },
    async isAdmin() { return signed; },
    async contacts() { return state().contacts; },
    async subscribers() { return state().subs; },
    track() {},
    async live() { const n = Date.now(); return { per_min: Array.from({ length: 60 }, (_, i) => ({ t: new Date(n - (59 - i) * 6e4).toISOString(), v: Math.round(3 + 20 * Math.max(0, Math.sin(i / 9)) + (i > 50 ? 15 : 0)), p: 0 })), live5: 43, hour_vis: 180, today_vis: 210, today_views: 512, users: 12, new_users_24h: 9, mails_24h: 14, mails_1h: 6, feedback_24h: 0 }; },
    async stats() { const z = []; return { views: 0, visitors: 0, event_views: 0, outs: 0, ics: 0, saves: 0, by_day: z, events: z, pages: z, refs: z, devices: z, langs: z, zones: z, roles: z, searches: z }; },
    async settings() { return state().settings || {}; },
    async setSetting(key, value) { const s = state(); s.settings = Object.assign(s.settings || {}, { [key]: value }); save(s); },
    async setCode() {},
    async sendLink(email) { const s = state(); s.me = s.me || { id: 'demo-member', email, created_at: new Date().toISOString(), profile: null, saved: [], owned: [], claims: {} }; save(s); },
    async me() { if (signed) return null; return state().me || null; },
    async saveProfile(p) { const s = state(); s.me.profile = Object.assign({ created_at: new Date().toISOString() }, s.me.profile || {}, p); save(s); },
    async setSaved(id, on) { const s = state(); s.me.saved = s.me.saved.filter((x) => x !== id).concat(on ? [id] : []); save(s); },
    async claim(id) { const s = state(); s.me.claims[id] = 'pending'; s.claims = (s.claims || []).concat({ id: Date.now(), user_id: 'demo-member', event_id: id, status: 'pending', created_at: new Date().toISOString() }); save(s); },
    async uploadPhoto(id, dataUrl) { return dataUrl; },
    async uploadPending(dataUrl) { return dataUrl; },
    async changes() { return []; },
    async deleteMe() { const s = state(); delete s.me; save(s); },
    async sendFeedback(row) { const s = state(); s.fb = (s.fb || []).concat(Object.assign({ id: Date.now(), at: new Date().toISOString(), status: 'new' }, row)); save(s); },
    async feedback() { return (state().fb || []).slice().reverse(); },
    async setFeedback(id, patch) { const s = state(); s.fb = (s.fb || []).map((f) => (f.id === id ? Object.assign(f, patch) : f)); save(s); },
    async delFeedback(id) { const s = state(); s.fb = (s.fb || []).filter((f) => f.id !== id); save(s); },
    async members() { const m = state().me; return m ? [{ id: m.id, email: m.email, first_name: m.profile && m.profile.first_name, last_name: m.profile && m.profile.last_name, role: m.profile && m.profile.role, country: m.profile && m.profile.country, interests: (m.profile && m.profile.interests) || [], newsletter: !!(m.profile && m.profile.newsletter), created_at: m.created_at, last_sign_in_at: m.created_at, saves: m.saved.length, owns: m.owned.length }] : []; },
    async claims() { return state().claims || []; },
    async decideClaim(c, yes) { const s = state(); s.claims = (s.claims || []).map((x) => (x.id === c.id ? Object.assign(x, { status: yes ? 'approved' : 'rejected' }) : x)); if (s.me) { s.me.claims[c.event_id] = yes ? 'approved' : 'rejected'; if (yes) s.me.owned = s.me.owned.concat(c.event_id); } save(s); },
    async removeOwner() {},
  };
}

export const api = DEMO ? demoApi() : supabaseApi();
