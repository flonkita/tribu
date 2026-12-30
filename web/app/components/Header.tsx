"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import UserSearch from "./UserSearch";

export default function Header() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();

  const displayName = user?.firstName || user?.username || "Membre";

  const navLinkClass = (path: string) =>
    `text-sm font-medium transition-colors ${
      pathname === path ? "text-accent" : "text-muted hover:text-foreground"
    }`;

  return (
    <header className="sticky top-0 z-50 bg-surface/90 backdrop-blur border-b border-border-warm">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 sm:py-0 sm:h-16 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-3 gap-y-2.5">
        {/* Logo (retour accueil) */}
        <Link
          href="/"
          aria-label="Accueil Tribu"
          className="text-xl font-bold tracking-tight text-accent shrink-0"
        >
          Tribu
        </Link>

        {/* Recherche : pleine largeur en dessous sur mobile, centrée sur desktop */}
        <div className="order-3 w-full sm:order-0 sm:flex-1 sm:max-w-xs">
          <UserSearch />
        </div>

        {/* Navigation */}
        <nav className="flex items-center gap-2 sm:gap-4 shrink-0">
          {loading ? (
            <div className="h-8 w-24 bg-accent-soft animate-pulse rounded-lg" />
          ) : user ? (
            <>
              <Link
                href="/dashboard"
                className={`flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border transition-colors ${
                  pathname === "/dashboard"
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-border-warm hover:bg-accent-soft/60 text-foreground"
                }`}
              >
                {user.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={displayName}
                    width={28}
                    height={28}
                    className="w-7 h-7 rounded-full object-cover border border-border-warm shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-accent text-white text-xs font-bold flex items-center justify-center uppercase shrink-0">
                    {displayName.charAt(0)}
                  </span>
                )}
                <span className="text-sm font-semibold hidden sm:inline">
                  {displayName}
                </span>
              </Link>

              <button
                onClick={logout}
                className="text-xs sm:text-sm font-medium text-muted hover:text-red-700 transition-colors cursor-pointer"
              >
                Déconnexion
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3">
              <Link href="/login" className={navLinkClass("/login")}>
                Connexion
              </Link>
              <Link
                href="/register"
                className="text-xs sm:text-sm font-semibold bg-accent text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-accent-hover transition-colors"
              >
                Inscription
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
