import { useTranslations } from "@/i18n";

export default function SidebarWidget({ showContent }: { showContent: boolean }) {
  const t = useTranslations("sidebar.widget");

  if (!showContent) {
    return (
      <div className="mx-auto flex justify-center rounded-xl bg-gray-50 px-2 py-3 dark:bg-white/3">
        <span className="text-[10px] font-bold text-brand-500">v1.0</span>
      </div>
    );
  }

  return (
    <div className="mx-auto rounded-2xl bg-gray-50 px-4 py-5 text-center dark:bg-white/3">
      <h3 className="mb-2 font-semibold text-gray-900 dark:text-white">
        {t("title")}
      </h3>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        {t("description")}
      </p>
      <span className="inline-flex items-center justify-center rounded-lg bg-brand-500 px-3 py-2 text-sm font-medium text-white">
        {t("version")}
      </span>
    </div>
  );
}
