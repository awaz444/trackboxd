"use client";

import { FormEvent, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { createClient } from "@/lib/supabase/client";

function PasswordField({ name, label }: { name: string; label: string }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        type="password"
        required
        name={name}
        autoComplete={
          name === "currentPassword" ? "current-password" : "new-password"
        }
        minLength={name === "currentPassword" ? undefined : 8}
        className="mt-1 block w-full border border-[#5C5537]/30 bg-white/60 rounded-lg px-3 py-2.5 text-base"
      />
    </label>
  );
}

export default function Settings() {
  const { user, loading } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (loading || !user) return null;

  const accountId = user.id;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    setError("");
    if (!deleting && fields.newPassword !== fields.repeatPassword) {
      setError("The new passwords don’t match.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId,
          action: deleting ? "delete" : "password",
          currentPassword: fields.currentPassword,
          confirmation: fields.confirmation,
          newPassword: fields.newPassword,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        setError(result.message || "Something went wrong. Please try again.");
        return;
      }
      form.reset();
      await createClient()
        .auth.signOut({ scope: "local" })
        .catch(() => {});
      window.location.replace(deleting ? "/" : "/?auth=login");
    } catch {
      setError(
        "We couldn’t confirm the result. Check your connection and try signing in again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function toggle() {
    setDeleting(!deleting);
    setError("");
  }
  return (
    <main className="max-w-xl mx-auto px-5 py-8 text-[#504a31]">
      <h1 className="text-2xl font-bold">Account settings</h1>
      <p className="mt-1 text-sm break-words">Signed in as {user.name}</p>
      <form key={String(deleting)} onSubmit={submit} className="mt-7">
        <fieldset disabled={busy} className="space-y-4">
          <legend
            className={
              "font-bold text-lg " + (deleting ? "text-[#923824]" : "")
            }
          >
            {deleting ? "Delete account" : "Change password"}
          </legend>
          <p className="text-sm leading-relaxed">
            {deleting
              ? "This permanently deletes your profile, uploads, journals, reviews, annotations, comments, likes and follows. Threads on your posts will disappear too. You can’t undo this."
              : "Use at least 8 characters. You’ll sign in again with your new password."}
          </p>
          <PasswordField name="currentPassword" label="Current password" />
          {deleting ? (
            <label className="block text-sm">
              Type <strong>DELETE</strong> to confirm
              <input
                required
                name="confirmation"
                pattern="DELETE"
                autoComplete="off"
                className="block w-full mt-1 px-3 py-2.5 rounded-lg bg-white/60 border border-[#923824]/40 text-base"
              />
            </label>
          ) : (
            <>
              <PasswordField name="newPassword" label="New password" />
              <PasswordField
                name="repeatPassword"
                label="Confirm new password"
              />
            </>
          )}
          {error && (
            <p role="alert" className="text-sm text-[#923824]">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              className={
                "px-4 py-2.5 rounded-lg font-medium text-[#FFFBEb] disabled:opacity-60 " +
                (deleting ? "bg-[#923824]" : "bg-[#5C5537]")
              }
            >
              {busy
                ? "Please wait…"
                : deleting
                  ? "Permanently delete account"
                  : "Change password"}
            </button>
            {deleting && (
              <button type="button" onClick={toggle} className="px-3 py-2">
                Cancel
              </button>
            )}
          </div>
        </fieldset>
      </form>
      {!deleting && (
        <div className="mt-9 border-t border-[#5C5537]/20 pt-5">
          <button
            disabled={busy}
            onClick={toggle}
            className="text-[#923824] font-medium py-2 underline underline-offset-4"
          >
            Delete account
          </button>
        </div>
      )}
    </main>
  );
}
