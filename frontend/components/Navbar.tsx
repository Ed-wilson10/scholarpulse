"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ChevronDown, LayoutDashboard, LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { logout, fetchMe, getToken } from "@/lib/api";
import type { User } from "@/lib/types";
import Logo from "./ui/Logo";

const links = [
  { href: "/opportunities", label: "All opportunities", kind: null },
  { href: "/opportunities?kind=scholarship", label: "Scholarships", kind: "scholarship" },
  { href: "/opportunities?kind=exchange", label: "Exchange", kind: "exchange" },
  { href: "/opportunities?kind=tech", label: "Tech training", kind: "tech" },
];

function useActiveLink() {
  const pathname = usePathname();
  const params = useSearchParams();
  const kind = params.get("kind");
  return (l: (typeof links)[number]) =>
    pathname === "/opportunities" && (l.kind ? kind === l.kind : !kind);
}

function NavLinks({ onNavigate, mobile = false }: { onNavigate?: () => void; mobile?: boolean }) {
  const isActive = useActiveLink();
  return (
    <>
      {links.map((l) => {
        const active = isActive(l);
        return (
          <Link
            key={l.href}
            href={l.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={
              mobile
                ? `rounded-lg px-3 py-2.5 text-[15px] font-semibold ${
                    active ? "bg-[var(--cobalt-tint)] text-[var(--cobalt)]" : "text-[var(--ink-soft)] hover:bg-[var(--surface)]"
                  }`
                : `rounded-lg px-3 py-2 text-[15px] font-semibold transition ${
                    active ? "text-[var(--ink)]" : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  }`
            }
          >
            {l.label}
          </Link>
        );
      })}
    </>
  );
}

function AccountMenu({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const initials =
    ((user.first_name?.[0] || "") + (user.last_name?.[0] || "")).toUpperCase() ||
    user.email[0]?.toUpperCase() ||
    "U";

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-[10px] border border-[var(--line-strong)] bg-white py-1.5 pl-1.5 pr-2.5 transition hover:border-[rgba(11,18,32,0.28)]"
      >
        <span className="grid h-7 w-7 place-items-center rounded-[7px] bg-[var(--ink)] text-[12px] font-bold text-white">
          {initials}
        </span>
        <span className="max-w-[120px] truncate text-[14px] font-semibold">{user.first_name || "Account"}</span>
        <ChevronDown size={15} className={`text-[var(--muted)] transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="panel-enter absolute right-0 top-[calc(100%+8px)] w-60 overflow-hidden rounded-xl border border-[var(--line)] bg-white p-1.5 shadow-[0_16px_40px_rgba(11,18,32,0.14)]"
        >
          <div className="px-2.5 pb-2 pt-1.5">
            <p className="truncate text-[14px] font-semibold">
              {[user.first_name, user.last_name].filter(Boolean).join(" ") || "Signed in"}
            </p>
            <p className="truncate text-[13px] text-[var(--muted)]">{user.email}</p>
          </div>
          <div className="divider my-1" />
          <Link
            role="menuitem"
            href="/dashboard"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-medium hover:bg-[var(--surface)]"
          >
            <LayoutDashboard size={16} className="text-[var(--muted)]" aria-hidden="true" /> Dashboard
          </Link>
          {user.is_staff && (
            <Link
              role="menuitem"
              href="/admin"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] font-medium hover:bg-[var(--surface)]"
            >
              <ShieldCheck size={16} className="text-[var(--muted)]" aria-hidden="true" /> Admin portal
            </Link>
          )}
          <div className="divider my-1" />
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[14px] font-medium text-[var(--danger)] hover:bg-[var(--danger-tint)]"
          >
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Navbar() {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!getToken()) {
        setUser(null);
        return;
      }
      fetchMe()
        .then((data) => alive && setUser(data))
        .catch(() => alive && setUser(null));
    };
    load();
    window.addEventListener("sp-auth", load);
    return () => {
      alive = false;
      window.removeEventListener("sp-auth", load);
    };
  }, []);

  const signOut = async () => {
    setLogoutError("");
    setUser(null);
    window.google?.accounts.id.disableAutoSelect();
    try { await logout(); }
    catch { setLogoutError("Signed out on this device. Server revocation couldn't be confirmed; other copies of this session may remain valid until expiry."); }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[rgba(250,247,242,0.86)] backdrop-blur-xl">
      {logoutError && <p role="alert" className="container-x py-2 text-sm">{logoutError}</p>}
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Link href="/" onClick={() => setOpen(false)} aria-label="ScholarPulse home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          <Suspense fallback={null}>
            <NavLinks />
          </Suspense>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <AccountMenu user={user} onSignOut={signOut} />
          ) : (
            <>
              <Link href="/login" className="btn btn-quiet btn-sm">
                Log in
              </Link>
              <Link href="/register" className="btn btn-primary btn-sm">
                Create free account
              </Link>
            </>
          )}
        </div>

        <button
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="icon-btn border border-[var(--line-strong)] bg-white lg:hidden"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {open && (
        <div className="container-x pb-4 lg:hidden">
          <div className="card panel-enter flex flex-col gap-0.5 p-2">
            <Suspense fallback={null}>
              <NavLinks mobile onNavigate={() => setOpen(false)} />
            </Suspense>
            <div className="mt-2 flex gap-2 border-t border-[var(--line)] px-1 pt-3">
              {user ? (
                <>
                  <Link href="/dashboard" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm flex-1">
                    Dashboard
                  </Link>
                  {user.is_staff && (
                    <Link href="/admin" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm flex-1">
                      Admin
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setOpen(false);
                      signOut();
                    }}
                    className="btn btn-quiet btn-sm"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setOpen(false)} className="btn btn-ghost btn-sm flex-1">
                    Log in
                  </Link>
                  <Link href="/register" onClick={() => setOpen(false)} className="btn btn-primary btn-sm flex-1">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
