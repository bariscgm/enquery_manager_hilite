import { EnquiryModel } from "@/models/enquiryModel";
import { CreateEnquiryInput, EnquiryStatus, PriorityLevel } from "@/models/types";

const VALID_STATUSES: EnquiryStatus[] = [
  "ATTEMPT",
  "REATTEMPT",
  "PENDING",
  "CONFIRMED",
  "PURCHASED",
];

export const EnquiryController = {
  async list(searchParams: URLSearchParams) {
    const search = searchParams.get("search") || undefined;
    const statusParam = searchParams.get("status");
    const status = (statusParam && VALID_STATUSES.includes(statusParam as EnquiryStatus))
      ? (statusParam as EnquiryStatus)
      : undefined;
    const categoryId = searchParams.get("categoryId") || undefined;
    const priorityParam = searchParams.get("priority");
    const priority = (priorityParam && ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(priorityParam))
      ? (priorityParam as PriorityLevel)
      : undefined;

    const fromDateStr = searchParams.get("deliveryFrom");
    const toDateStr = searchParams.get("deliveryTo");
    const deliveryDateFrom = fromDateStr ? new Date(fromDateStr) : undefined;
    const deliveryDateTo = toDateStr ? new Date(toDateStr) : undefined;

    const sortBy = (searchParams.get("sortBy") as any) || "createdAt";
    const sortOrder = (searchParams.get("sortOrder") as any) || "desc";

    const enquiries = await EnquiryModel.getAll({
      search,
      status,
      categoryId,
      priority,
      deliveryDateFrom,
      deliveryDateTo,
      sortBy,
      sortOrder,
    });

    return {
      success: true,
      count: enquiries.length,
      data: enquiries,
    };
  },

  async getOne(id: string) {
    if (!id) {
      return { success: false, error: "Enquiry ID is required" };
    }

    const enquiry = await EnquiryModel.getById(id);
    if (!enquiry) {
      return { success: false, error: "Enquiry not found", status: 404 };
    }

    return { success: true, data: enquiry };
  },

  async create(body: any) {
    // Validation
    if (!body.customerName?.trim()) {
      return { success: false, error: "Customer name is required", status: 400 };
    }
    if (!body.customerPhone?.trim()) {
      return { success: false, error: "Customer phone is required", status: 400 };
    }
    if (!body.productSummary?.trim()) {
      return { success: false, error: "Product/Service summary is required", status: 400 };
    }
    if (!body.deliveryDate) {
      return { success: false, error: "Specific Date of Delivery is required", status: 400 };
    }

    const deliveryDateObj = new Date(body.deliveryDate);
    if (isNaN(deliveryDateObj.getTime())) {
      return { success: false, error: "Invalid delivery date format", status: 400 };
    }

    const input: CreateEnquiryInput = {
      customerName: body.customerName.trim(),
      customerPhone: body.customerPhone.trim(),
      customerEmail: body.customerEmail?.trim() || null,
      customerAddress: body.customerAddress?.trim() || null,
      companyName: body.companyName?.trim() || null,
      productSummary: body.productSummary.trim(),
      estimatedAmount: body.estimatedAmount ? parseFloat(body.estimatedAmount) : 0,
      advancePaid: body.advancePaid ? parseFloat(body.advancePaid) : 0,
      status: VALID_STATUSES.includes(body.status) ? body.status : "PENDING",
      priority: ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(body.priority) ? body.priority : "MEDIUM",
      deliveryDate: deliveryDateObj,
      followUpDate: body.followUpDate ? new Date(body.followUpDate) : null,
      deliveryAddress: body.deliveryAddress?.trim() || null,
      source: body.source || "Phone Call",
      notes: body.notes?.trim() || null,
      categoryId: body.categoryId || null,
      items: Array.isArray(body.items) ? body.items : [],
    };

    const newEnquiry = await EnquiryModel.create(input);
    return { success: true, data: newEnquiry, status: 201 };
  },

  async updateStatus(id: string, body: any) {
    const { status, remarks, changedBy } = body;
    if (!status || !VALID_STATUSES.includes(status)) {
      return {
        success: false,
        error: `Invalid status. Must be one of: ${VALID_STATUSES.join(", ")}`,
        status: 400,
      };
    }

    const updated = await EnquiryModel.updateStatus(id, status, remarks, changedBy || "Admin");
    return { success: true, data: updated };
  },

  async update(id: string, body: any) {
    if (body.deliveryDate) {
      const d = new Date(body.deliveryDate);
      if (isNaN(d.getTime())) {
        return { success: false, error: "Invalid delivery date format", status: 400 };
      }
    }

    const updated = await EnquiryModel.update(id, body);
    return { success: true, data: updated };
  },

  async delete(id: string) {
    await EnquiryModel.delete(id);
    return { success: true, message: "Enquiry deleted successfully" };
  },

  async getUpcomingDeliveries() {
    const all = await EnquiryModel.getAll({ sortBy: "deliveryDate", sortOrder: "asc" });
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    const tomorrow = new Date();
    tomorrow.setDate(now.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];

    const categorized = {
      overdue: [] as typeof all,
      today: [] as typeof all,
      tomorrow: [] as typeof all,
      thisWeek: [] as typeof all,
    };

    for (const item of all) {
      // Don't flag completed/purchased as overdue
      if (item.status === "PURCHASED") continue;

      const delivDateStr = new Date(item.deliveryDate).toISOString().split("T")[0];
      const diffDays = Math.ceil(
        (new Date(item.deliveryDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (delivDateStr < todayStr) {
        categorized.overdue.push(item);
      } else if (delivDateStr === todayStr) {
        categorized.today.push(item);
      } else if (delivDateStr === tomorrowStr) {
        categorized.tomorrow.push(item);
      } else if (diffDays <= 7 && diffDays > 0) {
        categorized.thisWeek.push(item);
      }
    }

    return { success: true, data: categorized };
  },
};
