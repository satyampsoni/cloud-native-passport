-- Optional sample data for a development project. Do not run against production.
with a as (
  insert into public.attendees (given_name, surname, email, email_normalized, organisation)
  values
    ('Satyam', 'Soni', 'satyam@example.com', 'satyam@example.com', 'CNCG New Delhi'),
    ('Rudraksh', 'Karpe', 'rudraksh@example.com', 'rudraksh@example.com', null),
    ('Arjav', '', 'arjav@example.com', 'arjav@example.com', 'IIT Delhi')
  returning id
)
insert into public.passports (attendee_id) select id from a;
