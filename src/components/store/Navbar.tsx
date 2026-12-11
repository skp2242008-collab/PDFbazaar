"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  FileText,
  LogIn,
  LogOut,
  Mail,
  PackageCheck,
  ShieldCheck,
  ShoppingCart,
  User as UserIcon,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";

const ContactModal = dynamic(
  () => import("@/components/store/ContactModal"),
  { ssr: false }
);

export function Navbar() {
  const { user, cartItems, logout } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#DBE2EF] bg-[#F9F7F7]/95 backdrop-blur">
        <nav
          aria-label="Primary Navigation"
          className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-1.5 px-2.5 sm:h-16 sm:gap-2 sm:px-6"
        >
          <Link
            href="/"
            className="flex shrink-0 items-center gap-1.5 text-[#112D4E] transition-opacity hover:opacity-90 sm:gap-2"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#112D4E] text-white shadow-xs sm:h-9 sm:w-9">
              <FileText className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
            <span className="text-base font-bold tracking-tight sm:text-lg">
              PDF<span className="text-[#3F72AF]">Bazaar</span>
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              aria-label="Contact Us"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-[#112D4E] transition-colors hover:bg-[#DBE2EF] sm:px-3 sm:py-2"
            >
              <Mail className="h-4 w-4 text-[#3F72AF]" aria-hidden="true" />
              <span className="hidden sm:inline">Contact</span>
            </button>

            <Link
              href="/cart"
              className="relative inline-flex items-center gap-1 rounded-lg border border-[#DBE2EF] bg-white px-2 py-1.5 text-xs font-medium text-[#112D4E] transition-colors hover:bg-[#DBE2EF]/60 sm:gap-1.5 sm:px-3 sm:py-2 sm:text-sm"
            >
              <ShoppingCart className="h-4 w-4 text-[#3F72AF]" aria-hidden="true" />
              <span className="sm:hidden">Cart</span>
              <span className="hidden sm:inline">My Cart</span>
              {cartItems.length > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#3F72AF] px-1 text-[11px] font-bold text-white sm:h-5 sm:min-w-5 sm:px-1.5 sm:text-xs">
                  {cartItems.length}
                </span>
              )}
            </Link>

            {user?.isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded-lg border border-[#3F72AF]/30 bg-[#DBE2EF] px-2 py-1.5 text-xs font-semibold text-[#112D4E] transition-colors hover:bg-[#3F72AF] hover:text-white sm:gap-1.5 sm:px-3 sm:py-2 sm:text-sm"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Admin Panel</span>
                <span className="sm:hidden">Admin</span>
              </Link>
            )}

            {user ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-label="User profile menu"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#DBE2EF] bg-white px-2 py-1.5 text-sm font-medium text-[#112D4E] hover:bg-[#DBE2EF]/50 sm:px-2.5"
                >
                  {user.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="h-6 w-6 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserIcon className="h-4 w-4 text-[#112D4E]" aria-hidden="true" />
                  )}
                  <span className="hidden max-w-28 truncate md:inline">
                    {user.name}
                  </span>
                </button>

                {menuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-60 rounded-xl border border-[#DBE2EF] bg-white p-1.5 shadow-xl"
                    onMouseLeave={() => setMenuOpen(false)}
                  >
                    <div className="border-b border-[#DBE2EF] px-3 py-2">
                      <p className="truncate text-sm font-semibold text-[#112D4E]">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-[#3F72AF]">
                        {user.email}
                      </p>
                    </div>

                    <Link
                      href="/purchases"
                      onClick={() => setMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#112D4E] hover:bg-[#DBE2EF]/50"
                    >
                      <PackageCheck className="h-4 w-4 text-[#3F72AF]" />
                      My Purchases
                    </Link>

                    <Link
                      href="/cart"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#112D4E] hover:bg-[#DBE2EF]/50"
                    >
                      <ShoppingCart className="h-4 w-4 text-[#3F72AF]" />
                      My Cart ({cartItems.length})
                    </Link>

                    {user.isAdmin && (
                      <Link
                        href="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#3F72AF] hover:bg-[#DBE2EF]/60"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Admin Dashboard
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 rounded-lg bg-[#3F72AF] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#112D4E] sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </nav>
      </header>
      {contactOpen && (
        <ContactModal onClose={() => setContactOpen(false)} />
      )}
    </>
  );
}
