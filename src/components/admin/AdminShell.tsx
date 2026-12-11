"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FolderTree,
  LayoutDashboard,
  Mail,
  Package,
  PlusCircle,
  RefreshCw,
  ShoppingBag,
  Users,
} from "lucide-react";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AdminCategories } from "@/components/admin/AdminCategories";
import { AdminProductForm } from "@/components/admin/AdminProductForm";
import { AdminProducts } from "@/components/admin/AdminProducts";
import { AdminUsers } from "@/components/admin/AdminUsers";
import { AdminOrders } from "@/components/admin/AdminOrders";
import { AdminEnquiries } from "@/components/admin/AdminEnquiries";

type AdminTab =
  | "overview"
  | "categories"
  | "add-product"
  | "products"
  | "users"
  | "orders"
  | "enquiries";

const TABS: Array<{
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "categories", label: "Categories & Types", icon: FolderTree },
  { id: "add-product", label: "Add Product", icon: PlusCircle },
  { id: "products", label: "Manage Products", icon: Package },
  { id: "users", label: "Manage Users", icon: Users },
  { id: "orders", label: "Orders / Payments", icon: ShoppingBag },
  { id: "enquiries", label: "Contact Enquiries", icon: Mail },
];

export function AdminShell({ adminEmail }: { adminEmail: string }) {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [visitedTabs, setVisitedTabs] = useState<Set<AdminTab>>(
    () => new Set(["overview"])
  );
  const [refreshKey, setRefreshKey] = useState(0);
  const [formKey, setFormKey] = useState(0);

  function selectTab(tab: AdminTab) {
    setActiveTab(tab);
    setVisitedTabs((prev) => {
      if (prev.has(tab)) return prev;
      const next = new Set(prev);
      next.add(tab);
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-[#F9F7F7]">
      <header className="border-b border-[#DBE2EF] bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-2.5 sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#DBE2EF] px-2.5 py-1.5 text-xs font-semibold text-[#112D4E] hover:bg-[#F9F7F7] sm:px-3"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Storefront
            </Link>
            <h1 className="truncate text-base font-extrabold text-[#112D4E] sm:text-lg">
              PDFBazaar Admin
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setRefreshKey((k) => k + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DBE2EF] px-2.5 py-1.5 text-xs font-semibold text-[#112D4E] hover:bg-[#F9F7F7]"
              title="Refresh dashboard data"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <span className="hidden text-xs font-medium text-[#112D4E]/75 md:inline">
              {adminEmail}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-2.5 py-4 sm:px-6 sm:py-6">
        <div className="mb-4 flex gap-1.5 overflow-x-auto pb-2 sm:mb-6 sm:gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:gap-2 sm:px-4 sm:py-2 sm:text-sm ${
                  active
                    ? "bg-[#3F72AF] text-white shadow-xs"
                    : "border border-[#DBE2EF] bg-white text-[#112D4E] hover:bg-[#DBE2EF]/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Keep visited data tabs mounted so switching tabs is instant */}
        {visitedTabs.has("overview") && (
          <div className={activeTab === "overview" ? "block" : "hidden"}>
            <AdminOverview refreshKey={refreshKey} />
          </div>
        )}
        {visitedTabs.has("categories") && (
          <div className={activeTab === "categories" ? "block" : "hidden"}>
            <AdminCategories refreshKey={refreshKey} />
          </div>
        )}
        {activeTab === "add-product" && (
          <AdminProductForm
            key={formKey}
            onSaved={() => {
              setFormKey((k) => k + 1);
              setRefreshKey((k) => k + 1);
              selectTab("products");
            }}
          />
        )}
        {visitedTabs.has("products") && (
          <div className={activeTab === "products" ? "block" : "hidden"}>
            <AdminProducts refreshKey={refreshKey} />
          </div>
        )}
        {visitedTabs.has("users") && (
          <div className={activeTab === "users" ? "block" : "hidden"}>
            <AdminUsers refreshKey={refreshKey} />
          </div>
        )}
        {visitedTabs.has("orders") && (
          <div className={activeTab === "orders" ? "block" : "hidden"}>
            <AdminOrders refreshKey={refreshKey} />
          </div>
        )}
        {visitedTabs.has("enquiries") && (
          <div className={activeTab === "enquiries" ? "block" : "hidden"}>
            <AdminEnquiries refreshKey={refreshKey} />
          </div>
        )}
      </div>
    </div>
  );
}
