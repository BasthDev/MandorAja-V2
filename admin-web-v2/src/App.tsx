import { RequireAuth } from "@/components/guards";
import AppLayout from "@/components/layout/app-layout";
import OverviewPage from "@/pages/main/overview";
import PaymentsPage from "@/pages/main/payments";
import ProjectDetailPage from "@/pages/main/projects/detail";
import ProjectsPage from "@/pages/main/projects";
import UsersPage from "@/pages/main/users";
import { AuthLayout, SignInPage } from "@/pages/others/auth";
import { Error404Page } from "@/pages/main/pages";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AdminDataProvider } from "@/lib/admin-data";
import { isSupabaseConfigured } from "@/lib/supabase";
import { useTranslations } from "@/i18n";
import { AlertIcon } from "@/icons";
import { Outlet } from "react-router";
import { Route, Routes } from "react-router";

function DemoBanner() {
  const t = useTranslations("mandor");
  if (isSupabaseConfigured) return null;
  return (
    <Alert variant="warning" className="mb-4">
      <AlertIcon />
      <AlertDescription>{t("demoBanner")}</AlertDescription>
    </Alert>
  );
}

function AuthedLayout() {
  return (
    <RequireAuth>
      <AppLayout />
    </RequireAuth>
  );
}

function DataLayout() {
  return (
    <AdminDataProvider>
      <DemoBanner />
      <Outlet />
    </AdminDataProvider>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Halaman admin — wajib login (kecuali mode demo) */}
      <Route element={<AuthedLayout />}>
        <Route element={<DataLayout />}>
          <Route index element={<OverviewPage />} />
          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/:id" element={<ProjectDetailPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/users" element={<UsersPage />} />
        </Route>
      </Route>

      {/* Auth */}
      <Route element={<AuthLayout />}>
        <Route path="/signin" element={<SignInPage />} />
      </Route>

      {/* Error */}
      <Route path="/error-404" element={<Error404Page />} />
      <Route path="*" element={<Error404Page />} />
    </Routes>
  );
}
