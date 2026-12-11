CREATE TABLE notice_content (
  notice_id TEXT PRIMARY KEY REFERENCES notices(id) ON DELETE CASCADE,
  markup TEXT,
  poll TEXT
) STRICT;

CREATE TABLE notice_votes (
  notice_id TEXT NOT NULL REFERENCES notice_content(notice_id) ON DELETE CASCADE,
  member_id TEXT NOT NULL,
  choices TEXT NOT NULL,
  PRIMARY KEY (notice_id, member_id),
  FOREIGN KEY (notice_id, member_id) REFERENCES inbox(notice_id, member_id) ON DELETE CASCADE
) STRICT;

CREATE INDEX notices_author ON notices(author_id);
