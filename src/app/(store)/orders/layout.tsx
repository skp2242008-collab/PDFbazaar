import { buildSiteMetadata } from "@/lib/seo/metadata";

export const metadata = buildSiteMetadata({
  title: "Order Downloads",
  description: "Access your PDFBazaar order downloads.",
  path: "/orders",
  noIndex: true,
});

export default function OrdersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
