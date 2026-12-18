import { PageMeta } from "@/components/shared/page-meta";
import Error404 from "./index";

export default function Error404Page() {
  return (
    <div>
      <PageMeta
        title="MandorAja — Halaman Tidak Ditemukan"
        description="Halaman yang Anda cari tidak ditemukan."
      />
      <Error404 />
    </div>
  );
}
