import { useMemo, useState } from "react";
import { Link } from "react-router";
import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import PaymentProofThumb from "@/components/shared/payment-proof-thumb";
import StorageGallery from "@/components/shared/storage-gallery";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AlertIcon, BanknoteUndoIcon } from "@/icons";
import { useAdminData, type FeeConfig } from "@/lib/admin-data";
import type { ExpenseRow, PaymentRow } from "@/lib/types";
import { useTranslations } from "@/i18n";
import { cn } from "@/utils";
import { formatIDR } from "@/utils/format";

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

type FeedItem =
  | { kind: "payment"; id: string; at: string; pay: PaymentRow }
  | { kind: "expense"; id: string; at: string; exp: ExpenseRow };

function statusColor(status: string) {
  if (status === "verified" || status === "approved") return "success";
  if (status === "rejected") return "error";
  if (status === "refunded" || status === "pending" || status === "pending_verification")
    return "warning";
  return "gray";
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
  const [feedFilter, setFeedFilter] = useState<"all" | "action">("all");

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

  // Satu feed gabungan: semua termin/DP + pengajuan biaya, urut terbaru.
  const feedItems = useMemo<FeedItem[]>(() => {
    const items: FeedItem[] = [
      ...payments.map<FeedItem>((p) => ({
        kind: "payment",
        id: p.id,
        at: p.created_at ?? "",
        pay: p,
      })),
      ...expenses.map<FeedItem>((e) => ({
        kind: "expense",
        id: e.id,
        at: e.created_at ?? "",
        exp: e,
      })),
    ];
    return items.sort((a, b) => b.at.localeCompare(a.at));
  }, [payments, expenses]);

  const isActionable = (item: FeedItem) =>
    item.kind === "payment"
      ? item.pay.status === "pending_verification"
      : item.exp.status === "pending";

  const actionCount = feedItems.filter(isActionable).length;
  const visibleItems =
    feedFilter === "action" ? feedItems.filter(isActionable) : feedItems;

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setActionError(null);
    try {
      await fn();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : fallback);
    }
  };

  const thumbPlaceholder = (label: string) => (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-[9px] text-gray-400 dark:bg-white/5">
      {label}
    </div>
  );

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

      {/* Semua Pembayaran — termin/DP, pengajuan biaya & riwayat dalam satu feed */}
      <SectionCard icon={<BanknoteUndoIcon className="size-4" />} title={t("payments.allTitle")}>
        <div className="mb-3 flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: t("payments.filterAll"), count: feedItems.length },
              { key: "action", label: t("payments.filterAction"), count: actionCount },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              onClick={() => setFeedFilter(f.key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition",
                feedFilter === f.key
                  ? "border-brand-500 bg-brand-50 text-brand-600 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-400"
                  : "border-gray-200 text-gray-500 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-400 dark:hover:bg-white/5",
              )}
            >
              {f.label}
              <span className="ms-1.5 text-[10px] opacity-70">{f.count}</span>
            </button>
          ))}
        </div>

        {visibleItems.length === 0 ? (
          <p className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
            {t("payments.emptyFeed")}
          </p>
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {visibleItems.map((item) => {
              if (item.kind === "payment") {
                const pay = item.pay;
                const proj = projects.find((p) => p.id === pay.project_id);
                const pending = pay.status === "pending_verification";
                return (
                  <div
                    key={pay.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {pay.proof_image_path ? (
                        <PaymentProofThumb path={pay.proof_image_path} className="h-10 w-10" />
                      ) : (
                        thumbPlaceholder(t("payments.noProof"))
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900 dark:text-white/90">
                          {proj?.title ?? pay.project_id}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {pay.termin_name} • {formatIDR(pay.amount)}
                          {Number(pay.upload_attempt_count ?? 0) > 0 &&
                            ` • ${t("common.uploadAttempt", { n: Number(pay.upload_attempt_count) })}`}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Badge variant="light" color="info" className="border text-[10px]">
                        {pay.termin_order === 1 ? "DP" : t("payments.kindTermin")}
                      </Badge>
                      <Badge
                        variant="light"
                        color={statusColor(pay.status)}
                        className="border text-[10px]"
                      >
                        {t(`paymentStatus.${pay.status}`)}
                      </Badge>
                      {pending && (
                        <>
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
                        </>
                      )}
                    </div>
                  </div>
                );
              }

              const exp = item.exp;
              const proj = projects.find((p) => p.id === exp.project_id);
              const mandor = users.find((u) => u.id === exp.requested_by);
              const pending = exp.status === "pending";
              return (
                <div
                  key={exp.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {exp.receipt_path ? (
                      <StorageGallery
                        bucket="expense-receipts"
                        paths={[exp.receipt_path]}
                        thumbClass="h-10 w-10"
                      />
                    ) : (
                      thumbPlaceholder(t("detail.noReceipt"))
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gray-900 dark:text-white/90">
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
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Badge variant="light" color="warning" className="border text-[10px]">
                      {t("payments.kindExpense")}
                    </Badge>
                    <Badge
                      variant="light"
                      color={statusColor(exp.status)}
                      className="border text-[10px]"
                    >
                      {t(`expenseStatus.${exp.status}`)}
                    </Badge>
                    {pending && (
                      <>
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
                      </>
                    )}
                  </div>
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
