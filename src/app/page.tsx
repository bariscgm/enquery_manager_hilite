"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Navbar } from "@/views/Navbar";
import { DeliveryAlertsBanner } from "@/views/DeliveryAlertsBanner";
import { AnalyticsStatsView } from "@/views/AnalyticsStatsView";
import { KanbanBoardView } from "@/views/KanbanBoardView";
import { EnquiryTableView } from "@/views/EnquiryTableView";
import { CategoryManagerView } from "@/views/CategoryManagerView";
import { LinkedDevicesView } from "@/views/LinkedDevicesView";
import { WhatsAppLeadPrefill } from "@/views/WhatsAppConnectCard";
import { EnquiryFormModal } from "@/views/EnquiryFormModal";
import { EnquiryDetailModal } from "@/views/EnquiryDetailModal";
import {
  CategoryDTO,
  CreateEnquiryInput,
  EnquiryDTO,
  EnquiryStatus,
  LinkedDeviceDTO,
} from "@/models/types";

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<"kanban" | "table" | "categories" | "devices">("kanban");
  const [enquiries, setEnquiries] = useState<EnquiryDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [devices, setDevices] = useState<LinkedDeviceDTO[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [deliveries, setDeliveries] = useState<{ overdue: EnquiryDTO[]; today: EnquiryDTO[] }>({
    overdue: [],
    today: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [selectedEnquiryForDetail, setSelectedEnquiryForDetail] = useState<EnquiryDTO | null>(null);
  const [editingEnquiry, setEditingEnquiry] = useState<EnquiryDTO | null>(null);
  const [leadPrefill, setLeadPrefill] = useState<WhatsAppLeadPrefill | null>(null);

  // Load all data
  const fetchData = useCallback(async () => {
    try {
      // 1. Fetch Enquiries
      const resEnq = await fetch("/api/enquiries");
      const enqJson = await resEnq.json();
      if (enqJson.success) setEnquiries(enqJson.data);

      // 2. Fetch Categories
      const resCat = await fetch("/api/categories");
      const catJson = await resCat.json();
      if (catJson.success) setCategories(catJson.data);

      // 3. Fetch Linked Devices & sync current
      await fetch("/api/devices", { method: "POST" }); // sync current device heartbeat
      const resDev = await fetch("/api/devices");
      const devJson = await resDev.json();
      if (devJson.success) setDevices(devJson.data);

      // 4. Fetch Analytics Summary
      const resAna = await fetch("/api/analytics");
      const anaJson = await resAna.json();
      if (anaJson.success) setAnalytics(anaJson.data);

      // 5. Fetch Delivery Alerts
      const resDeliv = await fetch("/api/enquiries/deliveries");
      const delivJson = await resDeliv.json();
      if (delivJson.success) {
        setDeliveries({
          overdue: delivJson.data.overdue || [],
          today: delivJson.data.today || [],
        });
      }
    } catch (err) {
      console.error("Failed to load application data:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (
      tabParam === "kanban" ||
      tabParam === "table" ||
      tabParam === "categories" ||
      tabParam === "devices"
    ) {
      setActiveTab(tabParam);
    }
    fetchData();
  }, [fetchData]);

  // Handler: Create or Update Enquiry
  const handleSaveEnquiry = async (data: CreateEnquiryInput) => {
    const shouldSwitchToEnquiries = Boolean(leadPrefill);
    try {
      if (editingEnquiry) {
        // Update
        const res = await fetch(`/api/enquiries/${editingEnquiry.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.error);
      } else {
        // Create
        const res = await fetch("/api/enquiries", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.error);
      }

      setEditingEnquiry(null);
      setLeadPrefill(null);
      await fetchData();
      if (shouldSwitchToEnquiries) {
        setActiveTab("kanban");
      }
    } catch (err: any) {
      alert(`Error: ${err.message}`);
    }
  };

  // Handler: Quick Status Transition (e.g. Attempt -> Reattempt -> Pending -> Confirmed -> Purchased)
  const handleUpdateStatus = async (id: string, newStatus: EnquiryStatus, remarks?: string) => {
    try {
      const res = await fetch(`/api/enquiries/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          remarks: remarks || `Status moved to ${newStatus}`,
          changedBy: "Admin",
        }),
      });

      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      // If detail modal is open for this enquiry, update its active state
      if (selectedEnquiryForDetail && selectedEnquiryForDetail.id === id) {
        const updatedOne = await fetch(`/api/enquiries/${id}`).then((r) => r.json());
        if (updatedOne.success) setSelectedEnquiryForDetail(updatedOne.data);
      }

      await fetchData();
    } catch (err: any) {
      alert(`Error updating status: ${err.message}`);
    }
  };

  // Handler: Delete Enquiry
  const handleDeleteEnquiry = async (id: string) => {
    if (!confirm("Are you sure you want to permanently delete this customer enquiry?")) {
      return;
    }
    try {
      const res = await fetch(`/api/enquiries/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      await fetchData();
    } catch (err: any) {
      alert(`Error deleting enquiry: ${err.message}`);
    }
  };

  // Handler: Create Category
  const handleCreateCategory = async (catData: {
    name: string;
    color: string;
    description: string;
    slaDays: number;
    features: string[];
  }) => {
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(catData),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    await fetchData();
  };

  // Handler: Delete Category
  const handleDeleteCategory = async (id: string) => {
    const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    await fetchData();
  };

  // Handler: Toggle Remember Option for Device
  const handleToggleRemember = async (token: string, isRemembered: boolean) => {
    const res = await fetch("/api/devices/toggle-remember", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, isRemembered }),
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    await fetchData();
  };

  // Handler: Revoke Linked Device Session
  const handleRevokeDevice = async (id: string) => {
    const res = await fetch(`/api/devices/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);
    await fetchData();
  };

  const isCurrentDeviceRemembered = devices.some((d) => d.isRemembered);
  const totalUrgentAlerts = deliveries.overdue.length + deliveries.today.length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navbar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenNewEnquiry={() => {
          setEditingEnquiry(null);
          setIsFormModalOpen(true);
        }}
        urgentCount={totalUrgentAlerts}
        onOpenAlerts={() => setActiveTab("table")}
        isDeviceRemembered={isCurrentDeviceRemembered}
      />

      {/* Delivery Attention Banner */}
      <DeliveryAlertsBanner
        overdue={deliveries.overdue}
        today={deliveries.today}
        onSelectEnquiry={(enq) => setSelectedEnquiryForDetail(enq)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 md:pb-8">
        {/* Analytics Statistics Row */}
        <AnalyticsStatsView
          summary={analytics}
          onFilterStatus={(status) => {
            setActiveTab("table");
          }}
        />

        {/* View Switcher based on Active Tab */}
        {isLoading ? (
          <div className="py-20 text-center text-slate-400">
            <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm font-medium">Loading Enquiry Management System...</p>
          </div>
        ) : (
          <>
            {activeTab === "kanban" && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Order & Enquiry Lifecycle Pipeline
                    </h2>
                    <p className="text-xs text-slate-500">
                      Move enquiries across Attempt → Reattempt → Pending → Confirmed → Purchased
                    </p>
                  </div>
                </div>

                <KanbanBoardView
                  enquiries={enquiries}
                  onSelectEnquiry={(enq) => setSelectedEnquiryForDetail(enq)}
                  onUpdateStatus={handleUpdateStatus}
                  onEditEnquiry={(enq) => {
                    setEditingEnquiry(enq);
                    setIsFormModalOpen(true);
                  }}
                />
              </div>
            )}

            {activeTab === "table" && (
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">All Customer Enquiries</h2>
                    <p className="text-xs text-slate-500">
                      Search, sort by delivery date, filter by category or status, and view full audit history
                    </p>
                  </div>
                </div>

                <EnquiryTableView
                  enquiries={enquiries}
                  categories={categories}
                  onSelectEnquiry={(enq) => setSelectedEnquiryForDetail(enq)}
                  onEditEnquiry={(enq) => {
                    setEditingEnquiry(enq);
                    setIsFormModalOpen(true);
                  }}
                  onDeleteEnquiry={handleDeleteEnquiry}
                  onUpdateStatus={handleUpdateStatus}
                />
              </div>
            )}

            {activeTab === "categories" && (
              <CategoryManagerView
                categories={categories}
                onCreateCategory={handleCreateCategory}
                onDeleteCategory={handleDeleteCategory}
                onFilterByCategory={(catId) => {
                  setActiveTab("table");
                }}
              />
            )}

            {activeTab === "devices" && (
              <LinkedDevicesView
                devices={devices}
                onToggleRemember={handleToggleRemember}
                onRevokeDevice={handleRevokeDevice}
                onRefreshDevices={fetchData}
                onSaveToLead={(lead) => {
                  setEditingEnquiry(null);
                  setLeadPrefill(lead);
                  setIsFormModalOpen(true);
                }}
              />
            )}
          </>
        )}
      </main>

      {/* Add / Edit Enquiry Modal */}
      <EnquiryFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingEnquiry(null);
          setLeadPrefill(null);
        }}
        onSubmit={handleSaveEnquiry}
        categories={categories}
        initialData={editingEnquiry}
        prefillData={leadPrefill}
      />

      {/* Enquiry Detail & History Timeline Modal */}
      <EnquiryDetailModal
        isOpen={!!selectedEnquiryForDetail}
        enquiry={selectedEnquiryForDetail}
        onClose={() => setSelectedEnquiryForDetail(null)}
        onUpdateStatus={handleUpdateStatus}
        onEdit={(enq) => {
          setSelectedEnquiryForDetail(null);
          setEditingEnquiry(enq);
          setIsFormModalOpen(true);
        }}
      />
    </div>
  );
}
