import type { Metadata } from "next";
import "./globals.css";
import { getPublicSiteMeta } from "@/lib/env";
import { getSessionUser } from "@/lib/auth/session";
import { AppProvider } from "@/components/providers/AppProvider";

export const dynamic = "force-dynamic";

const { appName, appUrl } = getPublicSiteMeta();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: `${appName} – Curated Digital Notes, Presentations, Spreadsheets & Templates`,
    template: `%s | ${appName}`,
  },
  description:
    "Download premium educational notes, business presentations, automated spreadsheets, and modern templates on PDFBazaar with instant secure delivery.",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let initialUser = null;
  try {
    initialUser = await getSessionUser();
  } catch {
    initialUser = null;
  }

  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F9F7F7] text-[#112D4E] antialiased">
        <AppProvider initialUser={initialUser}>{children}</AppProvider>
      </body>
    </html>
  );
}
