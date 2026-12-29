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

  // Ferme le menu si on clique ailleurs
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

  // Recherche avec debounce (uniquement des setState asynchrones)
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    let isCancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/users/search?q=${encodeURIComponent(trimmed)}`,
        );
        if (res.ok && !isCancelled) {
          const data: SearchUser[] = await res.json();
          setResults(data);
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
    <div ref={containerRef} className="relative flex-1 max-w-xs mx-4">
      <input
        type="search"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => {
          if (query.trim() && results.length > 0) setIsOpen(true);
        }}
        placeholder="Rechercher un membre..."
        className="w-full bg-gray-100 border border-gray-200 rounded-full px-4 py-1.5 text-sm text-gray-800 outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all"
      />

      {isOpen && (
        <div className="absolute left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden z-50">
          {isSearching ? (
            <p className="p-3 text-sm text-gray-500 text-center">
              Recherche...
            </p>
          ) : results.length === 0 ? (
            <p className="p-3 text-sm text-gray-500 text-center">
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
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-blue-50 transition-colors"
                    >
                      {member.avatarUrl ? (
                        <Image
                          src={member.avatarUrl}
                          alt={label}
                          width={32}
                          height={32}
                          className="w-8 h-8 rounded-full object-cover border border-gray-200"
                        />
                      ) : (
                        <span className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center uppercase">
                          {label.charAt(0)}
                        </span>
                      )}
                      <span className="text-sm font-semibold text-gray-800">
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
