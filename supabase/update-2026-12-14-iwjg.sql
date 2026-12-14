-- 14 Dec 2026: IWJG 2027 calendar as published on iwjg.com/calendar.shtml.
-- January Miami show is at the Hyatt Regency Miami; September Las Vegas confirmed;
-- four shows added: Las Vegas (Feb), Miami (Mar, Jun, Nov). See the SQL run in the session for the inserts.
update events set venue = 'Hyatt Regency Miami', address = '400 SE Second Ave, Miami, FL 33131' where id = 'iwjg-miami-2027-01';
update events set dates_tbc = false where id = 'iwjg-las-vegas-2027-09';
