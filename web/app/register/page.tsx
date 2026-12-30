"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface RegisterFormData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

type SubmitStatus =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "error"; message: string };

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

async function registerMember(payload: RegisterFormData): Promise<void> {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (response.ok) return;

  if (response.status === 409) {
    throw new Error("Un compte existe déjà avec cette adresse email.");
  }

  throw new Error(
    "Impossible de créer le compte. Vérifiez vos informations ou réessayez.",
  );
}

const INPUT_CLASS =
  "w-full px-4 py-2.5 bg-background/70 border border-border-warm rounded-xl text-foreground placeholder:text-muted outline-none focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent/25 transition-colors";

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<RegisterFormData>({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
  });
  const [status, setStatus] = useState<SubmitStatus>({ kind: "idle" });

  const isSubmitting = status.kind === "submitting";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setStatus({ kind: "submitting" });

    try {
      await registerMember({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        password: formData.password,
      });

      router.push("/login?registered=true");
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Une erreur inattendue est survenue.";
      setStatus({ kind: "error", message });
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10">
      <div className="max-w-md w-full bg-surface border border-border-warm rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="text-center mb-7">
          <h1 className="text-2xl sm:text-3xl font-bold text-accent tracking-tight">
            Rejoindre la Tribu
          </h1>
          <p className="text-sm text-muted mt-1.5">
            Créez votre compte pour partager nouvelles et souvenirs.
          </p>
        </div>

        {status.kind === "error" && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-xl mb-6 text-sm text-center font-medium"
          >
            {status.message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="firstName"
                className="block text-sm font-medium text-foreground mb-1.5"
              >
                Prénom
              </label>
              <input
                id="firstName"
                type="text"
                name="firstName"
                autoComplete="given-name"
                required
                disabled={isSubmitting}
                className={INPUT_CLASS}
                value={formData.firstName}
                onChange={handleChange}
              />
            </div>

            <div>
              <label
                htmlFor="lastName"
                className="block text-sm font-medium text-foreground mb-1.5"
              >
                Nom
              </label>
              <input
                id="lastName"
                type="text"
                name="lastName"
                autoComplete="family-name"
                required
                disabled={isSubmitting}
                className={INPUT_CLASS}
                value={formData.lastName}
                onChange={handleChange}
              />
            </div>
          </div>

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
              value={formData.email}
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
              autoComplete="new-password"
              required
              minLength={6}
              disabled={isSubmitting}
              className={INPUT_CLASS}
              value={formData.password}
              onChange={handleChange}
            />
            <p className="text-xs text-muted mt-1.5">6 caractères minimum.</p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-accent text-white font-semibold py-3 rounded-xl hover:bg-accent-hover transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer mt-2"
          >
            {isSubmitting ? "Création en cours..." : "Créer mon compte"}
          </button>
        </form>

        <p className="text-sm text-muted text-center mt-6">
          Déjà membre de la Tribu ?{" "}
          <Link
            href="/login"
            className="text-accent font-semibold hover:underline"
          >
            Se connecter
          </Link>
        </p>
      </div>
    </main>
  );
}
