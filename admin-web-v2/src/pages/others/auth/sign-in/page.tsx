import { PageMeta } from "@/components/shared/page-meta";
import SignIn from "./index";

export default function SignInPage() {
  return (
    <>
      <PageMeta
        title="MandorAja — Masuk"
        description="Masuk ke panel admin MandorAja"
      />
      <SignIn />
    </>
  );
}
