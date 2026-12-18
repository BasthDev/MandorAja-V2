import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BanknoteUndoIcon,
  CheckCircleIcon,
  ClockIcon,
  FolderIcon,
  LayoutGridIcon,
  ListIcon,
} from "@/icons";
import { useAdminData } from "@/lib/admin-data";
import type { ProjectStatus } from "@/lib/types";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { formatDateID, formatIDR } from "@/utils/format";
import { Link } from "react-router";

function KpiCard({
  title,
  value,
  icon,
  iconClass,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 p-5">
        <div
          className={cn(
            "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",
            iconClass,
          )}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-theme-sm text-gray-500 dark:text-gray-400">{title}</p>
          <p className="text-title-md font-semibold text-gray-800 dark:text-white/90">
            {value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

const STATUS_BADGE_COLOR: Record<ProjectStatus, "warning" | "primary" | "info" | "success" | "gray" | "error"> = {
  pending_survey: "warning",
  negotiating: "primary",
  awaiting_dp: "info",
  in_progress: "success",
  completed: "gray",
  cancelled: "error",
};

export default function OverviewPage() {
  const t = useTranslations("mandor");
  const { projects, quotations, payments, expenses } = useAdminData();

  const stats = {
    total: projects.length,
    pending: projects.filter((p) => p.status === "pending_survey").length,
    inProgress: projects.filter((p) => p.status === "in_progress").length,
    completed: projects.filter((p) => p.status === "completed").length,
  };

  // Ringkasan "perlu tindakan" — antrian kerja admin
  const pendingRab = quotations.filter(
    (q) =>
      !q.admin_approved &&
      q.status !== "superseded" &&
      q.status !== "cancelled" &&
      q.status !== "approved",
  ).length;
  const pendingPayments = payments.filter((p) => p.status === "pending_verification").length;
  const pendingExpenses = expenses.filter((e) => e.status === "pending").length;
  const awaitingDpProjects = projects.filter((p) => p.status === "awaiting_dp").length;

  const actions = [
    {
      label: t("payments.rabReviewTitle"),
      count: pendingRab,
      to: "/payments",
      icon: <ListIcon className="size-5 text-brand-600" />,
    },
    {
      label: t("payments.verifyTitle"),
      count: pendingPayments,
      to: "/payments",
      icon: <BanknoteUndoIcon className="size-5 text-amber-600" />,
    },
    {
      label: t("payments.expensesTitle"),
      count: pendingExpenses,
      to: "/payments",
      icon: <CheckCircleIcon className="size-5 text-emerald-600" />,
    },
    {
      label: t("status.awaiting_dp"),
      count: awaitingDpProjects,
      to: "/projects",
      icon: <ClockIcon className="size-5 text-blue-600" />,
    },
  ];

  return (
    <>
      <PageMeta title="MandorAja — Ringkasan" description="Dashboard admin MandorAja" />
      <PageBreadcrumb pageTitle="Dashboard" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title={t("overview.totalProjects")}
          value={stats.total}
          icon={<FolderIcon className="size-6 text-blue-600" />}
          iconClass="bg-blue-50 dark:bg-blue-500/10"
        />
        <KpiCard
          title={t("overview.pendingSurvey")}
          value={stats.pending}
          icon={<ClockIcon className="size-6 text-amber-600" />}
          iconClass="bg-amber-50 dark:bg-amber-500/10"
        />
        <KpiCard
          title={t("overview.inProgress")}
          value={stats.inProgress}
          icon={<LayoutGridIcon className="size-6 text-emerald-600" />}
          iconClass="bg-emerald-50 dark:bg-emerald-500/10"
        />
        <KpiCard
          title={t("overview.completedProjects")}
          value={stats.completed}
          icon={<CheckCircleIcon className="size-6 text-slate-600" />}
          iconClass="bg-slate-100 dark:bg-white/5"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {/* Proyek Terbaru */}
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>{t("overview.recentProjects")}</CardTitle>
            <Link to="/projects">
              <Button size="sm" variant="outline">
                {t("common.detail")}
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {projects.slice(0, 6).map((p) => (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="flex flex-col justify-between gap-2 py-3 transition hover:bg-gray-50 dark:hover:bg-white/5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-gray-800 dark:text-white/90">
                      {p.title}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {p.address} • {formatDateID(p.created_at)}
                    </p>
                  </div>
                  <Badge
                    variant="light"
                    color={STATUS_BADGE_COLOR[p.status] ?? "gray"}
                    className="w-fit border"
                  >
                    {t(`status.${p.status}`)}
                  </Badge>
                </Link>
              ))}
              {projects.length === 0 && (
                <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
                  {t("common.noData")}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Perlu Tindakan */}
        <Card>
          <CardHeader>
            <CardTitle>{t("payments.verifyTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {actions.map((a) => (
                <Link
                  key={a.label}
                  to={a.to}
                  className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 transition hover:border-brand-300 hover:bg-brand-50/50 dark:border-gray-800 dark:hover:border-brand-500/40 dark:hover:bg-brand-500/5"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-50 dark:bg-white/5">
                    {a.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-700 dark:text-gray-300">
                    {a.label}
                  </span>
                  <Badge
                    variant="light"
                    color={a.count > 0 ? "warning" : "gray"}
                    className="border"
                  >
                    {a.count}
                  </Badge>
                </Link>
              ))}
            </div>
            <p className="mt-4 text-xs text-gray-400 dark:text-gray-500">
              {formatIDR(
                payments
                  .filter((p) => p.status === "verified")
                  .reduce((s, p) => s + Number(p.amount || 0), 0),
              )}{" "}
              · {t("detail.verifiedPayments")}
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
