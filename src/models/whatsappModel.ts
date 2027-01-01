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

interface WhatsAppGlobalState {
  sock: any | null;
  status: WhatsAppConnectionStatus;
  qr: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  lastError: string | null;
  connectedAt: string | null;
  isInitializing: boolean;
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
    };
  }
  return globalForWa.__whatsappState;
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

    return this.getStatus();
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
    return {
      messageId: sent?.key?.id || null,
      to: `+${digits}`,
    };
  },
};
