"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth, User } from "../context/AuthContext";
import { Comment, Post } from "../components/CreatePost";
import PostCard from "../components/PostCard";



function ProfileForm({
  user,
  onSaved,
}: {
  user: User;
  onSaved: () => Promise<void>;
}) {
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [username, setUsername] = useState(user.username ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) return;

    setIsSaving(true);
    setFeedback(null);

    try {
      const payload: Record<string, string> = {};
      if (firstName.trim()) payload.firstName = firstName.trim();
      if (lastName.trim()) payload.lastName = lastName.trim();
      if (username.trim()) payload.username = username.trim();

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/auth/me`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message[0]
          : data.message || "Impossible de mettre à jour le profil.";
        throw new Error(msg);
      }

      await onSaved();
      setFeedback({
        type: "success",
        text: "Vos informations ont bien été enregistrées.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erreur inattendue.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border rounded-xl shadow-sm p-6 space-y-5"
    >
      <h2 className="text-xl font-bold text-gray-800">
        Mes informations personnelles
      </h2>

      {feedback && (
        <div
          className={`p-3 rounded-lg text-sm font-medium ${
            feedback.type === "success"
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">
            Prénom
          </label>
          <input
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Ex : André"
            className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2.5 text-base text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-1.5">
            Nom
          </label>
          <input
            type="text"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Ex : Dupont"
            className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2.5 text-base text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Nom d&apos;utilisateur (pseudo)
        </label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2.5 text-base text-gray-800 outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-1.5">
          Adresse e-mail
        </label>
        <input
          type="email"
          value={user.email ?? ""}
          disabled
          className="w-full bg-gray-100 border border-gray-200 rounded-lg px-4 py-2.5 text-base text-gray-500 cursor-not-allowed"
        />
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="bg-blue-600 text-white font-semibold px-6 py-2.5 rounded-lg hover:bg-blue-700 disabled:bg-blue-300 transition-colors cursor-pointer"
        >
          {isSaving ? "Enregistrement..." : "Enregistrer mes modifications"}
        </button>
      </div>
    </form>
  );
}

async function getMyPosts(): Promise<Post[] | null> {
  const token = localStorage.getItem("token");
  if (!token) return null;

  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/posts/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.ok ? ((await res.json()) as Post[]) : null;
  } catch (error) {
    console.error("Erreur chargement de mes posts :", error);
    return null;
  }
}


export default function DashboardPage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"posts" | "profile">("posts");
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [loading, user, router]);

    const fetchMyPosts = useCallback(async () => {
      const data = await getMyPosts();
      if (data) setMyPosts(data);
      setLoadingPosts(false);
    }, []);

    useEffect(() => {
      if (!user) return;
      let isMounted = true;

      getMyPosts().then((data) => {
        if (isMounted) {
          if (data) setMyPosts(data);
          setLoadingPosts(false);
        }
      });

      return () => {
        isMounted = false;
      };
    }, [user]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError("La photo doit peser moins de 5 Mo.");
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) return;

    setIsUploadingAvatar(true);
    setAvatarError(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/auth/me/avatar`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData,
        },
      );

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || "Échec de l'envoi de la photo.");
      }

      await refreshUser();
      await fetchMyPosts();
    } catch (err) {
      setAvatarError(
        err instanceof Error ? err.message : "Impossible de changer la photo.",
      );
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Handlers CRUD locaux pour les PostCard du Dashboard
  const handlePostUpdated = (updatedPost: Post) => {
    setMyPosts((prev) =>
      prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)),
    );
  };

  const handlePostDeleted = (postId: string) => {
    setMyPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleAnswerCreated = (answer: Comment & { postId: string }) => {
    setMyPosts((prev) =>
      prev.map((post) =>
        post.id === answer.postId
          ? { ...post, comments: [...(post.comments ?? []), answer] }
          : post,
      ),
    );
  };

  const handleAnswerUpdated = (answer: Comment & { postId: string }) => {
    setMyPosts((prev) =>
      prev.map((post) =>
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
    setMyPosts((prev) =>
      prev.map((post) =>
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

  if (loading || !user) {
    return (
      <main className="max-w-3xl mx-auto p-8">
        <div className="h-40 bg-white border rounded-xl animate-pulse" />
      </main>
    );
  }

  const fullName =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username ||
    "Membre";

  const totalCommentsReceived = myPosts.reduce(
    (sum, post) => sum + (post.comments?.length ?? 0),
    0,
  );

  return (
    <main className="max-w-3xl mx-auto p-6 sm:p-8 space-y-6">
      {/* Carte d'identité & Avatar */}
      <section className="bg-white border rounded-xl shadow-sm p-6 flex flex-col sm:flex-row items-center gap-6">
        <div className="flex flex-col items-center gap-2 shrink-0">
          {user.avatarUrl ? (
            <Image
              src={user.avatarUrl}
              alt={fullName}
              width={96}
              height={96}
              className="w-24 h-24 rounded-full object-cover border-2 border-blue-100 shadow-sm"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-blue-600 text-white text-3xl font-bold flex items-center justify-center uppercase shadow-sm">
              {fullName.charAt(0)}
            </div>
          )}

          <input
            type="file"
            accept="image/*"
            ref={fileInputRef}
            onChange={handleAvatarChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploadingAvatar}
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline disabled:opacity-50 cursor-pointer"
          >
            {isUploadingAvatar ? "Envoi en cours..." : "Changer ma photo"}
          </button>

          {avatarError && (
            <p className="text-xs text-red-600 text-center max-w-40">
              {avatarError}
            </p>
          )}
        </div>

        <div className="flex-1 text-center sm:text-left">
          <h1 className="text-2xl font-bold text-gray-900">{fullName}</h1>
          {user.email && (
            <p className="text-sm text-gray-500 mt-0.5">{user.email}</p>
          )}

          {/* Statistiques rapides */}
          <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-4">
            <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-2">
              <span className="block text-lg font-bold text-blue-600">
                {myPosts.length}
              </span>
              <span className="text-xs font-medium text-gray-600">
                {myPosts.length > 1 ? "Publications" : "Publication"}
              </span>
            </div>

            <div className="bg-gray-50 border border-gray-200 rounded-lg px-4 py-2">
              <span className="block text-lg font-bold text-blue-600">
                {totalCommentsReceived}
              </span>
              <span className="text-xs font-medium text-gray-600">
                {totalCommentsReceived > 1
                  ? "Commentaires reçus"
                  : "Commentaire reçu"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation par onglets (clair & accessible) */}
      <div className="flex gap-2 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveTab("posts")}
          className={`px-5 py-3 text-base font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "posts"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          Mes publications ({myPosts.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`px-5 py-3 text-base font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "profile"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-500 hover:text-gray-800"
          }`}
        >
          Modifier mon profil
        </button>
      </div>

      {/* Contenu de l'onglet actif */}
      {activeTab === "posts" ? (
        <section className="space-y-6">
          {loadingPosts ? (
            <div className="h-32 bg-white border rounded-xl animate-pulse" />
          ) : myPosts.length === 0 ? (
            <div className="bg-white border rounded-xl p-8 text-center space-y-3">
              <p className="text-gray-600 text-base">
                Vous n&apos;avez pas encore publié dans la Tribu.
              </p>
              <Link
                href="/"
                className="inline-block bg-blue-600 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Écrire ma première publication
              </Link>
            </div>
          ) : (
            myPosts.map((post, index) => (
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
      ) : (
        <ProfileForm
          key={`${user.firstName ?? ""}-${user.lastName ?? ""}-${user.username ?? ""}`}
          user={user}
          onSaved={async () => {
            await refreshUser();
            await fetchMyPosts();
          }}
        />
      )}
    </main>
  );
}
