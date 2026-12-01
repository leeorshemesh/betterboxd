-- Expand lists: 4 media-type defaults + many custom lists per user.
ALTER TABLE lists ADD COLUMN is_default INTEGER NOT NULL DEFAULT 0;

UPDATE lists SET kind = 'movie', name = 'Movies', is_default = 1 WHERE kind = 'to-watch';
UPDATE lists SET kind = 'book', name = 'Books', is_default = 1 WHERE kind = 'to-read';
UPDATE lists SET kind = 'music', name = 'Music', is_default = 1 WHERE kind = 'to-listen';
UPDATE lists SET is_default = 1 WHERE kind IN ('movie', 'show', 'book', 'music');
UPDATE lists SET is_default = 0 WHERE kind = 'custom';

-- Ensure every user with a Movies default also has a Shows default.
INSERT INTO lists (id, user_id, name, kind, is_default)
SELECT lower(hex(randomblob(16))), movie_list.user_id, 'Shows', 'show', 1
FROM lists AS movie_list
WHERE movie_list.kind = 'movie'
  AND movie_list.is_default = 1
  AND NOT EXISTS (
    SELECT 1 FROM lists AS show_list
    WHERE show_list.user_id = movie_list.user_id
      AND show_list.kind = 'show'
      AND show_list.is_default = 1
  );

-- Move show-typed items off Movies onto Shows.
INSERT OR IGNORE INTO list_items (list_id, media_id, added_at)
SELECT show_list.id, li.media_id, li.added_at
FROM list_items AS li
JOIN lists AS movie_list ON movie_list.id = li.list_id AND movie_list.kind = 'movie'
JOIN lists AS show_list
  ON show_list.user_id = movie_list.user_id
 AND show_list.kind = 'show'
 AND show_list.is_default = 1
WHERE li.media_id LIKE 'tmdb-show-%'
   OR li.media_id LIKE 'mock-show-%'
   OR li.media_id LIKE 'show-%';

DELETE FROM list_items
WHERE (media_id LIKE 'tmdb-show-%' OR media_id LIKE 'mock-show-%' OR media_id LIKE 'show-%')
  AND list_id IN (SELECT id FROM lists WHERE kind = 'movie');

-- Drop UNIQUE (user_id, kind) so multiple custom lists are allowed.
CREATE TABLE lists_new (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0
);

INSERT INTO lists_new (id, user_id, name, kind, is_default)
SELECT id, user_id, name, kind, is_default FROM lists;

DROP TABLE lists;
ALTER TABLE lists_new RENAME TO lists;

CREATE UNIQUE INDEX idx_lists_default_kind ON lists (user_id, kind) WHERE is_default = 1;
CREATE INDEX idx_lists_user ON lists (user_id);
