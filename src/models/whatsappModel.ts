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

interface WhatsAppSessionState {
  sessionId: string;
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

interface WhatsAppManagerGlobal {
  sessions: Map<string, WhatsAppSessionState>;
  discovered: boolean;
}

const globalForWa = globalThis as unknown as {
  __whatsappManager?: WhatsAppManagerGlobal;
};

const silentLogger = pino({ level: "silent" }) as any;

const ROOT_AUTH_DIR =
  process.env.WHATSAPP_AUTH_DIR ||
  path.join(os.homedir(), ".enquiryflow-whatsapp-auth");

function sanitizeSessionId(sessionId?: string | null): string {
  const cleaned = (sessionId || "default").replace(/[^a-zA-Z0-9_-]/g, "");
  return cleaned || "default";
}

function getSessionDir(sessionId: string): string {
  return path.join(ROOT_AUTH_DIR, sanitizeSessionId(sessionId));
}

function createEmptySession(sessionId: string): WhatsAppSessionState {
  return {
    sessionId,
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
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(filePath, JSON.stringify(data), "utf8");
  } catch {
    // ignore disk write issues
  }
}

function hasSavedCredentials(sessionId: string): boolean {
  if (process.env.VERCEL) return false;
  try {
    return fs.existsSync(path.join(getSessionDir(sessionId), "creds.json"));
  } catch {
    return false;
  }
}

function getManager(): WhatsAppManagerGlobal {
  if (!globalForWa.__whatsappManager) {
    globalForWa.__whatsappManager = {
      sessions: new Map(),
      discovered: false,
    };
  }
  const mgr = globalForWa.__whatsappManager;

  if (!mgr.discovered && !process.env.VERCEL) {
    mgr.discovered = true;
    try {
      if (fs.existsSync(ROOT_AUTH_DIR)) {
        // Migrate legacy root creds.json into /default if present
        const legacyCreds = path.join(ROOT_AUTH_DIR, "creds.json");
        if (fs.existsSync(legacyCreds)) {
          const defaultDir = getSessionDir("default");
          if (!fs.existsSync(defaultDir)) {
            fs.mkdirSync(defaultDir, { recursive: true });
          }
          for (const entry of fs.readdirSync(ROOT_AUTH_DIR, { withFileTypes: true })) {
            if (entry.isFile()) {
              const src = path.join(ROOT_AUTH_DIR, entry.name);
              const dst = path.join(defaultDir, entry.name);
              if (!fs.existsSync(dst)) {
                fs.renameSync(src, dst);
              }
            }
          }
        }

        // Discover all saved session directories
        for (const entry of fs.readdirSync(ROOT_AUTH_DIR, { withFileTypes: true })) {
          if (entry.isDirectory()) {
            const id = sanitizeSessionId(entry.name);
            if (hasSavedCredentials(id) && !mgr.sessions.has(id)) {
              mgr.sessions.set(id, createEmptySession(id));
            }
          }
        }
      }
    } catch {
      // ignore discovery errors
    }
  }

  return mgr;
}

function getOrCreateSession(sessionId?: string | null): WhatsAppSessionState {
  const mgr = getManager();
  const id = sanitizeSessionId(sessionId);
  let s = mgr.sessions.get(id);
  if (!s) {
    s = createEmptySession(id);
    mgr.sessions.set(id, s);
  }
  return s;
}

function extractPhoneFromJid(jid?: string | null): string | null {
  if (!jid) return null;
  const base = jid.split(":")[0].split("@")[0];
  return base ? `+${base}` : null;
}

function recordContacts(s: WhatsAppSessionState, rawContacts: any[]) {
  const contactsFile = path.join(getSessionDir(s.sessionId), "contacts.json");
  if (Object.keys(s.contacts).length === 0) {
    Object.assign(s.contacts, loadJsonFile<Record<string, WhatsAppContactCache>>(contactsFile, {}));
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
    saveJsonFile(contactsFile, s.contacts);
  }
}

function recordChats(s: WhatsAppSessionState, rawChats: any[]) {
  const chatsFile = path.join(getSessionDir(s.sessionId), "chats.json");
  if (Object.keys(s.chats).length === 0) {
    Object.assign(s.chats, loadJsonFile<Record<string, WhatsAppChatMeta>>(chatsFile, {}));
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
    saveJsonFile(chatsFile, s.chats);
  }
}

function storeMedia(s: WhatsAppSessionState, id: string, buffer: Buffer, mimeType: string) {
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

async function recordMessages(
  s: WhatsAppSessionState,
  rawMessages: any[],
  sock?: any,
  downloadMediaFn?: any
) {
  const messagesFile = path.join(getSessionDir(s.sessionId), "messages.json");
  if (s.messages.length === 0) {
    s.messages = loadJsonFile<WhatsAppChatMessage[]>(messagesFile, []);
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
              s,
              id,
              buf,
              details.mediaMimeType ||
                (details.mediaType === "image" ? "image/jpeg" : "audio/ogg")
            );
            entry.hasMedia = true;
          }
        })
        .catch(() => {
          // ignore expired media
        });
    }
  }

  if (s.messages.length > 3000) {
    s.messages = s.messages.slice(-3000);
  }
  if (added) {
    saveJsonFile(messagesFile, s.messages);
  }
}

function scheduleReconnect(s: WhatsAppSessionState) {
  if (process.env.VERCEL || s.reconnectTimer || s.isInitializing) return;

  const delayMs = Math.min(20000, 1500 * Math.pow(2, s.reconnectAttempts));
  s.reconnectAttempts = Math.min(s.reconnectAttempts + 1, 5);
  s.status = "CONNECTING";

  s.reconnectTimer = setTimeout(() => {
    s.reconnectTimer = null;
    WhatsAppModel.connect(s.sessionId).catch(() => {});
  }, delayMs);
}

function formatSessionStatus(s: WhatsAppSessionState) {
  return {
    sessionId: s.sessionId,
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
}

export const WhatsAppModel = {
  listSessions() {
    const mgr = getManager();
    for (const s of mgr.sessions.values()) {
      if (
        !process.env.VERCEL &&
        s.status === "DISCONNECTED" &&
        !s.isInitializing &&
        !s.reconnectTimer &&
        hasSavedCredentials(s.sessionId)
      ) {
        this.connect(s.sessionId).catch(() => {});
      }
    }

    return Array.from(mgr.sessions.values())
      .filter((s) => s.status === "CONNECTED" || hasSavedCredentials(s.sessionId))
      .map((s) => ({
        sessionId: s.sessionId,
        status: s.status,
        phoneNumber: s.phoneNumber,
        pushName: s.pushName,
        connectedAt: s.connectedAt,
        chatCount: Object.keys(s.chats).length,
      }));
  },

  createNewSessionId(): string {
    const id = `wa_${Date.now().toString(36)}`;
    getOrCreateSession(id);
    return id;
  },

  resolveDefaultSessionId(): string {
    const mgr = getManager();
    for (const s of mgr.sessions.values()) {
      if (s.status === "CONNECTED") return s.sessionId;
    }
    const first = mgr.sessions.keys().next().value;
    return first || "default";
  },

  getStatus(sessionId?: string | null) {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const s = getOrCreateSession(targetId);

    if (
      !process.env.VERCEL &&
      s.status === "DISCONNECTED" &&
      !s.isInitializing &&
      !s.reconnectTimer &&
      hasSavedCredentials(s.sessionId)
    ) {
      this.connect(s.sessionId).catch(() => {});
    }

    return formatSessionStatus(s);
  },

  async connect(sessionId?: string | null) {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const s = getOrCreateSession(targetId);

    if (process.env.VERCEL) {
      s.status = "SERVERLESS_UNSUPPORTED";
      s.lastError =
        "WhatsApp Web requires a persistent Node.js server (local npm start/dev, Railway, Render, or VPS) and cannot keep WebSockets open on Vercel Serverless.";
      return formatSessionStatus(s);
    }

    if (s.status === "CONNECTED" && s.sock) {
      return formatSessionStatus(s);
    }

    if (s.isInitializing) {
      return formatSessionStatus(s);
    }

    if (s.reconnectTimer) {
      clearTimeout(s.reconnectTimer);
      s.reconnectTimer = null;
    }

    s.isInitializing = true;
    s.status = "CONNECTING";
    s.lastError = null;

    const authDir = getSessionDir(s.sessionId);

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

      if (!fs.existsSync(authDir)) {
        fs.mkdirSync(authDir, { recursive: true });
      }

      const { state, saveCreds } = await useMultiFileAuthState(authDir);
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
        recordChats(s, chats);
      });

      sock.ev.on("chats.update", (updates: any[]) => {
        recordChats(s, updates);
      });

      sock.ev.on("contacts.upsert", (contacts: any[]) => {
        recordContacts(s, contacts);
      });

      sock.ev.on("contacts.update", (updates: any[]) => {
        recordContacts(s, updates);
      });

      sock.ev.on("messages.upsert", (payload: { messages?: any[] }) => {
        if (payload?.messages?.length) {
          recordMessages(s, payload.messages, sock, downloadMediaMessage);
        }
      });

      sock.ev.on(
        "messaging-history.set",
        (payload: { chats?: any[]; messages?: any[]; contacts?: any[] }) => {
          if (payload?.chats?.length) {
            recordChats(s, payload.chats);
          }
          if (payload?.contacts?.length) {
            recordContacts(s, payload.contacts);
          }
          if (payload?.messages?.length) {
            recordMessages(s, payload.messages, sock, downloadMediaMessage);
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
              if (fs.existsSync(authDir)) {
                fs.rmSync(authDir, { recursive: true, force: true });
              }
              clearTimeout(timeout);
              finish();
            } else {
              s.isInitializing = false;
              scheduleReconnect(s);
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

    return formatSessionStatus(s);
  },

  async requestPairingCode(phoneNumber: string, sessionId?: string | null) {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const s = getOrCreateSession(targetId);

    if (process.env.VERCEL) {
      s.status = "SERVERLESS_UNSUPPORTED";
      s.lastError =
        "WhatsApp Web requires a persistent Node.js server and cannot run on Vercel Serverless.";
      return formatSessionStatus(s);
    }

    const digits = phoneNumber.replace(/[^0-9]/g, "");
    if (digits.length < 8) {
      throw new Error("Enter a valid phone number with country code (e.g. 919876543210).");
    }

    if (s.status === "CONNECTED" && s.sock) {
      return formatSessionStatus(s);
    }

    if (!s.sock) {
      await this.connect(s.sessionId);
    }

    if (!s.sock) {
      throw new Error(s.lastError || "Unable to initialize WhatsApp socket.");
    }

    if (s.sock.authState?.creds?.registered) {
      throw new Error("This session is already linked. Start a new link session.");
    }

    const rawCode: string = await s.sock.requestPairingCode(digits);
    const cleaned = String(rawCode || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const formatted =
      cleaned.length === 8 ? `${cleaned.slice(0, 4)}-${cleaned.slice(4)}` : cleaned;

    s.pairingCode = formatted;
    s.pairingPhone = `+${digits}`;
    s.status = "QR_READY";
    s.lastError = null;

    return formatSessionStatus(s);
  },

  async disconnect(sessionId?: string | null) {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const mgr = getManager();
    const s = getOrCreateSession(targetId);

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

    const authDir = getSessionDir(s.sessionId);
    if (!process.env.VERCEL && fs.existsSync(authDir)) {
      fs.rmSync(authDir, { recursive: true, force: true });
    }

    mgr.sessions.delete(s.sessionId);

    return formatSessionStatus(createEmptySession(s.sessionId));
  },

  getMedia(id: string, sessionId?: string | null): WhatsAppMediaEntry | null {
    const mgr = getManager();
    if (sessionId) {
      const s = mgr.sessions.get(sanitizeSessionId(sessionId));
      return s?.mediaCache.get(id) || null;
    }
    for (const s of mgr.sessions.values()) {
      const hit = s.mediaCache.get(id);
      if (hit) return hit;
    }
    return null;
  },

  async getContacts(query?: string, sessionId?: string | null) {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const s = getOrCreateSession(targetId);
    const contactsFile = path.join(getSessionDir(s.sessionId), "contacts.json");

    if (Object.keys(s.contacts).length === 0) {
      Object.assign(s.contacts, loadJsonFile<Record<string, WhatsAppContactCache>>(contactsFile, {}));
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

  async getInbox(sessionId?: string | null): Promise<WhatsAppInboxChat[]> {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const s = getOrCreateSession(targetId);
    const dir = getSessionDir(s.sessionId);

    if (Object.keys(s.contacts).length === 0) {
      Object.assign(
        s.contacts,
        loadJsonFile<Record<string, WhatsAppContactCache>>(path.join(dir, "contacts.json"), {})
      );
    }
    if (Object.keys(s.chats).length === 0) {
      Object.assign(
        s.chats,
        loadJsonFile<Record<string, WhatsAppChatMeta>>(path.join(dir, "chats.json"), {})
      );
    }
    if (s.messages.length === 0) {
      s.messages = loadJsonFile<WhatsAppChatMessage[]>(path.join(dir, "messages.json"), []);
    }

    const byChat = new Map<string, WhatsAppInboxChat>();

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

  async sendMessage(phone: string, text: string, sessionId?: string | null) {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const s = getOrCreateSession(targetId);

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
    saveJsonFile(path.join(getSessionDir(s.sessionId), "messages.json"), s.messages);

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
    },
    sessionId?: string | null
  ) {
    const targetId = sessionId ? sanitizeSessionId(sessionId) : this.resolveDefaultSessionId();
    const s = getOrCreateSession(targetId);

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

    storeMedia(s, messageId, options.buffer, options.mimeType);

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
    saveJsonFile(path.join(getSessionDir(s.sessionId), "messages.json"), s.messages);

    return {
      messageId,
      to: `+${digits}`,
    };
  },
};
