import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { buildSiteMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = buildSiteMetadata({
  title: "Admin Dashboard",
  description: "PDFBazaar Admin Management Console",
  path: "/admin",
  noIndex: true,
});

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  if (!user.isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F9F7F7] px-3">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <ShieldAlert className="mx-auto h-12 w-12 text-red-600" />
          <h1 className="mt-4 text-xl font-bold text-[#112D4E]">
            403 — Access Denied
          </h1>
          <p className="mt-2 text-sm text-[#112D4E]/75">
            Signed-in account <strong>{user.email}</strong> does not have admin
            permissions.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-xl bg-[#3F72AF] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#112D4E]"
          >
            Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  return <div className="min-h-screen bg-[#F9F7F7]">{children}</div>;
}
