"use client";

import React, { useState } from "react";
import {
  X,
  Phone,
  MessageCircle,
  Calendar,
  Clock,
  History,
  CheckCircle2,
  AlertTriangle,
  Send,
  Building2,
  MapPin,
  Tag,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { EnquiryDTO, EnquiryStatus } from "@/models/types";
import {
  formatCurrency,
  formatDeliveryDate,
  getDeliveryUrgency,
  STATUS_CONFIG,
  PRIORITY_CONFIG,
  cn,
} from "@/lib/utils";

interface EnquiryDetailModalProps {
  enquiry: EnquiryDTO | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateStatus: (id: string, newStatus: EnquiryStatus, remarks?: string) => Promise<void>;
  onEdit: (enquiry: EnquiryDTO) => void;
}

export const EnquiryDetailModal: React.FC<EnquiryDetailModalProps> = ({
  enquiry,
  isOpen,
  onClose,
  onUpdateStatus,
  onEdit,
}) => {
  const [newStatus, setNewStatus] = useState<EnquiryStatus>("ATTEMPT");
  const [remarkInput, setRemarkInput] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  if (!isOpen || !enquiry) return null;

  const urgency = getDeliveryUrgency(enquiry.deliveryDate, enquiry.status);
  const statusConf = STATUS_CONFIG[enquiry.status];
  const priorityConf = PRIORITY_CONFIG[enquiry.priority] || PRIORITY_CONFIG.MEDIUM;

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStatus) return;

    setIsUpdating(true);
    try {
      await onUpdateStatus(
        enquiry.id,
        newStatus,
        remarkInput.trim() || `Status updated to ${newStatus}`
      );
      setRemarkInput("");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden my-6">
        {/* Top Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center space-x-3">
            <span className="font-mono text-xs font-bold text-slate-500 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
              {enquiry.enquiryNumber}
            </span>
            <span className={cn("text-xs font-bold px-2.5 py-1 rounded-full border", statusConf.badge)}>
              {statusConf.label}
            </span>
            <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border", priorityConf.badge)}>
              {priorityConf.label} Priority
            </span>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => onEdit(enquiry)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 transition-colors shadow-2xs"
            >
              Edit Details
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Main Info Hero */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Customer Details Box */}
            <div className="md:col-span-2 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Customer
                </span>
                <h3 className="text-xl font-bold text-slate-900">{enquiry.customerName}</h3>
                {enquiry.companyName && (
                  <p className="text-xs text-slate-600 flex items-center gap-1.5 mt-0.5">
                    <Building2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>{enquiry.companyName}</span>
                  </p>
                )}
              </div>

              {/* Direct Call / WhatsApp Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={`tel:${enquiry.customerPhone}`}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call {enquiry.customerPhone}</span>
                </a>
                <a
                  href={`https://wa.me/${enquiry.customerPhone.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Chat</span>
                </a>
                {enquiry.customerEmail && (
                  <span className="text-xs text-slate-500 px-2 py-1 bg-white rounded-lg border border-slate-200">
                    {enquiry.customerEmail}
                  </span>
                )}
              </div>

              {enquiry.deliveryAddress && (
                <div className="text-xs text-slate-600 flex items-start gap-1.5 pt-1 border-t border-slate-200/60">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                  <span>{enquiry.deliveryAddress}</span>
                </div>
              )}
            </div>

            {/* Delivery Commitment & Urgency Card */}
            <div
              className={cn(
                "p-4 rounded-2xl border flex flex-col justify-between space-y-3",
                urgency.bgClass
              )}
            >
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Delivery Commitment</span>
                </span>
                <div className="text-lg font-bold text-slate-900 mt-1">
                  {formatDeliveryDate(enquiry.deliveryDate)}
                </div>
                <div className={cn("text-xs font-bold uppercase mt-1", urgency.colorClass)}>
                  {urgency.label}
                </div>
              </div>

              <div className="text-xs text-slate-600 border-t border-slate-200/60 pt-2 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span>Source:</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-lg",
                      enquiry.source.startsWith("WhatsApp")
                        ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                        : "text-slate-800"
                    )}
                  >
                    {enquiry.source.startsWith("WhatsApp") && (
                      <MessageCircle className="w-3 h-3 text-emerald-600" />
                    )}
                    <span>{enquiry.source}</span>
                  </span>
                </div>
                {enquiry.category && (
                  <div className="mt-1 flex items-center gap-1">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: enquiry.category.color }}
                    />
                    <span className="font-medium text-slate-700">{enquiry.category.name}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Product Overview & Items */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Product / Scope & Pricing
            </h4>
            <p className="text-sm text-slate-800 font-medium bg-slate-50 p-3 rounded-xl border border-slate-100">
              {enquiry.productSummary}
            </p>

            {enquiry.items && enquiry.items.length > 0 && (
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-3 text-center">Qty</th>
                      <th className="py-2 px-3 text-right">Unit Price</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enquiry.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-medium text-slate-800">
                          {item.itemName}
                          {item.description && (
                            <span className="block text-[11px] text-slate-400">
                              {item.description}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-center font-medium text-slate-700">
                          {item.quantity}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600">
                          {formatCurrency(item.unitPrice)}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-slate-900">
                          {formatCurrency(item.totalPrice)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="text-xs text-slate-500">
                Advance Paid:{" "}
                <span className="font-semibold text-emerald-600">
                  {formatCurrency(enquiry.advancePaid)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 mr-2">Total Amount:</span>
                <span className="text-lg font-bold text-slate-900">
                  {formatCurrency(enquiry.estimatedAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Notes & Saved Account Context */}
          {enquiry.notes && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Notes &amp; Source Context
              </h4>
              <p className="text-xs text-slate-700 whitespace-pre-wrap bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
                {enquiry.notes}
              </p>
            </div>
          )}

          {/* Quick Status Transition Form */}
          <div className="bg-gradient-to-r from-blue-50/70 to-indigo-50/70 p-4 rounded-2xl border border-blue-200/80">
            <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900 mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
              <span>Update Status & Log Follow-up Remarks</span>
            </h4>
            <form onSubmit={handleStatusSubmit} className="space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as EnquiryStatus)}
                  className="px-3 py-2 bg-white rounded-xl border border-blue-200 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ATTEMPT">Attempt (Contact attempted)</option>
                  <option value="REATTEMPT">Reattempt (Follow-up scheduled)</option>
                  <option value="PENDING">Pending (Quote evaluated)</option>
                  <option value="CONFIRMED">Confirmed (Order locked)</option>
                  <option value="PURCHASED">Purchased (Delivered & Paid)</option>
                </select>

                <input
                  type="text"
                  value={remarkInput}
                  onChange={(e) => setRemarkInput(e.target.value)}
                  placeholder="Reason / callback note (e.g. 'Customer confirmed Friday delivery', 'Spoke on WhatsApp')..."
                  className="flex-1 px-3 py-2 bg-white rounded-xl border border-blue-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex items-center justify-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isUpdating ? "Saving..." : "Update Status"}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Full Audit Trail Timeline (History) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center space-x-2">
              <History className="w-4 h-4 text-slate-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Status History & Follow-up Timeline ({enquiry.history?.length || 0})
              </h4>
            </div>

            <div className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {enquiry.history && enquiry.history.length > 0 ? (
                enquiry.history.map((log) => {
                  const toConfig = STATUS_CONFIG[log.toStatus as EnquiryStatus] || STATUS_CONFIG.PENDING;
                  return (
                    <div key={log.id} className="relative group">
                      {/* Node Bullet */}
                      <span className="absolute -left-6 top-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-white shadow-xs" />
                      <div>
                        <div className="flex items-center space-x-2">
                          <span
                            className={cn(
                              "text-[10px] font-bold px-2 py-0.5 rounded-full border",
                              toConfig.badge
                            )}
                          >
                            {toConfig.label}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            by {log.changedBy} • {new Date(log.createdAt).toLocaleString()}
                          </span>
                        </div>
                        {log.remarks && (
                          <p className="text-xs text-slate-700 mt-1 bg-slate-50 p-2 rounded-lg border border-slate-100">
                            {log.remarks}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-400">No status transitions logged yet.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
