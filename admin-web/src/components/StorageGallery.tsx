import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Strip thumbnail foto dari Supabase Storage bucket manapun.
 * Klik thumbnail → fullscreen viewer dengan navigasi prev/next.
 */
export default function StorageGallery({
  bucket,
  paths,
  thumbClass = 'w-20 h-20',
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
    resolved.then((list) => {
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
              className={`${thumbClass} rounded-lg object-cover border border-slate-200 hover:opacity-80 transition`}
            />
          </button>
        ))}
      </div>

      {viewerIndex !== null && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/90 flex items-center justify-center"
          onClick={() => setViewerIndex(null)}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              setViewerIndex(null);
            }}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-xl"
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
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white text-xl"
              >
                ‹
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setViewerIndex((viewerIndex + 1) % photos.length);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white text-xl"
              >
                ›
              </button>
            </>
          )}
          <img
            src={photos[viewerIndex].url}
            alt="Foto"
            className="max-w-[90vw] max-h-[85vh] object-contain rounded-lg"
            onClick={(e) => e.stopPropagation()}
          />
          <div className="absolute bottom-6 text-white/70 text-sm">
            {viewerIndex + 1} / {photos.length}
          </div>
        </div>
      )}
    </>
  );
}
