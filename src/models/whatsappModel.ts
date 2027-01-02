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
  mediaType?: "image" | "audio" | null;
  mediaMimeType?: string | null;
  isVoiceNote?: boolean;
  hasMedia?: boolean;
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

interface WhatsAppMediaEntry {
  buffer: Buffer;
  mimeType: string;
}

interface WhatsAppChatMeta {
  id: string;
  name?: string;
  conversationTimestamp?: number;
  unreadCount?: number;
}

interface WhatsAppGlobalState {
  sock: any | null;
  status: WhatsAppConnectionStatus;
  qr: string | null;
  pairingCode: string | null;
  pairingPhone: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  lastError: string | null;
  connectedAt: string | null;
  isInitializing: boolean;
  reconnectAttempts: number;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  messages: WhatsAppChatMessage[];
  contacts: Record<string, WhatsAppContactCache>;
  chats: Record<string, WhatsAppChatMeta>;
  mediaCache: Map<string, WhatsAppMediaEntry>;
}

const globalForWa = globalThis as unknown as {
  __whatsappState?: WhatsAppGlobalState;
};

const silentLogger = pino({ level: "silent" }) as any;

function getState(): WhatsAppGlobalState {
  if (!globalForWa.__whatsappState) {
    globalForWa.__whatsappState = {
      sock: null,
      status: process.env.VERCEL ? "SERVERLESS_UNSUPPORTED" : "DISCONNECTED",
      qr: null,
      pairingCode: null,
      pairingPhone: null,
      phoneNumber: null,
      pushName: null,
      lastError: null,
      connectedAt: null,
      isInitializing: false,
      reconnectAttempts: 0,
      reconnectTimer: null,
      messages: [],
      contacts: {},
      chats: {},
      mediaCache: new Map(),
    };
  }
  const s = globalForWa.__whatsappState;
  if (!s.messages) s.messages = [];
  if (!s.contacts) s.contacts = {};
  if (!s.chats) s.chats = {};
  if (!s.mediaCache) s.mediaCache = new Map();
  return s;
}

const AUTH_DIR =
  process.env.WHATSAPP_AUTH_DIR ||
  path.join(os.homedir(), ".enquiryflow-whatsapp-auth");
const CONTACTS_FILE = path.join(AUTH_DIR, "contacts.json");
const CHATS_FILE = path.join(AUTH_DIR, "chats.json");
const MESSAGES_FILE = path.join(AUTH_DIR, "messages.json");

function loadJsonFile<T>(filePath: string, fallback: T): T {
  if (process.env.VERCEL) return fallback;
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed) return parsed as T;
    }
  } catch {
    // ignore corrupt cache
  }
  return fallback;
}

function saveJsonFile(filePath: string, data: unknown) {
  if (process.env.VERCEL) return;
  try {
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data), "utf8");
  } catch {
    // ignore disk write issues
  }
}

function loadSavedContacts(): Record<string, WhatsAppContactCache> {
  return loadJsonFile<Record<string, WhatsAppContactCache>>(CONTACTS_FILE, {});
}

function saveContactsToDisk(contacts: Record<string, WhatsAppContactCache>) {
  saveJsonFile(CONTACTS_FILE, contacts);
}

function recordChats(rawChats: any[]) {
  const s = getState();
  if (Object.keys(s.chats).length === 0) {
    Object.assign(s.chats, loadJsonFile<Record<string, WhatsAppChatMeta>>(CHATS_FILE, {}));
  }
  let changed = false;
  for (const c of rawChats || []) {
    const jid: string | undefined = c?.id;
    if (!jid || jid === "status@broadcast" || jid.endsWith("@broadcast")) continue;
    const prev = s.chats[jid] || { id: jid };
    const rawTs = Number(c.conversationTimestamp || 0);
    const tsMs = rawTs > 0 ? (rawTs > 1e12 ? rawTs : rawTs * 1000) : prev.conversationTimestamp;
    const next: WhatsAppChatMeta = {
      id: jid,
      name: c.name || prev.name,
      conversationTimestamp: tsMs,
      unreadCount: c.unreadCount !== undefined ? Number(c.unreadCount) : prev.unreadCount,
    };
    if (
      next.name !== prev.name ||
      next.conversationTimestamp !== prev.conversationTimestamp ||
      next.unreadCount !== prev.unreadCount
    ) {
      s.chats[jid] = next;
      changed = true;
    }
  }
  if (changed) {
    saveJsonFile(CHATS_FILE, s.chats);
  }
}

function hasSavedCredentials(): boolean {
  if (process.env.VERCEL) return false;
  try {
    return fs.existsSync(path.join(AUTH_DIR, "creds.json"));
  } catch {
    return false;
  }
}

function extractPhoneFromJid(jid?: string | null): string | null {
  if (!jid) return null;
  const base = jid.split(":")[0].split("@")[0];
  return base ? `+${base}` : null;
}

function recordContacts(rawContacts: any[]) {
  const s = getState();
  if (Object.keys(s.contacts).length === 0) {
    Object.assign(s.contacts, loadSavedContacts());
  }
  let changed = false;
  for (const c of rawContacts || []) {
    const jid: string | undefined = c?.id;
    if (!jid || !jid.endsWith("@s.whatsapp.net")) continue;
    const prev = s.contacts[jid] || {};
    const next: WhatsAppContactCache = {
      ...prev,
      ...(c.name ? { name: c.name } : {}),
      ...(c.notify ? { notify: c.notify } : {}),
      ...(c.verifiedName ? { verifiedName: c.verifiedName } : {}),
    };
    if (
      next.name !== prev.name ||
      next.notify !== prev.notify ||
      next.verifiedName !== prev.verifiedName
    ) {
      s.contacts[jid] = next;
      changed = true;
    }
  }
  if (changed) {
    saveContactsToDisk(s.contacts);
  }
}

function storeMedia(id: string, buffer: Buffer, mimeType: string) {
  const s = getState();
  s.mediaCache.set(id, { buffer, mimeType });
  if (s.mediaCache.size > 100) {
    const oldestKey = s.mediaCache.keys().next().value;
    if (oldestKey) s.mediaCache.delete(oldestKey);
  }
}

function extractMessageDetails(message: any): {
  text: string;
  mediaType: "image" | "audio" | null;
  mediaMimeType: string | null;
  isVoiceNote: boolean;
} {
  if (!message) {
    return { text: "", mediaType: null, mediaMimeType: null, isVoiceNote: false };
  }
  if (message.conversation) {
    return { text: message.conversation, mediaType: null, mediaMimeType: null, isVoiceNote: false };
  }
  if (message.extendedTextMessage?.text) {
    return {
      text: message.extendedTextMessage.text,
      mediaType: null,
      mediaMimeType: null,
      isVoiceNote: false,
    };
  }
  if (message.imageMessage) {
    return {
      text: message.imageMessage.caption || "Photo",
      mediaType: "image",
      mediaMimeType: message.imageMessage.mimetype || "image/jpeg",
      isVoiceNote: false,
    };
  }
  if (message.audioMessage) {
    const isVoiceNote = Boolean(message.audioMessage.ptt);
    return {
      text: isVoiceNote ? "Voice message" : "Audio message",
      mediaType: "audio",
      mediaMimeType: message.audioMessage.mimetype || "audio/ogg; codecs=opus",
      isVoiceNote,
    };
  }
  if (message.videoMessage) {
    return {
      text: message.videoMessage.caption
        ? `[Video] ${message.videoMessage.caption}`
        : "[Video]",
      mediaType: null,
      mediaMimeType: null,
      isVoiceNote: false,
    };
  }
  if (message.documentMessage) {
    return {
      text: `[Document] ${message.documentMessage.fileName || "File"}`,
      mediaType: null,
      mediaMimeType: null,
      isVoiceNote: false,
    };
  }
  if (message.buttonsResponseMessage?.selectedDisplayText) {
    return {
      text: message.buttonsResponseMessage.selectedDisplayText,
      mediaType: null,
      mediaMimeType: null,
      isVoiceNote: false,
    };
  }
  if (message.listResponseMessage?.title) {
    return {
      text: message.listResponseMessage.title,
      mediaType: null,
      mediaMimeType: null,
      isVoiceNote: false,
    };
  }
  return { text: "", mediaType: null, mediaMimeType: null, isVoiceNote: false };
}

async function recordMessages(rawMessages: any[], sock?: any, downloadMediaFn?: any) {
  const s = getState();
  if (s.messages.length === 0) {
    s.messages = loadJsonFile<WhatsAppChatMessage[]>(MESSAGES_FILE, []);
  }
  const seen = new Set(s.messages.map((m) => m.id));
  let added = false;

  for (const msg of rawMessages || []) {
    const jid: string | undefined = msg?.key?.remoteJid;
    if (!jid || jid === "status@broadcast" || jid.endsWith("@broadcast")) continue;

    const details = extractMessageDetails(msg.message);
    if (!details.text && !details.mediaType) continue;

    const id = msg.key?.id || `${jid}-${Date.now()}-${Math.random()}`;
    if (seen.has(id)) continue;
    seen.add(id);

    const rawTs = Number(msg.messageTimestamp || 0);
    const timestamp = rawTs > 0 ? (rawTs > 1e12 ? rawTs : rawTs * 1000) : Date.now();
    const phone = extractPhoneFromJid(jid) || jid;
    const fromMe = Boolean(msg.key?.fromMe);
    const senderName = fromMe ? "You" : msg.pushName || phone;

    const entry: WhatsAppChatMessage = {
      id,
      chatJid: jid,
      senderName,
      phone,
      text: details.text,
      fromMe,
      timestamp,
      mediaType: details.mediaType,
      mediaMimeType: details.mediaMimeType,
      isVoiceNote: details.isVoiceNote,
      hasMedia: false,
    };

    s.messages.push(entry);
    added = true;

    // Download incoming/outgoing image or voice media in the background
    if (details.mediaType && downloadMediaFn && sock) {
      downloadMediaFn(
        msg,
        "buffer",
        {},
        {
          logger: silentLogger,
          reuploadRequest: sock.updateMediaMessage,
        }
      )
        .then((buf: Buffer) => {
          if (buf && buf.length > 0) {
            storeMedia(
              id,
              buf,
              details.mediaMimeType ||
                (details.mediaType === "image" ? "image/jpeg" : "audio/ogg")
            );
            entry.hasMedia = true;
          }
        })
        .catch(() => {
          // Media might have expired on older history messages
        });
    }
  }

  if (s.messages.length > 3000) {
    s.messages = s.messages.slice(-3000);
  }
  if (added) {
    saveJsonFile(MESSAGES_FILE, s.messages);
  }
}

function scheduleReconnect() {
  const s = getState();
  if (process.env.VERCEL || s.reconnectTimer || s.isInitializing) return;

  const delayMs = Math.min(20000, 1500 * Math.pow(2, s.reconnectAttempts));
  s.reconnectAttempts = Math.min(s.reconnectAttempts + 1, 5);
  s.status = "CONNECTING";

  s.reconnectTimer = setTimeout(() => {
    s.reconnectTimer = null;
    WhatsAppModel.connect().catch(() => {});
  }, delayMs);
}

export const WhatsAppModel = {
  getStatus() {
    const s = getState();

    // Auto-restore saved session on server restart
    if (
      !process.env.VERCEL &&
      s.status === "DISCONNECTED" &&
      !s.isInitializing &&
      !s.reconnectTimer &&
      hasSavedCredentials()
    ) {
      this.connect().catch(() => {});
    }

    return {
      status: s.status,
      qr: s.qr,
      pairingCode: s.pairingCode || null,
      pairingPhone: s.pairingPhone || null,
      phoneNumber: s.phoneNumber,
      pushName: s.pushName,
      lastError: s.lastError,
      connectedAt: s.connectedAt,
      isServerless: Boolean(process.env.VERCEL),
    };
  },

  async requestPairingCode(phoneNumber: string) {
    const s = getState();

    if (process.env.VERCEL) {
      s.status = "SERVERLESS_UNSUPPORTED";
      s.lastError =
        "WhatsApp Web requires a persistent Node.js server and cannot run on Vercel Serverless.";
      return this.getStatus();
    }

    const digits = phoneNumber.replace(/[^0-9]/g, "");
    if (digits.length < 8) {
      throw new Error("Enter a valid phone number with country code (e.g. 919876543210).");
    }

    if (s.status === "CONNECTED" && s.sock) {
      return this.getStatus();
    }

    // Ensure an unregistered socket is initialized and ready for pairing code
    if (!s.sock) {
      await this.connect();
    }

    if (!s.sock) {
      throw new Error(s.lastError || "Unable to initialize WhatsApp socket.");
    }

    if (s.sock.authState?.creds?.registered) {
      throw new Error("Session already has registered credentials. Click Disconnect first.");
    }

    const rawCode: string = await s.sock.requestPairingCode(digits);
    const cleaned = String(rawCode || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const formatted =
      cleaned.length === 8 ? `${cleaned.slice(0, 4)}-${cleaned.slice(4)}` : cleaned;

    s.pairingCode = formatted;
    s.pairingPhone = `+${digits}`;
    s.status = "QR_READY";
    s.lastError = null;

    return this.getStatus();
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

    if (s.reconnectTimer) {
      clearTimeout(s.reconnectTimer);
      s.reconnectTimer = null;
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
        downloadMediaMessage,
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
        logger: silentLogger,
        browser: Browsers.ubuntu("EnquiryFlow"),
        printQRInTerminal: false,
        syncFullHistory: true,
        markOnlineOnConnect: false,
        keepAliveIntervalMs: 25_000,
        connectTimeoutMs: 60_000,
        defaultQueryTimeoutMs: 60_000,
        retryRequestDelayMs: 2000,
      });

      s.sock = sock;

      sock.ev.on("creds.update", saveCreds);

      sock.ev.on("chats.upsert", (chats: any[]) => {
        recordChats(chats);
      });

      sock.ev.on("chats.update", (updates: any[]) => {
        recordChats(updates);
      });

      sock.ev.on("contacts.upsert", (contacts: any[]) => {
        recordContacts(contacts);
      });

      sock.ev.on("contacts.update", (updates: any[]) => {
        recordContacts(updates);
      });

      sock.ev.on("messages.upsert", (payload: { messages?: any[] }) => {
        if (payload?.messages?.length) {
          recordMessages(payload.messages, sock, downloadMediaMessage);
        }
      });

      sock.ev.on(
        "messaging-history.set",
        (payload: { chats?: any[]; messages?: any[]; contacts?: any[] }) => {
          if (payload?.chats?.length) {
            recordChats(payload.chats);
          }
          if (payload?.contacts?.length) {
            recordContacts(payload.contacts);
          }
          if (payload?.messages?.length) {
            recordMessages(payload.messages, sock, downloadMediaMessage);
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
            s.pairingCode = null;
            s.pairingPhone = null;
            s.lastError = null;
            s.reconnectAttempts = 0;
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
              s.reconnectAttempts = 0;
              if (fs.existsSync(AUTH_DIR)) {
                fs.rmSync(AUTH_DIR, { recursive: true, force: true });
              }
              clearTimeout(timeout);
              finish();
            } else {
              // Automatically reconnect on all transient disconnects
              s.isInitializing = false;
              scheduleReconnect();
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
    if (s.reconnectTimer) {
      clearTimeout(s.reconnectTimer);
      s.reconnectTimer = null;
    }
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
    s.pairingCode = null;
    s.pairingPhone = null;
    s.phoneNumber = null;
    s.pushName = null;
    s.connectedAt = null;
    s.lastError = null;
    s.isInitializing = false;
    s.reconnectAttempts = 0;
    s.messages = [];
    s.contacts = {};
    s.chats = {};
    s.mediaCache.clear();

    return this.getStatus();
  },

  getMedia(id: string): WhatsAppMediaEntry | null {
    return getState().mediaCache.get(id) || null;
  },

  async getContacts(query?: string) {
    const s = getState();
    if (Object.keys(s.contacts).length === 0) {
      Object.assign(s.contacts, loadSavedContacts());
    }

    const q = query?.trim().toLowerCase() || "";
    const list = Object.entries(s.contacts)
      .filter(([jid]) => jid.endsWith("@s.whatsapp.net"))
      .map(([jid, c]) => {
        const phone = extractPhoneFromJid(jid) || jid;
        const savedName = c.name || null;
        const pushName = c.verifiedName || c.notify || null;
        const name = savedName || pushName || phone;
        return {
          chatJid: jid,
          name,
          savedName,
          pushName,
          isSavedContact: Boolean(savedName),
          profilePicUrl: c.profilePicUrl ?? null,
          phone,
        };
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.pushName?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.isSavedContact !== b.isSavedContact) return a.isSavedContact ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return list;
  },

  async getInbox(): Promise<WhatsAppInboxChat[]> {
    const s = getState();
    if (Object.keys(s.contacts).length === 0) {
      Object.assign(s.contacts, loadSavedContacts());
    }
    if (Object.keys(s.chats).length === 0) {
      Object.assign(s.chats, loadJsonFile<Record<string, WhatsAppChatMeta>>(CHATS_FILE, {}));
    }
    if (s.messages.length === 0) {
      s.messages = loadJsonFile<WhatsAppChatMessage[]>(MESSAGES_FILE, []);
    }
    const byChat = new Map<string, WhatsAppInboxChat>();

    // Seed with all synced WhatsApp chats (including chats whose older messages weren't loaded yet)
    for (const meta of Object.values(s.chats)) {
      const contact = s.contacts[meta.id];
      const phone = extractPhoneFromJid(meta.id) || meta.id;
      const savedName = contact?.name || null;
      const pushName = contact?.verifiedName || contact?.notify || meta.name || null;
      const displayName = savedName || pushName || phone;

      byChat.set(meta.id, {
        chatJid: meta.id,
        name: displayName,
        savedName,
        pushName,
        isSavedContact: Boolean(savedName),
        profilePicUrl: contact?.profilePicUrl ?? null,
        phone,
        lastMessage: meta.name ? `Chat: ${displayName}` : "WhatsApp Chat",
        lastTimestamp: meta.conversationTimestamp || 0,
        messageCount: 0,
        messages: [],
      });
    }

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
      mediaType: null,
      mediaMimeType: null,
      isVoiceNote: false,
      hasMedia: false,
    });

    if (s.messages.length > 3000) {
      s.messages = s.messages.slice(-3000);
    }
    saveJsonFile(MESSAGES_FILE, s.messages);

    return {
      messageId,
      to: `+${digits}`,
    };
  },

  async sendMedia(
    phone: string,
    options: {
      buffer: Buffer;
      mimeType: string;
      mediaType: "image" | "audio";
      caption?: string;
      ptt?: boolean;
    }
  ) {
    const s = getState();
    if (s.status !== "CONNECTED" || !s.sock) {
      throw new Error("WhatsApp is not connected. Scan the QR code first.");
    }

    const digits = phone.replace(/[^0-9]/g, "");
    if (digits.length < 8) {
      throw new Error("Enter a valid phone number with country code (e.g. 919876543210).");
    }

    const jid = `${digits}@s.whatsapp.net`;
    const payload =
      options.mediaType === "image"
        ? {
            image: options.buffer,
            mimetype: options.mimeType || "image/jpeg",
            ...(options.caption ? { caption: options.caption } : {}),
          }
        : {
            audio: options.buffer,
            mimetype: options.mimeType || "audio/ogg; codecs=opus",
            ptt: options.ptt ?? true,
          };

    const sent = await s.sock.sendMessage(jid, payload);
    const messageId = sent?.key?.id || `out-media-${Date.now()}`;

    storeMedia(messageId, options.buffer, options.mimeType);

    s.messages.push({
      id: messageId,
      chatJid: jid,
      senderName: "You",
      phone: `+${digits}`,
      text:
        options.mediaType === "image"
          ? options.caption || "Photo"
          : options.ptt ?? true
            ? "Voice message"
            : "Audio message",
      fromMe: true,
      timestamp: Date.now(),
      mediaType: options.mediaType,
      mediaMimeType: options.mimeType,
      isVoiceNote: options.mediaType === "audio" && (options.ptt ?? true),
      hasMedia: true,
    });

    if (s.messages.length > 3000) {
      s.messages = s.messages.slice(-3000);
    }
    saveJsonFile(MESSAGES_FILE, s.messages);

    return {
      messageId,
      to: `+${digits}`,
    };
  },
};
