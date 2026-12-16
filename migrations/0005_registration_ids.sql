ALTER TABLE registrations ADD COLUMN registration_id TEXT;

WITH ordered AS (
  SELECT reference, graduation_year,
         upper(substr(ltrim(name, ' .''-'), 1, 1)) AS initial,
         row_number() OVER (ORDER BY submitted_at, reference) AS sequence
  FROM registrations
)
UPDATE registrations
SET registration_id = (
  SELECT printf('NRAA-%d-%s-%d', graduation_year, initial, sequence)
  FROM ordered
  WHERE ordered.reference = registrations.reference
);

CREATE UNIQUE INDEX registrations_registration_id ON registrations (registration_id);

CREATE TABLE registration_sequence (
  singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
  last_number INTEGER NOT NULL
) STRICT;

INSERT INTO registration_sequence (singleton, last_number)
SELECT 1, COUNT(*) FROM registrations;

CREATE TRIGGER assign_registration_id
AFTER INSERT ON registrations
BEGIN
  UPDATE registration_sequence SET last_number = last_number + 1 WHERE singleton = 1;
  UPDATE registrations
  SET registration_id = printf(
    'NRAA-%d-%s-%d',
    NEW.graduation_year,
    upper(substr(ltrim(NEW.name, ' .''-'), 1, 1)),
    (SELECT last_number FROM registration_sequence WHERE singleton = 1)
  )
  WHERE reference = NEW.reference;
END;
