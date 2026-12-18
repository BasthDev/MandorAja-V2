import { Link, Outlet } from "react-router";
import { useTranslations } from "@/i18n";
import ThemeToggler from "./theme-toggler";

export default function AuthLayout() {
  const t = useTranslations("mandor");

  return (
    <div className="relative z-1 bg-white p-6 sm:p-0 dark:bg-gray-900">
      <div className="relative flex h-screen w-full flex-col justify-center sm:p-0 lg:flex-row dark:bg-gray-900">
        <Outlet />
        <div className="relative hidden h-full w-full items-center justify-center overflow-hidden bg-brand-600 bg-[url(/images/bg.png)] bg-cover bg-center lg:grid lg:w-1/2">
          <div className="absolute inset-0 bg-brand-950/45" />
          <div className="relative z-1 flex h-full items-center justify-center">
            <div className="flex max-w-xs flex-col items-center px-8">
              <Link to="/" className="mb-4 block">
                <img
                  src="/images/logo/logo.jpg"
                  alt="MandorAja"
                  className="size-44 rounded-3xl object-cover shadow-2xl"
                />
              </Link>
              <p className="text-center text-sm text-white/80">
                {t("auth.rightTagline")}
              </p>
            </div>
          </div>
        </div>

        <div className="fixed inset-e-6 bottom-6 z-50 hidden sm:block">
          <ThemeToggler />
        </div>
      </div>
    </div>
  );
}
