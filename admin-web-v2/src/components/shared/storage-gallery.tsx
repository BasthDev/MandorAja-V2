import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Strip thumbnail foto dari Supabase Storage bucket manapun.
 * Klik thumbnail → fullscreen viewer dengan navigasi prev/next.
 */
export default function StorageGallery({
  bucket,
  paths,
  thumbClass = "h-20 w-20",
}: {
  bucket: string;
  paths: string[];
  thumbClass?: string;
}) {
  const [photos, setPhotos] = useState<{ path: string; url: string }[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    const client = supabase;
    const resolved =
      !client || paths.length === 0
        ? Promise.resolve<{ path: string; url: string }[]>([])
        : Promise.all(
            paths.map((p) =>
              client.storage
                .from(bucket)
                .createSignedUrl(p, 3600)
                .then(({ data }) => ({ path: p, url: data?.signedUrl ?? null }))
                .catch(() => ({ path: p, url: null })),
            ),
          ).then((res) => res.filter((r): r is { path: string; url: string } => !!r.url));
    void resolved.then((list) => {
      if (mounted) setPhotos(list);
    });
    return () => {
      mounted = false;
    };
  }, [bucket, paths]);

  if (photos.length === 0) return null;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {photos.map((ph, i) => (
          <button key={ph.path} onClick={() => setViewerIndex(i)} className="shrink-0">
            <img
              src={ph.url}
              alt={`Foto ${i + 1}`}
              className={`${thumbClass} rounded-lg border border-gray-200 object-cover transition hover:opacity-80 dark:border-gray-700`}
            />
          </button>
        ))}
      </div>

      {viewerIndex !== null && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/90"
          onClick={() => setViewerIndex(null)}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              setViewerIndex(null);
            }}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-xl text-white transition hover:bg-white/20"
          >
            ✕
          </button>
          {photos.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setViewerIndex((viewerIndex - 1 + photos.length) % photos.length);
                }}
                className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-xl text-white transition hover:bg-white/20"
              >
                ‹
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setViewerIndex((viewerIndex + 1) % photos.length);
                }}
                className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-xl text-white transition hover:bg-white/20"
              >
                ›
              </button>
            </>
          )}
          <img
            src={photos[viewerIndex].url}
            alt="Foto"
            className="max-h-[85vh] max-w-[90vw] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="absolute bottom-6 text-sm text-white/70">
            {viewerIndex + 1} / {photos.length}
          </div>
        </div>
      )}
    </>
  );
}
