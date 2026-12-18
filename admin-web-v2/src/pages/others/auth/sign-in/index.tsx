import { Navigate } from "react-router";
import SignInFormFields from "./form";
import SignInHeader from "./header";
import { useAuth } from "@/contexts/auth";
import { useTranslations } from "@/i18n";

export default function SignIn() {
  const t = useTranslations("mandor.auth");
  const { session, isDemo, checking, authNotice } = useAuth();

  // Sudah login → langsung ke dashboard.
  if (!checking && (isDemo || session)) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
      <div>
        <SignInHeader title={t("signInTitle")} description={t("signInSubtitle")} />
        <SignInFormFields notice={authNotice} />
      </div>
    </div>
  );
}
