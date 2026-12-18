import { useMemo, useState } from "react";
import { Link } from "react-router";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminData } from "@/lib/admin-data";
import {
  PROJECT_STATUS_KEYS,
  type ProjectRow,
  type ProjectStatus,
} from "@/lib/types";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { formatDateID } from "@/utils/format";

const STATUS_BADGE_CLASS: Record<ProjectStatus, string> = {
  pending_survey:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-400 dark:border-amber-500/20",
  negotiating:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-400 dark:border-blue-500/20",
  awaiting_dp:
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/10 dark:text-purple-400 dark:border-purple-500/20",
  in_progress:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/20",
  completed:
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/5 dark:text-gray-300 dark:border-white/10",
  cancelled:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-400 dark:border-rose-500/20",
};

export function StatusBadge({ status }: { status: ProjectStatus }) {
  const t = useTranslations("mandor");
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium",
        STATUS_BADGE_CLASS[status] ?? STATUS_BADGE_CLASS.pending_survey,
      )}
    >
      {t(`status.${status}`)}
    </span>
  );
}

function MandorAssignCell({ project }: { project: ProjectRow }) {
  const t = useTranslations("mandor");
  const { users, assignMandor } = useAdminData();
  const mandors = users.filter((u) => u.role === "mandor");
  const [selected, setSelected] = useState(project.mandor_id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty = selected !== (project.mandor_id ?? "");

  const handleAssign = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    try {
      await assignMandor(project.id, selected);
      setSelected("");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("projects.assignFailed"));
    } finally {
      setBusy(false);
    }
  };

  // Proyek final tidak perlu penugasan ulang.
  if (project.status === "completed" || project.status === "cancelled") {
    return <span className="text-xs text-gray-400">-</span>;
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={selected}
        onChange={(e) => setSelected(e.target.value)}
        className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs text-gray-800 outline-none focus:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
      >
        <option value="">{t("common.chooseMandor")}</option>
        {mandors.map((m) => (
          <option key={m.id} value={m.id}>
            {m.full_name || m.id}
          </option>
        ))}
      </select>
      {dirty && selected && (
        <Button size="sm" onClick={handleAssign} disabled={busy}>
          {busy ? t("common.loading") : t("common.assign")}
        </Button>
      )}
      {error && <span className="text-xs text-red-500">{error}</span>}
    </div>
  );
}

export default function ProjectsPage() {
  const t = useTranslations("mandor");
  const { projects, loading } = useAdminData();
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "all">("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return projects.filter((p) => {
      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [projects, statusFilter, search]);

  return (
    <>
      <PageMeta title="MandorAja — Proyek" description="Daftar proyek MandorAja" />
      <PageBreadcrumb pageTitle={t("projects.title")} />
      <div className="space-y-5">
        <p className="-mt-3 text-sm text-gray-500 dark:text-gray-400">
          {t("projects.subtitle")}
        </p>

        <Card>
          <CardContent className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={statusFilter === "all" ? "default" : "outline"}
                onClick={() => setStatusFilter("all")}
              >
                {t("common.all")}
              </Button>
              {PROJECT_STATUS_KEYS.map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={statusFilter === st ? "default" : "outline"}
                  onClick={() => setStatusFilter(st)}
                >
                  {t(`status.${st}`)}
                </Button>
              ))}
              <div className="ms-auto w-full sm:w-64">
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("common.project")}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase text-gray-500 dark:border-gray-800 dark:bg-white/5 dark:text-gray-400">
                    <TableCell isHeader className="px-4 py-3">
                      {t("projects.colProject")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3">
                      {t("projects.colCategory")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3">
                      {t("projects.colStatus")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3">
                      {t("projects.colAssign")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3">
                      {t("projects.colActions")}
                    </TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
                  {filtered.map((p) => (
                    <TableRow key={p.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                      <TableCell className="px-4 py-3.5">
                        <Link
                          to={`/projects/${p.id}`}
                          className="font-medium text-gray-900 hover:text-brand-600 dark:text-white/90"
                        >
                          {p.title}
                        </Link>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {p.address} • {formatDateID(p.created_at)}
                        </p>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-gray-600 dark:text-gray-300">
                        {p.category}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <StatusBadge status={p.status} />
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <MandorAssignCell project={p} />
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Link to={`/projects/${p.id}`}>
                          <Button size="sm" variant="outline">
                            {t("projects.detail")}
                          </Button>
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="px-4 py-8 text-center text-gray-500">
                        {loading ? t("common.loading") : t("common.noData")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
