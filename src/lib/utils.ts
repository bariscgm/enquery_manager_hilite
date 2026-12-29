import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { EnquiryStatus, PriorityLevel } from "@/models/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDeliveryDate(dateInput: string | Date): string {
  const date = new Date(dateInput);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export interface DeliveryUrgency {
  label: string;
  colorClass: string;
  bgClass: string;
  daysDiff: number;
}

export function getDeliveryUrgency(deliveryDateInput: string | Date, status: EnquiryStatus): DeliveryUrgency {
  if (status === "PURCHASED") {
    return {
      label: "Delivered / Completed",
      colorClass: "text-emerald-700",
      bgClass: "bg-emerald-50 border-emerald-200",
      daysDiff: 0,
    };
  }

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const delivery = new Date(deliveryDateInput);
  delivery.setHours(0, 0, 0, 0);

  const diffTime = delivery.getTime() - now.getTime();
  const daysDiff = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (daysDiff < 0) {
    return {
      label: `Overdue by ${Math.abs(daysDiff)} day${Math.abs(daysDiff) > 1 ? "s" : ""}`,
      colorClass: "text-red-700 font-semibold",
      bgClass: "bg-red-50 border-red-300",
      daysDiff,
    };
  }

  if (daysDiff === 0) {
    return {
      label: "Deliver Today!",
      colorClass: "text-amber-800 font-bold",
      bgClass: "bg-amber-100 border-amber-400 animate-pulse",
      daysDiff,
    };
  }

  if (daysDiff === 1) {
    return {
      label: "Due Tomorrow",
      colorClass: "text-orange-700 font-medium",
      bgClass: "bg-orange-50 border-orange-200",
      daysDiff,
    };
  }

  if (daysDiff <= 3) {
    return {
      label: `In ${daysDiff} days`,
      colorClass: "text-blue-700 font-medium",
      bgClass: "bg-blue-50 border-blue-200",
      daysDiff,
    };
  }

  return {
    label: `In ${daysDiff} days`,
    colorClass: "text-slate-600",
    bgClass: "bg-slate-50 border-slate-200",
    daysDiff,
  };
}

export const STATUS_CONFIG: Record<
  EnquiryStatus,
  { label: string; bg: string; text: string; border: string; badge: string; step: number; description: string }
> = {
  ATTEMPT: {
    label: "Attempt",
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
    badge: "bg-blue-100 text-blue-800 border-blue-300",
    step: 1,
    description: "Initial customer outreach attempted",
  },
  REATTEMPT: {
    label: "Reattempt",
    bg: "bg-purple-50",
    text: "text-purple-700",
    border: "border-purple-200",
    badge: "bg-purple-100 text-purple-800 border-purple-300",
    step: 2,
    description: "Follow-up contact reattempted",
  },
  PENDING: {
    label: "Pending",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    badge: "bg-amber-100 text-amber-800 border-amber-300",
    step: 3,
    description: "Awaiting quotation / customer decision",
  },
  CONFIRMED: {
    label: "Confirmed",
    bg: "bg-teal-50",
    text: "text-teal-700",
    border: "border-teal-200",
    badge: "bg-teal-100 text-teal-800 border-teal-300",
    step: 4,
    description: "Order confirmed with scheduled delivery",
  },
  PURCHASED: {
    label: "Purchased",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
    step: 5,
    description: "Transaction completed & delivered",
  },
};

export const PRIORITY_CONFIG: Record<PriorityLevel, { label: string; badge: string }> = {
  LOW: { label: "Low", badge: "bg-slate-100 text-slate-700 border-slate-300" },
  MEDIUM: { label: "Medium", badge: "bg-blue-100 text-blue-700 border-blue-300" },
  HIGH: { label: "High", badge: "bg-orange-100 text-orange-700 border-orange-300" },
  URGENT: { label: "Urgent", badge: "bg-red-100 text-red-700 border-red-300 animate-pulse" },
};
