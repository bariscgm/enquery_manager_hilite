"use client";

import React from "react";
import {
  Phone,
  MessageCircle,
  Calendar,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import confetti from "canvas-confetti";
import { EnquiryDTO, EnquiryStatus } from "@/models/types";
import {
  formatCurrency,
  formatDeliveryDate,
  getDeliveryUrgency,
  STATUS_CONFIG,
  PRIORITY_CONFIG,
  cn,
} from "@/lib/utils";

interface KanbanBoardViewProps {
  enquiries: EnquiryDTO[];
  onSelectEnquiry: (enquiry: EnquiryDTO) => void;
  onUpdateStatus: (id: string, newStatus: EnquiryStatus, remarks?: string) => Promise<void>;
  onEditEnquiry: (enquiry: EnquiryDTO) => void;
}

const COLUMNS: EnquiryStatus[] = [
  "ATTEMPT",
  "REATTEMPT",
  "PENDING",
  "CONFIRMED",
  "PURCHASED",
];

export const KanbanBoardView: React.FC<KanbanBoardViewProps> = ({
  enquiries,
  onSelectEnquiry,
  onUpdateStatus,
  onEditEnquiry,
}) => {
  const triggerConfetti = () => {
    try {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch {
      // fallback if confetti canvas not available
    }
  };

  const handleQuickStatusChange = async (
    e: React.MouseEvent,
    id: string,
    newStatus: EnquiryStatus,
    remarks?: string
  ) => {
    e.stopPropagation();
    if (newStatus === "PURCHASED") {
      triggerConfetti();
    }
    await onUpdateStatus(id, newStatus, remarks);
  };

  return (
    <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-6 md:grid md:grid-cols-3 lg:grid-cols-5 md:gap-4 md:overflow-visible items-start md:pb-12">
      {COLUMNS.map((status) => {
        const config = STATUS_CONFIG[status];
        const items = enquiries.filter((e) => e.status === status);
        const columnTotal = items.reduce((sum, item) => sum + item.estimatedAmount, 0);

        return (
          <div
            key={status}
            className="flex flex-col bg-slate-100/80 rounded-2xl p-3 border border-slate-200/90 min-h-[460px] md:min-h-[500px] min-w-[85vw] sm:min-w-[320px] md:min-w-0 snap-center flex-shrink-0"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <span
                  className={cn(
                    "w-3 h-3 rounded-full",
                    status === "ATTEMPT" && "bg-blue-500",
                    status === "REATTEMPT" && "bg-purple-500",
                    status === "PENDING" && "bg-amber-500",
                    status === "CONFIRMED" && "bg-teal-500",
                    status === "PURCHASED" && "bg-emerald-500"
                  )}
                />
                <h3 className="font-bold text-sm text-slate-800">{config.label}</h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-white text-slate-600 shadow-xs border border-slate-200">
                  {items.length}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-medium text-slate-500 block">
                  {formatCurrency(columnTotal)}
                </span>
              </div>
            </div>

            {/* Column Description / Stage info */}
            <div className="text-[11px] text-slate-500 mb-2 px-1">
              {config.description}
            </div>

            {/* Card List */}
            <div className="space-y-3 flex-1 overflow-y-auto max-h-[calc(100vh-280px)] pr-0.5">
              {items.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-400 bg-white/40">
                  No enquiries in this stage
                </div>
              ) : (
                items.map((enquiry) => {
                  const urgency = getDeliveryUrgency(enquiry.deliveryDate, enquiry.status);
                  const priority = PRIORITY_CONFIG[enquiry.priority] || PRIORITY_CONFIG.MEDIUM;

                  return (
                    <div
                      key={enquiry.id}
                      onClick={() => onSelectEnquiry(enquiry)}
                      className="bg-white rounded-xl p-3.5 border border-slate-200/90 shadow-sm hover:shadow-md hover:border-blue-400 transition-all cursor-pointer group relative flex flex-col justify-between"
                    >
                      <div>
                        {/* Top Meta: Enquiry # & Priority */}
                        <div className="flex items-center justify-between gap-1 mb-2">
                          <span className="text-[11px] font-mono font-medium text-slate-500">
                            {enquiry.enquiryNumber}
                          </span>
                          <span
                            className={cn(
                              "text-[10px] font-semibold px-2 py-0.5 rounded-full border",
                              priority.badge
                            )}
                          >
                            {priority.label}
                          </span>
                        </div>

                        {/* Customer & Company Name */}
                        <h4 className="font-bold text-sm text-slate-900 group-hover:text-blue-600 transition-colors leading-tight">
                          {enquiry.customerName}
                        </h4>
                        {enquiry.companyName && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {enquiry.companyName}
                          </p>
                        )}

                        {/* Product Summary */}
                        <p className="text-xs text-slate-700 bg-slate-50 p-2 rounded-lg my-2 line-clamp-2 border border-slate-100">
                          {enquiry.productSummary}
                        </p>

                        {/* Category & Features */}
                        {enquiry.category && (
                          <div className="flex items-center gap-1.5 mb-2">
                            <span
                              className="inline-block w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: enquiry.category.color }}
                            />
                            <span className="text-[11px] font-medium text-slate-600 truncate">
                              {enquiry.category.name}
                            </span>
                          </div>
                        )}

                        {/* Specific Date of Delivery with Urgency Tag */}
                        <div
                          className={cn(
                            "flex items-center justify-between p-2 rounded-lg border text-xs mb-2",
                            urgency.bgClass
                          )}
                        >
                          <div className="flex items-center space-x-1.5 min-w-0">
                            <Calendar className="w-3.5 h-3.5 flex-shrink-0 opacity-80" />
                            <span className="truncate">
                              {formatDeliveryDate(enquiry.deliveryDate)}
                            </span>
                          </div>
                          <span className={cn("text-[10px] uppercase font-bold", urgency.colorClass)}>
                            {urgency.label}
                          </span>
                        </div>

                        {/* Amount & Advance Details */}
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 mb-2">
                          <span className="text-slate-500">Total Value:</span>
                          <span className="font-bold text-slate-900">
                            {formatCurrency(enquiry.estimatedAmount)}
                          </span>
                        </div>
                        {enquiry.advancePaid > 0 && (
                          <div className="flex items-center justify-between text-[11px] text-emerald-700 mb-2">
                            <span>Advance Paid:</span>
                            <span className="font-semibold">
                              {formatCurrency(enquiry.advancePaid)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Bottom Controls: Call / WhatsApp & Next Stage Actions */}
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        {/* Quick Contact Links */}
                        <div className="flex items-center space-x-1">
                          <a
                            href={`tel:${enquiry.customerPhone}`}
                            onClick={(e) => e.stopPropagation()}
                            title="Call Customer"
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" />
                          </a>
                          <a
                            href={`https://wa.me/${enquiry.customerPhone.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            title="WhatsApp Customer"
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-600 hover:text-emerald-700 transition-colors"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        </div>

                        {/* Quick Status Forward Actions */}
                        <div className="flex items-center space-x-1">
                          {status === "ATTEMPT" && (
                            <button
                              onClick={(e) =>
                                handleQuickStatusChange(
                                  e,
                                  enquiry.id,
                                  "REATTEMPT",
                                  "Follow-up reattempt triggered from pipeline"
                                )
                              }
                              className="flex items-center space-x-1 px-2 py-1 rounded-md bg-purple-100 hover:bg-purple-200 text-purple-700 text-[11px] font-semibold transition-colors"
                              title="Reattempt contact"
                            >
                              <span>Reattempt</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}

                          {status === "REATTEMPT" && (
                            <button
                              onClick={(e) =>
                                handleQuickStatusChange(
                                  e,
                                  enquiry.id,
                                  "PENDING",
                                  "Moved to pending quote evaluation"
                                )
                              }
                              className="flex items-center space-x-1 px-2 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-800 text-[11px] font-semibold transition-colors"
                              title="Awaiting client response"
                            >
                              <span>Pending</span>
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          )}

                          {(status === "PENDING" || status === "REATTEMPT" || status === "ATTEMPT") && (
                            <button
                              onClick={(e) =>
                                handleQuickStatusChange(
                                  e,
                                  enquiry.id,
                                  "CONFIRMED",
                                  "Customer confirmed enquiry order"
                                )
                              }
                              className="flex items-center space-x-1 px-2 py-1 rounded-md bg-teal-100 hover:bg-teal-200 text-teal-800 text-[11px] font-semibold transition-colors"
                              title="Confirm order"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Confirm</span>
                            </button>
                          )}

                          {status === "CONFIRMED" && (
                            <button
                              onClick={(e) =>
                                handleQuickStatusChange(
                                  e,
                                  enquiry.id,
                                  "PURCHASED",
                                  "Delivered & Purchased successfully"
                                )
                              }
                              className="flex items-center space-x-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-sm transition-transform active:scale-95"
                              title="Mark delivered & purchased"
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>Purchased</span>
                            </button>
                          )}

                          {status === "PURCHASED" && (
                            <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Done</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
