"use client";

import React from "react";
import { AlertTriangle, Clock, Calendar, ArrowRight } from "lucide-react";
import { EnquiryDTO } from "@/models/types";
import { formatDeliveryDate } from "@/lib/utils";

interface DeliveryAlertsBannerProps {
  overdue: EnquiryDTO[];
  today: EnquiryDTO[];
  onSelectEnquiry: (enquiry: EnquiryDTO) => void;
}

export const DeliveryAlertsBanner: React.FC<DeliveryAlertsBannerProps> = ({
  overdue,
  today,
  onSelectEnquiry,
}) => {
  const totalAlerts = overdue.length + today.length;
  if (totalAlerts === 0) return null;

  return (
    <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-red-500/10 border-b border-amber-200/80 px-4 py-3 sm:px-6">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center space-x-3">
          <div className="p-2 rounded-lg bg-amber-500 text-white shadow-sm flex-shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span>Delivery Attention Required</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-200 text-amber-900">
                {totalAlerts} orders
              </span>
            </h4>
            <p className="text-xs text-slate-600">
              {overdue.length > 0 && (
                <span className="text-red-700 font-medium">
                  {overdue.length} overdue delivery deadline{overdue.length > 1 ? "s" : ""}
                </span>
              )}
              {overdue.length > 0 && today.length > 0 && " • "}
              {today.length > 0 && (
                <span className="text-amber-800 font-medium">
                  {today.length} order{today.length > 1 ? "s" : ""} due for delivery today
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Quick action chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          {overdue.slice(0, 2).map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectEnquiry(item)}
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 text-xs font-medium border border-red-200 transition-colors whitespace-nowrap"
            >
              <Clock className="w-3 h-3 text-red-600" />
              <span>{item.customerName} (Overdue)</span>
              <ArrowRight className="w-3 h-3 text-red-600" />
            </button>
          ))}
          {today.slice(0, 2).map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectEnquiry(item)}
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-medium border border-amber-300 transition-colors whitespace-nowrap"
            >
              <Calendar className="w-3 h-3 text-amber-600" />
              <span>{item.customerName} (Due Today)</span>
              <ArrowRight className="w-3 h-3 text-amber-600" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
