import { useMemo, useState } from "react";
import { Link } from "react-router";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import PaymentProofThumb from "@/components/shared/payment-proof-thumb";
import StorageGallery from "@/components/shared/storage-gallery";
import { StatusBadge } from "@/pages/main/projects";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AlertIcon, BanknoteUndoIcon, CheckCircleIcon, DocIcon } from "@/icons";
import { useAdminData, type FeeConfig } from "@/lib/admin-data";
import type { ProjectStatus } from "@/lib/types";
import { useTranslations } from "@/i18n";
import { formatDateTimeID, formatIDR } from "@/utils/format";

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

export default function PaymentsPage() {
  const t = useTranslations("mandor");
  const {
    quotations,
    projects,
    payments,
    expenses,
    users,
    verifyPayment,
    rejectPayment,
    reviewExpense,
    publishRab,
  } = useAdminData();

  const [feeConfig, setFeeConfig] = useState<Record<string, FeeConfig>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const pendingQuotations = useMemo(
    () =>
      quotations.filter(
        (q) =>
          !q.admin_approved &&
          q.status !== "superseded" &&
          q.status !== "cancelled" &&
          q.status !== "approved",
      ),
    [quotations],
  );
  const pendingPayments = payments.filter((p) => p.status === "pending_verification");
  const awaitingDp = projects.filter((p) => p.status === "awaiting_dp");
  const pendingExpenses = expenses.filter((e) => e.status === "pending");
  // Riwayat: semua pembayaran yang sudah melewati antrean (verified/rejected/refunded/cancelled)
  const paymentHistory = payments.filter(
    (p) => p.status !== "unpaid" && p.status !== "pending_verification",
  );
  // Tagihan yang belum dibayar client:
  // - awaiting_dp → hanya termin 1 (DP) yang bisa ditagih saat ini
  // - in_progress/completed → semua termin unpaid (termin 1 sudah verified)
  const unpaidTermin = payments.filter((pay) => {
    if (pay.status !== "unpaid") return false;
    const proj = projects.find((p) => p.id === pay.project_id);
    if (!proj) return false;
    if (proj.status === "awaiting_dp") return Number(pay.termin_order) === 1;
    return proj.status === "in_progress" || proj.status === "completed";
  });

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : fallback);
    }
  };

  return (
    <div className="space-y-5">
      <PageMeta title="MandorAja — Pembayaran" description="Review RAB, verifikasi pembayaran & pengajuan biaya" />
      <PageBreadcrumb pageTitle={t("payments.title")} />

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400">
          {actionError}
        </div>
      )}

      {/* Review RAB & Setup Jasa */}
      <SectionCard icon={<AlertIcon className="size-4" />} title={t("payments.rabReviewTitle")}>
        {pendingQuotations.length === 0 ? (
          <p className="py-4 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("payments.noPendingRab")}
          </p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {pendingQuotations.map((q) => {
              const proj = projects.find((p) => p.id === q.project_id);
              const cfg = feeConfig[q.id] ?? { type: "percentage" as const, value: 15 };
              const base = Number(q.base_amount || q.total_amount || 0);
              const serviceFee =
                cfg.type === "percentage"
                  ? Math.round((base * cfg.value) / 100)
                  : Math.round(cfg.value);
              const total = base + serviceFee;
              const isRevision =
                q.status === "revision_requested" || Number(q.version ?? 1) > 1;

              return (
                <div key={q.id} className="space-y-3 py-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-gray-900 dark:text-white/90">
                        {proj?.title ?? q.project_id}
                        <Badge variant="light" color="gray" className="border text-[10px]">
                          {t("common.version")} {q.version ?? 1}
                        </Badge>
                        {isRevision && (
                          <Badge variant="light" color="warning" className="border text-[10px]">
                            {t("common.revisionResult")}
                          </Badge>
                        )}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t("payments.baseLabel", { amount: formatIDR(base) })}
                        {q.estimated_days ? ` • ${t("common.estimatedDays", { days: q.estimated_days })}` : ""}
                      </p>
                      {q.revision_notes && (
                        <p className="mt-1.5 inline-block rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
                          {t("common.revisionNote")}: {q.revision_notes}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t("payments.totalLabel")}
                      </p>
                      <p className="text-base font-bold text-rose-600 dark:text-rose-400">
                        {formatIDR(total)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                    <select
                      value={cfg.type}
                      onChange={(e) =>
                        setFeeConfig((prev) => ({
                          ...prev,
                          [q.id]: {
                            type: e.target.value as "percentage" | "flat",
                            value: cfg.value,
                          },
                        }))
                      }
                      className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs text-gray-800 outline-none focus:border-brand-300 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
                    >
                      <option value="percentage">{t("payments.feeTypePercentage")}</option>
                      <option value="flat">{t("payments.feeTypeFlat")}</option>
                    </select>
                    <Input
                      type="number"
                      value={cfg.value}
                      onChange={(e) =>
                        setFeeConfig((prev) => ({
                          ...prev,
                          [q.id]: {
                            type: cfg.type,
                            value: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className="h-9 w-32 text-xs"
                      placeholder={cfg.type === "percentage" ? "15" : "1000000"}
                    />
                    <span className="text-xs text-gray-600 dark:text-gray-300">
                      {t("payments.serviceFeeLabel", { amount: formatIDR(serviceFee) })}
                    </span>
                    <Button
                      size="sm"
                      className="ms-auto"
                      disabled={publishingId === q.id}
                      onClick={() =>
                        run(async () => {
                          setPublishingId(q.id);
                          try {
                            await publishRab(q, cfg);
                          } finally {
                            setPublishingId(null);
                          }
                        }, t("payments.publishFailed"))
                      }
                    >
                      {publishingId === q.id ? t("common.loading") : t("payments.publishButton")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Verifikasi Termin */}
      <SectionCard
        icon={<BanknoteUndoIcon className="size-4" />}
        title={t("payments.verifyTitle")}
      >
        <div className="divide-y divide-gray-100 dark:divide-gray-800">
          {pendingPayments.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
              {t("payments.noPendingPayment")}
            </p>
          ) : (
            pendingPayments.map((pay) => {
              const proj = projects.find((p) => p.id === pay.project_id);
              return (
                <div
                  key={pay.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    {pay.proof_image_path ? (
                      <PaymentProofThumb path={pay.proof_image_path} />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-gray-100 text-[10px] text-gray-400 dark:bg-white/5">
                        {t("payments.noProof")}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-900 dark:text-white/90">
                        {proj?.title ?? pay.project_id}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {pay.termin_name} • {formatIDR(pay.amount)}
                        {Number(pay.upload_attempt_count ?? 0) > 0 &&
                          ` • ${t("common.uploadAttempt", { n: Number(pay.upload_attempt_count) })}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                      onClick={() => run(() => rejectPayment(pay), t("payments.rejectFailed"))}
                    >
                      {t("payments.reject")}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => run(() => verifyPayment(pay), t("payments.verifyFailed"))}
                    >
                      {pay.termin_order === 1
                        ? t("payments.verifyAndStart")
                        : t("payments.verify")}
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {awaitingDp.length > 0 && (
          <div className="border-t border-gray-100 pt-3 dark:border-gray-800">
            <p className="mb-2 text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">
              {t("payments.awaitingDpUpload")}
            </p>
            <div className="space-y-2">
              {awaitingDp.map((p) => (
                <div key={p.id} className="flex items-center justify-between text-sm">
                  <span className="truncate text-gray-700 dark:text-gray-300">{p.title}</span>
                  <StatusBadge status={p.status as ProjectStatus} />
                </div>
              ))}
            </div>
          </div>
        )}

        {unpaidTermin.length > 0 && (
          <div className="border-t border-gray-100 pt-3 dark:border-gray-800">
            <p className="mb-2 text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">
              {t("payments.unpaidTermin")}
            </p>
            <div className="space-y-2">
              {unpaidTermin.map((pay) => {
                const proj = projects.find((p) => p.id === pay.project_id);
                return (
                  <Link
                    key={pay.id}
                    to={`/projects/${pay.project_id}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-sm transition hover:bg-gray-50 dark:hover:bg-white/5"
                  >
                    <span className="min-w-0 truncate text-gray-700 dark:text-gray-300">
                      {proj?.title ?? pay.project_id} — {pay.termin_name}
                    </span>
                    <span className="ms-2 flex shrink-0 items-center gap-2">
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        {formatIDR(pay.amount)}
                      </span>
                      <Badge variant="light" color="gray" className="border text-[10px]">
                        {t(`paymentStatus.${pay.status}`)}
                      </Badge>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </SectionCard>

      {/* Pengajuan Biaya */}
      <SectionCard icon={<DocIcon className="size-4" />} title={t("payments.expensesTitle")}>
        {pendingExpenses.length === 0 ? (
          <p className="py-4 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("payments.noPendingExpense")}
          </p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {pendingExpenses.map((exp) => {
              const proj = projects.find((p) => p.id === exp.project_id);
              const mandor = users.find((u) => u.id === exp.requested_by);
              return (
                <div
                  key={exp.id}
                  className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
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
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-900 dark:text-white/90">
                        {proj?.title ?? exp.project_id}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {t(`expenseType.${exp.expense_type}`)} •{" "}
                        {mandor?.full_name ?? t("common.mandor")} • {formatIDR(exp.amount)}
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-xs text-gray-400">
                        {exp.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                      onClick={() =>
                        run(() => reviewExpense(exp, false), t("payments.expenseFailed"))
                      }
                    >
                      {t("payments.reject")}
                    </Button>
                    <Button
                      size="sm"
                      onClick={() =>
                        run(() => reviewExpense(exp, true), t("payments.expenseFailed"))
                      }
                    >
                      {t("common.approve")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Riwayat Pembayaran */}
      <SectionCard icon={<CheckCircleIcon className="size-4" />} title={t("payments.historyTitle")}>
        {paymentHistory.length === 0 ? (
          <p className="py-4 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("payments.noHistory")}
          </p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {paymentHistory.map((pay) => {
              const proj = projects.find((p) => p.id === pay.project_id);
              const badgeColor =
                pay.status === "verified"
                  ? "success"
                  : pay.status === "rejected"
                    ? "error"
                    : pay.status === "refunded"
                      ? "warning"
                      : "gray";
              return (
                <div
                  key={pay.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {pay.proof_image_path ? (
                      <PaymentProofThumb path={pay.proof_image_path} className="h-10 w-10" />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-[9px] text-gray-400 dark:bg-white/5">
                        {t("payments.noProof")}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900 dark:text-white/90">
                        {proj?.title ?? pay.project_id}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {pay.termin_name} • {formatIDR(pay.amount)}
                        {pay.verified_at && ` • ${t("payments.verifiedAt", { date: formatDateTimeID(pay.verified_at) })}`}
                      </p>
                    </div>
                  </div>
                  <Badge variant="light" color={badgeColor} className="shrink-0 border text-[10px]">
                    {t(`paymentStatus.${pay.status}`)}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      {/* Referensi cepat ke detail proyek */}
      <Card>
        <CardContent className="p-4">
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {t("common.project")}:{" "}
            {projects
              .filter((p) => p.status === "in_progress" || p.status === "awaiting_dp")
              .slice(0, 8)
              .map((p, i) => (
                <span key={p.id}>
                  {i > 0 && " • "}
                  <Link
                    to={`/projects/${p.id}`}
                    className="text-brand-500 hover:underline dark:text-brand-400"
                  >
                    {p.title}
                  </Link>
                </span>
              ))}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
