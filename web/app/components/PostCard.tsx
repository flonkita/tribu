"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Author, Comment, Post } from "./CreatePost";
import { formatExactDate, formatRelativeDate } from "../utils/formatDate";


interface PostCardProps {
  post: Post;
  isFirst?: boolean;
  onPostUpdated?: (updatedPost: Post) => void;
  onPostDeleted?: (postId: string) => void;
  onAnswerCreated?: (answer: Comment & { postId: string }) => void;
  onAnswerUpdated?: (answer: Comment & { postId: string }) => void;
  onAnswerDeleted?: (payload: { id: string; postId: string }) => void;
}

function formatFullName(author?: Author) {
  if (!author) return "Anonyme";
  const fullName = [author.firstName, author.lastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  return fullName || author.username || "Anonyme";
}

export default function PostCard({
  post,
  isFirst = false,
  onPostUpdated,
  onPostDeleted,
  onAnswerCreated,
  onAnswerUpdated,
  onAnswerDeleted,
}: PostCardProps) {
  const { user } = useAuth();

  // États pour l'édition/suppression du post
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [editPostContent, setEditPostContent] = useState(post.content);
  const [isSavingPost, setIsSavingPost] = useState(false);

  // États pour l'ajout d'un commentaire
  const [newComment, setNewComment] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // États pour l'édition d'un commentaire
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentContent, setEditCommentContent] = useState("");

  const [error, setError] = useState<string | null>(null);

  const isPostOwner = Boolean(user && post.authorId === user.id);

  // --- ACTIONS SUR LE POST ---

  const handleSavePost = async () => {
    const token = localStorage.getItem("token");
    if (!token || !editPostContent.trim()) return;

    setIsSavingPost(true);
    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/posts/${post.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ content: editPostContent.trim() }),
        },
      );

      if (!res.ok) throw new Error("Impossible de modifier la publication.");

      const updatedPost: Post = await res.json();
      onPostUpdated?.(updatedPost);
      setIsEditingPost(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la modification.",
      );
    } finally {
      setIsSavingPost(false);
    }
  };

  const handleDeletePost = async () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    if (!window.confirm("Supprimer cette publication et ses médias ?")) return;

    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/posts/${post.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!res.ok) throw new Error("Impossible de supprimer la publication.");

      onPostDeleted?.(post.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la suppression.",
      );
    }
  };

  // --- ACTIONS SUR LES COMMENTAIRES ---

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token || !newComment.trim()) return;

    setIsSubmittingComment(true);
    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/posts/${post.id}/answers`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ content: newComment.trim() }),
        },
      );

      if (!res.ok) throw new Error("Impossible d'envoyer le commentaire.");

      const created: Comment & { postId: string } = await res.json();
      onAnswerCreated?.(created);
      setNewComment("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'envoi.");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleSaveComment = async (commentId: string) => {
    const token = localStorage.getItem("token");
    if (!token || !editCommentContent.trim()) return;

    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/posts/${post.id}/answers/${commentId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ content: editCommentContent.trim() }),
        },
      );

      if (!res.ok) throw new Error("Impossible de modifier le commentaire.");

      const updated: Comment & { postId: string } = await res.json();
      onAnswerUpdated?.(updated);
      setEditingCommentId(null);
      setEditCommentContent("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la modification.",
      );
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const token = localStorage.getItem("token");
    if (!token) return;
    if (!window.confirm("Supprimer ce commentaire ?")) return;

    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/posts/${post.id}/answers/${commentId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      if (!res.ok) throw new Error("Impossible de supprimer le commentaire.");

      onAnswerDeleted?.({ id: commentId, postId: post.id });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de la suppression.",
      );
    }
  };

  return (
    <article className="p-6 bg-white border rounded-xl shadow-sm">
      {/* En-tête du post */}
      <div className="flex items-center justify-between mb-3">
        <Link
          href={
            post.authorId
              ? user?.id === post.authorId
                ? "/dashboard"
                : `/profile/${post.authorId}`
              : "#"
          }
          className="flex items-center gap-3 group"
        >
          {post.author?.avatarUrl ? (
            <Image
              src={post.author.avatarUrl}
              alt={formatFullName(post.author)}
              width={40}
              height={40}
              className="w-10 h-10 rounded-full object-cover border border-gray-200"
            />
          ) : (
            <span className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 text-sm font-bold flex items-center justify-center uppercase">
              {formatFullName(post.author).charAt(0)}
            </span>
          )}
          <div>
            <div className="font-semibold text-blue-600 text-base leading-tight group-hover:underline">
              {formatFullName(post.author)}
            </div>
            {post.createdAt && (
              <time
                dateTime={post.createdAt}
                title={formatExactDate(post.createdAt)}
                className="text-xs text-gray-400"
              >
                {formatRelativeDate(post.createdAt)}
              </time>
            )}
          </div>
        </Link>

        {isPostOwner && !isEditingPost && (
          <div className="flex items-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setEditPostContent(post.content);
                setIsEditingPost(true);
              }}
              className="text-gray-500 hover:text-blue-600 transition-colors cursor-pointer"
            >
              Modifier
            </button>
            <button
              type="button"
              onClick={handleDeletePost}
              className="text-gray-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              Supprimer
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="mb-3 text-xs font-medium text-red-600">{error}</p>
      )}

      {/* Contenu du post (affichage ou édition inline) */}
      {isEditingPost ? (
        <div className="mb-4 space-y-2">
          <textarea
            value={editPostContent}
            onChange={(e) => setEditPostContent(e.target.value)}
            rows={3}
            disabled={isSavingPost}
            className="w-full bg-gray-50 border border-gray-300 rounded-lg p-3 text-gray-800 outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditingPost(false)}
              disabled={isSavingPost}
              className="px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSavePost}
              disabled={isSavingPost || !editPostContent.trim()}
              className="px-4 py-1.5 text-sm font-semibold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-blue-300 cursor-pointer"
            >
              {isSavingPost ? "Enregistrement..." : "Enregistrer"}
            </button>
          </div>
        </div>
      ) : (
        <p className="text-gray-700 whitespace-pre-wrap mb-4">{post.content}</p>
      )}

      {/* Zone des médias */}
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
                priority={isFirst}
                className="w-full rounded-lg max-h-96 object-cover"
              />
            ),
          )}
        </div>
      )}

      {/* Zone des commentaires */}
      <div className="mt-6 pt-4 border-t border-gray-100 space-y-3">
        {post.comments && post.comments.length > 0 && (
          <div className="space-y-2.5">
            {post.comments.map((comment) => {
              const isCommentOwner = Boolean(
                user && comment.authorId === user.id,
              );
              const isEditingThis = editingCommentId === comment.id;

                            return (
                              <div
                                key={comment.id}
                                className="bg-gray-50 p-3 rounded-lg text-sm"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <Link
                                        href={
                                          comment.authorId
                                            ? user?.id === comment.authorId
                                              ? "/dashboard"
                                              : `/profile/${comment.authorId}`
                                            : "#"
                                        }
                                        className="font-semibold text-blue-600 hover:underline"
                                      >
                                        {formatFullName(comment.author)}
                                      </Link>
                                      {comment.createdAt && (
                                        <time
                                          dateTime={comment.createdAt}
                                          title={formatExactDate(
                                            comment.createdAt,
                                          )}
                                          className="text-xs text-gray-400"
                                        >
                                          ·{" "}
                                          {formatRelativeDate(
                                            comment.createdAt,
                                          )}
                                        </time>
                                      )}
                                    </div>

                                    {isEditingThis ? (
                                      <div className="mt-2 flex gap-2">
                                        <input
                                          type="text"
                                          value={editCommentContent}
                                          onChange={(e) =>
                                            setEditCommentContent(
                                              e.target.value,
                                            )
                                          }
                                          className="flex-1 bg-white border border-gray-300 rounded-md px-2.5 py-1 text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleSaveComment(comment.id)
                                          }
                                          className="px-2.5 py-1 bg-blue-600 text-white text-xs font-semibold rounded-md hover:bg-blue-700 cursor-pointer"
                                        >
                                          OK
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingCommentId(null)
                                          }
                                          className="px-2.5 py-1 text-gray-600 text-xs hover:bg-gray-200 rounded-md cursor-pointer"
                                        >
                                          Annuler
                                        </button>
                                      </div>
                                    ) : (
                                      <p className="text-gray-700 mt-1 whitespace-pre-wrap">
                                        {comment.content}
                                      </p>
                                    )}
                                  </div>

                                  {isCommentOwner && !isEditingThis && (
                                    <div className="flex items-center gap-2 text-xs shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCommentId(comment.id);
                                          setEditCommentContent(
                                            comment.content,
                                          );
                                        }}
                                        className="text-gray-400 hover:text-blue-600 cursor-pointer"
                                      >
                                        Modifier
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteComment(comment.id)
                                        }
                                        className="text-gray-400 hover:text-red-600 cursor-pointer"
                                      >
                                        Supprimer
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );

            })}
          </div>
        )}

        {/* Formulaire d'ajout de commentaire */}
        {user ? (
          <form onSubmit={handleAddComment} className="flex gap-2 pt-1">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Écrire un commentaire..."
              disabled={isSubmittingComment}
              className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={isSubmittingComment || !newComment.trim()}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:bg-blue-300 transition-colors cursor-pointer"
            >
              Envoyer
            </button>
          </form>
        ) : (
          <p className="text-xs text-gray-500 pt-1">
            <Link href="/login" className="text-blue-600 hover:underline">
              Connecte-toi
            </Link>{" "}
            pour commenter cette publication.
          </p>
        )}
      </div>
    </article>
  );
}
