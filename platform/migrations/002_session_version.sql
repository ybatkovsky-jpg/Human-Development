-- Server-side session revocation. Every issued JWT carries the session_version
-- it was signed with; logout increments the stored value, invalidating all
-- previously issued tokens for the user even if a client cannot clear its
-- local storage or Telegram CloudStorage.
ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0;
