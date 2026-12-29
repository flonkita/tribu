"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "../context/AuthContext";
import Image from "next/image";
import UserSearch from "./UserSearch";

export default function Header() {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const displayName = user?.firstName || user?.username || "Membre";


  const navLinkClass = (path: string) =>
    `text-sm font-medium transition-colors ${
      pathname === path ? "text-blue-600" : "text-gray-600 hover:text-gray-900"
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur border-b border-gray-200">
      <div className="max-w-3xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-blue-600"
        >
          Tribu
        </Link>

        <UserSearch />

        {/* Navigation */}
        <nav className="flex items-center gap-5">
          <Link href="/" className={navLinkClass("/")}>
            Flux
          </Link>

          {loading ? (
            <div className="h-8 w-28 bg-gray-100 animate-pulse rounded-lg" />
          ) : user ? (
            <>
              <Link
                href="/dashboard"
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors ${
                  pathname === "/dashboard"
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-gray-200 hover:bg-gray-50 text-gray-800"
                }`}
              >
                {user.avatarUrl ? (
                  <Image
                    src={user.avatarUrl}
                    alt={displayName}
                    width={28}
                    height={28}
                    className="w-7 h-7 rounded-full object-cover border border-gray-200"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center uppercase">
                    {displayName.charAt(0)}
                  </span>
                )}
                <span className="text-sm font-semibold">{displayName}</span>
              </Link>

              <button
                onClick={logout}
                className="text-sm font-medium text-gray-500 hover:text-red-600 transition-colors cursor-pointer"
              >
                Déconnexion
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <Link href="/login" className={navLinkClass("/login")}>
                Connexion
              </Link>
              <Link
                href="/register"
                className="text-sm font-semibold bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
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
