# Social feed database handoff

The app needs the 20261127120000 RLS migration followed by the eight 20261230 migrations in filename order and a server-only Supabase service role key. Set TRACKBOXD_MODERATOR_IDS to a comma-separated list of trusted user IDs for /moderation. With no IDs configured the queue denies access. No client-supplied actor, username or administrator flag grants access.

## Privacy and login

Migration 008 requires the November policies. It restricts journal links even when legacy permissive policies are present. Browser roles can read named profile columns only. Use the signed-in Supabase identity for the member’s email. Username login resolves the address on the server and returns session cookies only after password verification.

Coordinate the client rollout with these permissions. Older clients that query email or select every column on users will fail. Keep the restrictions during rollback and retain a compatible login handler. Verify branch-specific Preview variables against staging before sending test traffic.

## Preflight

Use a disposable copy of the target schema first. The repository does not contain a full database baseline. Inspect the current review triggers, journal foreign keys, grants, RLS policies and notification functions. In particular, verify reviews_refresh_stats_trg calls recompute_item_stats(text), the older enforcement and synchronization triggers match the names in the rating migration, and deleting a journal's native review is compatible with journal_items.review_id. The visibility migration adds restrictive policies that depend on the previous owner and follower policies. Verify both journal tables are readable through the intended roles and old unlisted journal links now require owner access.

Verify authenticated insert with RETURNING for reviews and journal entries. Check that the catalogue service key stays server-side. Migration 007 recalculates public annotation counts and excludes private accounts. Inspect any older annotation count triggers for overlap.

Record row counts, per-item averages and review counts before migration. Compare afterwards, especially for private profiles and multiple reviews by one author. Previous synchronized scores cannot be reconstructed. The backfill uses creation times. Existing favourite tracks are copied in their previous display order. Legacy prompt answers are retained and client grants are revoked.

Check query plans on representative feed and notification volumes. A page has 20 events and a thread request has 50 comments. A single RPC can still scan many underlying rows. Test authenticated, anonymous and service roles independently. Check stale caches, old profile links, undo and removal of a follow on a private account. No production timing has been measured.

## Local regression suite

Use a disposable local PostgreSQL cluster. The script provisions mock roles if missing and refuses a non-test database. From trackboxd-new run

    createdb trackboxd_test_social
    psql -X -d trackboxd_test_social -f supabase/tests/run.psql

The fixture supplies minimal tables, a simulated identity and a stats trigger. It is not a Supabase schema dump. It exercises the forward migrations, compatible rating rollback and reapply, private reads, replies, blocked access, reports, repeated reposts, notification receipts, pagination, journal privacy and deletion. The final step isolates the RPCs.

## Recovery

Revert the app and use the social rollback script to deny access to the four service RPCs. This is a reversible access shutdown. It intentionally keeps data, restrictive policies and journal triggers. Reconcile legacy prompt and favourite editors before allowing writes from old clients. Use the rating compatibility rollback only if the pre-existing reviews_enforce_thread function is present. It restores the old insertion limit while preserving previously distinct scores. It does not restore the destructive rating sync trigger. For a full schema rollback restore the verified backup into an isolated database and reconcile any subsequent user writes before switching.
