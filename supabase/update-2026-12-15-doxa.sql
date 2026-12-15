-- Doxa's 2027 events plan (sent by Boris Ankli, Doxa, to 289 Consulting on 11 Dec 2026).
-- 1. Doxa listed as an exhibitor on the public fairs named in the plan.
update public.events set brands = array_append(brands, 'Doxa'), brands_year = coalesce(brands_year, '2027')
where id in ('time-is-precious-lyon-2027-02','india-watch-weekend-2027-2027-02','inhorgenta-munich-2027-2027-02',
  'windup-watch-fair-dallas-2027-03','windup-watch-fair-san-francisco-2027-04','windup-watch-fair-chicago-2027-07','windup-watch-fair-new-york-2027-10',
  'milano-watch-week-2027-10','siar-mexico-2027-10','vancouver-timepiece-show-2027-04','montreal-timepiece-show-2027-05','toronto-timepiece-show-2027-09')
  and not exists (select 1 from unnest(brands) b where b ilike 'doxa');
-- 2. Events in the plan that were missing; 2027 dates not announced yet (dates_tbc).
insert into public.events (id, name, start_date, end_date, venue, city, country_code, country, type, type_label, dates_tbc, trade_only, free_entry, website, organiser, description, lat, lon, address, domain, brands, brands_year, source, reviewed, verified, hidden)
values
('nashville-watch-week-2027-06', 'Nashville Watch Week 2027', '2027-06-10', '2027-06-19', 'King Jewelers, Green Hills', 'Nashville', 'US', 'United States', 'fairs', 'Fair or show', true, false, true,
 'https://www.nashvillewatchfair.com/', 'King Jewelers', 'The annual Nashville watch fair hosted by King Jewelers since 2009, with brand representatives and the year''s novelties. Usually held in June; 2027 dates not yet announced. Free with RSVP.',
 36.1046, -86.8170, '4121 Hillsboro Pike, Nashville, TN 37215', 'watches', array['Doxa'], '2027', 'team', true, false, false),
('central-time-show-king-jewelers-2027-09', 'Central Time Show by King Jewelers 2027', '2027-09-10', '2027-09-12', 'King Jewelers, Green Hills', 'Nashville', 'US', 'United States', 'fairs', 'Fair or show', true, false, true,
 'https://kingjewelers.com/', 'King Jewelers', 'A watch event at Central Time Zone, the new watch destination of King Jewelers in Nashville. Planned for September; dates and details coming soon.',
 36.1046, -86.8170, '4121 Hillsboro Pike, Nashville, TN 37215', 'watches', array['Doxa'], '2027', 'team', true, false, false),
('watchtoberfest-windsor-jewelers-2027-10', 'Watchtoberfest 2027', '2027-10-09', '2027-10-09', 'Windsor Jewelers, Phillips Place', 'Charlotte', 'US', 'United States', 'fairs', 'Fair or show', true, false, true,
 'https://www.windsor-jewelers.com/events/watchtoberfest', 'Windsor Jewelers', 'Windsor Jewelers'' annual timepiece and jewellery evening in Charlotte, held each October. 2027 date not yet announced.',
 35.1545, -80.8250, '6809-D Phillips Place Ct, Charlotte, NC 28210', 'watches', array['Doxa'], '2027', 'team', true, false, false)
on conflict (id) do nothing;
