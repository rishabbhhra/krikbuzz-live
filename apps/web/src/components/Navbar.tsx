'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  History,
  LogOut,
  Menu,
  Radio,
  Settings,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/matches', label: 'Matches' },
  { href: '/leaderboard', label: 'Leaderboard' },
  { href: '/how-it-works', label: 'How It Works' },
  { href: '/faq', label: 'FAQ' },
  { href: '/support', label: 'Support' },
  { href: '/about', label: 'About' },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#9BA8A0]/15 bg-[#070B09]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 gap-4">
        <div className="flex items-center gap-5">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#102D20] border border-[#1D603A] text-[#B7F34A] group-hover:border-[#B7F34A]/60 transition-colors">
              <Radio className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-score text-xl font-bold tracking-wide text-[#F3F7F3]">
                KRIKBUZZ
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#B7F34A]">
                LIVE
              </span>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-0.5">
            {NAV_LINKS.map((item) => {
              const active =
                pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#102D20] text-[#F3F7F3] border border-[#1D603A]/60'
                      : 'text-[#9BA8A0] hover:bg-[#0B1711] hover:text-[#F3F7F3]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          <Link
            href="/matches/demo"
            className="inline-flex items-center gap-2 rounded-full border border-[#FF4545]/40 bg-[#FF4545]/10 px-3 py-1 text-xs font-bold text-[#F3F7F3] hover:border-[#FF4545] transition-colors whitespace-nowrap"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
            Live Stadium
          </Link>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className="flex items-center gap-2 rounded-md border border-[#9BA8A0]/20 bg-[#0B1711] pl-1.5 pr-2.5 py-1 text-xs hover:border-[#1D603A] transition-colors"
              >
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="h-6 w-6 rounded object-cover border border-[#1D603A]"
                  />
                ) : (
                  <span className="flex h-6 w-6 items-center justify-center rounded bg-[#102D20] border border-[#1D603A] text-[10px] font-semibold text-[#B7F34A]">
                    {getInitials(user.name)}
                  </span>
                )}
                <span className="max-w-[110px] truncate font-medium text-[#F3F7F3]">
                  {user.name}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#9BA8A0] transition-transform ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account actions"
                  className="absolute right-0 mt-2 w-60 rounded-lg border border-[#9BA8A0]/20 bg-[#0B1711] shadow-2xl py-1.5 z-50"
                >
                  <div className="border-b border-[#9BA8A0]/15 px-3.5 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#F3F7F3]">
                        {user.name}
                      </span>
                      <span className="rounded bg-[#102D20] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#B7F34A]">
                        {user.role}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-[#9BA8A0] mt-0.5">
                      {user.username ? `@${user.username}` : user.email}
                    </p>
                  </div>

                  <div className="py-1">
                    <Link
                      role="menuitem"
                      href="/account"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#F3F7F3] hover:bg-[#102D20] transition-colors"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-[#B7F34A]" />
                      My Account
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account?tab=predictions"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3] transition-colors"
                    >
                      <History className="h-3.5 w-3.5" />
                      Prediction History
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account?tab=settings"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3] transition-colors"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      Settings &amp; Alerts
                    </Link>
                    {user.role === 'ADMIN' && (
                      <Link
                        role="menuitem"
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#B7F34A] hover:bg-[#102D20] transition-colors"
                      >
                        <Shield className="h-3.5 w-3.5" />
                        Admin Console
                      </Link>
                    )}
                  </div>

                  <div className="border-t border-[#9BA8A0]/15 pt-1">
                    <button
                      role="menuitem"
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#FF4545] transition-colors"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-md px-3 py-1.5 text-sm font-medium text-[#9BA8A0] hover:text-[#F3F7F3] transition-colors"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-md bg-[#B7F34A] px-3.5 py-1.5 text-sm font-bold text-[#070B09] hover:bg-[#c8f76e] transition-colors"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>

        <div className="flex lg:hidden items-center gap-2">
          <Link
            href="/matches/demo"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#FF4545]/40 bg-[#FF4545]/10 px-2.5 py-1 text-[11px] font-bold text-[#F3F7F3]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
            Live
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="rounded-md p-2 text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#9BA8A0]/15 bg-[#0B1711] px-4 py-3 space-y-1.5">
          {NAV_LINKS.map((item) => {
            const active =
              pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-md px-3 py-2 text-sm font-medium ${
                  active
                    ? 'bg-[#102D20] text-[#F3F7F3]'
                    : 'text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {user ? (
            <div className="pt-2 mt-2 border-t border-[#9BA8A0]/15 space-y-1.5">
              <div className="flex items-center justify-between px-3 py-1.5">
                <span className="text-xs font-semibold text-[#F3F7F3]">{user.name}</span>
                <span className="rounded bg-[#102D20] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#B7F34A]">
                  {user.role}
                </span>
              </div>
              <Link
                href="/account"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[#F3F7F3] hover:bg-[#102D20]"
              >
                <UserIcon className="h-4 w-4 text-[#B7F34A]" />
                My Account
              </Link>
              <Link
                href="/account?tab=predictions"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3]"
              >
                <History className="h-4 w-4" />
                Prediction History
              </Link>
              <Link
                href="/account?tab=settings"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3]"
              >
                <Settings className="h-4 w-4" />
                Settings &amp; Alerts
              </Link>
              {user.role === 'ADMIN' && (
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[#B7F34A] hover:bg-[#102D20]"
                >
                  <Shield className="h-4 w-4" />
                  Admin Console
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-md border border-[#9BA8A0]/20 py-2 text-sm font-medium text-[#F3F7F3] hover:bg-[#102D20] mt-1"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-[#9BA8A0]/15 flex items-center gap-2">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center rounded-md border border-[#9BA8A0]/20 py-2 text-sm font-medium text-[#F3F7F3]"
              >
                Login
              </Link>
              <Link
                href="/signup"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center rounded-md bg-[#B7F34A] py-2 text-sm font-bold text-[#070B09]"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
