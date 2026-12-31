"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export interface GalleryItem {
  id: string;
  url: string;
  type: string;
  caption?: string;
  authorName?: string;
}

interface MediaGalleryProps {
  medias: GalleryItem[];
  priority?: boolean;
  variant?: "post" | "album";
}

export default function MediaGallery({
  medias,
  priority = false,
  variant = "post",
}: MediaGalleryProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const total = medias.length;

  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveIndex(null);
      } else if (e.key === "ArrowRight" && total > 1) {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % total));
      } else if (e.key === "ArrowLeft" && total > 1) {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + total) % total,
        );
      }
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, total]);

  if (total === 0) return null;

  const activeItem = activeIndex !== null ? medias[activeIndex] : null;

  const renderPostGrid = () => {
    // 1 seul média : affichage large confortable
    if (total === 1) {
      const item = medias[0];
      if (item.type === "VIDEO") {
        return (
          <div className="relative mt-4 rounded-xl overflow-hidden bg-black">
            <video
              src={item.url}
              controls
              className="w-full max-h-115 object-contain bg-black"
            />
            <button
              type="button"
              onClick={() => setActiveIndex(0)}
              className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs font-semibold hover:bg-black transition-colors cursor-pointer"
            >
              Plein écran
            </button>
          </div>
        );
      }

      return (
        <button
          type="button"
          onClick={() => setActiveIndex(0)}
          className="group relative mt-4 block w-full overflow-hidden rounded-xl bg-gray-100 cursor-zoom-in"
        >
          <Image
            src={item.url}
            alt="Média du post"
            width={900}
            height={650}
            sizes="(max-width: 768px) 100vw, 672px"
            priority={priority}
            className="w-full max-h-115 object-cover transition-transform duration-300 group-hover:scale-[1.01]"
          />

          <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-black/60 text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity">
            Cliquer pour agrandir
          </span>
        </button>
      );
    }

    // 2 médias ou plus : grille propre plafonnée à 4 vignettes (+ compteur)
    const visibleMedias = medias.slice(0, 4);
    const remainingCount = total - 4;

    return (
      <div className="mt-4 grid grid-cols-2 gap-2">
        {visibleMedias.map((item, idx) => {
          const isThreeFirst = total === 3 && idx === 0;
          const isLastWithMore = idx === 3 && remainingCount > 0;

          return (
            <div
              key={item.id}
              className={`relative overflow-hidden rounded-xl bg-gray-100 ${
                isThreeFirst ? "col-span-2 h-64" : "h-52"
              }`}
            >
              {item.type === "VIDEO" ? (
                <>
                  <video
                    src={item.url}
                    controls
                    className="w-full h-full object-cover bg-black"
                  />
                  <button
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className="absolute top-2 right-2 px-2.5 py-1 rounded-md bg-black/70 text-white text-xs font-semibold hover:bg-black cursor-pointer"
                  >
                    Agrandir
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className="group relative w-full h-full block cursor-zoom-in"
                >
                  <Image
                    src={item.url}
                    alt={`Photo ${idx + 1}`}
                    fill
                    sizes="(max-width: 768px) 50vw, 350px"
                    priority={priority && idx === 0}
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              )}

              {isLastWithMore && (
                <button
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className="absolute inset-0 bg-black/60 hover:bg-black/70 text-white font-bold text-2xl flex items-center justify-center transition-colors cursor-pointer"
                >
                  +{remainingCount}
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderAlbumGrid = () => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {medias.map((item, idx) => (
        <button
          key={item.id}
          type="button"
          onClick={() => setActiveIndex(idx)}
          className="group relative aspect-square overflow-hidden rounded-xl bg-gray-100 border border-gray-200 cursor-pointer text-left"
        >
          {item.type === "VIDEO" ? (
            <>
              <video
                src={item.url}
                muted
                preload="metadata"
                className="w-full h-full object-cover bg-black"
              />
              <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-xs font-semibold">
                Vidéo ▶
              </span>
            </>
          ) : (
            <Image
              src={item.url}
              alt={item.caption || `Souvenir ${idx + 1}`}
              fill
              sizes="(max-width: 640px) 50vw, 240px"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          )}

          {item.authorName && (
            <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 via-black/30 to-transparent p-2.5 pt-6">
              <p className="text-xs font-semibold text-white truncate">
                {item.authorName}
              </p>
            </div>
          )}
        </button>
      ))}
    </div>
  );

  return (
    <>
      {variant === "album" ? renderAlbumGrid() : renderPostGrid()}

      {/* Visionneuse plein écran (Lightbox) */}
      {activeItem && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveIndex(null)}
          className="fixed inset-0 z-100 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-between p-4 sm:p-6"
        >
          {/* Barre supérieure : compteur + bouton Fermer bien visible */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl flex items-center justify-between text-white"
          >
            <span className="text-sm sm:text-base font-semibold bg-white/10 px-3.5 py-1.5 rounded-full">
              {activeIndex + 1} / {total}
            </span>

            <button
              type="button"
              onClick={() => setActiveIndex(null)}
              className="px-4 py-2 rounded-lg bg-white text-gray-900 font-semibold text-sm sm:text-base hover:bg-gray-200 transition-colors cursor-pointer"
            >
              Fermer ✕
            </button>
          </div>

          {/* Contenu central + flèches */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex-1 w-full max-w-5xl flex items-center justify-center my-4"
          >
            {total > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) =>
                    prev === null ? null : (prev - 1 + total) % total,
                  )
                }
                aria-label="Média précédent"
                className="absolute left-0 sm:left-2 z-10 px-3.5 py-3 rounded-full bg-black/50 hover:bg-black/75 text-white text-xl font-bold transition-colors cursor-pointer"
              >
                ←
              </button>
            )}

            {activeItem.type === "VIDEO" ? (
              <video
                key={activeItem.id}
                src={activeItem.url}
                controls
                autoPlay
                className="max-h-[75vh] max-w-full rounded-xl bg-black shadow-2xl"
              />
            ) : (
              <Image
                key={activeItem.id}
                src={activeItem.url}
                alt={activeItem.caption || "Photo agrandie"}
                width={1400}
                height={1000}
                className="max-h-[75vh] w-auto max-w-full object-contain rounded-xl shadow-2xl"
              />
            )}

            {total > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((prev) =>
                    prev === null ? null : (prev + 1) % total,
                  )
                }
                aria-label="Média suivant"
                className="absolute right-0 sm:right-2 z-10 px-3.5 py-3 rounded-full bg-black/50 hover:bg-black/75 text-white text-xl font-bold transition-colors cursor-pointer"
              >
                →
              </button>
            )}
          </div>

          {/* Légende éventuelle (utile surtout en Mode Galerie) */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl text-center min-h-7"
          >
            {(activeItem.authorName || activeItem.caption) && (
              <p className="text-sm sm:text-base text-gray-200 line-clamp-2">
                {activeItem.authorName && (
                  <span className="font-semibold text-white mr-2">
                    {activeItem.authorName} :
                  </span>
                )}
                {activeItem.caption}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
