ALTER TABLE notice_content ADD COLUMN kind TEXT NOT NULL DEFAULT 'message'
  CHECK (kind IN ('message','access_request'));
