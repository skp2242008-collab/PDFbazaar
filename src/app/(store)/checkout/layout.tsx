import { buildSiteMetadata } from "@/lib/seo/metadata";

export const metadata = buildSiteMetadata({
  title: "Checkout Status",
  description: "Verify your PDFBazaar order payment status.",
  path: "/checkout/status",
  noIndex: true,
});

export default function CheckoutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
