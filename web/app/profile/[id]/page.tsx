"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { Comment, Post } from "../../components/CreatePost";
import PostCard from "../../components/PostCard";

interface PublicProfile {
  id: string;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
  posts: Post[];
}

async function fetchPublicProfile(id: string): Promise<PublicProfile | null> {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/${id}`);
    if (!res.ok) return null;
    return (await res.json()) as PublicProfile;
  } catch (err) {
    console.error("Erreur chargement profil :", err);
    return null;
  }
}

export default function PublicProfilePage() {
  const params = useParams<{ id: string }>();
  const { user: currentUser } = useAuth();

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!params?.id) return;
    let isMounted = true;

    fetchPublicProfile(params.id).then((data) => {
      if (isMounted) {
        setProfile(data);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [params?.id]);

  const handlePostUpdated = (updatedPost: Post) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === updatedPost.id ? updatedPost : p,
            ),
          }
        : prev,
    );
  };

  const handlePostDeleted = (postId: string) => {
    setProfile((prev) =>
      prev
        ? { ...prev, posts: prev.posts.filter((p) => p.id !== postId) }
        : prev,
    );
  };

  const handleAnswerCreated = (answer: Comment & { postId: string }) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((post) =>
              post.id === answer.postId
                ? { ...post, comments: [...(post.comments ?? []), answer] }
                : post,
            ),
          }
        : prev,
    );
  };

  const handleAnswerUpdated = (answer: Comment & { postId: string }) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((post) =>
              post.id === answer.postId
                ? {
                    ...post,
                    comments: (post.comments ?? []).map((c) =>
                      c.id === answer.id ? answer : c,
                    ),
                  }
                : post,
            ),
          }
        : prev,
    );
  };

  const handleAnswerDeleted = (payload: { id: string; postId: string }) => {
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((post) =>
              post.id === payload.postId
                ? {
                    ...post,
                    comments: (post.comments ?? []).filter(
                      (c) => c.id !== payload.id,
                    ),
                  }
                : post,
            ),
          }
        : prev,
    );
  };

  if (loading) {
    return (
      <main className="max-w-3xl mx-auto p-8 space-y-6">
        <div className="h-36 bg-white border rounded-xl animate-pulse" />
        <div className="h-48 bg-white border rounded-xl animate-pulse" />
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="max-w-3xl mx-auto p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold text-gray-800">Profil introuvable</h1>
        <Link
          href="/"
          className="inline-block bg-blue-600 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-blue-700"
        >
          Retourner au flux
        </Link>
      </main>
    );
  }

  const fullName =
    [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim() ||
    profile.username ||
    "Membre";

  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString("fr-FR", {
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <main className="max-w-3xl mx-auto p-6 sm:p-8 space-y-6">
      <section className="bg-white border rounded-xl shadow-sm p-6 flex flex-col sm:flex-row items-center gap-6">
        {profile.avatarUrl ? (
          <Image
            src={profile.avatarUrl}
            alt={fullName}
            width={96}
            height={96}
            className="w-24 h-24 rounded-full object-cover border-2 border-blue-100 shadow-sm shrink-0"
          />
        ) : (
          <div className="w-24 h-24 rounded-full bg-blue-600 text-white text-3xl font-bold flex items-center justify-center uppercase shadow-sm shrink-0">
            {fullName.charAt(0)}
          </div>
        )}

        <div className="flex-1 text-center sm:text-left">
          <h1 className="text-2xl font-bold text-gray-900">{fullName}</h1>
          {memberSince && (
            <p className="text-sm text-gray-500 mt-0.5">
              Membre depuis {memberSince}
            </p>
          )}
          <p className="text-sm font-medium text-blue-600 mt-2">
            {profile.posts.length}{" "}
            {profile.posts.length > 1 ? "publications" : "publication"}
          </p>
        </div>

        {currentUser?.id === profile.id && (
          <Link
            href="/dashboard"
            className="px-4 py-2 text-sm font-semibold border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
          >
            Gérer mon profil
          </Link>
        )}
      </section>

      <section className="space-y-6">
        <h2 className="text-xl font-bold text-gray-800">
          Publications de {profile.firstName || fullName}
        </h2>

        {profile.posts.length === 0 ? (
          <div className="bg-white border rounded-xl p-8 text-center text-gray-500">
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
