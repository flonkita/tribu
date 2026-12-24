"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useSocket } from "../hooks/useSocket";
import CreatePost, { Comment, Media, Post } from "./components/CreatePost";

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

  // Fusion sécurisée : évite les doublons ET protège les médias déjà chargés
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

  // Écoute des événements temps réel
  useEffect(() => {
    if (!socket) return;

    const onNewPost = (incomingPost: Post) => {
      handlePostCreated(incomingPost);
    };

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

    const onNewAnswer = (incomingComment: Comment & { postId: string }) => {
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
    };

    socket.on("newPost", onNewPost);
    socket.on("newMedia", onNewMedia);
    socket.on("newAnswer", onNewAnswer);

    return () => {
      socket.off("newPost", onNewPost);
      socket.off("newMedia", onNewMedia);
      socket.off("newAnswer", onNewAnswer);
    };
  }, [socket, handlePostCreated]);
  return (
    <main className="max-w-2xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-8 text-gray-800">
        Flux d&apos;actualité
      </h1>

      <CreatePost onPostCreated={handlePostCreated} />

      <div className="space-y-6">
        {posts.map((post, index) => (
          <div
            key={post.id}
            className="p-6 bg-white border rounded-xl shadow-sm"
          >
            <div className="font-semibold text-blue-600 mb-2">
              @{post.author?.username || "Anonyme"}
            </div>
            <p className="text-gray-700 whitespace-pre-wrap mb-4">
              {post.content}
            </p>

            {post.medias && post.medias.length > 0 && (
              <div className="mt-4 grid gap-2">
                {post.medias.map((item) =>
                  item.type === "VIDEO" ? (
                    <video
                      key={item.id}
                      src={item.url}
                      controls
                      className="w-full rounded-lg max-h-96 object-cover bg-black"
                    />
                  ) : (
                    <Image
                      key={item.id}
                      src={item.url}
                      alt="Média du post"
                      width={800}
                      height={600}
                      priority={index === 0}
                      className="w-full rounded-lg max-h-96 object-cover"
                    />
                  ),
                )}
              </div>
            )}

            {post.comments && post.comments.length > 0 && (
              <div className="mt-6 pt-4 border-t border-gray-100 space-y-3">
                {post.comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="bg-gray-50 p-3 rounded-lg text-sm"
                  >
                    <span className="font-semibold text-blue-600 mr-2">
                      @{comment.author?.username || "Anonyme"}
                    </span>
                    <span className="text-gray-700">{comment.content}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
