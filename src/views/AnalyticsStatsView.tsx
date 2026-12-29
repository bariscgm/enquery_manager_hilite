"use client";

import React from "react";
import {
  TrendingUp,
  Clock,
  CheckCircle,
  ShoppingBag,
  PhoneForwarded,
  DollarSign,
  AlertCircle,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface AnalyticsStatsProps {
  summary: {
    totalEnquiries: number;
    statusCounts: {
      ATTEMPT: number;
      REATTEMPT: number;
      PENDING: number;
      CONFIRMED: number;
      PURCHASED: number;
    };
    conversionRate: number;
    totalEstimatedValue: number;
    totalPurchasedValue: number;
    totalAdvanceCollected: number;
    overdueDeliveries: number;
    todayDeliveries: number;
    urgentFollowUps: number;
  } | null;
  onFilterStatus?: (status: string) => void;
}

export const AnalyticsStatsView: React.FC<AnalyticsStatsProps> = ({
  summary,
  onFilterStatus,
}) => {
  if (!summary) return null;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
      {/* Total Enquiries */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Total Enquiries</span>
          <TrendingUp className="w-4 h-4 text-blue-600" />
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-900">{summary.totalEnquiries}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Conv. Rate: <span className="font-semibold text-emerald-600">{summary.conversionRate}%</span>
          </div>
        </div>
      </div>

      {/* Attempt & Reattempt */}
      <button
        onClick={() => onFilterStatus?.("REATTEMPT")}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between text-left hover:border-purple-300 transition-colors"
      >
        <div className="flex items-center justify-between text-slate-500 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Follow-up Call</span>
          <PhoneForwarded className="w-4 h-4 text-purple-600" />
        </div>
        <div>
          <div className="text-2xl font-bold text-purple-700">
            {summary.statusCounts.ATTEMPT + summary.statusCounts.REATTEMPT}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {summary.statusCounts.ATTEMPT} Attempt • {summary.statusCounts.REATTEMPT} Reattempt
          </div>
        </div>
      </button>

      {/* Pending */}
      <button
        onClick={() => onFilterStatus?.("PENDING")}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between text-left hover:border-amber-300 transition-colors"
      >
        <div className="flex items-center justify-between text-slate-500 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Pending Quotes</span>
          <Clock className="w-4 h-4 text-amber-500" />
        </div>
        <div>
          <div className="text-2xl font-bold text-amber-600">{summary.statusCounts.PENDING}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Awaiting customer confirmation</div>
        </div>
      </button>

      {/* Confirmed Orders */}
      <button
        onClick={() => onFilterStatus?.("CONFIRMED")}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between text-left hover:border-teal-300 transition-colors"
      >
        <div className="flex items-center justify-between text-slate-500 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Confirmed</span>
          <CheckCircle className="w-4 h-4 text-teal-600" />
        </div>
        <div>
          <div className="text-2xl font-bold text-teal-700">{summary.statusCounts.CONFIRMED}</div>
          <div className="text-[11px] text-teal-700 font-medium mt-0.5">Scheduled for delivery</div>
        </div>
      </button>

      {/* Purchased / Completed */}
      <button
        onClick={() => onFilterStatus?.("PURCHASED")}
        className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between text-left hover:border-emerald-300 transition-colors"
      >
        <div className="flex items-center justify-between text-slate-500 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Purchased</span>
          <ShoppingBag className="w-4 h-4 text-emerald-600" />
        </div>
        <div>
          <div className="text-2xl font-bold text-emerald-700">{summary.statusCounts.PURCHASED}</div>
          <div className="text-[11px] text-emerald-700 font-medium mt-0.5">
            {formatCurrency(summary.totalPurchasedValue)}
          </div>
        </div>
      </button>

      {/* Delivery Urgency */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
        <div className="flex items-center justify-between text-slate-500 mb-1">
          <span className="text-xs font-medium uppercase tracking-wider">Delivery Alert</span>
          <AlertCircle className="w-4 h-4 text-red-500" />
        </div>
        <div>
          <div className="text-2xl font-bold text-slate-900">
            {summary.todayDeliveries + summary.overdueDeliveries}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            <span className="text-amber-600 font-semibold">{summary.todayDeliveries} Today</span>
            {" • "}
            <span className="text-red-600 font-semibold">{summary.overdueDeliveries} Overdue</span>
          </div>
        </div>
      </div>
    </div>
  );
};
