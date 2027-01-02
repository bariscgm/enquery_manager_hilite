import supabase from "@/lib/supabaseDb";
import { WhatsAppModel } from "@/models/whatsappModel";

function normalizeLast10(phone?: string | null): string {
  const digits = (phone || "").replace(/[^0-9]/g, "");
  return digits.length >= 8 ? digits.slice(-10) : digits;
}

async function getEnquiryNameMap(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const { data } = await supabase
      .from("Enquiry")
      .select("customerName, customerPhone")
      .order("createdAt", { ascending: false });

    for (const row of data || []) {
      const key = normalizeLast10(row.customerPhone);
      if (key && row.customerName && !map.has(key)) {
        map.set(key, row.customerName);
      }
    }
  } catch {
    // non-fatal fallback if DB unreachable
  }
  return map;
}

export const WhatsAppController = {
  async getStatus(sessionId?: string | null) {
    const sessions = WhatsAppModel.listSessions();
    const data = WhatsAppModel.getStatus(sessionId);
    return {
      success: true,
      data: {
        ...data,
        sessions,
      },
    };
  },

  async connect(sessionId?: string | null, createNew?: boolean) {
    const targetId = createNew ? WhatsAppModel.createNewSessionId() : sessionId;
    const status = await WhatsAppModel.connect(targetId);
    return {
      success: status.status !== "ERROR",
      data: {
        ...status,
        sessions: WhatsAppModel.listSessions(),
      },
      ...(status.lastError && status.status === "ERROR" ? { error: status.lastError } : {}),
    };
  },

  async requestPairingCode(body: { phone?: string; sessionId?: string }) {
    if (!body.phone?.trim()) {
      return { success: false, error: "Phone number with country code is required", status: 400 };
    }
    const status = await WhatsAppModel.requestPairingCode(body.phone, body.sessionId);
    return {
      success: true,
      data: {
        ...status,
        sessions: WhatsAppModel.listSessions(),
      },
    };
  },

  async disconnect(sessionId?: string | null) {
    const status = await WhatsAppModel.disconnect(sessionId);
    return {
      success: true,
      data: {
        ...status,
        sessions: WhatsAppModel.listSessions(),
      },
    };
  },

  async getInbox(sessionId?: string | null) {
    const [chats, enquiryNames] = await Promise.all([
      WhatsAppModel.getInbox(sessionId),
      getEnquiryNameMap(),
    ]);

    const enriched = chats.map((c) => {
      if (c.isSavedContact && c.savedName) return c;
      const savedLeadName = enquiryNames.get(normalizeLast10(c.phone));
      if (!savedLeadName) return c;
      return {
        ...c,
        name: savedLeadName,
        savedName: savedLeadName,
        isSavedContact: true,
      };
    });

    return {
      success: true,
      data: {
        status: WhatsAppModel.getStatus(sessionId).status,
        chats: enriched,
      },
    };
  },

  async getContacts(query?: string, sessionId?: string | null) {
    const [contacts, enquiryNames] = await Promise.all([
      WhatsAppModel.getContacts(query, sessionId),
      getEnquiryNameMap(),
    ]);

    const enriched = contacts.map((c) => {
      if (c.isSavedContact && c.savedName) return c;
      const savedLeadName = enquiryNames.get(normalizeLast10(c.phone));
      if (!savedLeadName) return c;
      return {
        ...c,
        name: savedLeadName,
        savedName: savedLeadName,
        isSavedContact: true,
      };
    });

    return {
      success: true,
      data: enriched,
    };
  },

  getMedia(id: string, sessionId?: string | null) {
    if (!id) return null;
    return WhatsAppModel.getMedia(id, sessionId);
  },

  async sendMessage(body: { phone?: string; text?: string; sessionId?: string }) {
    if (!body.phone?.trim()) {
      return { success: false, error: "Phone number is required", status: 400 };
    }
    if (!body.text?.trim()) {
      return { success: false, error: "Message text is required", status: 400 };
    }

    const res = await WhatsAppModel.sendMessage(body.phone, body.text.trim(), body.sessionId);
    return { success: true, data: res };
  },

  async sendMedia(params: {
    phone: string;
    buffer: Buffer;
    mimeType: string;
    mediaType: "image" | "audio";
    caption?: string;
    ptt?: boolean;
    sessionId?: string;
  }) {
    if (!params.phone?.trim()) {
      return { success: false, error: "Phone number is required", status: 400 };
    }
    if (!params.buffer || params.buffer.length === 0) {
      return { success: false, error: "Media file is empty", status: 400 };
    }

    const res = await WhatsAppModel.sendMedia(
      params.phone,
      {
        buffer: params.buffer,
        mimeType: params.mimeType,
        mediaType: params.mediaType,
        caption: params.caption,
        ptt: params.ptt,
      },
      params.sessionId
    );

    return { success: true, data: res };
  },
};
