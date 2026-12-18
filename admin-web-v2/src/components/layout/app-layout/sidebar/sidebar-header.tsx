import { SidebarHeader } from "@/components/ui/sidebar";
import { cn } from "@/utils";
import { Link } from "react-router";

interface AppSidebarHeaderProps {
  showContent: boolean;
}

export default function AppSidebarHeader({
  showContent,
}: AppSidebarHeaderProps) {
  return (
    <SidebarHeader className="px-5 pt-5 pb-8">
      <Link
        to="/"
        className={cn(
          "flex items-center",
          !showContent ? "justify-center" : "justify-start gap-3",
        )}
      >
        <img
          src="/images/logo/logo.jpg"
          alt="MandorAja"
          className={cn(
            "rounded-xl object-cover",
            showContent ? "size-10" : "size-8",
          )}
        />
        {showContent && (
          <span className="truncate text-base font-bold text-gray-900 dark:text-white">
            Mandor<span className="text-brand-500">Aja</span>
          </span>
        )}
      </Link>
    </SidebarHeader>
  );
}
