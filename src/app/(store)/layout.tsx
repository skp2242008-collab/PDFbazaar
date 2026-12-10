import { Navbar } from "@/components/store/Navbar";

export default function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Note: Website intentionally has NO FOOTER per specification.
  return (
    <div className="min-h-screen bg-[#f4f4f0]">
      <Navbar />
      <main>{children}</main>
    </div>
  );
}
