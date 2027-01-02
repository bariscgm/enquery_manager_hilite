import supabase from "@/lib/supabaseDb";
import { CreateEnquiryInput, EnquiryStatus, PriorityLevel } from "./types";

function normalizeEnquiryRelations(e: any) {
  return {
    ...e,
    items: e.items || [],
    history: [...(e.history || [])].sort(
      (a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    reminders: [...(e.reminders || [])]
      .filter((r: any) => !r.isCompleted)
      .sort(
        (a: any, b: any) =>
          new Date(a.reminderDate).getTime() - new Date(b.reminderDate).getTime()
      ),
  };
}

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
    let query = supabase
      .from("Enquiry")
      .select(
        "*, category:Category(*), items:EnquiryItem(*), history:EnquiryStatusLog(*), reminders:FollowUpReminder(*)"
      );

    if (params?.status) {
      query = query.eq("status", params.status);
    }

    if (params?.categoryId) {
      query = query.eq("categoryId", params.categoryId);
    }

    if (params?.priority) {
      query = query.eq("priority", params.priority);
    }

    if (params?.deliveryDateFrom) {
      query = query.gte("deliveryDate", params.deliveryDateFrom.toISOString());
    }

    if (params?.deliveryDateTo) {
      query = query.lte("deliveryDate", params.deliveryDateTo.toISOString());
    }

    if (params?.search) {
      const q = params.search.trim().replace(/,/g, " ");
      query = query.or(
        `customerName.ilike.%${q}%,customerPhone.ilike.%${q}%,customerEmail.ilike.%${q}%,companyName.ilike.%${q}%,enquiryNumber.ilike.%${q}%,productSummary.ilike.%${q}%`
      );
    }

    const field = params?.sortBy || "createdAt";
    const ascending = (params?.sortOrder || "desc") === "asc";
    query = query.order(field, { ascending });

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return (data || []).map(normalizeEnquiryRelations);
  },

  async getById(id: string) {
    const { data, error } = await supabase
      .from("Enquiry")
      .select(
        "*, category:Category(*), items:EnquiryItem(*), history:EnquiryStatusLog(*), reminders:FollowUpReminder(*)"
      )
      .eq("id", id)
      .single();

    if (error && error.code !== "PGRST116") throw new Error(error.message);
    if (!data) return null;

    return {
      ...data,
      items: data.items || [],
      history: [...(data.history || [])].sort(
        (a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      reminders: [...(data.reminders || [])].sort(
        (a: any, b: any) =>
          new Date(a.reminderDate).getTime() - new Date(b.reminderDate).getTime()
      ),
    };
  },

  async generateEnquiryNumber(): Promise<string> {
    const today = new Date();
    const prefix = `ENQ-${today.getFullYear().toString().slice(-2)}${(today.getMonth() + 1)
      .toString()
      .padStart(2, "0")}`;

    const { data: latestRows, error } = await supabase
      .from("Enquiry")
      .select("enquiryNumber")
      .like("enquiryNumber", `${prefix}-%`)
      .order("enquiryNumber", { ascending: false })
      .limit(1);

    if (error) throw new Error(error.message);

    let nextSeq = 1;
    const latestNum = latestRows?.[0]?.enquiryNumber;
    if (latestNum) {
      const lastPart = latestNum.split("-").pop() || "";
      const parsed = parseInt(lastPart, 10);
      if (!isNaN(parsed)) {
        nextSeq = parsed + 1;
      }
    }

    return `${prefix}-${nextSeq.toString().padStart(4, "0")}`;
  },

  async create(data: CreateEnquiryInput) {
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

    const estimatedAmount =
      data.estimatedAmount !== undefined ? Number(data.estimatedAmount) : itemsTotal;

    const initialStatus = data.status || "PENDING";

    let created: any = null;
    let lastError: any = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const enquiryNumber = await this.generateEnquiryNumber();
      const { data: inserted, error } = await supabase
        .from("Enquiry")
        .insert({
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
          deliveryDate: deliveryDate.toISOString(),
          followUpDate: followUpDate ? followUpDate.toISOString() : null,
          deliveryAddress: data.deliveryAddress || data.customerAddress || null,
          source: data.source || "Phone Call",
          notes: data.notes || null,
          categoryId: data.categoryId || null,
        })
        .select()
        .single();

      if (!error) {
        created = inserted;
        lastError = null;
        break;
      }

      lastError = error;
      if (error.code !== "23505") {
        break;
      }
    }

    if (lastError || !created) {
      throw new Error(lastError?.message || "Failed to create enquiry");
    }

    if (itemsData.length > 0) {
      const { error: itemsErr } = await supabase
        .from("EnquiryItem")
        .insert(itemsData.map((item) => ({ ...item, enquiryId: created.id })));
      if (itemsErr) throw new Error(itemsErr.message);
    }

    await supabase.from("EnquiryStatusLog").insert({
      enquiryId: created.id,
      fromStatus: null,
      toStatus: initialStatus,
      remarks: `Enquiry initialized with status ${initialStatus} and delivery scheduled for ${deliveryDate.toISOString().split("T")[0]}`,
      changedBy: "Admin",
    });

    await supabase.from("FollowUpReminder").insert({
      enquiryId: created.id,
      title: `Delivery scheduled for ${data.customerName}`,
      reminderDate: deliveryDate.toISOString(),
      reminderType: "DELIVERY_ALERT",
    });

    return await this.getById(created.id);
  },

  async updateStatus(
    id: string,
    newStatus: EnquiryStatus,
    remarks?: string,
    changedBy: string = "Admin"
  ) {
    const { data: existing, error: fetchErr } = await supabase
      .from("Enquiry")
      .select("status")
      .eq("id", id)
      .single();

    if (fetchErr || !existing) {
      throw new Error(`Enquiry with id ${id} not found`);
    }

    const { error: updateErr } = await supabase
      .from("Enquiry")
      .update({
        status: newStatus,
        updatedAt: new Date().toISOString(),
      })
      .eq("id", id);

    if (updateErr) throw new Error(updateErr.message);

    const { error: logErr } = await supabase.from("EnquiryStatusLog").insert({
      enquiryId: id,
      fromStatus: existing.status,
      toStatus: newStatus,
      remarks: remarks || `Status changed from ${existing.status} to ${newStatus}`,
      changedBy,
    });

    if (logErr) throw new Error(logErr.message);

    return await this.getById(id);
  },

  async update(id: string, data: Partial<CreateEnquiryInput>) {
    const updateData: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };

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
    if (data.categoryId !== undefined) updateData.categoryId = data.categoryId || null;

    if (data.deliveryDate) {
      updateData.deliveryDate = new Date(data.deliveryDate).toISOString();
    }
    if (data.followUpDate !== undefined) {
      updateData.followUpDate = data.followUpDate
        ? new Date(data.followUpDate).toISOString()
        : null;
    }

    const { error } = await supabase.from("Enquiry").update(updateData).eq("id", id);
    if (error) throw new Error(error.message);

    return await this.getById(id);
  },

  async delete(id: string) {
    const { error } = await supabase.from("Enquiry").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return { id };
  },
};
