"use client";
import { social } from "@/components/social/client";
import { useEffect, useState } from "react";
type Report = { id: string; reason: string; target: string; content: string };
export default function Moderation() {
  const [rows, set] = useState<Report[]>(),
    [error, tell] = useState("");
  async function reload() {
    try {
      set(await social<Report[]>("queue"));
    } catch {
      tell("Queue unavailable");
    }
  }
  useEffect(() => {
    reload();
  }, []);
  async function resolve(id: string, enabled: boolean) {
    if (enabled && !confirm("Remove this content from conversations?")) return;
    try {
      await social("resolve", { id, enabled });
      await reload();
    } catch {
      tell("Could not resolve report");
    }
  }
  return (
    <main className="max-w-xl mx-auto p-5">
      <h1>Reports</h1>
      {error}
      {rows?.length === 0 && "No pending reports."}
      {rows?.map((r) => (
        <article key={r.id} className="py-6 border-b break-words">
          <b>{r.target}</b>
          <p>{r.content}</p>
          <p>{r.reason}</p>
          <button className="mr-6" onClick={() => resolve(r.id, false)}>
            Dismiss
          </button>
          <button onClick={() => resolve(r.id, true)}>Remove</button>
        </article>
      ))}
    </main>
  );
}
