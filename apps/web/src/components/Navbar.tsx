'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, Radio, Shield, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/matches', label: 'Matches' },
  { href: '/leaderboard', label: 'Leaderboard' },
  { href: '/about', label: 'About' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#9BA8A0]/15 bg-[#070B09]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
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

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#102D20] text-[#F3F7F3] border border-[#1D603A]/60'
                      : 'text-[#9BA8A0] hover:bg-[#0B1711] hover:text-[#F3F7F3]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {user?.role === 'ADMIN' && (
              <Link
                href="/admin"
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  pathname.startsWith('/admin')
                    ? 'bg-[#102D20] text-[#B7F34A] border border-[#B7F34A]/40'
                    : 'text-[#B7F34A] hover:bg-[#102D20]/60'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/matches/demo"
            className="inline-flex items-center gap-2 rounded-full border border-[#FF4545]/40 bg-[#FF4545]/10 px-3 py-1 text-xs font-bold text-[#F3F7F3] hover:border-[#FF4545] transition-colors"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF4545] animate-pulse" />
            Live Stadium
          </Link>

          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-md border border-[#9BA8A0]/15 bg-[#0B1711] px-3 py-1.5 text-xs">
                <UserIcon className="h-3.5 w-3.5 text-[#B7F34A]" />
                <span className="font-medium text-[#F3F7F3]">{user.name}</span>
                <span className="rounded bg-[#102D20] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#B7F34A]">
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-md border border-[#9BA8A0]/20 px-3 py-1.5 text-xs font-medium text-[#9BA8A0] hover:border-[#F3F7F3]/40 hover:text-[#F3F7F3] transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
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

        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label="Toggle navigation menu"
          className="md:hidden rounded-md p-2 text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3]"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#9BA8A0]/15 bg-[#0B1711] px-4 py-3 space-y-2">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium text-[#9BA8A0] hover:bg-[#102D20] hover:text-[#F3F7F3]"
            >
              {item.label}
            </Link>
          ))}
          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium text-[#B7F34A] hover:bg-[#102D20]"
            >
              Admin Console
            </Link>
          )}
          <div className="pt-2 border-t border-[#9BA8A0]/15 flex items-center gap-2">
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-md border border-[#9BA8A0]/20 py-2 text-sm font-medium text-[#F3F7F3] hover:bg-[#102D20]"
              >
                Logout ({user.name})
              </button>
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
