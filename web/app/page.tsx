"use client";

import { useCallback, useEffect, useState } from "react";
import { useSocket } from "../hooks/useSocket";
import CreatePost, { Comment, Media, Post } from "./components/CreatePost";
import PostCard from "./components/PostCard";

export default function Home() {
  const socket = useSocket();
  const [posts, setPosts] = useState<Post[]>([]);

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/posts`,
        );
        const data = await response.json();
        setPosts(data);
      } catch (error) {
        console.error("Erreur lors du chargement des posts:", error);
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

  return (
    <main className="max-w-2xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8 text-gray-800">
        Flux d&apos;actualité
      </h1>

      <CreatePost onPostCreated={handlePostCreated} />

      <div className="space-y-6">
        {posts.map((post, index) => (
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
        ))}
      </div>
    </main>
  );
}
