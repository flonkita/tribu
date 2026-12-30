"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth } from "../context/AuthContext";

interface LoginCredentials {
  email: string;
  password: string;
}

type SubmitStatus =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "error"; message: string };

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

async function authenticateMember(
  credentials: LoginCredentials,
): Promise<string> {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  });

  if (response.status === 401) {
    throw new Error("Email ou mot de passe incorrect.");
  }

  if (!response.ok) {
    throw new Error(
      "Impossible de vous connecter pour le moment. Réessayez dans quelques instants.",
    );
  }

  const payload: unknown = await response.json();
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("access_token" in payload) ||
    typeof payload.access_token !== "string" ||
    !payload.access_token
  ) {
    throw new Error("Réponse d'authentification invalide.");
  }

  return payload.access_token;
}

const INPUT_CLASS =
  "w-full px-4 py-2.5 bg-background/70 border border-border-warm rounded-xl text-foreground placeholder:text-muted outline-none focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [credentials, setCredentials] = useState<LoginCredentials>({
    email: "",
    password: "",
  });
  const [status, setStatus] = useState<SubmitStatus>({ kind: "idle" });

  const { refreshUser } = useAuth(); 
  const isRegistered = searchParams.get("registered") === "true";
  const isExpired = searchParams.get("expired") === "true";
  const isSubmitting = status.kind === "submitting";


  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setCredentials((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setStatus({ kind: "submitting" });

    try {
      const accessToken = await authenticateMember({
        email: credentials.email.trim(),
        password: credentials.password,
      });

      localStorage.setItem("token", accessToken);
      await refreshUser();
      router.push("/");

    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Une erreur inattendue est survenue.";
      setStatus({ kind: "error", message });
    }
  };

  return (
    <div className="max-w-md w-full bg-surface border border-border-warm rounded-2xl shadow-sm p-6 sm:p-8">
      <div className="text-center mb-7">
        <h1 className="text-2xl sm:text-3xl font-bold text-accent tracking-tight">
          Connexion à la Tribu
        </h1>
        <p className="text-sm text-muted mt-1.5">
          Ravi de vous revoir parmi nous.
        </p>
      </div>

      {isRegistered && status.kind === "idle" && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-xl mb-6 text-sm text-center font-medium"
        >
          Compte créé avec succès ! Vous pouvez maintenant vous connecter.
        </div>
      )}

      {isExpired && status.kind === "idle" && (
        <div
          role="status"
          className="bg-accent-soft border border-border-warm text-foreground p-3.5 rounded-xl mb-6 text-sm text-center font-medium"
        >
          Votre session a expiré. Veuillez vous reconnecter.
        </div>
      )}

      {status.kind === "error" && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-xl mb-6 text-sm text-center font-medium"
        >
          {status.message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            Adresse email
          </label>
          <input
            id="email"
            type="email"
            name="email"
            autoComplete="email"
            required
            disabled={isSubmitting}
            className={INPUT_CLASS}
            value={credentials.email}
            onChange={handleChange}
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-foreground mb-1.5"
          >
            Mot de passe
          </label>
          <input
            id="password"
            type="password"
            name="password"
            autoComplete="current-password"
            required
            disabled={isSubmitting}
            className={INPUT_CLASS}
            value={credentials.password}
            onChange={handleChange}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-accent text-white font-semibold py-3 rounded-xl hover:bg-accent-hover transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer mt-2"
        >
          {isSubmitting ? "Connexion en cours..." : "Se connecter"}
        </button>
      </form>

      <p className="text-sm text-muted text-center mt-6">
        Pas encore de compte ?{" "}
        <Link
          href="/register"
          className="text-accent font-semibold hover:underline"
        >
          Rejoindre la Tribu
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <Suspense
        fallback={
          <div className="max-w-md w-full h-96 bg-surface border border-border-warm rounded-2xl animate-pulse" />
        }
      >
        <LoginForm />
      </Suspense>
    </main>
  );
}
