import os from "os";
import path from "path";
import fs from "fs";
import pino from "pino";

export type WhatsAppConnectionStatus =
  | "DISCONNECTED"
  | "CONNECTING"
  | "QR_READY"
  | "CONNECTED"
  | "SERVERLESS_UNSUPPORTED"
  | "ERROR";

export interface WhatsAppChatMessage {
  id: string;
  chatJid: string;
  senderName: string;
  phone: string;
  text: string;
  fromMe: boolean;
  timestamp: number;
}

export interface WhatsAppInboxChat {
  chatJid: string;
  name: string;
  savedName: string | null;
  pushName: string | null;
  isSavedContact: boolean;
  profilePicUrl: string | null;
  phone: string;
  lastMessage: string;
  lastTimestamp: number;
  messageCount: number;
  messages: WhatsAppChatMessage[];
}

interface WhatsAppContactCache {
  name?: string;
  notify?: string;
  verifiedName?: string;
  profilePicUrl?: string | null;
  picFetchedAt?: number;
}

interface WhatsAppGlobalState {
  sock: any | null;
  status: WhatsAppConnectionStatus;
  qr: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  lastError: string | null;
  connectedAt: string | null;
  isInitializing: boolean;
  messages: WhatsAppChatMessage[];
  contacts: Record<string, WhatsAppContactCache>;
}

const globalForWa = globalThis as unknown as {
  __whatsappState?: WhatsAppGlobalState;
};

function getState(): WhatsAppGlobalState {
  if (!globalForWa.__whatsappState) {
    globalForWa.__whatsappState = {
      sock: null,
      status: process.env.VERCEL ? "SERVERLESS_UNSUPPORTED" : "DISCONNECTED",
      qr: null,
      phoneNumber: null,
      pushName: null,
      lastError: null,
      connectedAt: null,
      isInitializing: false,
      messages: [],
      contacts: {},
    };
  }
  if (!globalForWa.__whatsappState.messages) {
    globalForWa.__whatsappState.messages = [];
  }
  if (!globalForWa.__whatsappState.contacts) {
    globalForWa.__whatsappState.contacts = {};
  }
  return globalForWa.__whatsappState;
}

function recordContacts(rawContacts: any[]) {
  const s = getState();
  for (const c of rawContacts || []) {
    const jid: string | undefined = c?.id;
    if (!jid) continue;
    const prev = s.contacts[jid] || {};
    s.contacts[jid] = {
      ...prev,
      ...(c.name ? { name: c.name } : {}),
      ...(c.notify ? { notify: c.notify } : {}),
      ...(c.verifiedName ? { verifiedName: c.verifiedName } : {}),
    };
  }
}

function extractMessageText(message: any): string {
  if (!message) return "";
  if (message.conversation) return message.conversation;
  if (message.extendedTextMessage?.text) return message.extendedTextMessage.text;
  if (message.imageMessage) {
    return message.imageMessage.caption
      ? `[Image] ${message.imageMessage.caption}`
      : "[Image]";
  }
  if (message.videoMessage) {
    return message.videoMessage.caption
      ? `[Video] ${message.videoMessage.caption}`
      : "[Video]";
  }
  if (message.audioMessage) return "[Audio message]";
  if (message.documentMessage) {
    return `[Document] ${message.documentMessage.fileName || "File"}`;
  }
  if (message.buttonsResponseMessage?.selectedDisplayText) {
    return message.buttonsResponseMessage.selectedDisplayText;
  }
  if (message.listResponseMessage?.title) {
    return message.listResponseMessage.title;
  }
  return "";
}

function recordMessages(rawMessages: any[]) {
  const s = getState();
  const seen = new Set(s.messages.map((m) => m.id));

  for (const msg of rawMessages || []) {
    const jid: string | undefined = msg?.key?.remoteJid;
    if (!jid || jid === "status@broadcast" || jid.endsWith("@broadcast")) continue;

    const text = extractMessageText(msg.message);
    if (!text) continue;

    const id = msg.key?.id || `${jid}-${Date.now()}-${Math.random()}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const rawTs = Number(msg.messageTimestamp || 0);
    const timestamp = rawTs > 0 ? (rawTs > 1e12 ? rawTs : rawTs * 1000) : Date.now();
    const phone = extractPhoneFromJid(jid) || jid;
    const fromMe = Boolean(msg.key?.fromMe);
    const senderName = fromMe ? "You" : msg.pushName || phone;

    s.messages.push({
      id,
      chatJid: jid,
      senderName,
      phone,
      text,
      fromMe,
      timestamp,
    });
  }

  if (s.messages.length > 300) {
    s.messages = s.messages.slice(-300);
  }
}

const AUTH_DIR =
  process.env.WHATSAPP_AUTH_DIR ||
  path.join(os.homedir(), ".enquiryflow-whatsapp-auth");

function extractPhoneFromJid(jid?: string | null): string | null {
  if (!jid) return null;
  const base = jid.split(":")[0].split("@")[0];
  return base ? `+${base}` : null;
}

export const WhatsAppModel = {
  getStatus() {
    const s = getState();
    return {
      status: s.status,
      qr: s.qr,
      phoneNumber: s.phoneNumber,
      pushName: s.pushName,
      lastError: s.lastError,
      connectedAt: s.connectedAt,
      isServerless: Boolean(process.env.VERCEL),
    };
  },

  async connect() {
    const s = getState();

    if (process.env.VERCEL) {
      s.status = "SERVERLESS_UNSUPPORTED";
      s.lastError =
        "WhatsApp Web requires a persistent Node.js server (local npm start/dev, Railway, Render, or VPS) and cannot keep WebSockets open on Vercel Serverless.";
      return this.getStatus();
    }

    if (s.status === "CONNECTED" && s.sock) {
      return this.getStatus();
    }

    if (s.isInitializing) {
      return this.getStatus();
    }

    s.isInitializing = true;
    s.status = "CONNECTING";
    s.lastError = null;

    try {
      const baileys = await import("@whiskeysockets/baileys");
      const makeWASocket = baileys.default;
      const {
        useMultiFileAuthState,
        DisconnectReason,
        fetchLatestBaileysVersion,
        Browsers,
      } = baileys;

      if (!fs.existsSync(AUTH_DIR)) {
        fs.mkdirSync(AUTH_DIR, { recursive: true });
      }

      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
      const { version } = await fetchLatestBaileysVersion();

      if (s.sock) {
        try {
          s.sock.end(undefined);
        } catch {
          // ignore
        }
        s.sock = null;
      }

      const sock = makeWASocket({
        version,
        auth: state,
        logger: pino({ level: "silent" }) as any,
        browser: Browsers.ubuntu("EnquiryFlow"),
        printQRInTerminal: false,
        syncFullHistory: false,
      });

      s.sock = sock;

      sock.ev.on("creds.update", saveCreds);

      sock.ev.on("contacts.upsert", (contacts: any[]) => {
        recordContacts(contacts);
      });

      sock.ev.on("contacts.update", (updates: any[]) => {
        recordContacts(updates);
      });

      sock.ev.on("messages.upsert", (payload: { messages?: any[] }) => {
        if (payload?.messages?.length) {
          recordMessages(payload.messages);
        }
      });

      sock.ev.on(
        "messaging-history.set",
        (payload: { messages?: any[]; contacts?: any[] }) => {
          if (payload?.contacts?.length) {
            recordContacts(payload.contacts);
          }
          if (payload?.messages?.length) {
            recordMessages(payload.messages.slice(-100));
          }
        }
      );

      await new Promise<void>((resolve) => {
        let resolved = false;
        const finish = () => {
          if (!resolved) {
            resolved = true;
            resolve();
          }
        };

        const timeout = setTimeout(finish, 8000);

        sock.ev.on("connection.update", async (update: any) => {
          const { connection, lastDisconnect, qr } = update;

          if (qr) {
            s.qr = qr;
            s.status = "QR_READY";
            s.lastError = null;
            clearTimeout(timeout);
            finish();
          }

          if (connection === "open") {
            s.status = "CONNECTED";
            s.qr = null;
            s.lastError = null;
            s.phoneNumber = extractPhoneFromJid(sock.user?.id);
            s.pushName = sock.user?.name || "WhatsApp User";
            s.connectedAt = new Date().toISOString();
            clearTimeout(timeout);
            finish();
          }

          if (connection === "close") {
            const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
            const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

            s.sock = null;
            s.qr = null;
            s.phoneNumber = null;
            s.pushName = null;
            s.connectedAt = null;

            if (!shouldReconnect) {
              s.status = "DISCONNECTED";
              if (fs.existsSync(AUTH_DIR)) {
                fs.rmSync(AUTH_DIR, { recursive: true, force: true });
              }
              clearTimeout(timeout);
              finish();
            } else if (statusCode === 515 || statusCode === DisconnectReason.restartRequired) {
              s.status = "CONNECTING";
              s.isInitializing = false;
              setTimeout(() => {
                this.connect();
              }, 1000);
            } else {
              s.status = "DISCONNECTED";
              s.lastError =
                (lastDisconnect?.error as any)?.message || "WhatsApp connection closed";
              clearTimeout(timeout);
              finish();
            }
          }
        });
      });
    } catch (err: any) {
      s.status = "ERROR";
      s.lastError = err?.message || "Failed to initialize WhatsApp connection";
    } finally {
      s.isInitializing = false;
    }

    return this.getStatus();
  },

  async disconnect() {
    const s = getState();
    if (s.sock) {
      try {
        await s.sock.logout();
      } catch {
        try {
          s.sock.end(undefined);
        } catch {
          // ignore
        }
      }
      s.sock = null;
    }

    if (!process.env.VERCEL && fs.existsSync(AUTH_DIR)) {
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    }

    s.status = process.env.VERCEL ? "SERVERLESS_UNSUPPORTED" : "DISCONNECTED";
    s.qr = null;
    s.phoneNumber = null;
    s.pushName = null;
    s.connectedAt = null;
    s.lastError = null;
    s.isInitializing = false;
    s.messages = [];
    s.contacts = {};

    return this.getStatus();
  },

  async getInbox(): Promise<WhatsAppInboxChat[]> {
    const s = getState();
    const byChat = new Map<string, WhatsAppInboxChat>();

    for (const msg of s.messages) {
      const contact = s.contacts[msg.chatJid];
      const savedName = contact?.name || null;
      const pushName =
        contact?.verifiedName ||
        contact?.notify ||
        (!msg.fromMe && msg.senderName !== msg.phone ? msg.senderName : null);
      const displayName = savedName || pushName || msg.phone;

      const existing = byChat.get(msg.chatJid);
      if (!existing) {
        byChat.set(msg.chatJid, {
          chatJid: msg.chatJid,
          name: displayName,
          savedName,
          pushName,
          isSavedContact: Boolean(savedName),
          profilePicUrl: contact?.profilePicUrl ?? null,
          phone: msg.phone,
          lastMessage: msg.text,
          lastTimestamp: msg.timestamp,
          messageCount: 1,
          messages: [msg],
        });
      } else {
        existing.messages.push(msg);
        existing.messageCount++;
        if (!savedName && !msg.fromMe && msg.senderName && msg.senderName !== msg.phone) {
          existing.pushName = existing.pushName || msg.senderName;
          existing.name = existing.savedName || existing.pushName || existing.phone;
        }
        if (msg.timestamp >= existing.lastTimestamp) {
          existing.lastTimestamp = msg.timestamp;
          existing.lastMessage = msg.text;
        }
      }
    }

    const chats = Array.from(byChat.values());
    for (const chat of chats) {
      chat.messages.sort((a, b) => a.timestamp - b.timestamp);
    }
    chats.sort((a, b) => b.lastTimestamp - a.lastTimestamp);

    // Lazy-fetch & cache profile pictures (TTL: 10 minutes) for top chats
    if (s.status === "CONNECTED" && s.sock) {
      const now = Date.now();
      const PIC_TTL = 10 * 60 * 1000;
      const toFetch = chats.slice(0, 15).filter((c) => {
        const cached = s.contacts[c.chatJid];
        return !cached?.picFetchedAt || now - cached.picFetchedAt > PIC_TTL;
      });

      await Promise.all(
        toFetch.map(async (chat) => {
          try {
            const url = await s.sock.profilePictureUrl(chat.chatJid, "image");
            s.contacts[chat.chatJid] = {
              ...(s.contacts[chat.chatJid] || {}),
              profilePicUrl: url || null,
              picFetchedAt: now,
            };
            chat.profilePicUrl = url || null;
          } catch {
            s.contacts[chat.chatJid] = {
              ...(s.contacts[chat.chatJid] || {}),
              profilePicUrl: null,
              picFetchedAt: now,
            };
          }
        })
      );
    }

    return chats;
  },

  async sendMessage(phone: string, text: string) {
    const s = getState();
    if (s.status !== "CONNECTED" || !s.sock) {
      throw new Error("WhatsApp is not connected. Scan the QR code first.");
    }

    const digits = phone.replace(/[^0-9]/g, "");
    if (digits.length < 8) {
      throw new Error("Enter a valid phone number with country code (e.g. 919876543210).");
    }

    const jid = `${digits}@s.whatsapp.net`;
    const sent = await s.sock.sendMessage(jid, { text });
    const messageId = sent?.key?.id || `out-${Date.now()}`;

    s.messages.push({
      id: messageId,
      chatJid: jid,
      senderName: "You",
      phone: `+${digits}`,
      text,
      fromMe: true,
      timestamp: Date.now(),
    });

    if (s.messages.length > 300) {
      s.messages = s.messages.slice(-300);
    }

    return {
      messageId,
      to: `+${digits}`,
    };
  },
};
