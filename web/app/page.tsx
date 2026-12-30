"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSocket } from "../hooks/useSocket";
import CreatePost, {
  Author,
  Comment,
  Media,
  Post,
} from "./components/CreatePost";
import MediaGallery, { GalleryItem } from "./components/MediaGallery";
import PostCard from "./components/PostCard";

type FeedFilter = "recent" | "media" | "commented" | "gallery";

const PAGE_SIZE = 10;

function getAuthorLabel(author?: Author) {
  if (!author) return "Anonyme";
  const full = [author.firstName, author.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return full || author.username || "Anonyme";
}

export default function Home() {
  const socket = useSocket();
  const [posts, setPosts] = useState<Post[]>([]);
  const [activeFilter, setActiveFilter] = useState<FeedFilter>("recent");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

    useEffect(() => {
      const fetchPosts = async () => {
        try {
          const apiUrl = (process.env.NEXT_PUBLIC_API_URL || "").replace(
            /\/$/,
            "",
          );
          const response = await fetch(`${apiUrl}/posts`);
          if (!response.ok) {
            throw new Error(`Erreur API : ${response.status}`);
          }
          const data = await response.json();
          setPosts(Array.isArray(data) ? data : []);
        } catch (error) {
          console.error("Erreur lors du chargement des posts:", error);
          setPosts([]);
        }
      };

      fetchPosts();
    }, []);


  const handlePostCreated = useCallback((incomingPost: Post) => {
    setPosts((prevPosts) => {
      const existing = prevPosts.find((p) => p.id === incomingPost.id);
      if (existing) {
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
      }
      return [incomingPost, ...prevPosts];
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

  // Tri et filtrage réactifs (compatibles temps réel)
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

  // Album global de tous les médias de la Tribu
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
        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
    }`;

  return (
    <main className="max-w-2xl mx-auto p-6 sm:p-8">
      <h1 className="text-3xl font-bold mb-6 text-gray-800">
        Flux d&apos;actualité
      </h1>

      <CreatePost onPostCreated={handlePostCreated} />

      {/* Barre de tri et de filtres */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => handleFilterChange("recent")}
          className={filterButtonClass("recent")}
        >
          Plus récents
        </button>

        <button
          type="button"
          onClick={() => handleFilterChange("commented")}
          className={filterButtonClass("commented")}
        >
          Les plus commentés
        </button>

        <button
          type="button"
          onClick={() => handleFilterChange("media")}
          className={filterButtonClass("media")}
        >
          Posts avec médias
        </button>

        <button
          type="button"
          onClick={() => handleFilterChange("gallery")}
          className={filterButtonClass("gallery")}
        >
          Album photos &amp; vidéos ({allMedias.length})
        </button>
      </div>

      {/* Mode Album global ou Flux de publications */}
      {activeFilter === "gallery" ? (
        <section className="bg-white border rounded-xl shadow-sm p-5">
          {allMedias.length === 0 ? (
            <p className="text-center text-gray-500 py-8">
              Aucune photo ni vidéo n&apos;a encore été partagée dans la Tribu.
            </p>
          ) : (
            <MediaGallery medias={allMedias} variant="album" />
          )}
        </section>
      ) : (
        <div className="space-y-6">
          {displayedPosts.length === 0 ? (
            <div className="bg-white border rounded-xl p-8 text-center text-gray-500">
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
                className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Voir plus de publications ({filteredPosts.length - visibleCount}{" "}
                restantes)
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
