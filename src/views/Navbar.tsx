"use client";

import React from "react";
import {
  Kanban,
  Table as TableIcon,
  Layers,
  Smartphone,
  PlusCircle,
  Bell,
  CheckCircle2,
  Package,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavbarProps {
  activeTab: "kanban" | "table" | "categories" | "devices";
  setActiveTab: (tab: "kanban" | "table" | "categories" | "devices") => void;
  onOpenNewEnquiry: () => void;
  urgentCount: number;
  onOpenAlerts: () => void;
  isDeviceRemembered: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  onOpenNewEnquiry,
  urgentCount,
  onOpenAlerts,
  isDeviceRemembered,
}) => {
  return (
    <>
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
            {/* Logo & Brand */}
            <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 flex-shrink-0">
                <Package className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1.5 sm:space-x-2">
                  <span className="font-bold text-base sm:text-lg text-slate-900 tracking-tight truncate">
                    EnquiryFlow
                  </span>
                  <span className="hidden sm:inline-block text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                    MVC Arch
                  </span>
                </div>
                <p className="text-xs text-slate-500 hidden sm:block">
                  Customer Enquiry &amp; Order Lifecycle Management
                </p>
              </div>
            </div>

            {/* Desktop Navigation Tabs */}
            <nav className="hidden md:flex items-center space-x-1 bg-slate-100 p-1 rounded-xl text-sm font-medium">
              <button
                onClick={() => setActiveTab("kanban")}
                className={cn(
                  "flex items-center space-x-2 px-3 py-1.5 rounded-lg transition-all",
                  activeTab === "kanban"
                    ? "bg-white text-blue-600 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Kanban className="w-4 h-4" />
                <span>Pipeline</span>
              </button>

              <button
                onClick={() => setActiveTab("table")}
                className={cn(
                  "flex items-center space-x-2 px-3 py-1.5 rounded-lg transition-all",
                  activeTab === "table"
                    ? "bg-white text-blue-600 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <TableIcon className="w-4 h-4" />
                <span>All Enquiries</span>
              </button>

              <button
                onClick={() => setActiveTab("categories")}
                className={cn(
                  "flex items-center space-x-2 px-3 py-1.5 rounded-lg transition-all",
                  activeTab === "categories"
                    ? "bg-white text-blue-600 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Layers className="w-4 h-4" />
                <span>Categories</span>
              </button>

              <button
                onClick={() => setActiveTab("devices")}
                className={cn(
                  "flex items-center space-x-2 px-3 py-1.5 rounded-lg transition-all relative",
                  activeTab === "devices"
                    ? "bg-white text-blue-600 shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Smartphone className="w-4 h-4" />
                <span>Linked Device</span>
                {isDeviceRemembered && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </button>
            </nav>

            {/* Right Action Controls */}
            <div className="flex items-center space-x-2 sm:space-x-3 flex-shrink-0">
              {/* Delivery Reminders Bell */}
              <button
                onClick={onOpenAlerts}
                title="Delivery & Follow-up Alerts"
                className={cn(
                  "relative p-2 rounded-xl border transition-colors",
                  urgentCount > 0
                    ? "border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100"
                    : "border-slate-200 text-slate-600 hover:bg-slate-100"
                )}
              >
                <Bell className="w-4 h-4 sm:w-5 sm:h-5" />
                {urgentCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center shadow">
                    {urgentCount}
                  </span>
                )}
              </button>

              {/* Remembered Device Pill */}
              <div
                onClick={() => setActiveTab("devices")}
                className="hidden lg:flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 cursor-pointer hover:bg-emerald-100 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-medium">Device Remembered</span>
              </div>

              {/* + Add Enquiry Button */}
              <button
                onClick={onOpenNewEnquiry}
                className="flex items-center space-x-1.5 sm:space-x-2 px-3 sm:px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span className="sm:hidden">New</span>
                <span className="hidden sm:inline">New Enquiry</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-4 h-16">
          <button
            onClick={() => setActiveTab("kanban")}
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-[11px] font-semibold transition-colors",
              activeTab === "kanban" ? "text-blue-600" : "text-slate-500"
            )}
          >
            <Kanban className="w-5 h-5" />
            <span>Pipeline</span>
          </button>

          <button
            onClick={() => setActiveTab("table")}
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-[11px] font-semibold transition-colors",
              activeTab === "table" ? "text-blue-600" : "text-slate-500"
            )}
          >
            <TableIcon className="w-5 h-5" />
            <span>Enquiries</span>
          </button>

          <button
            onClick={() => setActiveTab("categories")}
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-[11px] font-semibold transition-colors",
              activeTab === "categories" ? "text-blue-600" : "text-slate-500"
            )}
          >
            <Layers className="w-5 h-5" />
            <span>Categories</span>
          </button>

          <button
            onClick={() => setActiveTab("devices")}
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-[11px] font-semibold transition-colors relative",
              activeTab === "devices" ? "text-blue-600" : "text-slate-500"
            )}
          >
            <div className="relative">
              <Smartphone className="w-5 h-5" />
              {isDeviceRemembered && (
                <span className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-emerald-500" />
              )}
            </div>
            <span>Linked</span>
          </button>
        </div>
      </nav>
    </>
  );
};
