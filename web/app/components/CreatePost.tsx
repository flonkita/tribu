"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";

const MAX_FILES = 5;
const MAX_FILE_SIZE_MB = 50;

export interface Media {
  id: string;
  url: string;
  type: string;
}

export interface Author {
  avatarUrl?: string | null;
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

export interface Comment {
  id: string;
  content: string;
  authorId?: string;
  postId?: string;
  author?: Author;
  createdAt?: string;
}

export interface Post {
  id: string;
  content: string;
  authorId?: string;
  createdAt?: string;
  author?: Author;
  medias?: Media[];
  comments?: Comment[];
}



interface CreatePostProps {
  onPostCreated?: (post: Post) => void;
}

export default function CreatePost({ onPostCreated }: CreatePostProps) {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ url: string; type: string }[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);


  const previewsRef = useRef(previews);

  useEffect(() => {
    previewsRef.current = previews;
  }, [previews]);

  useEffect(() => {
    return () => {
      previewsRef.current.forEach((preview) =>
        URL.revokeObjectURL(preview.url),
      );
    };
  }, []);


  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    if (!e.target.files) return;

    const filesArray = Array.from(e.target.files);

    if (selectedFiles.length + filesArray.length > MAX_FILES) {
      setErrorMessage(
        `Vous ne pouvez pas ajouter plus de ${MAX_FILES} fichiers.`,
      );
      return;
    }

    const isTooBig = filesArray.some(
      (file) => file.size > MAX_FILE_SIZE_MB * 1024 * 1024,
    );
    if (isTooBig) {
      setErrorMessage(
        `Chaque fichier doit peser moins de ${MAX_FILE_SIZE_MB} Mo.`,
      );
      return;
    }

    setSelectedFiles((prev) => [...prev, ...filesArray]);

    const newPreviews = filesArray.map((file) => ({
      url: URL.createObjectURL(file),
      type: file.type.startsWith("video/") ? "VIDEO" : "IMAGE",
    }));

    setPreviews((prev) => [...prev, ...newPreviews]);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeMedia = (indexToRemove: number) => {
    URL.revokeObjectURL(previews[indexToRemove].url);
    setSelectedFiles((prev) =>
      prev.filter((_, index) => index !== indexToRemove),
    );
    setPreviews((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const resetForm = () => {
    setContent("");
    previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    setSelectedFiles([]);
    setPreviews([]);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Création de la publication texte
      const postRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/posts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content }),
      });

      if (postRes.status === 401) {
        localStorage.removeItem("token");
        router.push("/login?expired=true");
        throw new Error("Votre session a expiré. Veuillez vous reconnecter.");
      }

      if (!postRes.ok) {
        throw new Error("Impossible de créer la publication.");
      }

      const newPost = await postRes.json();

      // 2. Envoi des médias en parallèle
      let uploadedMedias: Media[] = [];

      if (selectedFiles.length > 0) {
        const uploadPromises = selectedFiles.map(async (file) => {
          const formData = new FormData();
          formData.append("file", file);

          const res = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL}/posts/${newPost.id}/media`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
              },
              body: formData,
            },
          );

          if (!res.ok) {
            throw new Error(`Échec de l'envoi pour : ${file.name}`);
          }

          return res.json();
        });

        uploadedMedias = await Promise.all(uploadPromises);
      }

      // 3. Assemblage du post complet pour affichage instantané
      const completePost: Post = {
        ...newPost,
        medias: uploadedMedias,
        comments: newPost.comments ?? [],
      };

      onPostCreated?.(completePost);
      resetForm();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Une erreur inattendue est survenue.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

    return (
      <div className="bg-surface border border-border-warm rounded-2xl shadow-sm p-5 sm:p-6 mb-6">
        <form onSubmit={handleSubmit}>
          <textarea
            className="w-full bg-background/70 border border-border-warm rounded-xl p-4 outline-none focus:bg-surface focus:border-accent focus:ring-2 focus:ring-accent/25 resize-none text-foreground placeholder:text-muted text-base sm:text-lg transition-colors"
            rows={3}
            placeholder="Quoi de neuf dans la Tribu ?"
            aria-label="Nouvelle publication"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            disabled={isSubmitting}
          />

          {errorMessage && (
            <div className="mt-2 text-sm text-red-700 font-medium">
              {errorMessage}
            </div>
          )}

          {previews.length > 0 && (
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              {previews.map((preview, index) => (
                <div
                  key={preview.url}
                  className="relative group rounded-xl overflow-hidden border border-border-warm aspect-square bg-black"
                >
                  {preview.type === "VIDEO" ? (
                    <video
                      src={preview.url}
                      className="w-full h-full object-cover"
                      controls
                    />
                  ) : (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={preview.url}
                      alt={`Aperçu ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  )}

                  {!isSubmitting && (
                    <button
                      type="button"
                      onClick={() => removeMedia(index)}
                      title="Retirer ce média"
                      aria-label="Retirer ce média"
                      className="absolute top-2 right-2 bg-red-700 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold shadow-md hover:bg-red-800 transition-colors cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <input
            type="file"
            multiple
            accept="image/*,video/*"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            disabled={isSubmitting}
          />

          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mt-4 pt-4 border-t border-border-warm/70">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSubmitting}
              className="w-full sm:w-auto flex items-center justify-center text-foreground hover:text-accent bg-accent-soft/75 hover:bg-accent-soft border border-border-warm/60 px-4 py-2.5 rounded-xl transition-colors font-medium disabled:opacity-50 cursor-pointer"
            >
              <span className="text-lg mr-2" aria-hidden="true">
                📷
              </span>
              Ajouter des photos / vidéos
            </button>

            <button
              type="submit"
              disabled={!content.trim() || isSubmitting}
              className="w-full sm:w-auto bg-accent text-white font-semibold py-2.5 px-6 rounded-xl hover:bg-accent-hover transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting ? "Publication en cours..." : "Publier"}
            </button>
          </div>
        </form>
      </div>
    );

}
