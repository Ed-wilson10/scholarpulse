"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { authFetch, fetchMe, getToken } from "@/lib/api";

export default function SaveButton({ slug }: { slug: string }) {
  const [saved, setSaved] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    fetchMe()
      .then((me) => {
        if (me?.saved) setSaved(me.saved.includes(slug));
      })
      .finally(() => setReady(true));
  }, [slug]);

  async function toggle() {
    if (!getToken()) {
      window.location.href = `/login?next=/opportunities/${slug}`;
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch(`/saved/${slug}/`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setSaved(data.saved);
      }
    } finally {
      setBusy(false);
    }
  }

  const Icon = busy ? Loader2 : saved ? BookmarkCheck : Bookmark;

  return (
    <button
      onClick={toggle}
      disabled={busy || !ready}
      aria-pressed={saved}
      className={`btn w-full ${
        saved ? "border-[var(--success)]/25 bg-[var(--success-tint)] text-[var(--success)]" : "btn-ghost"
      }`}
    >
      <Icon size={16} className={busy ? "motion-safe:animate-spin" : ""} aria-hidden="true" />
      {busy ? "Saving…" : saved ? "Saved to your dashboard" : "Save for later"}
    </button>
  );
}
