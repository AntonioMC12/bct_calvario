CREATE TABLE event_itineraries (
  event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  content TEXT NOT NULL
);
