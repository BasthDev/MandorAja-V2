import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function PaymentProofThumb({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    supabase.storage
      .from('payment-proofs')
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (mounted) setUrl(data?.signedUrl ?? null);
      });
    return () => {
      mounted = false;
    };
  }, [path]);

  if (!url) {
    return <div className="w-16 h-16 rounded-lg bg-slate-100 animate-pulse" />;
  }
  return (
    <>
      <button onClick={() => setOpen(true)} className="shrink-0">
        <img
          src={url}
          alt="Bukti transfer"
          className="w-16 h-16 rounded-lg object-cover border border-slate-200 hover:opacity-80 transition"
        />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/80 flex items-center justify-center p-6"
          onClick={() => setOpen(false)}
        >
          <img
            src={url}
            alt="Bukti transfer"
            className="max-w-full max-h-full rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
}
