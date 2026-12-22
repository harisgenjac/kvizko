-- Profili. ON CONFLICT DO NOTHING: ako već postoje, ne radi ništa.
INSERT INTO users (name) VALUES ('Haris'), ('Tester')
ON CONFLICT (name) DO NOTHING;
