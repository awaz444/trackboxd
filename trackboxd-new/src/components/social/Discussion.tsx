"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Heart,
  Repeat2,
  MessageCircle,
  MoreHorizontal,
} from "lucide-react";
import { Post, PostData, address, DateStamp } from "./Post";
import { social } from "./client";
import { useAuth } from "@/contexts/AuthContext";

type Reply = {
  id: string;
  parent: string | null;
  author: string;
  name: string;
  body: string | null;
  created_at: string;
  edited?: string;
  liked: boolean;
  likes: number;
};
export type Entry = PostData & {
  key: string;
  public: boolean;
  comments: number;
  reposts: number;
  liked: boolean;
  reposted: boolean;
  preview: Reply[];
  by?: string;
  at: string;
  token: string;
  reply?: Reply;
  journal?: { id: string; title: string; cover: string };
};
type Thread = {
  comments: Reply[];
  owner: string;
  muted: boolean;
  privateAccount: boolean;
};
type Action = (
  op: string,
  params?: Record<string, unknown>,
) => Promise<boolean>;
function ReplyPreview({
  post,
  expanded,
  loading,
  toggle,
}: {
  post: Entry;
  expanded: boolean;
  loading: boolean;
  toggle: () => void;
}) {
  if (!post.comments && !expanded) return null;
  const remaining = post.comments - post.preview.length;
  const row =
    "group relative flex min-h-11 items-center gap-1.5 pl-6 text-[#6B6547] hover:text-[#514b31]";
  const connector = (
    <span
      aria-hidden
      className="absolute inset-y-0 left-0 w-4 text-[#514b31] opacity-25"
    >
      <span className="block h-1/2 rounded-bl-lg border-b border-l border-current" />
      <span className="absolute inset-y-0 left-0 border-l border-current group-last:hidden" />
    </span>
  );

  return (
    <div className="ml-[21px] text-sm">
      {!expanded &&
        post.preview.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-expanded={false}
            aria-label={`Expand thread for ${r.name}: ${r.body}`}
            disabled={loading}
            onClick={toggle}
            className={row + " w-full text-left"}
          >
            {connector}
            <strong className="max-w-[40%] truncate text-[#514b31]">
              {r.name}
            </strong>
            <span className="min-w-0 flex-1 truncate">{r.body}</span>
            <ChevronDown
              aria-hidden
              size={15}
              className="mr-3 shrink-0 opacity-60 group-hover:opacity-100"
            />
          </button>
        ))}
      {(expanded || remaining > 0 || loading) && (
        <button
          type="button"
          aria-expanded={expanded}
          disabled={loading}
          className={row + " font-semibold hover:underline"}
          onClick={toggle}
        >
          {connector}
          {loading
            ? "Loading replies…"
            : expanded
              ? "Show fewer replies"
              : remaining === 1
                ? "1 more reply"
                : `${remaining} more replies`}
          <ChevronDown
            aria-hidden
            size={15}
            className={expanded ? "rotate-180" : ""}
          />
        </button>
      )}
    </div>
  );
}

export function AccountMenu({ id }: { id: string }) {
  const { user } = useAuth();
  const [note, setNote] = useState("");
  if (!user || user.id === id) return null;
  async function run(block: boolean) {
    const text = block ? null : prompt("Why are you reporting this account?");
    if (
      block
        ? !confirm("Block this account and remove follows in both directions?")
        : !text?.trim()
    )
      return;
    try {
      await social(block ? "block" : "reportAccount", { other: id, text });
      if (block) location.assign("/home");
      else setNote("Report submitted");
    } catch {
      setNote("Couldn’t save. Try again.");
    }
  }
  return (
    <div className="flex gap-3 text-sm">
      <button onClick={() => run(false)}>Report account</button>
      <button onClick={() => run(true)}>Block</button>
      <span role="status">{note}</span>
    </div>
  );
}
function Composer({
  run,
  reply,
  edit,
  close,
}: {
  run: Action;
  reply?: Reply;
  edit?: Reply;
  close?: () => void;
}) {
  const [value, set] = useState(edit?.body || ""),
    [busy, wait] = useState(false);
  const request = useRef("");
  return (
    <form
      className="py-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!value.trim() || busy) return;
        wait(true);
        request.current ||= crypto.randomUUID();
        if (
          await run(edit ? "edit" : "comment", {
            comment: edit?.id || reply?.id,
            text: value.trim(),
            id: request.current,
          })
        ) {
          set("");
          request.current = "";
          close?.();
        }
        wait(false);
      }}
    >
      <textarea
        aria-label={edit ? "Edit comment" : "Write a reply"}
        placeholder={reply ? "Reply to " + reply.name : "Write a reply…"}
        value={value}
        maxLength={4000}
        rows={2}
        className="w-full resize-y rounded-md bg-white/50 p-3 text-base"
        onChange={(e) => {
          set(e.target.value);
          request.current = "";
        }}
      />
      <div className="flex justify-end gap-4 text-sm">
        {close && (
          <button type="button" onClick={close}>
            Cancel
          </button>
        )}
        <button
          disabled={busy || !value.trim()}
          className="min-h-11 font-bold disabled:opacity-50"
        >
          {edit ? "Save" : "Reply"}
        </button>
      </div>
    </form>
  );
}
function Branch({
  row,
  rows,
  depth,
  run,
  owner,
}: {
  row: Reply;
  rows: Map<string, Reply[]>;
  depth: number;
  run: Action;
  owner: string;
}) {
  const [fold, setFold] = useState(false),
    [mode, setMode] = useState("");
  const { user } = useAuth(),
    children = rows.get(row.id) || [],
    mine = user?.id === row.author;
  const act = (op: string) => {
    const text =
      op === "report" ? prompt("Why are you reporting this comment?") : null;
    if (
      op === "report"
        ? !text?.trim()
        : !confirm(
            op === "hide" ? "Hide this comment?" : "Delete this comment?",
          )
    )
      return;
    void run(op, { comment: row.id, text });
  };
  return (
    <section className="relative py-1 [overflow-wrap:anywhere] [&:has(>:target)]:bg-[#514b31]/5">
      <div
        className="flex gap-2 items-center text-sm scroll-mt-24"
        id={"comment-" + row.id}
      >
        {row.body ? (
          <Link
            className="font-bold"
            href={"/profile/" + encodeURIComponent(row.name)}
          >
            {row.name}
          </Link>
        ) : (
          <span>[deleted]</span>
        )}
        <DateStamp date={row.created_at} />
        {row.edited && " · edited"}
        {children.length > 0 && (
          <button className="ml-auto min-h-11" onClick={() => setFold(!fold)}>
            {fold ? "Show replies" : "Collapse"}
          </button>
        )}
      </div>
      {row.body && (
        <>
          <p className="whitespace-pre-wrap">
            {depth > 2 && (
              <span className="text-xs">
                ↳ {rows.get("name:" + row.parent)?.[0]?.name}{" "}
              </span>
            )}
            {row.body}
          </p>
          {user && (
            <div className="flex gap-3 flex-wrap text-sm [&>button]:min-h-11">
              <button
                className="flex gap-1 items-center"
                aria-label="Like comment"
                aria-pressed={row.liked}
                onClick={() =>
                  run("likeComment", { comment: row.id, enabled: !row.liked })
                }
              >
                <Heart size={15} fill={row.liked ? "currentColor" : "none"} />
                {row.likes}
              </button>
              <button onClick={() => setMode("reply")}>Reply</button>
              {mine ? (
                <>
                  <button onClick={() => setMode("edit")}>Edit</button>
                  <button onClick={() => act("delete")}>Delete</button>
                </>
              ) : (
                <>
                  <button onClick={() => act("report")}>Report</button>
                  {user.id === owner && (
                    <button onClick={() => act("hide")}>Hide</button>
                  )}
                </>
              )}
            </div>
          )}
          {mode && (
            <Composer
              key={mode}
              run={run}
              edit={mode === "edit" ? row : undefined}
              reply={row}
              close={() => setMode("")}
            />
          )}
        </>
      )}
      {!fold && children.length > 0 && (
        <div className={depth < 2 ? "relative pl-5" : ""}>
          {depth < 2 && (
            <button
              aria-label="Collapse branch"
              onClick={() => setFold(true)}
              className="absolute left-0 inset-y-0 w-4 border-l border-[#5C5537]/30 hover:border-current"
            />
          )}
          {children.map((child) => (
            <Branch
              key={child.id}
              row={child}
              rows={rows}
              depth={depth + 1}
              run={run}
              owner={owner}
            />
          ))}
        </div>
      )}
    </section>
  );
}
export default function Discussion({
  entry,
  full = false,
  onChange,
}: {
  entry: Entry;
  full?: boolean;
  onChange?: (e: Entry) => void;
}) {
  const { user } = useAuth(),
    [p, set] = useState(entry),
    [thread, load] = useState<Thread>(),
    [loadingReplies, setLoadingReplies] = useState(false),
    [quick, toggle] = useState(false),
    [note, tell] = useState(""),
    [more, setMore] = useState(false);
  const [busy, wait] = useState(false),
    post = p.key;
  useEffect(() => set(entry), [entry]);
  const pages = useRef<Thread>();
  pages.current = thread;
  const read = useCallback(
    async (append = false) => {
      let rows: Reply[] = append ? pages.current?.comments || [] : [];
      const hash =
        full && location.hash.startsWith("#comment-")
          ? location.hash.slice(9)
          : "";
      let page: Thread;
      do {
        const last = rows.at(-1);
        page = await social<Thread>("thread", {
          post,
          after: last?.created_at,
          comment: last?.id,
        });
        rows = rows.concat(page.comments);
      } while (
        page.comments.length === 50 &&
        ((hash && !rows.some((r) => r.id === hash)) ||
          (!append && rows.length < (pages.current?.comments.length || 0)))
      );
      load({ ...page, comments: rows });
      setMore(page.comments.length === 50);
    },
    [post, full],
  );
  async function toggleReplies() {
    tell("");
    if (thread) {
      load(undefined);
      setMore(false);
      return;
    }
    setLoadingReplies(true);
    try {
      await read();
    } catch {
      tell("Couldn’t load replies. Tap again to retry.");
    } finally {
      setLoadingReplies(false);
    }
  }
  useEffect(() => {
    if (full)
      read().catch(() => tell("Couldn’t load replies. Refresh to retry."));
  }, [full, post, read]);
  useEffect(() => {
    if (full && thread && location.hash)
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [full, thread]);
  function updateCommentLike(id: string, liked: boolean) {
    load(
      (current) =>
        current && {
          ...current,
          comments: current.comments.map((r) =>
            r.id === id && r.liked !== liked
              ? { ...r, liked, likes: Math.max(0, r.likes + (liked ? 1 : -1)) }
              : r,
          ),
        },
    );
  }

  const run: Action = async (op, args = {}) => {
    if (!user) {
      location.assign("/?auth=login");
      return false;
    }
    if (busy) return false;
    wait(true);
    tell("");
    const liked = args.enabled === true;
    const pendingPost =
      op === "likePost"
        ? {
            ...p,
            liked,
            like_count: Math.max(0, (p.like_count ?? 0) + (liked ? 1 : -1)),
          }
        : null;
    const comment = op === "likeComment" ? String(args.comment) : null;
    if (pendingPost) set(pendingPost);
    if (comment) updateCommentLike(comment, liked);
    try {
      await social(op, { ...args, post });
      if (op === "report") {
        tell("Report submitted");
        return true;
      }
      try {
        const next = await social<Entry>("feed", { post });
        if (next) {
          set(next);
          onChange?.(next);
        }
        if (!pendingPost && (full || pages.current)) await read();
      } catch {
        if (pendingPost) onChange?.(pendingPost);
        tell("Saved. Refresh to see the latest changes.");
      }
      return true;
    } catch (e) {
      // Only a failed write should undo a tap. A failed refresh follows a saved write.
      if (pendingPost) set(p);
      if (comment) updateCommentLike(comment, !liked);
      tell((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  };
  const rows = new Map<string, Reply[]>();
  for (const r of thread?.comments || []) {
    const key = r.parent || "";
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key)!.push(r);
    rows.set("name:" + r.id, [r]);
  }
  const href = address(p);
  const replies = (full || thread) && (
    <div
      className={
        full
          ? "border-t border-current/15 py-3"
          : "ml-[21px] pl-4 border-l border-[#514b31]/25"
      }
    >
      {!thread && !note && <p>Loading replies…</p>}
      {thread?.comments.length === 0 && <p>No replies yet.</p>}
      {thread &&
        (rows.get("") || []).map((r) => (
          <Branch
            key={r.id}
            rows={rows}
            row={r}
            depth={0}
            run={run}
            owner={thread.owner}
          />
        ))}
      {more && (
        <button
          onClick={() => read(true).catch(() => tell("Try loading again"))}
        >
          More replies
        </button>
      )}
    </div>
  );
  return (
    <div className="text-[#514b31]">
      {entry.by && (
        <p className="pt-4 text-sm flex items-center gap-2">
          <Repeat2 size={15} />
          {entry.by} reposted
        </p>
      )}
      <Post
        post={p}
        full={full}
        menu={
          user && (
            <details className="relative">
              <summary
                aria-label="Post options"
                className="list-none size-11 grid place-items-center cursor-pointer"
              >
                <MoreHorizontal size={19} />
              </summary>
              <div className="absolute right-0 top-11 z-10 bg-[#FFFBEb] p-4 shadow-md text-sm w-56 space-y-4">
                {user.id !== p.user.id && (
                  <>
                    <button
                      onClick={() => {
                        const text = prompt("Why are you reporting this post?");
                        if (text?.trim()) run("report", { text });
                      }}
                    >
                      Report post
                    </button>
                    <AccountMenu id={p.user.id!} />
                  </>
                )}
                {full ? (
                  <button
                    onClick={() => run("mute", { enabled: !thread?.muted })}
                  >
                    {thread?.muted ? "Unmute" : "Mute"} conversation
                  </button>
                ) : (
                  <Link className="block" href={href}>
                    Open conversation
                  </Link>
                )}
              </div>
            </details>
          )
        }
        actions={
          <>
            <button
              disabled={busy}
              aria-label="Like post"
              aria-pressed={p.liked}
              onClick={() => run("likePost", { enabled: !p.liked })}
            >
              <Heart size={17} fill={p.liked ? "currentColor" : "none"} />
              {p.like_count || 0}
            </button>
            <button
              aria-label="Reply to post"
              onClick={() =>
                full
                  ? document.getElementById("write")?.scrollIntoView()
                  : toggle(!quick)
              }
            >
              <MessageCircle size={17} />
              {p.comments}
            </button>
            {p.public && (
              <button
                aria-label={p.reposted ? "Undo repost" : "Repost"}
                aria-pressed={p.reposted}
                className="aria-pressed:font-bold"
                disabled={busy || user?.id === p.user.id}
                onClick={() => run("repost", { enabled: !p.reposted })}
              >
                <Repeat2 size={17} />
                {p.reposts}
              </button>
            )}
          </>
        }
      >
        {!full && (
          <>
            <ReplyPreview
              post={p}
              expanded={!!thread}
              loading={loadingReplies}
              toggle={toggleReplies}
            />
            {replies}
          </>
        )}
        {(full || quick) && (
          <div id={full ? "write" : undefined} className="scroll-mt-24">
            {user ? (
              <>
                {p.public && (
                  <p className="text-xs mt-2">
                    Replies here are public, including from private accounts.
                  </p>
                )}
                <Composer
                  run={run}
                  close={full ? undefined : () => toggle(false)}
                />
              </>
            ) : (
              <Link href="/?auth=login">Sign in to reply</Link>
            )}
          </div>
        )}
      </Post>
      {note && (
        <p role="status" className="text-sm py-2">
          {note}
        </p>
      )}
      {full && replies}
    </div>
  );
}
