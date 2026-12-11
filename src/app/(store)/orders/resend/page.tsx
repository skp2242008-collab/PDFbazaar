import { buildSiteMetadata } from "@/lib/seo/metadata";
import { ResendLinkForm } from "@/components/store/ResendLinkForm";

export const metadata = buildSiteMetadata({
  title: "Resend Download Link",
  description: "Request fresh download links for your PDFBazaar guest purchases.",
  path: "/orders/resend",
  noIndex: true,
});

export default function ResendLinkPage() {
  return (
    <div className="mx-auto max-w-lg px-2.5 py-6 sm:px-6 sm:py-12">
      <ResendLinkForm />
    </div>
  );
}
