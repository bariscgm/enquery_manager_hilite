"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  MessageCircle,
  RefreshCw,
  CheckCircle2,
  LogOut,
  Send,
  AlertTriangle,
  QrCode,
  Phone,
} from "lucide-react";
import { cn } from "@/lib/utils";

type WhatsAppStatus =
  | "DISCONNECTED"
  | "CONNECTING"
  | "QR_READY"
  | "CONNECTED"
  | "SERVERLESS_UNSUPPORTED"
  | "ERROR";

interface WhatsAppStateDTO {
  status: WhatsAppStatus;
  qr: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  lastError: string | null;
  connectedAt: string | null;
  isServerless: boolean;
}

export const WhatsAppConnectCard: React.FC = () => {
  const [waState, setWaState] = useState<WhatsAppStateDTO>({
    status: "DISCONNECTED",
    qr: null,
    phoneNumber: null,
    pushName: null,
    lastError: null,
    connectedAt: null,
    isServerless: false,
  });
  const [qrImage, setQrImage] = useState<string>("");
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Test message form
  const [testPhone, setTestPhone] = useState("");
  const [testText, setTestText] = useState(
    "Hello from EnquiryFlow! Your order enquiry update is ready."
  );
  const [sendFeedback, setSendFeedback] = useState<string>("");
  const [isSending, setIsSending] = useState(false);

  const renderQr = useCallback(async (qrString: string | null) => {
    if (!qrString) {
      setQrImage("");
      return;
    }
    try {
      const url = await QRCode.toDataURL(qrString, {
        width: 260,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#111b21",
          light: "#ffffff",
        },
      });
      setQrImage(url);
    } catch {
      setQrImage("");
    }
  }, []);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/whatsapp");
      const json = await res.json();
      if (json.success && json.data) {
        setWaState(json.data);
        await renderQr(json.data.qr);
      }
    } catch {
      // ignore transient error
    }
  }, [renderQr]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Poll every 2.5s while connecting or waiting for QR scan
  useEffect(() => {
    if (waState.status !== "CONNECTING" && waState.status !== "QR_READY") return;
    const interval = setInterval(fetchStatus, 2500);
    return () => clearInterval(interval);
  }, [waState.status, fetchStatus]);

  const handleConnect = async () => {
    setIsActionLoading(true);
    setSendFeedback("");
    try {
      const res = await fetch("/api/whatsapp", { method: "POST" });
      const json = await res.json();
      if (json.data) {
        setWaState(json.data);
        await renderQr(json.data.qr);
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("Disconnect this WhatsApp account from EnquiryFlow?")) return;
    setIsActionLoading(true);
    setSendFeedback("");
    try {
      const res = await fetch("/api/whatsapp", { method: "DELETE" });
      const json = await res.json();
      if (json.data) {
        setWaState(json.data);
        setQrImage("");
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    setSendFeedback("");
    try {
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: testPhone, text: testText }),
      });
      const json = await res.json();
      if (!json.success) {
        setSendFeedback(`Error: ${json.error}`);
      } else {
        setSendFeedback(`Sent to ${json.data.to}!`);
      }
    } catch (err: any) {
      setSendFeedback(`Error: ${err.message}`);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
      {/* Header */}
      <div className="bg-[#128c7e] px-6 py-4 flex items-center justify-between text-white">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-xl bg-white/20">
            <MessageCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">
              WhatsApp Account Connection (Scan in WhatsApp App)
            </h3>
            <p className="text-[11px] text-emerald-100">
              Connect your business WhatsApp via Linked Devices QR to send customer updates
            </p>
          </div>
        </div>

        <span
          className={cn(
            "px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide",
            waState.status === "CONNECTED"
              ? "bg-emerald-400/25 text-white border border-emerald-200/40"
              : waState.status === "QR_READY"
                ? "bg-amber-400/25 text-amber-50 border border-amber-200/40"
                : "bg-black/20 text-emerald-50"
          )}
        >
          {waState.status === "CONNECTED"
            ? "Connected"
            : waState.status === "QR_READY"
              ? "QR Ready"
              : waState.status === "CONNECTING"
                ? "Connecting..."
                : waState.status === "SERVERLESS_UNSUPPORTED"
                  ? "Local / Node Only"
                  : "Disconnected"}
        </span>
      </div>

      {/* Body */}
      <div className="p-6">
        {waState.status === "SERVERLESS_UNSUPPORTED" ? (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start space-x-3 text-xs text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">WhatsApp Web Socket requires a persistent Node.js server</p>
              <p className="text-amber-800">
                Vercel Serverless functions terminate after each HTTP request, so live WhatsApp Web
                QR sockets cannot stay open on Vercel. Run the app locally with{" "}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">npm run dev</code> or{" "}
                <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">npm start</code> (or host
                on Railway / Render / VPS) to scan and connect your WhatsApp account.
              </p>
            </div>
          </div>
        ) : waState.status === "CONNECTED" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Connected Account Card */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#25D366] text-white flex items-center justify-center shadow-sm">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-base">
                      {waState.pushName || "WhatsApp Connected"}
                    </h4>
                    <p className="text-xs font-mono text-emerald-800 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3 h-3" />
                      <span>{waState.phoneNumber || "Linked"}</span>
                    </p>
                  </div>
                </div>

                <button
                  onClick={handleDisconnect}
                  disabled={isActionLoading}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-red-200 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>

              {waState.connectedAt && (
                <p className="text-[11px] text-slate-500">
                  Connected since: {new Date(waState.connectedAt).toLocaleString()}
                </p>
              )}
            </div>

            {/* Quick Test Message Sender */}
            <form
              onSubmit={handleSendTest}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Send WhatsApp Message
              </h5>
              <div className="space-y-2">
                <input
                  type="text"
                  required
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value)}
                  placeholder="Phone with country code (e.g. 919876543210)"
                  className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#128c7e]"
                />
                <textarea
                  rows={2}
                  required
                  value={testText}
                  onChange={(e) => setTestText(e.target.value)}
                  className="w-full px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#128c7e]"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-emerald-700">{sendFeedback}</span>
                <button
                  type="submit"
                  disabled={isSending}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#128c7e] hover:bg-[#0e7368] text-white text-xs font-bold transition-colors disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSending ? "Sending..." : "Send Message"}</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            {/* Instructions */}
            <div className="flex-1 space-y-4">
              <div>
                <h4 className="text-lg font-bold text-slate-900">
                  Use WhatsApp on EnquiryFlow
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Generate a WhatsApp Web QR code and scan it from your phone&apos;s WhatsApp app.
                </p>
              </div>

              <ol className="space-y-2 text-xs sm:text-sm text-slate-700">
                <li>
                  <strong>1.</strong> Click <strong>Generate WhatsApp QR</strong> below.
                </li>
                <li>
                  <strong>2.</strong> Open <strong>WhatsApp</strong> on your phone →{" "}
                  <strong>Menu (⋮) / Settings</strong> → <strong>Linked Devices</strong>.
                </li>
                <li>
                  <strong>3.</strong> Tap <strong>Link a Device</strong> and scan the QR code.
                </li>
              </ol>

              {waState.lastError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                  {waState.lastError}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConnect}
                  disabled={isActionLoading}
                  className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#128c7e] hover:bg-[#0e7368] text-white text-xs font-bold shadow-sm transition-all disabled:opacity-50"
                >
                  {isActionLoading || waState.status === "CONNECTING" ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Connecting to WhatsApp...</span>
                    </>
                  ) : (
                    <>
                      <QrCode className="w-4 h-4" />
                      <span>
                        {waState.status === "QR_READY"
                          ? "Refresh WhatsApp QR"
                          : "Generate WhatsApp QR"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* QR Display Box */}
            <div className="w-[264px] h-[264px] bg-slate-50 rounded-2xl border-2 border-slate-200 flex items-center justify-center p-2 flex-shrink-0">
              {waState.status === "QR_READY" && qrImage ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={qrImage}
                  alt="Scan inside WhatsApp Linked Devices"
                  className="w-[244px] h-[244px] rounded-lg"
                />
              ) : isActionLoading || waState.status === "CONNECTING" ? (
                <div className="text-center space-y-2 text-slate-400">
                  <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#128c7e]" />
                  <p className="text-xs font-medium">Waiting for WhatsApp QR...</p>
                </div>
              ) : (
                <div className="text-center space-y-2 text-slate-400 px-4">
                  <MessageCircle className="w-10 h-10 mx-auto text-slate-300" />
                  <p className="text-xs">Click &quot;Generate WhatsApp QR&quot; to connect</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
