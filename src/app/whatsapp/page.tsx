"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, MessageCircle, Plus } from "lucide-react";
import {
  WhatsAppConnectCard,
  WhatsAppLeadPrefill,
  WhatsAppSessionSummary,
} from "@/views/WhatsAppConnectCard";
import { EnquiryFormModal } from "@/views/EnquiryFormModal";
import { CategoryDTO, CreateEnquiryInput } from "@/models/types";
import { cn } from "@/lib/utils";

function WhatsAppWorkspaceContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionIdParam = searchParams.get("sessionId");

  const [sessions, setSessions] = useState<WhatsAppSessionSummary[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [leadPrefill, setLeadPrefill] = useState<WhatsAppLeadPrefill | null>(null);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);

  const loadMeta = useCallback(async () => {
    try {
      const [waRes, catRes] = await Promise.all([
        fetch("/api/whatsapp"),
        fetch("/api/categories"),
      ]);
      const waJson = await waRes.json();
      const catJson = await catRes.json();
      if (waJson.success && Array.isArray(waJson.data?.sessions)) {
        setSessions(waJson.data.sessions);
      }
      if (catJson.success && Array.isArray(catJson.data)) {
        setCategories(catJson.data);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const handleSaveEnquiry = async (data: CreateEnquiryInput) => {
    const res = await fetch("/api/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    setLeadPrefill(null);
    setIsFormModalOpen(false);
    router.push("/?tab=kanban");
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3 min-w-0">
            <Link
              href="/?tab=kanban"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Dashboard</span>
            </Link>

            <div className="flex items-center space-x-2 min-w-0">
              <MessageCircle className="w-5 h-5 text-[#128c7e] flex-shrink-0" />
              <span className="font-bold text-sm sm:text-base text-slate-900 truncate">
                WhatsApp Inbox
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {sessions.map((s) => {
              const isCurrent =
                sessionIdParam ? s.sessionId === sessionIdParam : sessions[0]?.sessionId === s.sessionId;
              return (
                <Link
                  key={s.sessionId}
                  href={`/whatsapp?sessionId=${encodeURIComponent(s.sessionId)}`}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors",
                    isCurrent
                      ? "bg-[#128c7e] text-white border-[#128c7e]"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  )}
                >
                  {s.pushName || s.phoneNumber || s.sessionId}
                </Link>
              );
            })}

            <Link
              href="/?tab=devices"
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold whitespace-nowrap transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Link Another</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6">
        <WhatsAppConnectCard
          mode="workspace"
          initialSessionId={sessionIdParam}
          onSaveToLead={(lead) => {
            setLeadPrefill(lead);
            setIsFormModalOpen(true);
          }}
        />
      </main>

      <EnquiryFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setLeadPrefill(null);
        }}
        onSubmit={handleSaveEnquiry}
        categories={categories}
        prefillData={leadPrefill}
      />
    </div>
  );
}

export default function WhatsAppPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
          <Loader2 className="w-8 h-8 animate-spin text-[#128c7e]" />
        </div>
      }
    >
      <WhatsAppWorkspaceContent />
    </Suspense>
  );
}
