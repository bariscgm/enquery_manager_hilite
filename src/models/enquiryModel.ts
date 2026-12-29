import prisma from "@/lib/prisma";
import { CreateEnquiryInput, EnquiryStatus, PriorityLevel } from "./types";

export const EnquiryModel = {
  async getAll(params?: {
    search?: string;
    status?: EnquiryStatus;
    categoryId?: string;
    priority?: PriorityLevel;
    deliveryDateFrom?: Date;
    deliveryDateTo?: Date;
    sortBy?: "deliveryDate" | "createdAt" | "customerName" | "estimatedAmount";
    sortOrder?: "asc" | "desc";
  }) {
    const where: any = {};

    if (params?.status) {
      where.status = params.status;
    }

    if (params?.categoryId) {
      where.categoryId = params.categoryId;
    }

    if (params?.priority) {
      where.priority = params.priority;
    }

    if (params?.deliveryDateFrom || params?.deliveryDateTo) {
      where.deliveryDate = {};
      if (params.deliveryDateFrom) {
        where.deliveryDate.gte = params.deliveryDateFrom;
      }
      if (params.deliveryDateTo) {
        where.deliveryDate.lte = params.deliveryDateTo;
      }
    }

    if (params?.search) {
      const q = params.search.trim();
      where.OR = [
        { customerName: { contains: q, mode: "insensitive" } },
        { customerPhone: { contains: q, mode: "insensitive" } },
        { customerEmail: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
        { enquiryNumber: { contains: q, mode: "insensitive" } },
        { productSummary: { contains: q, mode: "insensitive" } },
      ];
    }

    const orderBy: any = {};
    const field = params?.sortBy || "createdAt";
    const direction = params?.sortOrder || "desc";
    orderBy[field] = direction;

    return await prisma.enquiry.findMany({
      where,
      orderBy,
      include: {
        category: true,
        items: true,
        history: {
          orderBy: { createdAt: "desc" },
        },
        reminders: {
          where: { isCompleted: false },
          orderBy: { reminderDate: "asc" },
        },
      },
    });
  },

  async getById(id: string) {
    return await prisma.enquiry.findUnique({
      where: { id },
      include: {
        category: true,
        items: true,
        history: {
          orderBy: { createdAt: "desc" },
        },
        reminders: {
          orderBy: { reminderDate: "asc" },
        },
      },
    });
  },

  async generateEnquiryNumber(): Promise<string> {
    const today = new Date();
    const prefix = `ENQ-${today.getFullYear().toString().slice(-2)}${(today.getMonth() + 1).toString().padStart(2, "0")}`;
    const count = await prisma.enquiry.count({
      where: {
        enquiryNumber: {
          startsWith: prefix,
        },
      },
    });
    return `${prefix}-${(count + 1).toString().padStart(4, "0")}`;
  },

  async create(data: CreateEnquiryInput) {
    const enquiryNumber = await this.generateEnquiryNumber();
    const deliveryDate = new Date(data.deliveryDate);
    const followUpDate = data.followUpDate ? new Date(data.followUpDate) : null;

    let itemsTotal = 0;
    const itemsData = (data.items || []).map((item) => {
      const total = Number(item.quantity) * Number(item.unitPrice);
      itemsTotal += total;
      return {
        itemName: item.itemName,
        description: item.description || null,
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0,
        totalPrice: total,
      };
    });

    const estimatedAmount = data.estimatedAmount !== undefined 
      ? Number(data.estimatedAmount) 
      : itemsTotal;

    const initialStatus = data.status || "PENDING";

    const enquiry = await prisma.enquiry.create({
      data: {
        enquiryNumber,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerEmail: data.customerEmail || null,
        customerAddress: data.customerAddress || null,
        companyName: data.companyName || null,
        productSummary: data.productSummary,
        estimatedAmount,
        advancePaid: Number(data.advancePaid) || 0,
        status: initialStatus,
        priority: data.priority || "MEDIUM",
        deliveryDate,
        followUpDate,
        deliveryAddress: data.deliveryAddress || data.customerAddress || null,
        source: data.source || "Phone Call",
        notes: data.notes || null,
        categoryId: data.categoryId || null,
        items: {
          create: itemsData,
        },
        history: {
          create: {
            fromStatus: null,
            toStatus: initialStatus,
            remarks: `Enquiry initialized with status ${initialStatus} and delivery scheduled for ${deliveryDate.toISOString().split("T")[0]}`,
            changedBy: "Admin",
          },
        },
        reminders: {
          create: [
            {
              title: `Delivery scheduled for ${data.customerName}`,
              reminderDate: deliveryDate,
              reminderType: "DELIVERY_ALERT",
            },
          ],
        },
      },
      include: {
        category: true,
        items: true,
        history: true,
        reminders: true,
      },
    });

    return enquiry;
  },

  async updateStatus(id: string, newStatus: EnquiryStatus, remarks?: string, changedBy: string = "Admin") {
    const existing = await prisma.enquiry.findUnique({
      where: { id },
      select: { status: true },
    });

    if (!existing) {
      throw new Error(`Enquiry with id ${id} not found`);
    }

    const updated = await prisma.enquiry.update({
      where: { id },
      data: {
        status: newStatus,
        history: {
          create: {
            fromStatus: existing.status,
            toStatus: newStatus,
            remarks: remarks || `Status changed from ${existing.status} to ${newStatus}`,
            changedBy,
          },
        },
      },
      include: {
        category: true,
        items: true,
        history: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    return updated;
  },

  async update(id: string, data: Partial<CreateEnquiryInput>) {
    const updateData: any = {};

    if (data.customerName !== undefined) updateData.customerName = data.customerName;
    if (data.customerPhone !== undefined) updateData.customerPhone = data.customerPhone;
    if (data.customerEmail !== undefined) updateData.customerEmail = data.customerEmail;
    if (data.customerAddress !== undefined) updateData.customerAddress = data.customerAddress;
    if (data.companyName !== undefined) updateData.companyName = data.companyName;
    if (data.productSummary !== undefined) updateData.productSummary = data.productSummary;
    if (data.estimatedAmount !== undefined) updateData.estimatedAmount = Number(data.estimatedAmount);
    if (data.advancePaid !== undefined) updateData.advancePaid = Number(data.advancePaid);
    if (data.priority !== undefined) updateData.priority = data.priority;
    if (data.deliveryAddress !== undefined) updateData.deliveryAddress = data.deliveryAddress;
    if (data.source !== undefined) updateData.source = data.source;
    if (data.notes !== undefined) updateData.notes = data.notes;
    if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;

    if (data.deliveryDate) {
      updateData.deliveryDate = new Date(data.deliveryDate);
    }
    if (data.followUpDate !== undefined) {
      updateData.followUpDate = data.followUpDate ? new Date(data.followUpDate) : null;
    }

    return await prisma.enquiry.update({
      where: { id },
      data: updateData,
      include: {
        category: true,
        items: true,
        history: {
          orderBy: { createdAt: "desc" },
        },
        reminders: true,
      },
    });
  },

  async delete(id: string) {
    return await prisma.enquiry.delete({
      where: { id },
    });
  },
};
