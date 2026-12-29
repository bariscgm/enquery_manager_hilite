export type EnquiryStatus =
  | "ATTEMPT"
  | "REATTEMPT"
  | "PENDING"
  | "CONFIRMED"
  | "PURCHASED";

export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type DeviceType = "DESKTOP" | "MOBILE" | "TABLET" | "UNKNOWN";

export interface CategoryDTO {
  id: string;
  name: string;
  color: string;
  description?: string | null;
  slaDays: number;
  features?: string | null; // JSON array of string
  icon?: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    enquiries: number;
  };
}

export interface EnquiryItemDTO {
  id?: string;
  itemName: string;
  description?: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface EnquiryStatusLogDTO {
  id: string;
  fromStatus?: string | null;
  toStatus: string;
  remarks?: string | null;
  changedBy: string;
  createdAt: Date;
}

export interface FollowUpReminderDTO {
  id: string;
  enquiryId: string;
  title: string;
  reminderDate: Date;
  reminderType: string;
  isCompleted: boolean;
  createdAt: Date;
}

export interface EnquiryDTO {
  id: string;
  enquiryNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  customerAddress?: string | null;
  companyName?: string | null;
  productSummary: string;
  estimatedAmount: number;
  advancePaid: number;
  status: EnquiryStatus;
  priority: PriorityLevel;
  deliveryDate: Date;
  followUpDate?: Date | null;
  deliveryAddress?: string | null;
  source: string;
  notes?: string | null;
  categoryId?: string | null;
  category?: CategoryDTO | null;
  items: EnquiryItemDTO[];
  history: EnquiryStatusLogDTO[];
  reminders?: FollowUpReminderDTO[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateEnquiryInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  companyName?: string;
  productSummary: string;
  estimatedAmount?: number;
  advancePaid?: number;
  status?: EnquiryStatus;
  priority?: PriorityLevel;
  deliveryDate: string | Date; // specific delivery date
  followUpDate?: string | Date | null;
  deliveryAddress?: string;
  source?: string;
  notes?: string;
  categoryId?: string | null;
  items?: Array<{
    itemName: string;
    description?: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
}

export interface UpdateEnquiryStatusInput {
  status: EnquiryStatus;
  remarks?: string;
  changedBy?: string;
}

export interface LinkedDeviceDTO {
  id: string;
  token: string;
  deviceName: string;
  deviceType: DeviceType;
  browser?: string | null;
  os?: string | null;
  ipAddress?: string | null;
  isRemembered: boolean;
  lastActive: Date;
  createdAt: Date;
  isCurrent?: boolean;
}

export type PairingStatus = "PENDING" | "LINKED" | "EXPIRED";

export interface DevicePairingSessionDTO {
  code: string;
  status: PairingStatus;
  deviceId?: string | null;
  deviceName?: string | null;
  expiresAt: string;
  linkedAt?: string | null;
  remainingSeconds: number;
  lanIp?: string | null;
}
