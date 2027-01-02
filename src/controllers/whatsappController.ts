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

  async requestPairingCode(body: { phone?: string }) {
    if (!body.phone?.trim()) {
      return { success: false, error: "Phone number with country code is required", status: 400 };
    }
    const status = await WhatsAppModel.requestPairingCode(body.phone);
    return { success: true, data: status };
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

  async getContacts(query?: string) {
    const contacts = await WhatsAppModel.getContacts(query);
    return {
      success: true,
      data: contacts,
    };
  },

  getMedia(id: string) {
    if (!id) return null;
    return WhatsAppModel.getMedia(id);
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

  async sendMedia(params: {
    phone: string;
    buffer: Buffer;
    mimeType: string;
    mediaType: "image" | "audio";
    caption?: string;
    ptt?: boolean;
  }) {
    if (!params.phone?.trim()) {
      return { success: false, error: "Phone number is required", status: 400 };
    }
    if (!params.buffer || params.buffer.length === 0) {
      return { success: false, error: "Media file is empty", status: 400 };
    }

    const res = await WhatsAppModel.sendMedia(params.phone, {
      buffer: params.buffer,
      mimeType: params.mimeType,
      mediaType: params.mediaType,
      caption: params.caption,
      ptt: params.ptt,
    });

    return { success: true, data: res };
  },
};
