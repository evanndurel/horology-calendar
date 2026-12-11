-- 11 Dec 2026, evening: addresses for 21 more upcoming events, one date fix, Makuhari coordinates,
-- and two missing Geneva events (GemGenève 2027, Geneva Watch Days 2027 with dates to be confirmed).

-- Date fix: the NAWCC event page lists the 2027 Southern Ohio Regional on 8–10 April 2027 (we had 15–17).
update events set start_date = '2027-04-08', end_date = '2027-04-10', updated_on = current_date
  where id = 'nawcc-southern-ohio-regional-2027-2027-04';

-- IJT is at Makuhari Messe (Chiba), not central Tokyo.
update events set lat = 35.6485, lon = 140.0346, updated_on = current_date where id = 'ijt-international-jewellery-tokyo-2027-2027-01';

update events as e set address = v.addr, updated_on = current_date
from (values
  ('iwjg-miami-2027-01', '5101 Blue Lagoon Drive, Miami, FL 33126'),
  ('the-london-watch-fair-2027-01', 'Bath Road, Hounslow TW6 2AQ'),
  ('the-escapement-2027-2027-02', '3780 S Las Vegas Blvd, Las Vegas, NV 89158'),
  ('intersect-new-york-2027-2027-02', '641 W 42nd St, New York, NY 10036'),
  ('district-time-2027-2027-03', '1099 14th St NW, Washington, DC 20005'),
  ('istanbul-jewelry-show-2027-03', 'Yeşilköy, 34149 Bakırköy, Istanbul'),
  ('time-to-watches-2027-2027-04', 'Parc Sarasin, 1218 Le Grand-Saconnex (next to Palexpo)'),
  ('chronopolis-2027-04', 'Place de l''Île 1, 1204 Genève'),
  ('antikuhrenb-rse-eisenbach-2027-04', 'Bei der Kirche 6, 79871 Eisenbach (Hochschwarzwald)'),
  ('nawcc-southern-ohio-regional-2027-2027-04', '123 Gano Road, Wilmington, OH 45177'),
  ('iwjg-new-york-2027-04', 'One Idlewild Drive, JFK Airport, Queens, NY 11430'),
  ('djwe-2027-04', 'West Bay, Doha'),
  ('the-glasgow-watch-show-2027-2027-05', 'Letherby Drive, Glasgow G42 9BA'),
  ('ijk-international-jewellery-kobe-2027-2027-05', '6-11-1 Minatojima-nakamachi, Chuo-ku, Kobe 650-0046'),
  ('las-vegas-antique-jewelry-watch-show-2027-2027-06', '3121 S Las Vegas Blvd, Las Vegas, NV 89109'),
  ('timefest-vol-4-2027-06', 'Cours Jules Ladoumègue, 33300 Bordeaux'),
  ('nawcc-national-convention-2027-2027-06', '430 W Vine Street, Lexington, KY 40507'),
  ('the-southampton-watch-show-2027-2027-07', 'Britannia Road, Southampton SO14 5FP'),
  ('antik-uhrenb-rse-furtwangen-2027-2027-08', 'Colnestraße 6, 78120 Furtwangen im Schwarzwald'),
  ('munich-watch-fair-2027-09', 'Anna-Wimschneider-Straße 1-3, 85716 Unterschleißheim'),
  ('bangkok-watch-week-2027-09', '991 Rama I Road, Pathum Wan, Bangkok 10330')
) as v(id, addr)
where e.id = v.id and e.address is null;

insert into events (id, name, start_date, end_date, venue, city, country_code, country, type, type_label, exhibitors,
  dates_tbc, trade_only, free_entry, website, organiser, description, image_url, image_credit, image_alt,
  lat, lon, verified, hidden, reviewed, source, domain, address)
values
 ('gemgeneve-2027-05', 'GemGenève 2027', '2027-05-11', '2027-05-14', 'Palexpo, Hall 2', 'Geneva', 'CH', 'Switzerland',
  'jewel', 'Jewellery & watches', '≈ 240 exhibitors (2026 edition)',
  false, false, false, 'https://gemgeneve.com', 'GemExpo SA',
  'The Geneva gem and jewellery show: dealers in precious stones, antique and contemporary jewellery, young designers and a programme of talks. Open to professionals and the public.',
  '/events/geneva-palexpo-panoramio-jpg.jpg', 'Tomokazu Kitjaima · CC BY-SA 3.0 · Wikimedia Commons', 'Palexpo Geneva',
  46.2044, 6.1432, false, false, true, 'team', 'jewellery', 'Route François-Peyrot 30, 1218 Le Grand-Saconnex'),
 ('geneva-watch-days-2027-09', 'Geneva Watch Days 2027', '2027-09-01', '2027-09-05', 'Venues across Geneva (to be announced)', 'Geneva', 'CH', 'Switzerland',
  'fairs', 'Fair or show', '68 brands (2026 edition)',
  true, false, false, 'https://www.gva-watch-days.com/', 'Geneva Watch Days',
  'The decentralised watch week founded in 2020: brands present their novelties in hotels and boutiques across the city, with a public pavilion and exhibition by the lake. The 2027 dates are not announced yet; the event usually runs in late August or early September.',
  '/events/geneva-lac-leman-jpg.jpg', 'Markus Bernet · CC BY-SA 2.5 · Wikimedia Commons', 'The Jet d''Eau on Lake Geneva',
  46.2044, 6.1432, false, false, true, 'team', 'watches', null)
on conflict (id) do nothing;

