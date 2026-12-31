"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSocket } from "../../hooks/useSocket";
import { useAuth } from "../context/AuthContext";
import CreatePost, { Author, Comment, Media, Post } from "./CreatePost";
import MediaGallery, { GalleryItem } from "./MediaGallery";
import PostCard from "./PostCard";

type FeedStatus =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready" };

type FeedFilter = "recent" | "media" | "commented" | "gallery";

const PAGE_SIZE = 10;
const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

async function fetchPostsFromApi(signal: AbortSignal): Promise<Post[]> {
  const response = await fetch(`${API_URL}/posts`, { signal });
  if (!response.ok) {
    throw new Error(`Erreur API : ${response.status}`);
  }
  const data: unknown = await response.json();
  return Array.isArray(data) ? (data as Post[]) : [];
}

function getAuthorLabel(author?: Author): string {
  if (!author) return "Anonyme";
  const fullName = [author.firstName, author.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || author.username || "Anonyme";
}

interface FeedClientProps {
  initialPosts: Post[] | null;
}

export default function FeedClient({ initialPosts }: FeedClientProps) {
  const socket = useSocket();
  const { user, loading: authLoading } = useAuth();
  const [posts, setPosts] = useState<Post[]>(() => initialPosts ?? []);
  const [activeFilter, setActiveFilter] = useState<FeedFilter>("recent");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [feedStatus, setFeedStatus] = useState<FeedStatus>(() =>
    initialPosts !== null ? { kind: "ready" } : { kind: "loading" },
  );
  const [reloadCount, setReloadCount] = useState(0);

  const shouldFetchClient = initialPosts === null || reloadCount > 0;

  useEffect(() => {
    if (!shouldFetchClient) return;

    const controller = new AbortController();

    fetchPostsFromApi(controller.signal)
      .then((loadedPosts) => {
        setPosts(loadedPosts);
        setFeedStatus({ kind: "ready" });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        console.error("Erreur lors du chargement des posts:", error);
        setPosts([]);
        setFeedStatus({
          kind: "error",
          message:
            "Impossible de charger le flux pour le moment. Le serveur se réveille peut-être.",
        });
      });

    return () => controller.abort();
  }, [shouldFetchClient, reloadCount]);

  const handleRetryFetch = () => {
    setFeedStatus({ kind: "loading" });
    setReloadCount((prev) => prev + 1);
  };

  const handlePostCreated = useCallback((incomingPost: Post) => {
    setPosts((prevPosts) => {
      const existing = prevPosts.find((p) => p.id === incomingPost.id);
      if (!existing) {
        return [incomingPost, ...prevPosts];
      }

      const mergedMedias =
        incomingPost.medias && incomingPost.medias.length > 0
          ? incomingPost.medias
          : (existing.medias ?? []);
      const mergedComments =
        incomingPost.comments && incomingPost.comments.length > 0
          ? incomingPost.comments
          : (existing.comments ?? []);

      return prevPosts.map((p) =>
        p.id === incomingPost.id
          ? {
              ...existing,
              ...incomingPost,
              medias: mergedMedias,
              comments: mergedComments,
            }
          : p,
      );
    });
  }, []);

  const handlePostUpdated = useCallback((updatedPost: Post) => {
    setPosts((prevPosts) =>
      prevPosts.map((p) => (p.id === updatedPost.id ? updatedPost : p)),
    );
  }, []);

  const handlePostDeleted = useCallback((postId: string) => {
    setPosts((prevPosts) => prevPosts.filter((p) => p.id !== postId));
  }, []);

  const handleAnswerCreated = useCallback(
    (incomingComment: Comment & { postId: string }) => {
      setPosts((prevPosts) =>
        prevPosts.map((post) => {
          if (post.id !== incomingComment.postId) return post;
          const existingComments = post.comments ?? [];
          if (existingComments.some((c) => c.id === incomingComment.id)) {
            return post;
          }
          return { ...post, comments: [...existingComments, incomingComment] };
        }),
      );
    },
    [],
  );

  const handleAnswerUpdated = useCallback(
    (updatedComment: Comment & { postId: string }) => {
      setPosts((prevPosts) =>
        prevPosts.map((post) => {
          if (post.id !== updatedComment.postId) return post;
          return {
            ...post,
            comments: (post.comments ?? []).map((c) =>
              c.id === updatedComment.id ? updatedComment : c,
            ),
          };
        }),
      );
    },
    [],
  );

  const handleAnswerDeleted = useCallback(
    (payload: { id: string; postId: string }) => {
      setPosts((prevPosts) =>
        prevPosts.map((post) => {
          if (post.id !== payload.postId) return post;
          return {
            ...post,
            comments: (post.comments ?? []).filter((c) => c.id !== payload.id),
          };
        }),
      );
    },
    [],
  );

  useEffect(() => {
    if (!socket) return;

    const onNewMedia = (incomingMedia: Media & { postId: string }) => {
      setPosts((prevPosts) =>
        prevPosts.map((post) => {
          if (post.id !== incomingMedia.postId) return post;
          const existingMedias = post.medias ?? [];
          if (existingMedias.some((m) => m.id === incomingMedia.id)) {
            return post;
          }
          return { ...post, medias: [...existingMedias, incomingMedia] };
        }),
      );
    };

    const onPostDeletedEvent = (payload: { id: string }) => {
      handlePostDeleted(payload.id);
    };

    socket.on("newPost", handlePostCreated);
    socket.on("newMedia", onNewMedia);
    socket.on("postUpdated", handlePostUpdated);
    socket.on("postDeleted", onPostDeletedEvent);
    socket.on("newAnswer", handleAnswerCreated);
    socket.on("answerUpdated", handleAnswerUpdated);
    socket.on("answerDeleted", handleAnswerDeleted);

    return () => {
      socket.off("newPost", handlePostCreated);
      socket.off("newMedia", onNewMedia);
      socket.off("postUpdated", handlePostUpdated);
      socket.off("postDeleted", onPostDeletedEvent);
      socket.off("newAnswer", handleAnswerCreated);
      socket.off("answerUpdated", handleAnswerUpdated);
      socket.off("answerDeleted", handleAnswerDeleted);
    };
  }, [
    socket,
    handlePostCreated,
    handlePostUpdated,
    handlePostDeleted,
    handleAnswerCreated,
    handleAnswerUpdated,
    handleAnswerDeleted,
  ]);

  const filteredPosts = useMemo(() => {
    if (activeFilter === "media") {
      return posts.filter((p) => (p.medias?.length ?? 0) > 0);
    }
    if (activeFilter === "commented") {
      return [...posts].sort(
        (a, b) => (b.comments?.length ?? 0) - (a.comments?.length ?? 0),
      );
    }
    return posts;
  }, [posts, activeFilter]);

  const allMedias = useMemo<GalleryItem[]>(() => {
    return posts.flatMap((post) =>
      (post.medias ?? []).map((media) => ({
        ...media,
        authorName: getAuthorLabel(post.author),
        caption: post.content,
      })),
    );
  }, [posts]);

  const displayedPosts = filteredPosts.slice(0, visibleCount);
  const hasMore = visibleCount < filteredPosts.length;

  const handleFilterChange = (filter: FeedFilter) => {
    setActiveFilter(filter);
    setVisibleCount(PAGE_SIZE);
  };

  const filterButtonClass = (filter: FeedFilter) =>
    `px-4 py-2 rounded-full text-sm font-semibold border transition-colors cursor-pointer ${
      activeFilter === filter
        ? "bg-accent text-white border-accent shadow-sm"
        : "bg-surface text-foreground border-border-warm hover:bg-accent-soft"
    }`;

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 sm:p-8">
      <h1 className="text-2xl sm:text-3xl font-bold mb-6 text-foreground tracking-tight">
        Flux d&apos;actualité
      </h1>

      {/* Zone de publication (connecté) ou carte d'accueil (visiteur) */}
      {authLoading ? (
        <div className="min-h-44 sm:min-h-32 bg-surface border border-border-warm rounded-2xl animate-pulse mb-6" />
      ) : user ? (
        <CreatePost onPostCreated={handlePostCreated} />
      ) : (
        <section className="min-h-44 sm:min-h-32 bg-surface border border-border-warm rounded-2xl shadow-sm p-6 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              Bienvenue dans la Tribu
            </h2>
            <p className="text-sm text-muted mt-1">
              Connectez-vous pour partager vos nouvelles, photos et souvenirs
              avec la communauté.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/login"
              className="px-4 py-2 text-sm font-semibold text-foreground border border-border-warm rounded-xl hover:bg-accent-soft transition-colors"
            >
              Connexion
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 text-sm font-semibold bg-accent text-white rounded-xl hover:bg-accent-hover transition-colors"
            >
              Inscription
            </Link>
          </div>
        </section>
      )}

      {/* Barre de tri et de filtres */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => handleFilterChange("recent")}
          className={filterButtonClass("recent")}
        >
          Récents
        </button>

        <button
          type="button"
          onClick={() => handleFilterChange("commented")}
          className={filterButtonClass("commented")}
        >
          Plus commentés
        </button>

        <button
          type="button"
          onClick={() => handleFilterChange("media")}
          className={filterButtonClass("media")}
        >
          Avec médias
        </button>

        <button
          type="button"
          onClick={() => handleFilterChange("gallery")}
          className={filterButtonClass("gallery")}
        >
          Album ({allMedias.length})
        </button>
      </div>

      {/* États de chargement / erreur / contenu */}
      {feedStatus.kind === "loading" ? (
        <div className="space-y-4">
          {[1, 2].map((skeleton) => (
            <div
              key={skeleton}
              className="bg-surface border border-border-warm rounded-2xl p-6 space-y-3 animate-pulse"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-accent-soft" />
                <div className="space-y-2 flex-1">
                  <div className="h-3.5 w-32 bg-accent-soft rounded" />
                  <div className="h-2.5 w-20 bg-background rounded" />
                </div>
              </div>
              <div className="h-4 w-3/4 bg-background rounded" />
              <div className="h-4 w-1/2 bg-background rounded" />
            </div>
          ))}
        </div>
      ) : feedStatus.kind === "error" ? (
        <div className="bg-surface border border-border-warm rounded-2xl p-8 text-center space-y-3">
          <p className="text-foreground font-medium">{feedStatus.message}</p>
          <button
            type="button"
            onClick={handleRetryFetch}
            className="px-5 py-2 bg-accent text-white text-sm font-semibold rounded-xl hover:bg-accent-hover transition-colors cursor-pointer"
          >
            Réessayer
          </button>
        </div>
      ) : activeFilter === "gallery" ? (
        <section className="bg-surface border border-border-warm rounded-2xl shadow-sm p-5">
          {allMedias.length === 0 ? (
            <p className="text-center text-muted py-8">
              Aucune photo ni vidéo n&apos;a encore été partagée dans la Tribu.
            </p>
          ) : (
            <MediaGallery medias={allMedias} variant="album" />
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {displayedPosts.length === 0 ? (
            <div className="bg-surface border border-border-warm rounded-2xl p-8 text-center text-muted">
              Aucune publication ne correspond à ce filtre pour le moment.
            </div>
          ) : (
            displayedPosts.map((post, index) => (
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

          {hasMore && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="px-6 py-2.5 bg-surface border border-border-warm text-foreground font-semibold rounded-xl hover:bg-accent-soft transition-colors cursor-pointer"
              >
                Voir plus ({filteredPosts.length - visibleCount} restantes)
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
