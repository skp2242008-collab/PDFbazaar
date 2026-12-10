import { buildSiteMetadata } from "@/lib/seo/metadata";

export const metadata = buildSiteMetadata({
  title: "My Purchases",
  description: "Access and download your purchased digital products.",
  path: "/purchases",
  noIndex: true,
});

export default function PurchasesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
