import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import PaymentProofThumb from "@/components/shared/payment-proof-thumb";
import StorageGallery from "@/components/shared/storage-gallery";
import { StatusBadge } from "@/pages/main/projects";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrowLeftIcon,
  BanknoteUndoIcon,
  FileImageIcon,
  ListIcon,
  MapIcon,
  UserCircleIcon,
} from "@/icons";
import { useAdminData } from "@/lib/admin-data";
import {
  EXPENSE_STATUS_BADGE,
  PAYMENT_STATUS_BADGE,
  type ExpenseRow,
  type ProjectStatus,
  type QuotationRow,
} from "@/lib/types";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { formatDateID, formatDateTimeID, formatIDR } from "@/utils/format";

function SectionCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="text-gray-400">{icon}</span>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function InfoGrid({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold text-gray-900 dark:text-white/90">{value}</p>
    </div>
  );
}

export default function ProjectDetailPage() {
  const t = useTranslations("mandor");
  const { id } = useParams<{ id: string }>();
  const { projects, users, quotations, payments, expenses, dailyLogs, reviewExpense } =
    useAdminData();
  const [expenseError, setExpenseError] = useState<string | null>(null);

  const project = projects.find((p) => p.id === id);

  // Quotation bisa punya banyak versi (revisi RAB) — selalu pakai versi terbaru.
  const projectQuotations = useMemo(
    () =>
      quotations
        .filter((q) => q.project_id === id)
        .sort(
          (a, b) =>
            Number(b.version ?? 0) - Number(a.version ?? 0) ||
            new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime(),
        ),
    [quotations, id],
  );
  const q: QuotationRow | undefined = projectQuotations[0];

  const projLogs = useMemo(
    () =>
      dailyLogs
        .filter((l) => l.project_id === id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [dailyLogs, id],
  );
  const projPayments = useMemo(
    () =>
      payments
        .filter((p) => p.project_id === id)
        .sort((a, b) => Number(a.termin_order ?? 0) - Number(b.termin_order ?? 0)),
    [payments, id],
  );
  const projExpenses = expenses.filter((e) => e.project_id === id);
  const surveyPhotos = project?.photo_paths ?? [];

  const danaMasuk = projPayments
    .filter((p) => p.status === "verified")
    .reduce((s, p) => s + Number(p.amount || 0), 0);
  const biayaDisetujui = projExpenses
    .filter((e) => e.status === "approved")
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const biayaMenunggu = projExpenses
    .filter((e) => e.status === "pending")
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const sisaKas = danaMasuk - biayaDisetujui;
  const paguRab = q ? Number(q.total_amount || q.base_amount || 0) : 0;

  const clientName = users.find((u) => u.id === project?.client_id)?.full_name;
  const mandorName = users.find((u) => u.id === project?.mandor_id)?.full_name;
  const surveyorName = users.find((u) => u.id === project?.surveyor_id)?.full_name;

  const handleReviewExpense = async (exp: ExpenseRow, approve: boolean) => {
    setExpenseError(null);
    try {
      await reviewExpense(exp, approve);
    } catch (e) {
      setExpenseError(e instanceof Error ? e.message : t("detail.expenseActionFailed"));
    }
  };

  if (!project) {
    return (
      <div className="space-y-4">
        <PageMeta title="MandorAja — Proyek" description="Detail proyek" />
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400"
        >
          <ArrowLeftIcon className="size-4 rtl:-scale-x-100" /> {t("detail.backToProjects")}
        </Link>
        <Card>
          <CardContent className="p-8 text-center text-sm text-gray-500">
            {t("common.noData")}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageMeta
        title={`MandorAja — ${project.title}`}
        description={`Detail proyek ${project.title}`}
      />
      <PageBreadcrumb
        pageTitle={project.title}
        parent={{ label: t("projects.title"), to: "/projects" }}
      />

      <div className="flex flex-wrap items-center gap-3">
        <StatusBadge status={project.status as ProjectStatus} />
        <p className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
          <MapIcon className="size-4" />
          {project.category} • {project.address}
        </p>
      </div>

      {expenseError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {expenseError}
        </div>
      )}

      {/* Informasi Proyek */}
      <SectionCard icon={<UserCircleIcon className="size-4" />} title={t("detail.infoProject")}>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
          <InfoGrid label={t("common.client")} value={clientName ?? project.client_id ?? "-"} />
          <InfoGrid label={t("common.mandor")} value={mandorName ?? "-"} />
          <InfoGrid label={t("common.surveyor")} value={surveyorName ?? "-"} />
          <InfoGrid label={t("detail.createdAt")} value={formatDateID(project.created_at)} />
          <InfoGrid
            label={t("detail.coordinates")}
            value={
              project.latitude != null && project.longitude != null
                ? `${Number(project.latitude).toFixed(6)}, ${Number(project.longitude).toFixed(6)}`
                : "-"
            }
          />
          {project.warranty_end_date && (
            <InfoGrid
              label={t("detail.warrantyUntil")}
              value={formatDateID(project.warranty_end_date)}
            />
          )}
        </div>
        {project.description && (
          <div className="mt-4">
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
              {t("detail.description")}
            </p>
            <p className="rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-700 dark:bg-white/5 dark:text-gray-300">
              {project.description}
            </p>
          </div>
        )}
      </SectionCard>

      {/* Foto Survei */}
      {surveyPhotos.length > 0 && (
        <SectionCard
          icon={<FileImageIcon className="size-4" />}
          title={t("detail.surveyPhotos", { count: surveyPhotos.length })}
        >
          <StorageGallery bucket="project-photos" paths={surveyPhotos} thumbClass="h-24 w-24" />
        </SectionCard>
      )}

      {/* RAB */}
      <SectionCard icon={<ListIcon className="size-4" />} title={t("detail.rabTitle")}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {q && (
            <>
              <Badge variant="light" color="gray" className="border">
                {t("common.version")} {q.version ?? 1}
                {projectQuotations.length > 1
                  ? ` ${t("common.of")} ${projectQuotations.length}`
                  : ""}
              </Badge>
              <Badge
                variant="light"
                color={
                  q.status === "approved"
                    ? "success"
                    : q.status === "revision_requested"
                      ? "warning"
                      : q.status === "superseded" || q.status === "cancelled"
                        ? "error"
                        : "info"
                }
                className="border"
              >
                {t(`quotationStatus.${q.status}`)}
              </Badge>
            </>
          )}
        </div>

        {!q ? (
          <p className="py-2 text-sm text-gray-500 dark:text-gray-400">{t("detail.noRab")}</p>
        ) : (
          <>
            {q.revision_notes && (
              <p className="mb-3 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
                <span className="font-semibold">{t("common.revisionNote")}:</span>{" "}
                {q.revision_notes}
              </p>
            )}

            {(q.items ?? []).length > 0 && (
              <div className="mb-4 overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50 uppercase text-gray-500 dark:border-gray-800 dark:bg-white/5 dark:text-gray-400">
                      <th className="px-3 py-2.5">{t("detail.colItem")}</th>
                      <th className="px-3 py-2.5">{t("detail.colVolume")}</th>
                      <th className="px-3 py-2.5">{t("detail.colUnitPrice")}</th>
                      <th className="px-3 py-2.5 text-right">{t("detail.colSubtotal")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                    {(q.items ?? []).map((it, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2.5">
                          <p className="font-medium text-gray-900 dark:text-white/90">
                            {it.description}
                          </p>
                          {it.spec && (
                            <p className="text-gray-500 dark:text-gray-400">{it.spec}</p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                          {it.volume} {it.unit}
                        </td>
                        <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                          {formatIDR(it.unit_price)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-gray-900 dark:text-white/90">
                          {formatIDR(it.total_price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {(q.termin_plan ?? []).length > 0 && (
              <div className="mb-4 flex flex-wrap gap-2">
                {(q.termin_plan ?? []).map((term, i) => (
                  <span
                    key={i}
                    className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-600 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
                  >
                    {term.termin_name ?? term.name ?? `Termin ${i + 1}`}
                    {term.percent != null ? ` (${term.percent}%)` : ""}
                    {term.amount_idr != null ? ` • ${formatIDR(term.amount_idr)}` : ""}
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-1.5 rounded-xl bg-gray-50 p-4 text-sm dark:bg-white/5">
              <div className="flex justify-between text-gray-600 dark:text-gray-300">
                <span>{t("detail.baseAmount")}</span>
                <span>{formatIDR(q.base_amount)}</span>
              </div>
              <div className="flex justify-between text-gray-600 dark:text-gray-300">
                <span>
                  {t("detail.serviceFee")} (
                  {q.fee_type === "percentage" ? `${q.fee_value}%` : "Flat"})
                  {q.estimated_days ? ` • ${t("common.estimatedDays", { days: q.estimated_days })}` : ""}
                </span>
                <span>{formatIDR(q.service_fee)}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold text-gray-900 dark:border-gray-700 dark:text-white/90">
                <span>{t("detail.totalToClient")}</span>
                <span className="text-rose-600 dark:text-rose-400">
                  {formatIDR(q.total_amount)}
                </span>
              </div>
            </div>
          </>
        )}
      </SectionCard>

      {/* Ringkasan Kas */}
      <SectionCard icon={<BanknoteUndoIcon className="size-4" />} title={t("detail.cashSummary")}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3 dark:border-emerald-500/20 dark:bg-emerald-500/10">
            <p className="text-[11px] font-medium uppercase text-emerald-700 dark:text-emerald-400">
              {t("detail.cashIn")}
            </p>
            <p className="mt-0.5 text-sm font-bold text-emerald-800 dark:text-emerald-300">
              {formatIDR(danaMasuk)}
            </p>
            <p className="text-[10px] text-emerald-600 dark:text-emerald-400/70">
              {t("detail.verifiedPayments")}
            </p>
          </div>
          <div className="rounded-xl border border-blue-100 bg-blue-50 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
            <p className="text-[11px] font-medium uppercase text-blue-700 dark:text-blue-400">
              {t("detail.approvedCosts")}
            </p>
            <p className="mt-0.5 text-sm font-bold text-blue-800 dark:text-blue-300">
              {formatIDR(biayaDisetujui)}
            </p>
            <p className="text-[10px] text-blue-600 dark:text-blue-400/70">
              {t("detail.approvedNote")}
            </p>
          </div>
          <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
            <p className="text-[11px] font-medium uppercase text-amber-700 dark:text-amber-400">
              {t("detail.pendingApproval")}
            </p>
            <p className="mt-0.5 text-sm font-bold text-amber-800 dark:text-amber-300">
              {formatIDR(biayaMenunggu)}
            </p>
            <p className="text-[10px] text-amber-600 dark:text-amber-400/70">
              {t("detail.pendingNote")}
            </p>
          </div>
          <div
            className={cn(
              "rounded-xl border p-3",
              sisaKas < 0
                ? "border-rose-200 bg-rose-50 dark:border-rose-500/20 dark:bg-rose-500/10"
                : "border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-white/5",
            )}
          >
            <p
              className={cn(
                "text-[11px] font-medium uppercase",
                sisaKas < 0 ? "text-rose-700 dark:text-rose-400" : "text-gray-500 dark:text-gray-400",
              )}
            >
              {t("detail.remainingCash")}
            </p>
            <p
              className={cn(
                "mt-0.5 text-sm font-bold",
                sisaKas < 0 ? "text-rose-700 dark:text-rose-400" : "text-gray-900 dark:text-white/90",
              )}
            >
              {formatIDR(sisaKas)}
            </p>
            <p className={cn("text-[10px]", sisaKas < 0 ? "text-rose-600" : "text-gray-400")}>
              {sisaKas < 0
                ? t("detail.exceedsCash")
                : t("detail.ofBudget", { amount: formatIDR(paguRab) })}
            </p>
          </div>
        </div>
      </SectionCard>

      {/* Pembayaran */}
      <SectionCard icon={<BanknoteUndoIcon className="size-4" />} title={t("detail.paymentsTitle")}>
        {projPayments.length === 0 ? (
          <p className="py-1 text-sm text-gray-500 dark:text-gray-400">{t("detail.noPayments")}</p>
        ) : (
          <div className="space-y-2">
            {projPayments.map((pay) => {
              const badgeCls =
                PAYMENT_STATUS_BADGE[pay.status] ??
                "bg-slate-100 text-slate-600 border-slate-200";
              return (
                <div
                  key={pay.id}
                  className="flex items-center gap-4 rounded-xl border border-gray-200 p-3 dark:border-gray-800"
                >
                  {pay.proof_image_path ? (
                    <PaymentProofThumb path={pay.proof_image_path} />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-[10px] text-gray-400 dark:bg-white/5">
                      {t("payments.noProof")}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white/90">
                      {pay.termin_name}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {formatIDR(pay.amount)}
                      {pay.rejection_reason ? ` • ${pay.rejection_reason}` : ""}
                      {Number(pay.upload_attempt_count ?? 0) > 0 &&
                        ` • ${t("common.uploadAttempt", { n: Number(pay.upload_attempt_count) })}`}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
                      badgeCls,
                    )}
                  >
                    {t(`paymentStatus.${pay.status}`)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Pengajuan Biaya */}
      <SectionCard
        icon={<BanknoteUndoIcon className="size-4" />}
        title={t("detail.expensesTitle")}
      >
        {projExpenses.length === 0 ? (
          <p className="py-1 text-sm text-gray-500 dark:text-gray-400">{t("detail.noExpenses")}</p>
        ) : (
          <div className="space-y-2">
            {projExpenses.map((exp) => {
              const badgeCls =
                EXPENSE_STATUS_BADGE[exp.status] ??
                "bg-slate-100 text-slate-600 border-slate-200";
              const mandor = users.find((u) => u.id === exp.requested_by);
              return (
                <div
                  key={exp.id}
                  className="flex items-center gap-4 rounded-xl border border-gray-200 p-3 dark:border-gray-800"
                >
                  {exp.receipt_path ? (
                    <StorageGallery
                      bucket="expense-receipts"
                      paths={[exp.receipt_path]}
                      thumbClass="h-16 w-16"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-[10px] text-gray-400 dark:bg-white/5">
                      {t("detail.noReceipt")}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white/90">
                      {t(`expenseType.${exp.expense_type}`)} • {formatIDR(exp.amount)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {mandor?.full_name ?? t("common.mandor")}
                      {exp.reviewed_at
                        ? ` • ${t("detail.reviewedOn", { date: formatDateID(exp.reviewed_at) })}`
                        : ""}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-gray-400">{exp.description}</p>
                  </div>
                  {exp.status === "pending" ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                        onClick={() => handleReviewExpense(exp, false)}
                      >
                        {t("common.reject")}
                      </Button>
                      <Button size="sm" onClick={() => handleReviewExpense(exp, true)}>
                        {t("common.approve")}
                      </Button>
                    </div>
                  ) : (
                    <span
                      className={cn(
                        "whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
                        badgeCls,
                      )}
                    >
                      {t(`expenseStatus.${exp.status}`)}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Riwayat Progres */}
      <SectionCard
        icon={<UserCircleIcon className="size-4" />}
        title={t("detail.progressTitle")}
      >
        {projLogs.length === 0 ? (
          <p className="py-1 text-sm text-gray-500 dark:text-gray-400">{t("detail.noLogs")}</p>
        ) : (
          <div className="ml-2 space-y-4 border-l-2 border-gray-200 dark:border-gray-700">
            {projLogs.map((log, idx) => (
              <div key={log.id} className="relative pl-5">
                <span
                  className={cn(
                    "absolute -left-[7px] top-1 h-3 w-3 rounded-full",
                    idx === 0 ? "bg-rose-600" : "bg-gray-300 dark:bg-gray-600",
                  )}
                />
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {t("detail.progressPercent", { percent: log.progress_percentage })}
                  </span>
                  <span className="text-gray-400">{formatDateTimeID(log.created_at)}</span>
                </div>
                <p className="text-xs leading-relaxed text-gray-700 dark:text-gray-300">
                  {log.notes}
                </p>
                {(log.photo_paths ?? []).length > 0 && (
                  <div className="mt-2">
                    <StorageGallery
                      bucket="project-photos"
                      paths={log.photo_paths ?? []}
                      thumbClass="h-16 w-16"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
