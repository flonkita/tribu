"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth, User } from "../context/AuthContext";
import { Comment, Post } from "../components/CreatePost";
import PostCard from "../components/PostCard";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

type DashboardTab = "posts" | "profile";

type PostsStatus =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready" };

type ProfileFormStatus =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "success"; message: string }
  | { kind: "error"; message: string };

interface ProfileUpdatePayload {
  firstName?: string;
  lastName?: string;
  username?: string;
}

class UnauthorizedError extends Error {
  constructor() {
    super("Votre session a expiré. Veuillez vous reconnecter.");
  }
}

async function extractApiErrorMessage(
  response: Response,
  fallback: string,
): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("message" in body)) {
      return fallback;
    }
    const { message } = body as { message: unknown };
    if (Array.isArray(message) && typeof message[0] === "string") {
      return message[0];
    }
    if (typeof message === "string" && message.trim()) {
      return message;
    }
  } catch {
    // Corps de réponse non-JSON (ex. erreur proxy 502)
  }
  return fallback;
}

async function fetchMyPostsFromApi(signal: AbortSignal): Promise<Post[]> {
  const token = localStorage.getItem("token");
  if (!token) throw new UnauthorizedError();

  const response = await fetch(`${API_URL}/posts/me`, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });

  if (response.status === 401) throw new UnauthorizedError();
  if (!response.ok) {
    throw new Error("Impossible de charger vos publications pour le moment.");
  }

  const data: unknown = await response.json();
  return Array.isArray(data) ? (data as Post[]) : [];
}

async function updateMyProfileApi(
  payload: ProfileUpdatePayload,
): Promise<void> {
  const token = localStorage.getItem("token");
  if (!token) throw new UnauthorizedError();

  const response = await fetch(`${API_URL}/auth/me`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  if (response.status === 401) throw new UnauthorizedError();
  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      "Impossible de mettre à jour le profil.",
    );
    throw new Error(message);
  }
}

async function uploadAvatarApi(file: File): Promise<void> {
  const token = localStorage.getItem("token");
  if (!token) throw new UnauthorizedError();

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API_URL}/auth/me/avatar`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  if (response.status === 401) throw new UnauthorizedError();
  if (!response.ok) {
    const message = await extractApiErrorMessage(
      response,
      "Échec de l'envoi de la photo.",
    );
    throw new Error(message);
  }
}

const INPUT_CLASS =
  "w-full bg-background/70 border border-border-warm rounded-xl px-4 py-2.5 text-base text-foreground placeholder:text-muted outline-none focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors";

function ProfileForm({
  user,
  onSaved,
  onSessionExpired,
}: {
  user: User;
  onSaved: () => Promise<void>;
  onSessionExpired: () => void;
}) {
  const [firstName, setFirstName] = useState(user.firstName ?? "");
  const [lastName, setLastName] = useState(user.lastName ?? "");
  const [username, setUsername] = useState(user.username ?? "");
  const [status, setStatus] = useState<ProfileFormStatus>({ kind: "idle" });

  const isSaving = status.kind === "saving";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const payload: ProfileUpdatePayload = {};
    if (firstName.trim()) payload.firstName = firstName.trim();
    if (lastName.trim()) payload.lastName = lastName.trim();
    if (username.trim()) payload.username = username.trim();

    setStatus({ kind: "saving" });

    try {
      await updateMyProfileApi(payload);
      await onSaved();
      setStatus({
        kind: "success",
        message: "Vos informations ont bien été enregistrées.",
      });
    } catch (error: unknown) {
      if (error instanceof UnauthorizedError) {
        onSessionExpired();
        return;
      }
      setStatus({
        kind: "error",
        message: error instanceof Error ? error.message : "Erreur inattendue.",
      });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-surface border border-border-warm rounded-2xl shadow-sm p-6 space-y-5"
    >
      <h2 className="text-xl font-bold text-foreground">
        Mes informations personnelles
      </h2>

      {status.kind === "success" && (
        <div
          role="status"
          className="p-3.5 rounded-xl text-sm font-medium bg-emerald-50 text-emerald-800 border border-emerald-200"
        >
          {status.message}
        </div>
      )}

      {status.kind === "error" && (
        <div
          role="alert"
          className="p-3.5 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200"
        >
          {status.message}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="dashboard-firstName"
            className="block text-sm font-semibold text-foreground mb-1.5"
          >
            Prénom
          </label>
          <input
            id="dashboard-firstName"
            type="text"
            autoComplete="given-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Ex : André"
            disabled={isSaving}
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label
            htmlFor="dashboard-lastName"
            className="block text-sm font-semibold text-foreground mb-1.5"
          >
            Nom
          </label>
          <input
            id="dashboard-lastName"
            type="text"
            autoComplete="family-name"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Ex : Dupont"
            disabled={isSaving}
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="dashboard-username"
          className="block text-sm font-semibold text-foreground mb-1.5"
        >
          Nom d&apos;utilisateur (pseudo)
        </label>
        <input
          id="dashboard-username"
          type="text"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={isSaving}
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label
          htmlFor="dashboard-email"
          className="block text-sm font-semibold text-foreground mb-1.5"
        >
          Adresse e-mail
        </label>
        <input
          id="dashboard-email"
          type="email"
          value={user.email ?? ""}
          disabled
          className="w-full bg-background border border-border-warm rounded-xl px-4 py-2.5 text-base text-muted cursor-not-allowed"
        />
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="w-full sm:w-auto bg-accent text-white font-semibold px-6 py-2.5 rounded-xl hover:bg-accent-hover disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {isSaving ? "Enregistrement..." : "Enregistrer mes modifications"}
        </button>
      </div>
    </form>
  );
}

export default function DashboardPage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<DashboardTab>("posts");
  const [myPosts, setMyPosts] = useState<Post[]>([]);
  const [postsStatus, setPostsStatus] = useState<PostsStatus>({
    kind: "loading",
  });
  const [reloadCount, setReloadCount] = useState(0);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const userId = user?.id;

  const handleSessionExpired = () => {
    localStorage.removeItem("token");
    router.push("/login?expired=true");
  };

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!userId) return;

    const controller = new AbortController();

    fetchMyPostsFromApi(controller.signal)
      .then((loadedPosts) => {
        setMyPosts(loadedPosts);
        setPostsStatus({ kind: "ready" });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (error instanceof UnauthorizedError) {
          localStorage.removeItem("token");
          router.push("/login?expired=true");
          return;
        }
        console.error("Erreur chargement de mes posts :", error);
        setPostsStatus({
          kind: "error",
          message:
            error instanceof Error
              ? error.message
              : "Impossible de charger vos publications.",
        });
      });

    return () => controller.abort();
  }, [userId, reloadCount, router]);

  const triggerPostsReload = () => {
    setPostsStatus({ kind: "loading" });
    setReloadCount((prev) => prev + 1);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      setAvatarError("La photo doit peser moins de 5 Mo.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsUploadingAvatar(true);
    setAvatarError(null);

    try {
      await uploadAvatarApi(file);
      await refreshUser();
      setReloadCount((prev) => prev + 1);
    } catch (error: unknown) {
      if (error instanceof UnauthorizedError) {
        handleSessionExpired();
        return;
      }
      setAvatarError(
        error instanceof Error
          ? error.message
          : "Impossible de changer la photo.",
      );
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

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
      <main className="max-w-3xl mx-auto px-4 py-6 sm:p-8">
        <div className="h-44 bg-surface border border-border-warm rounded-2xl animate-pulse" />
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
    <main className="max-w-3xl mx-auto px-4 py-6 sm:p-8 space-y-6">
      {/* Carte d'identité & Avatar */}
      <section className="bg-surface border border-border-warm rounded-2xl shadow-sm p-6 flex flex-col sm:flex-row items-center gap-6">
        <div className="flex flex-col items-center gap-2.5 shrink-0">
          {user.avatarUrl ? (
            <Image
              src={user.avatarUrl}
              alt={fullName}
              width={96}
              height={96}
              className="w-24 h-24 rounded-full object-cover border-2 border-border-warm shadow-sm"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-accent text-white text-3xl font-bold flex items-center justify-center uppercase shadow-sm">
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
            className="text-sm font-semibold text-accent hover:text-accent-hover hover:underline disabled:opacity-50 cursor-pointer"
          >
            {isUploadingAvatar ? "Envoi en cours..." : "Changer ma photo"}
          </button>

          {avatarError && (
            <p
              role="alert"
              className="text-xs text-red-700 font-medium text-center max-w-44"
            >
              {avatarError}
            </p>
          )}
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <h1 className="text-2xl font-bold text-foreground truncate">
            {fullName}
          </h1>
          {user.email && (
            <p className="text-sm text-muted mt-0.5 truncate">{user.email}</p>
          )}

          {/* Statistiques rapides */}
          <div className="mt-4 flex flex-wrap justify-center sm:justify-start gap-3">
            <div className="bg-accent-soft/75 border border-border-warm rounded-xl px-4 py-2">
              <span className="block text-lg font-bold text-accent">
                {myPosts.length}
              </span>
              <span className="text-xs font-medium text-muted">
                {myPosts.length > 1 ? "Publications" : "Publication"}
              </span>
            </div>

            <div className="bg-accent-soft/75 border border-border-warm rounded-xl px-4 py-2">
              <span className="block text-lg font-bold text-accent">
                {totalCommentsReceived}
              </span>
              <span className="text-xs font-medium text-muted">
                {totalCommentsReceived > 1
                  ? "Commentaires reçus"
                  : "Commentaire reçu"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation par onglets */}
      <div className="flex gap-2 border-b border-border-warm">
        <button
          type="button"
          aria-pressed={activeTab === "posts"}
          onClick={() => setActiveTab("posts")}
          className={`px-4 sm:px-5 py-3 text-sm sm:text-base font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "posts"
              ? "border-accent text-accent"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          Mes publications ({myPosts.length})
        </button>

        <button
          type="button"
          aria-pressed={activeTab === "profile"}
          onClick={() => setActiveTab("profile")}
          className={`px-4 sm:px-5 py-3 text-sm sm:text-base font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "profile"
              ? "border-accent text-accent"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          Modifier mon profil
        </button>
      </div>

      {/* Contenu de l'onglet actif */}
      {activeTab === "posts" ? (
        <section className="space-y-6">
          {postsStatus.kind === "loading" ? (
            <div className="h-36 bg-surface border border-border-warm rounded-2xl animate-pulse" />
          ) : postsStatus.kind === "error" ? (
            <div className="bg-surface border border-border-warm rounded-2xl p-8 text-center space-y-3">
              <p className="text-foreground font-medium">
                {postsStatus.message}
              </p>
              <button
                type="button"
                onClick={triggerPostsReload}
                className="px-5 py-2 bg-accent text-white text-sm font-semibold rounded-xl hover:bg-accent-hover transition-colors cursor-pointer"
              >
                Réessayer
              </button>
            </div>
          ) : myPosts.length === 0 ? (
            <div className="bg-surface border border-border-warm rounded-2xl p-8 text-center space-y-4">
              <p className="text-muted text-base">
                Vous n&apos;avez pas encore publié dans la Tribu.
              </p>
              <Link
                href="/"
                className="inline-block bg-accent text-white font-semibold px-5 py-2.5 rounded-xl hover:bg-accent-hover transition-colors"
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
          onSessionExpired={handleSessionExpired}
          onSaved={async () => {
            await refreshUser();
            setReloadCount((prev) => prev + 1);
          }}
        />
      )}
    </main>
  );
}
