"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Loader2, Mail, Trash2 } from "lucide-react";

interface EnquiryRow {
  _id: string;
  email: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function AdminEnquiries({ refreshKey = 0 }: { refreshKey?: number }) {
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/enquiries?status=${encodeURIComponent(status)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = (await res.json()) as { enquiries: EnquiryRow[] };
        setEnquiries(data.enquiries);
      }
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  async function toggleRead(row: EnquiryRow) {
    await fetch(`/api/admin/enquiries/${row._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRead: !row.isRead }),
    });
    await load();
  }

  async function remove(row: EnquiryRow) {
    if (!window.confirm("Delete this enquiry?")) return;
    await fetch(`/api/admin/enquiries/${row._id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-[#DBE2EF] bg-white px-3 py-2 text-sm text-[#112D4E] outline-none focus:border-[#3F72AF]"
        >
          <option value="all">All Enquiries</option>
          <option value="unread">Unread Only</option>
          <option value="read">Read Only</option>
        </select>
      </div>

      {loading ? (
        <div className="flex h-44 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#3F72AF]" />
        </div>
      ) : enquiries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DBE2EF] bg-white p-10 text-center text-sm text-[#112D4E]/70">
          No contact enquiries found.
        </div>
      ) : (
        <div className="space-y-3">
          {enquiries.map((e) => (
            <div
              key={e._id}
              className={`rounded-2xl border bg-white p-4 shadow-xs ${
                e.isRead ? "border-[#DBE2EF]" : "border-[#3F72AF]/40 bg-[#DBE2EF]/25"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#3F72AF]" />
                  <span className="text-sm font-bold text-[#112D4E]">
                    {e.email}
                  </span>
                  {!e.isRead && (
                    <span className="rounded-full bg-[#3F72AF] px-2 py-0.5 text-[10px] font-bold text-white">
                      UNREAD
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#112D4E]/65">
                    {new Date(e.createdAt).toLocaleString("en-IN")}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleRead(e)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DBE2EF] px-2.5 py-1 text-xs font-medium text-[#112D4E] hover:bg-[#F9F7F7]"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {e.isRead ? "Mark Unread" : "Mark Read"}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(e)}
                    className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                    aria-label="Delete enquiry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-2.5 whitespace-pre-line text-sm text-[#112D4E]/80">
                {e.message}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
