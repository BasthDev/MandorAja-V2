import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function PaymentProofThumb({
  path,
  className = "h-16 w-16",
}: {
  path: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    void supabase.storage
      .from("payment-proofs")
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (mounted) setUrl(data?.signedUrl ?? null);
      });
    return () => {
      mounted = false;
    };
  }, [path]);

  if (!url) {
    return <div className={`${className} animate-pulse rounded-lg bg-gray-100 dark:bg-white/5`} />;
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className="shrink-0">
        <img
          src={url}
          alt="Bukti transfer"
          className={`${className} rounded-lg border border-gray-200 object-cover transition hover:opacity-80 dark:border-gray-700`}
        />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-900/80 p-6"
          onClick={() => setOpen(false)}
        >
          <img
            src={url}
            alt="Bukti transfer"
            className="max-h-full max-w-full rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
}
