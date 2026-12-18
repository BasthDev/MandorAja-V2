import { Navigate } from "react-router";
import { Spinner } from "@/components/ui/spinner";
import { useAuth } from "@/contexts/auth";
import { useTranslations } from "@/i18n";
import type { ReactNode } from "react";

/**
 * Guard route admin: wajib session + role admin.
 * Mode demo (Supabase belum dikonfigurasi) lolos tanpa login.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, isDemo, checking } = useAuth();
  const t = useTranslations("mandor.auth");

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 text-sm text-gray-500 dark:bg-gray-900 dark:text-gray-400">
        <Spinner className="mr-2" /> {t("checking")}
      </div>
    );
  }

  if (!isDemo && !session) {
    return <Navigate to="/signin" replace />;
  }

  return <>{children}</>;
}
