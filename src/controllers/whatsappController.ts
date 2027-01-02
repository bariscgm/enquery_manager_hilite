import { WhatsAppModel } from "@/models/whatsappModel";

export const WhatsAppController = {
  async getStatus() {
    return {
      success: true,
      data: WhatsAppModel.getStatus(),
    };
  },

  async connect() {
    const status = await WhatsAppModel.connect();
    return {
      success: status.status !== "ERROR",
      data: status,
      ...(status.lastError && status.status === "ERROR" ? { error: status.lastError } : {}),
    };
  },

  async disconnect() {
    const status = await WhatsAppModel.disconnect();
    return {
      success: true,
      data: status,
    };
  },

  async getInbox() {
    const chats = await WhatsAppModel.getInbox();
    return {
      success: true,
      data: {
        status: WhatsAppModel.getStatus().status,
        chats,
      },
    };
  },

  async sendMessage(body: { phone?: string; text?: string }) {
    if (!body.phone?.trim()) {
      return { success: false, error: "Phone number is required", status: 400 };
    }
    if (!body.text?.trim()) {
      return { success: false, error: "Message text is required", status: 400 };
    }

    const res = await WhatsAppModel.sendMessage(body.phone, body.text.trim());
    return { success: true, data: res };
  },
};
