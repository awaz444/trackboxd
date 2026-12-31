# Trackboxd social feed and profiles

**Status** — Product decisions recorded after four interview rounds. Awaiting go-ahead for implementation. This document is the handoff. No merge or deployment.

## The experience

A listener finds a review of a song, opens the discussion, replies, then returns to exactly where they were reading. They can visit the writer's profile to see their favourite music, writing and journals. Later, they can review the same song themselves and change their mind without rewriting their listening history.

The unit of conversation is one written review or one timestamped annotation. Give it one address, one author and one conversation. Home, profiles, music pages and journals show different views of that same record. A repost points back to it. A rating alone belongs in the diary and ratings history. This keeps quick logging useful without filling Home with silent ratings.

Unmarked product behaviour below is agreed. Sections marked **Proposed** resolve details for review. Technical guidance may change after schema inspection.

## 1. Read and discover

- Keep the logged-out landing page at `/`, its marketing content and public browsing. Render its public examples with the shared post presentation. Preserve existing review and annotation URLs, metadata and share links. Require sign-in to interact.
- Signed-in Home at `/home` opens **Latest** on first visit. Remember **Latest** or **Friends** per account. Both scroll newest first. Preserve each tab's position across switches, opening a post and navigating back. Offer a quiet new-posts button above the feed. Insert new items only on request or refresh. Never shift the page mid-read.
- **Latest** includes public written track and album reviews, timestamped annotations and eligible reposts. Exclude whitespace-only reviews, bare ratings, standalone replies, likes and follow events. No popularity ranking. Editing an existing post or receiving a reply does not bump it.
- **Friends** uses the same content types from accepted follows only. An eligible repost can introduce another author's public post. No global filler, pending follows or likes. For an empty network offer Find people and Latest. For a quiet network say there are no posts yet. Remove Activity from both navigation systems and redirect old Activity links to Friends. No timeline line between posts.
- **Explore** owns search, new releases, popular music, popular writing, recommendations and people discovery. Preserve access to tracks, albums and playlists. On desktop keep a narrow discovery sidebar beside a centered reading column, using existing popular music and suggested people data. On phones discovery lives in Explore. A sidebar failure cannot break Home.
- Keep loading, empty, failed and exhausted states distinct. Use existing skeleton conventions. A failed next page keeps prior rows and offers Retry. Make pagination keyboard accessible.

**Proposed feed details.** Use the most recent eligible appearance per original post within a stable feed snapshot. Attribute a repost by name above the original. A later repost may resurface it on refresh. An undo removes that user's event only. No self-reposts. Order by event time with a stable unique tie-breaker. Use cursors and a snapshot boundary so inserting new events cannot skip or repeat rows. Recheck visibility on every read, including cached navigation. Fetch new-item indicators on focus and bounded refreshes while visible. Measure cost before selecting a polling interval.

## 2. Read one post anywhere

Use the same editorial layout on Home, profiles, Explore, music detail pages, journals, landing examples and individual posts. Inventory compact, editable, share and embedded variants. Keep context-specific controls and avoid repeating music metadata already supplied by the surrounding page.

1. Avatar, author, relative time with an accessible full date and overflow actions.
2. Small square artwork beside title, artist and relevant album. The music links to the song or album. Personal ratings have exactly five star positions with half fills and an accessible score out of five. No extra review star or numeric suffix. Community averages use one star plus a number. Annotations use a timestamp such as 2:34.
3. Full-width writing. Collapse long feed entries after about six lines with inline Read more. Show the full text on the post page.
4. Consistent like, comment, repost and share actions, counts and selected states. A repost has no separate conversation or like total. Repost again to undo. Restore state and explain failures. Preserve the user's draft when sending fails.
5. Show one or two reply previews when available and allow a quick reply. Open the existing post URL for the full conversation. Author, music, timestamp and action taps must work independently of opening the post.

Use the existing cream and olive palette, refined typography, open spacing, quiet separators and consistent icon weights. Reserve vertical connectors for replies. Give touch targets at least 44px, visible keyboard focus, readable contrast and text alternatives. Test long titles, missing images, large text and keyboard navigation.

## 3. Navigate and log

On phones use a fixed cream bar with a fine top rule, safe-area padding and four equally weighted small icons with labels. **Home · Explore · Log · Profile**. Indicate the active destination subtly. No floating plus, blur, shadow or active pill. Keep notifications reachable in the header. Avoid duplicate mobile actions. Ensure the keyboard and bar never hide the composer or last row.

Log opens a music-first sheet with search, recently viewed music and a Start a journal shortcut. Select music before choosing rate, review or, for tracks, annotate a moment. Preserve existing logging and editing capabilities, half-star input, privacy and first-use guidance. Keep the desktop header aligned with the same destinations.

## 4. Profile and diary

- Keep identity, bio, follow controls, counts and privacy gates. Present one **Favourites** area. Tracks opens first with up to four ordered square covers, then optional Artists with circular images and Albums with square covers. Each category has its own four slots. Hide empty categories from visitors. Owners can discover, select, remove, replace and reorder entries. Preserve existing favourite tracks.
- Remove arbitrary profile prompts from display and editing. Retire their public read and write paths without deleting stored answers. Keep unrelated onboarding and signup prompts.
- **Posts** merges authored written reviews, annotations and attributed reposts newest first. **Replies** lists the person's visible comments with context and links to the exact discussion. **Journals** retains browsing, creation and editing. **Likes** preserves the existing likes collection. Provide a separate complete ratings history link including rating-only entries. Keep existing catalogue links, search and owner management accessible.
- Group multiple written reviews from one journal in a compact expandable feed entry with the journal title, cover, count, track names and personal ratings. Each opens its own post with independent actions. A journal group has no separate interactions. Never expose private journal contents. Preserve the distinction between a journal's own reviews and references to pre-existing reviews.
- A repeat review is a new dated post with its own conversation. On music pages distinguish a person's review history from public replies. Stop displaying a shared rating over all entries. Remove the five-review cap in the database, API and UI. Apply spam controls instead.

**Proposed grouping rule.** Group consecutive visible original reviews by the same author in the same journal within a listening session, using a 60-minute gap as the boundary. Continue across page boundaries, anchor at the newest member and keep intervening unrelated posts in order. Show a single review normally. Reposts point to individual reviews. This preserves chronology at the cost of occasionally splitting a long session.

### Ratings over time

Follow [Letterboxd's historical rating behaviour](https://support.letterboxd.com/hc/en-us/articles/15178802067855-When-I-rate-a-film-do-all-my-ratings-for-it-change). A January three-star review stays at three when June gets five. Explicitly changing January to four later makes four the person's current rating while June still shows five. A text-only edit must leave the current rating unchanged. Preserve half-star steps from 0.5 through 5.

Count one current eligible rating per person per item in the public average and distribution. Keep Trackboxd's averaging method. Letterboxd's [proprietary weighting](https://support.letterboxd.com/hc/en-us/articles/15269023950223-How-is-the-average-rating-calculated-for-a-film) is outside scope.

**Proposed privacy rule.** Keep the owner's latest rating separately from the most recently cast publicly eligible rating. Private updates never influence the public score. On removal or visibility changes recompute from remaining eligible entries, excluding the person if none remain. Compare rating action times, independent of post dates and text edits. Never invent historical values that old shared-rating triggers overwrote.

## 5. Conversations and safety

- Plain-text comments support likes, direct replies, deletion and unlimited author edits with an edited indicator. No comment reposts. Allow unlimited logical depth, cap visual indentation at two or three levels, and show the parent name on deeper replies. Use thin left connectors and accessible branch collapse controls. A comment link opens its ancestors and brings the target into view.
- Deleting a leaf removes it. Deleting a parent leaves a neutral deleted placeholder and preserves descendants. Deleting a post removes the whole conversation and its reposts from public view. Warn before deleting a journal, identifying affected native posts and conversations. Preserve unrelated source reviews.
- Public posts from public accounts may enter Latest and be reposted. A private account's follower-visible posts are restricted to the owner and accepted followers, including in Friends. Explicitly private reviews are owner-only. Comments inherit the original audience. Enforce the same access rules for previews, counts, profiles, direct links, notifications, reposts, search and cached pages. Immediately restrict visibility when access changes.
- Add reporting for accounts, posts and comments, account blocking, author deletion, post-author hiding of unwanted comments, server-side spam controls and a private administrator moderation queue. Ensure ordinary members cannot read reports or perform admin actions.
- Extend in-app notifications. Group post likes, comment likes and reposts by target and event type. Notify the post author of top-level comments and the immediate parent author of replies. Keep follows. Suppress self-notifications, duplicates, undo alerts and unrelated deeper conversation alerts. Allow thread muting. Link to the specific post, comment or profile. Recheck permissions before disclosing any details.

**Proposed discussion defaults.** Order sibling comments oldest first, preview up to two recent visible top-level comments, and load branches incrementally. A private-account member may comment on a public post with an explicit public-audience notice before sending. For follower-only posts disable reposting entirely. Blocking removes follow relationships and requests in both directions, suppresses signed-in discovery, interactions and alerts between the accounts, and leaves no automatic refollow on unblock. Public pages remain accessible signed out. Preserve visible descendants beneath hidden comments with a neutral placeholder. Let administrators review, dismiss or remove reported material and record the outcome. Determine admin identities from trusted server configuration. Tune submission limits against real logging patterns and permit legitimate journal sessions.

## 6. Implementation handoff

Inspected remote main at `1868c8c`. Application lives in `trackboxd-new/`. The original checkout was 23 commits behind with local edits to `src/components/activity/GlobalActivityGrid.tsx` and unrelated untracked files. Preserve them. After approval start from refreshed upstream in an isolated worktree or equivalent safe branch. Reconcile the local visual changes explicitly. The repository uses PRs. Open a draft PR after verification. Do not merge, deploy or apply migrations to production.

### Starting points and technical plan

- Read `src/app/home/page.tsx`, `src/lib/global-activity.ts`, `src/app/api/activity/route.ts`, `src/components/BottomTabBar.tsx`, `src/components/RatingStars.tsx`, the song and profile card families, `ReviewThreads.tsx`, the journal routes and the two existing post detail routes. The limited landing query and offset-based activity merge with global fallback cannot provide stable Friends pagination.
- Before schema work inspect actual database definitions in an authorized development environment. Commit `cfeaed5` describes rating triggers and references SQL absent from the inspected tree. Inspect notification functions, existing likes, journal ownership, cascades, permission grants and privacy policies. The checked-in November RLS migration alone does not establish live behaviour.
- Keep original review and annotation IDs, URLs and likes. Project both to one typed view with a discriminator, author, music, body, rating or timestamp, capabilities, counts and viewer state. Reuse a single renderer with explicit compact and full variants. Avoid creating a second editable copy of the writing.
- Use additive, versioned Supabase migrations and tested rollback scripts. Introduce explicit rating action ordering. Backfill known values deterministically, compare before/after totals and document unrecoverable history. Coordinate removal of shared-rating triggers and review caps with compatible readers and writers. A rollback must preserve newly distinct ratings.
- Give comments and reposts exactly one valid original target via constrained references. Enforce same-post parents, immutable parentage and unique likes, reposts, blocks and mutes per actor and target. Index chronological reads and parent lookups. Use atomic writes and idempotent retries. Avoid per-row requests and unbounded recursive reads.
- Derive identity from the session. Enforce authorization at the server and database boundaries, including direct Supabase access and any privileged paths. Validate text, parent visibility, report targets and rate limits. Revoke unintended anonymous writes. Never put viewer-specific data in shared caches. Audit detail pages, cached landing examples, metadata and invalidation on privacy changes. Avoid serving stale private text.
- Keep old routes working during staged rollout. Test migrations on disposable data first. Record preflight checks, recovery steps and any unverified dependencies in the draft PR.

### Delivery and proof

For each stage leave a working app, run relevant automated checks and exercise the actual changed flow in a browser. From the app directory run the available lint, TypeScript and production build checks. Add focused regression tests and database fixtures where needed. Record commands, results, screenshots and failures. A code read alone does not verify behaviour.

| Stage | Deliverable and acceptance checks |
| --- | --- |
| 1 | Render shared posts early on real phone and desktop layouts. Compare the same review and annotation across surfaces, including half stars, long writing, missing covers, signed-out state and failed interactions. |
| 2 | Test rating migrations and rollback. Exercise January/June edits, text-only saves, private ratings, deleted ratings, a sixth review, diary-only ratings and aggregate counts. |
| 3 | Exercise nested conversations, deep links, collapse, edits, deletion, hidden branches, reports, blocking, spam rejection, failed sends and denied admin access. |
| 4 | Verify repost, double tap, undo, duplicate attribution, grouped alerts, mute, unread counts and revoked access through old notification links. |
| 5 | Test both feeds, empty networks, pending follows, tied timestamps, grouped journal page boundaries, refresh while reading, offline retry, returning to position and Activity redirects. |
| 6 | Move discovery to Explore. Test search, Log, annotation selection, journal creation, keyboard and safe areas on narrow phones and desktop. |
| 7 | Test favourite ordering and optional tabs, retained prompt data, all four profile tabs, rating history, old links, journal privacy and deletion warnings. |
| 8 | Run end-to-end regression with signed-out, author, stranger, accepted, pending, blocked and administrator sessions. Check direct API and database permissions, cache invalidation, mobile and desktop accessibility, query volume and build results. Open draft PR only. |

## Scope limits and evidence

Exclude free-standing text posts, quote reposts, messages, hashtags, trending topics, ranked Home, attachments, rich comment formatting, push notifications, gamification and a marketing redesign. Preserve journals and listening history.

Repository history and source confirm the existing split presentations, limited activity queries, shared ratings design, native journal review lifecycle and recent privacy work. Live schema, traffic, moderation staffing, performance, accessibility and visual quality remain unverified. No production data access is assumed.
