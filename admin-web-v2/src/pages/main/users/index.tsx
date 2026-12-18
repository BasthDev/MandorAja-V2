import { PageMeta } from "@/components/shared/page-meta";
import { PageBreadcrumb } from "@/components/shared/page-breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UsersIcon } from "@/icons";
import { useAdminData } from "@/lib/admin-data";
import { useTranslations } from "@/i18n";
import { formatDateID } from "@/utils/format";

const ROLE_COLOR: Record<string, "primary" | "success" | "info"> = {
  admin: "primary",
  mandor: "success",
  client: "info",
};

export default function UsersPage() {
  const t = useTranslations("mandor");
  const { users, loading } = useAdminData();

  return (
    <>
      <PageMeta title="MandorAja — Pengguna" description="Daftar pengguna MandorAja" />
      <PageBreadcrumb pageTitle={t("users.title")} />
      <div className="space-y-5">
        <p className="-mt-3 text-sm text-gray-500 dark:text-gray-400">
          {t("users.subtitle")}
        </p>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase text-gray-500 dark:border-gray-800 dark:bg-white/5 dark:text-gray-400">
                    <TableCell isHeader className="px-4 py-3">
                      {t("users.colName")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3">
                      {t("users.colPhone")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3">
                      {t("users.colRole")}
                    </TableCell>
                    <TableCell isHeader className="px-4 py-3">
                      {t("common.date")}
                    </TableCell>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
                  {users.map((u) => (
                    <TableRow key={u.id} className="hover:bg-gray-50 dark:hover:bg-white/5">
                      <TableCell className="px-4 py-3.5">
                        <span className="flex items-center gap-2 font-medium text-gray-900 dark:text-white/90">
                          <UsersIcon className="size-4 text-gray-400" />
                          {u.full_name || t("users.unnamed")}
                        </span>
                        <p className="ms-6 text-xs text-gray-400">{u.id}</p>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-gray-600 dark:text-gray-300">
                        {u.phone || t("users.noPhone")}
                      </TableCell>
                      <TableCell className="px-4 py-3.5">
                        <Badge
                          variant="light"
                          color={ROLE_COLOR[u.role] ?? "gray"}
                          className="uppercase"
                        >
                          {t(`role.${u.role}`)}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3.5 text-gray-500 dark:text-gray-400">
                        {formatDateID(u.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {users.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="px-4 py-8 text-center text-gray-500">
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
