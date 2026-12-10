import { buildSiteMetadata } from "@/lib/seo/metadata";

export const metadata = buildSiteMetadata({
  title: "My Cart",
  description: "Review your selected digital products on PDFBazaar.",
  path: "/cart",
  noIndex: true,
});

export default function CartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
