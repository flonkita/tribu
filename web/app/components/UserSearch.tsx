"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";

interface SearchUser {
  id: string;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  avatarUrl?: string | null;
}

function getLabel(u: SearchUser) {
  const full = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
  return full || u.username || "Membre";
}

export default function UserSearch() {
  const { user: currentUser } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    let isCancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "").replace(
          /\/$/,
          "",
        );
        const res = await fetch(
          `${apiUrl}/users/search?q=${encodeURIComponent(trimmed)}`,
        );
        if (res.ok && !isCancelled) {
          const data: SearchUser[] = await res.json();
          setResults(Array.isArray(data) ? data : []);
          setIsOpen(true);
        }
      } catch (err) {
        console.error("Erreur recherche membre :", err);
      } finally {
        if (!isCancelled) setIsSearching(false);
      }
    }, 250);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  const handleChange = (value: string) => {
    setQuery(value);
    if (!value.trim()) {
      setResults([]);
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <input
        type="search"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => {
          if (query.trim() && results.length > 0) setIsOpen(true);
        }}
        placeholder="Rechercher un membre..."
        aria-label="Rechercher un membre"
        className="w-full bg-background border border-border-warm rounded-full px-4 py-1.5 text-sm text-foreground placeholder:text-muted outline-none focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent/25 transition-all"
      />

      {isOpen && (
        <div className="absolute left-0 right-0 mt-2 bg-surface border border-border-warm rounded-xl shadow-lg overflow-hidden z-50">
          {isSearching ? (
            <p className="p-3 text-sm text-muted text-center">Recherche...</p>
          ) : results.length === 0 ? (
            <p className="p-3 text-sm text-muted text-center">
              Aucun membre trouvé.
            </p>
          ) : (
            <ul>
              {results.map((member) => {
                const label = getLabel(member);
                const href =
                  currentUser?.id === member.id
                    ? "/dashboard"
                    : `/profile/${member.id}`;

                return (
                  <li key={member.id}>
                    <Link
                      href={href}
                      onClick={() => {
                        setIsOpen(false);
                        setQuery("");
                      }}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-accent-soft transition-colors"
                    >
                      {member.avatarUrl ? (
                        <Image
                          src={member.avatarUrl}
                          alt={label}
                          width={32}
                          height={32}
                          className="w-8 h-8 rounded-full object-cover border border-border-warm shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-accent-soft text-accent text-xs font-bold flex items-center justify-center uppercase shrink-0">
                          {label.charAt(0)}
                        </span>
                      )}
                      <span className="text-sm font-semibold text-foreground truncate">
                        {label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
