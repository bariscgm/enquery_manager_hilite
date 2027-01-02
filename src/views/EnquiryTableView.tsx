"use client";

import React, { useState } from "react";
import {
  Search,
  Filter,
  Calendar,
  Phone,
  MessageCircle,
  Eye,
  Edit2,
  Trash2,
  ArrowUpDown,
  Tag,
  CheckCircle2,
} from "lucide-react";
import { EnquiryDTO, EnquiryStatus, CategoryDTO } from "@/models/types";
import {
  formatCurrency,
  formatDeliveryDate,
  getDeliveryUrgency,
  STATUS_CONFIG,
  PRIORITY_CONFIG,
  cn,
} from "@/lib/utils";

interface EnquiryTableViewProps {
  enquiries: EnquiryDTO[];
  categories: CategoryDTO[];
  onSelectEnquiry: (enquiry: EnquiryDTO) => void;
  onEditEnquiry: (enquiry: EnquiryDTO) => void;
  onDeleteEnquiry: (id: string) => Promise<void>;
  onUpdateStatus: (id: string, newStatus: EnquiryStatus, remarks?: string) => Promise<void>;
}

export const EnquiryTableView: React.FC<EnquiryTableViewProps> = ({
  enquiries,
  categories,
  onSelectEnquiry,
  onEditEnquiry,
  onDeleteEnquiry,
  onUpdateStatus,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<string>("ALL");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  // Filter & Sort Logic
  const filtered = enquiries
    .filter((e) => {
      // Search
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesName = e.customerName.toLowerCase().includes(q);
        const matchesPhone = e.customerPhone.toLowerCase().includes(q);
        const matchesNumber = e.enquiryNumber.toLowerCase().includes(q);
        const matchesCompany = e.companyName?.toLowerCase().includes(q) || false;
        const matchesProduct = e.productSummary.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesNumber && !matchesCompany && !matchesProduct) {
          return false;
        }
      }

      // Status
      if (statusFilter !== "ALL" && e.status !== statusFilter) {
        return false;
      }

      // Category
      if (categoryFilter !== "ALL" && e.categoryId !== categoryFilter) {
        return false;
      }

      // Priority
      if (priorityFilter !== "ALL" && e.priority !== priorityFilter) {
        return false;
      }

      return true;
    })
    .sort((a, b) => {
      const dateA = new Date(a.deliveryDate).getTime();
      const dateB = new Date(b.deliveryDate).getTime();
      return sortDirection === "asc" ? dateA - dateB : dateB - dateA;
    });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-12">
      {/* Top Filter and Search Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3 bg-slate-50/50">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by customer, phone, order number, company, or product..."
              className="w-full pl-9 pr-4 py-2 bg-white rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder:text-slate-400 shadow-xs"
            />
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-xs"
            >
              <option value="ALL">All Statuses ({enquiries.length})</option>
              <option value="ATTEMPT">Attempt</option>
              <option value="REATTEMPT">Reattempt</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PURCHASED">Purchased</option>
            </select>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-xs"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Priority Filter */}
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-xs"
            >
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            {/* Delivery Date Sort Toggle */}
            <button
              onClick={() => setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"))}
              className="flex items-center space-x-1.5 px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors shadow-xs"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <span>
                Delivery: {sortDirection === "asc" ? "Earliest First" : "Latest First"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            No customer enquiries match your filters.
          </div>
        ) : (
          filtered.map((enquiry) => {
            const urgency = getDeliveryUrgency(enquiry.deliveryDate, enquiry.status);
            const statusConf = STATUS_CONFIG[enquiry.status];
            const priority = PRIORITY_CONFIG[enquiry.priority] || PRIORITY_CONFIG.MEDIUM;

            return (
              <div
                key={enquiry.id}
                onClick={() => onSelectEnquiry(enquiry)}
                className="p-4 space-y-3 hover:bg-slate-50 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">
                        {enquiry.customerName}
                      </span>
                      <span
                        className={cn(
                          "text-[10px] font-medium px-2 py-0.2 rounded-full border",
                          priority.badge
                        )}
                      >
                        {priority.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {enquiry.enquiryNumber}
                      {enquiry.companyName ? ` • ${enquiry.companyName}` : ""}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-sm text-slate-900">
                      {formatCurrency(enquiry.estimatedAmount)}
                    </div>
                    {enquiry.advancePaid > 0 && (
                      <div className="text-[11px] text-emerald-600 font-medium">
                        Adv: {formatCurrency(enquiry.advancePaid)}
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-xs text-slate-600 line-clamp-2">{enquiry.productSummary}</p>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-medium text-slate-700">
                      {formatDeliveryDate(enquiry.deliveryDate)}
                    </span>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded text-[10px] font-bold border",
                        urgency.bgClass,
                        urgency.colorClass
                      )}
                    >
                      {urgency.label}
                    </span>
                  </div>

                  <div onClick={(e) => e.stopPropagation()}>
                    <select
                      value={enquiry.status}
                      onChange={(e) =>
                        onUpdateStatus(
                          enquiry.id,
                          e.target.value as EnquiryStatus,
                          `Status changed from mobile list to ${e.target.value}`
                        )
                      }
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-xs font-semibold border",
                        statusConf.badge
                      )}
                    >
                      <option value="ATTEMPT">Attempt</option>
                      <option value="REATTEMPT">Reattempt</option>
                      <option value="PENDING">Pending</option>
                      <option value="CONFIRMED">Confirmed</option>
                      <option value="PURCHASED">Purchased</option>
                    </select>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between pt-2 border-t border-slate-100"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${enquiry.customerPhone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-semibold"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call</span>
                    </a>
                    <a
                      href={`https://wa.me/${enquiry.customerPhone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => onEditEnquiry(enquiry)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-slate-100"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteEnquiry(enquiry.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table Container */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Enquiry / Customer</th>
              <th className="py-3 px-4">Category & Scope</th>
              <th className="py-3 px-4">Date of Delivery</th>
              <th className="py-3 px-4">Amount / Advance</th>
              <th className="py-3 px-4">Status Pipeline</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-slate-400">
                  No customer enquiries match your filters.
                </td>
              </tr>
            ) : (
              filtered.map((enquiry) => {
                const urgency = getDeliveryUrgency(enquiry.deliveryDate, enquiry.status);
                const statusConf = STATUS_CONFIG[enquiry.status];
                const priority = PRIORITY_CONFIG[enquiry.priority] || PRIORITY_CONFIG.MEDIUM;

                return (
                  <tr
                    key={enquiry.id}
                    onClick={() => onSelectEnquiry(enquiry)}
                    className="hover:bg-slate-50/80 cursor-pointer transition-colors group"
                  >
                    {/* Customer & Enquiry Info */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-start space-x-2">
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                              {enquiry.customerName}
                            </span>
                            <span
                              className={cn(
                                "text-[10px] font-medium px-2 py-0.2 rounded-full border",
                                priority.badge
                              )}
                            >
                              {priority.label}
                            </span>
                          </div>
                          {enquiry.companyName && (
                            <p className="text-xs text-slate-500">{enquiry.companyName}</p>
                          )}
                          <div className="flex items-center space-x-2 mt-1">
                            <span className="text-[11px] font-mono text-slate-400">
                              {enquiry.enquiryNumber}
                            </span>
                            <span className="text-slate-300">•</span>
                            <a
                              href={`tel:${enquiry.customerPhone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs text-blue-600 hover:underline flex items-center space-x-1"
                            >
                              <Phone className="w-3 h-3" />
                              <span>{enquiry.customerPhone}</span>
                            </a>
                            <a
                              href={`https://wa.me/${enquiry.customerPhone.replace(/[^0-9]/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="text-xs text-emerald-600 hover:underline flex items-center space-x-1"
                            >
                              <MessageCircle className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Category & Product */}
                    <td className="py-3.5 px-4">
                      {enquiry.category && (
                        <div className="flex items-center space-x-1.5 mb-1">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: enquiry.category.color }}
                          />
                          <span className="text-xs font-medium text-slate-700">
                            {enquiry.category.name}
                          </span>
                        </div>
                      )}
                      <p className="text-xs text-slate-600 max-w-xs truncate" title={enquiry.productSummary}>
                        {enquiry.productSummary}
                      </p>
                    </td>

                    {/* Delivery Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center space-x-1.5 text-xs font-medium text-slate-800">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDeliveryDate(enquiry.deliveryDate)}</span>
                      </div>
                      <span
                        className={cn(
                          "inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold border",
                          urgency.bgClass,
                          urgency.colorClass
                        )}
                      >
                        {urgency.label}
                      </span>
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {formatCurrency(enquiry.estimatedAmount)}
                      </div>
                      {enquiry.advancePaid > 0 ? (
                        <div className="text-[11px] text-emerald-600 font-medium">
                          Adv: {formatCurrency(enquiry.advancePaid)}
                        </div>
                      ) : (
                        <div className="text-[11px] text-slate-400">No advance</div>
                      )}
                    </td>

                    {/* Status Dropdown */}
                    <td className="py-3.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={enquiry.status}
                        onChange={(e) =>
                          onUpdateStatus(
                            enquiry.id,
                            e.target.value as EnquiryStatus,
                            `Status changed from table to ${e.target.value}`
                          )
                        }
                        className={cn(
                          "px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500",
                          statusConf.badge
                        )}
                      >
                        <option value="ATTEMPT">Attempt</option>
                        <option value="REATTEMPT">Reattempt</option>
                        <option value="PENDING">Pending</option>
                        <option value="CONFIRMED">Confirmed</option>
                        <option value="PURCHASED">Purchased</option>
                      </select>
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={() => onSelectEnquiry(enquiry)}
                          title="View History Timeline"
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onEditEnquiry(enquiry)}
                          title="Edit Enquiry"
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-amber-600 transition-colors"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onDeleteEnquiry(enquiry.id)}
                          title="Delete Enquiry"
                          className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
