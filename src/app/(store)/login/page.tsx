import Link from "next/link";
import { redirect } from "next/navigation";
import { MailCheck, ShieldCheck } from "lucide-react";
import { getSessionUser } from "@/lib/auth/session";
import { sanitizeNextPath } from "@/lib/auth/google";
import { buildSiteMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata = buildSiteMetadata({
  title: "Sign in to PDFBazaar",
  description: "Sign in with Google to access your cart and purchases.",
  path: "/login",
  noIndex: true,
});

const ERROR_MESSAGES: Record<string, string> = {
  google_auth_cancelled: "Google sign-in was cancelled.",
  missing_oauth_params: "Missing OAuth parameters from Google.",
  expired_oauth_state: "Your login session expired. Please try again.",
  invalid_oauth_state: "Security check failed. Please try signing in again.",
  oauth_failed: "Unable to sign in with Google right now. Please try again.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await getSessionUser();
  const params = await searchParams;
  const nextPath = sanitizeNextPath(params.next);

  if (user) {
    redirect(nextPath);
  }

  const errorMsg = params.error
    ? ERROR_MESSAGES[params.error] || "Sign-in failed. Please try again."
    : null;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-3 py-6 sm:px-4 sm:py-12">
      <div className="w-full rounded-2xl border border-[#DBE2EF] bg-white p-5 shadow-sm sm:p-7">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DBE2EF] text-[#112D4E]">
          <ShieldCheck className="h-6 w-6 text-[#3F72AF]" aria-hidden="true" />
        </div>

        <h1 className="mt-4 text-center text-xl font-extrabold text-[#112D4E] sm:text-2xl">
          Sign in to PDFBazaar
        </h1>
        <p className="mt-1.5 text-center text-sm text-[#112D4E]/75">
          Continue with your Google account to sync your cart and access your
          purchases anytime.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {errorMsg}
          </div>
        )}

        <a
          href={`/api/auth/google?next=${encodeURIComponent(nextPath)}`}
          className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border border-[#DBE2EF] bg-[#F9F7F7] px-4 py-3 text-sm font-semibold text-[#112D4E] shadow-xs transition hover:bg-[#DBE2EF]/60 sm:mt-6"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          Continue with Google
        </a>

        <div className="mt-6 border-t border-[#DBE2EF] pt-5 text-center">
          <p className="text-xs text-[#112D4E]/70">
            Purchased as a guest without signing in?
          </p>
          <Link
            href="/orders/resend"
            className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#3F72AF] hover:underline"
          >
            <MailCheck className="h-4 w-4" aria-hidden="true" />
            Resend my download link
          </Link>
        </div>
      </div>
    </div>
  );
}
