"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Comment, Post } from "../../components/CreatePost";
import PostCard from "../../components/PostCard";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

interface PublicProfile {
  id: string;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
  posts: Post[];
}

type ProfileState =
  | { kind: "loading" }
  | { kind: "not_found" }
  | { kind: "error"; message: string }
  | { kind: "ready"; profile: PublicProfile };

class ProfileNotFoundError extends Error {}

async function fetchPublicProfileFromApi(
  profileId: string,
  signal: AbortSignal,
): Promise<PublicProfile> {
  const response = await fetch(
    `${API_URL}/users/${encodeURIComponent(profileId)}`,
    { signal },
  );

  if (response.status === 404) {
    throw new ProfileNotFoundError();
  }

  if (!response.ok) {
    throw new Error(
      "Impossible de charger ce profil pour le moment. Le serveur se réveille peut-être.",
    );
  }

  const data = (await response.json()) as PublicProfile;
  return {
    ...data,
    posts: Array.isArray(data.posts) ? data.posts : [],
  };
}

function formatProfileName(profile: PublicProfile): string {
  const fullName = [profile.firstName, profile.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || profile.username || "Membre";
}

function formatMemberSince(createdAt?: string): string | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;

  return date.toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  });
}

function PublicProfileContent({ profileId }: { profileId: string }) {
  const { user: currentUser } = useAuth();
  const [state, setState] = useState<ProfileState>({ kind: "loading" });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    fetchPublicProfileFromApi(profileId, controller.signal)
      .then((profile) => {
        setState({ kind: "ready", profile });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof ProfileNotFoundError) {
          setState({ kind: "not_found" });
          return;
        }
        console.error("Erreur chargement profil :", error);
        setState({
          kind: "error",
          message:
            error instanceof Error
              ? error.message
              : "Impossible de charger ce profil.",
        });
      });

    return () => controller.abort();
  }, [profileId, reloadCount]);

  const handleRetry = () => {
    setState({ kind: "loading" });
    setReloadCount((prev) => prev + 1);
  };

  const updateProfilePosts = (updater: (posts: Post[]) => Post[]) => {
    setState((prev) =>
      prev.kind === "ready"
        ? {
            kind: "ready",
            profile: {
              ...prev.profile,
              posts: updater(prev.profile.posts),
            },
          }
        : prev,
    );
  };

  const handlePostUpdated = (updatedPost: Post) => {
    updateProfilePosts((posts) =>
      posts.map((p) => (p.id === updatedPost.id ? updatedPost : p)),
    );
  };

  const handlePostDeleted = (postId: string) => {
    updateProfilePosts((posts) => posts.filter((p) => p.id !== postId));
  };

  const handleAnswerCreated = (answer: Comment & { postId: string }) => {
    updateProfilePosts((posts) =>
      posts.map((post) =>
        post.id === answer.postId
          ? { ...post, comments: [...(post.comments ?? []), answer] }
          : post,
      ),
    );
  };

  const handleAnswerUpdated = (answer: Comment & { postId: string }) => {
    updateProfilePosts((posts) =>
      posts.map((post) =>
        post.id === answer.postId
          ? {
              ...post,
              comments: (post.comments ?? []).map((c) =>
                c.id === answer.id ? answer : c,
              ),
            }
          : post,
      ),
    );
  };

  const handleAnswerDeleted = (payload: { id: string; postId: string }) => {
    updateProfilePosts((posts) =>
      posts.map((post) =>
        post.id === payload.postId
          ? {
              ...post,
              comments: (post.comments ?? []).filter(
                (c) => c.id !== payload.id,
              ),
            }
          : post,
      ),
    );
  };

  if (state.kind === "loading") {
    return (
      <main className="max-w-3xl mx-auto px-4 py-6 sm:p-8 space-y-6">
        <div className="h-36 bg-surface border border-border-warm rounded-2xl animate-pulse" />
        <div className="h-48 bg-surface border border-border-warm rounded-2xl animate-pulse" />
      </main>
    );
  }

  if (state.kind === "not_found") {
    return (
      <main className="max-w-3xl mx-auto px-4 py-10 text-center space-y-4">
        <div className="bg-surface border border-border-warm rounded-2xl shadow-sm p-8 space-y-4">
          <h1 className="text-2xl font-bold text-foreground">
            Profil introuvable
          </h1>
          <p className="text-sm text-muted">
            Ce membre n&apos;existe pas ou son profil n&apos;est plus
            disponible.
          </p>
          <Link
            href="/"
            className="inline-block bg-accent text-white font-semibold px-5 py-2.5 rounded-xl hover:bg-accent-hover transition-colors"
          >
            Retourner au flux
          </Link>
        </div>
      </main>
    );
  }

  if (state.kind === "error") {
    return (
      <main className="max-w-3xl mx-auto px-4 py-10 text-center">
        <div className="bg-surface border border-border-warm rounded-2xl shadow-sm p-8 space-y-4">
          <p className="text-foreground font-medium">{state.message}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="px-5 py-2.5 bg-accent text-white text-sm font-semibold rounded-xl hover:bg-accent-hover transition-colors cursor-pointer"
          >
            Réessayer
          </button>
        </div>
      </main>
    );
  }

  const { profile } = state;
  const fullName = formatProfileName(profile);
  const memberSince = formatMemberSince(profile.createdAt);

  return (
    <main className="max-w-3xl mx-auto px-4 py-6 sm:p-8 space-y-6">
      <section className="bg-surface border border-border-warm rounded-2xl shadow-sm p-6 flex flex-col sm:flex-row items-center gap-6">
        {profile.avatarUrl ? (
          <Image
            src={profile.avatarUrl}
            alt={fullName}
            width={96}
            height={96}
            className="w-24 h-24 rounded-full object-cover border-2 border-border-warm shadow-sm shrink-0"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-accent text-white text-3xl font-bold flex items-center justify-center uppercase shadow-sm shrink-0">
            {fullName.charAt(0)}
          </div>
        )}

        <div className="flex-1 text-center sm:text-left min-w-0">
          <h1 className="text-2xl font-bold text-foreground truncate">
            {fullName}
          </h1>
          {memberSince && (
            <p className="text-sm text-muted mt-0.5">
              Membre depuis {memberSince}
            </p>
          )}
          <div className="mt-3 inline-flex items-baseline gap-1.5 bg-accent-soft/75 border border-border-warm rounded-xl px-3.5 py-1.5">
            <span className="text-base font-bold text-accent">
              {profile.posts.length}
            </span>
            <span className="text-xs font-medium text-muted">
              {profile.posts.length > 1 ? "publications" : "publication"}
            </span>
          </div>
        </div>

        {currentUser?.id === profile.id && (
          <Link
            href="/dashboard"
            className="px-4 py-2 text-sm font-semibold border border-accent text-accent rounded-xl hover:bg-accent-soft transition-colors shrink-0"
          >
            Gérer mon profil
          </Link>
        )}
      </section>

      <section className="space-y-6">
        <h2 className="text-xl font-bold text-foreground">
          Publications de {profile.firstName || fullName}
        </h2>

        {profile.posts.length === 0 ? (
          <div className="bg-surface border border-border-warm rounded-2xl p-8 text-center text-muted">
            Aucune publication pour le moment.
          </div>
        ) : (
          profile.posts.map((post, index) => (
            <PostCard
              key={post.id}
              post={post}
              isFirst={index === 0}
              onPostUpdated={handlePostUpdated}
              onPostDeleted={handlePostDeleted}
              onAnswerCreated={handleAnswerCreated}
              onAnswerUpdated={handleAnswerUpdated}
              onAnswerDeleted={handleAnswerDeleted}
            />
          ))
        )}
      </section>
    </main>
  );
}

export default function PublicProfilePage() {
  const params = useParams<{ id: string }>();
  const profileId = params?.id;

  if (!profileId) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-10 text-center">
        <div className="bg-surface border border-border-warm rounded-2xl shadow-sm p-8 space-y-4">
          <h1 className="text-2xl font-bold text-foreground">
            Profil introuvable
          </h1>
          <Link
            href="/"
            className="inline-block bg-accent text-white font-semibold px-5 py-2.5 rounded-xl hover:bg-accent-hover transition-colors"
          >
            Retourner au flux
          </Link>
        </div>
      </main>
    );
  }

  return <PublicProfileContent key={profileId} profileId={profileId} />;
}
