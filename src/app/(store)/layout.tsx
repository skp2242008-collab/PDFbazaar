import { Navbar } from "@/components/store/Navbar";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Note: Website intentionally has NO FOOTER per specification.
  return (
    <div className="min-h-screen bg-[#F9F7F7]">
      <Navbar />
      <main>{children}</main>
    </div>
  );
}
