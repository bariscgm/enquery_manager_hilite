"use client";

import React, { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  QrCode,
  RefreshCw,
  CheckCircle2,
  Smartphone,
  Copy,
  Check,
  ExternalLink,
  Wifi,
  ShieldCheck,
  X,
  KeyRound,
} from "lucide-react";
import { DevicePairingSessionDTO } from "@/models/types";
import { cn } from "@/lib/utils";

interface WhatsAppQrLinkCardProps {
  onDeviceLinked: () => Promise<void>;
  onClose?: () => void;
}

export const WhatsAppQrLinkCard: React.FC<WhatsAppQrLinkCardProps> = ({
  onDeviceLinked,
  onClose,
}) => {
  const [session, setSession] = useState<DevicePairingSessionDTO | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [baseUrl, setBaseUrl] = useState<string>("");
  const [customUrlInput, setCustomUrlInput] = useState<string>("");
  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(60);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [mode, setMode] = useState<"qr" | "code">("qr");

  const generateQrImage = useCallback(async (url: string) => {
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 260,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#111b21",
          light: "#ffffff",
        },
      });
      setQrDataUrl(dataUrl);
    } catch (err: any) {
      setError(`Could not generate QR code: ${err.message}`);
    }
  }, []);

  const createSession = useCallback(async () => {
    setIsLoading(true);
    setError("");
    setCopied(false);

    try {
      const res = await fetch("/api/devices/pair", { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to create QR session");

      const data: DevicePairingSessionDTO = json.data;
      setSession(data);
      setRemainingSeconds(data.remainingSeconds || 60);

      // Build a phone-scannable base URL (prefer LAN IP if opened via localhost)
      let resolvedBase = baseUrl;
      if (!resolvedBase && typeof window !== "undefined") {
        const { protocol, hostname, port } = window.location;
        const isLocal = hostname === "localhost" || hostname === "127.0.0.1";
        if (isLocal && data.lanIp) {
          resolvedBase = `${protocol}//${data.lanIp}${port ? `:${port}` : ""}`;
        } else {
          resolvedBase = window.location.origin;
        }
        setBaseUrl(resolvedBase);
        setCustomUrlInput(resolvedBase);
      }

      const pairUrl = `${resolvedBase}/link-device?code=${data.code}`;
      await generateQrImage(pairUrl);
    } catch (err: any) {
      setError(err.message || "Unable to start QR pairing session");
    } finally {
      setIsLoading(false);
    }
  }, [baseUrl, generateQrImage]);

  // Initial session creation
  useEffect(() => {
    createSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown timer
  useEffect(() => {
    if (!session || session.status !== "PENDING") return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setSession((cur) => (cur ? { ...cur, status: "EXPIRED" } : cur));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [session?.code, session?.status]);

  // Poll backend every 2s to detect phone confirmation (like WhatsApp Web)
  useEffect(() => {
    if (!session || session.status !== "PENDING") return;

    const poller = setInterval(async () => {
      try {
        const res = await fetch(`/api/devices/pair?code=${encodeURIComponent(session.code)}`);
        const json = await res.json();
        if (!json.success) return;

        const latest: DevicePairingSessionDTO = json.data;
        if (latest.status === "LINKED") {
          setSession(latest);
          await onDeviceLinked();
        } else if (latest.status === "EXPIRED") {
          setSession(latest);
          setRemainingSeconds(0);
        }
      } catch {
        // Ignore transient polling errors
      }
    }, 2000);

    return () => clearInterval(poller);
  }, [session?.code, session?.status, onDeviceLinked]);

  const pairingUrl = session && baseUrl ? `${baseUrl}/link-device?code=${session.code}` : "";
  const localTestUrl =
    session && typeof window !== "undefined"
      ? `${window.location.origin}/link-device?code=${session.code}`
      : "";
  const shortCode = session ? `${session.code.slice(0, 4)}-${session.code.slice(4, 8)}`.toUpperCase() : "";

  const handleApplyBaseUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customUrlInput.trim().replace(/\/+$/, "");
    if (!cleaned || !session) return;
    setBaseUrl(cleaned);
    setShowUrlEditor(false);
    await generateQrImage(`${cleaned}/link-device?code=${session.code}`);
  };

  const handleCopyUrl = async () => {
    if (!pairingUrl) return;
    try {
      await navigator.clipboard.writeText(pairingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleCopyShortCode = async () => {
    if (!shortCode) return;
    try {
      await navigator.clipboard.writeText(shortCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const entryPageUrl = baseUrl ? `${baseUrl}/link-device` : "/link-device";

  const isLocalhostHost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-lg overflow-hidden">
      {/* WhatsApp Web Style Top Accent Bar */}
      <div className="bg-[#00a884] px-6 py-3.5 flex items-center justify-between text-white">
        <div className="flex items-center space-x-2.5">
          <div className="p-1.5 rounded-lg bg-white/20">
            <QrCode className="w-4 h-4 text-white" />
          </div>
          <div>
            <h3 className="text-sm font-bold tracking-tight">Link a Device — QR &amp; Code</h3>
            <p className="text-[11px] text-emerald-50">
              Scan the QR code or enter the 8-character pairing code on your phone
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <div className="inline-flex items-center bg-black/15 p-0.5 rounded-lg text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setMode("qr")}
              className={cn(
                "px-2.5 py-1 rounded-md transition-colors",
                mode === "qr" ? "bg-white text-[#008069] shadow-xs" : "text-white hover:bg-white/10"
              )}
            >
              QR Code
            </button>
            <button
              type="button"
              onClick={() => setMode("code")}
              className={cn(
                "px-2.5 py-1 rounded-md transition-colors",
                mode === "code" ? "bg-white text-[#008069] shadow-xs" : "text-white hover:bg-white/10"
              )}
            >
              Link Code
            </button>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/20 transition-colors"
              title="Close QR panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Split Content (WhatsApp Web Layout) */}
      <div className="p-6 sm:p-8 flex flex-col lg:flex-row items-center lg:items-start justify-between gap-8">
        {/* Left: Step-by-step Instructions */}
        <div className="flex-1 space-y-5 w-full">
          <div>
            <h4 className="text-xl font-bold text-[#111b21]">
              Link a phone or tablet to EnquiryFlow
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              Works just like WhatsApp Web Linked Devices — scans instantly and auto-syncs below.
            </p>
          </div>

          <ol className="space-y-3 text-sm text-[#3b4a54]">
            {mode === "qr" ? (
              <>
                <li className="flex items-start space-x-3">
                  <span className="w-6 h-6 rounded-full bg-[#e7f8f4] text-[#008069] font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Open your phone&apos;s <strong>Camera</strong> or <strong>QR Scanner</strong> app and point it at this screen.
                  </span>
                </li>
                <li className="flex items-start space-x-3">
                  <span className="w-6 h-6 rounded-full bg-[#e7f8f4] text-[#008069] font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Tap the link that pops up, verify code{" "}
                    <span className="font-mono font-bold text-[#111b21] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-xs">
                      {shortCode || "----"}
                    </span>
                    , and tap <strong>Link This Device</strong>.
                  </span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-start space-x-3">
                  <span className="w-6 h-6 rounded-full bg-[#e7f8f4] text-[#008069] font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    On your phone or second device, open{" "}
                    <span className="font-mono font-semibold text-[#111b21] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-xs break-all">
                      {entryPageUrl}
                    </span>
                  </span>
                </li>
                <li className="flex items-start space-x-3">
                  <span className="w-6 h-6 rounded-full bg-[#e7f8f4] text-[#008069] font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Type the <strong>8-character code</strong> shown on the right and tap{" "}
                    <strong>Continue</strong> → <strong>Link This Device</strong>.
                  </span>
                </li>
              </>
            )}
            <li className="flex items-start space-x-3">
              <span className="w-6 h-6 rounded-full bg-[#e7f8f4] text-[#008069] font-bold text-xs flex items-center justify-center flex-shrink-0 mt-0.5">
                3
              </span>
              <span>
                This list updates <strong>automatically</strong> with the{" "}
                <strong>Remember for 365 days</strong> option enabled.
              </span>
            </li>
          </ol>

          <button
            type="button"
            onClick={() => setMode((m) => (m === "qr" ? "code" : "qr"))}
            className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#008069] hover:text-[#006a56] hover:underline"
          >
            {mode === "qr" ? (
              <>
                <KeyRound className="w-3.5 h-3.5" />
                <span>Link with code instead</span>
              </>
            ) : (
              <>
                <QrCode className="w-3.5 h-3.5" />
                <span>Link with QR code instead</span>
              </>
            )}
          </button>

          {/* Pairing URL & LAN IP Info Box */}
          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-700">
                <Wifi className="w-3.5 h-3.5 text-[#00a884]" />
                <span>
                  {isLocalhostHost && session?.lanIp
                    ? `Phone Scan URL (LAN IP ${session.lanIp})`
                    : "Pairing URL"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowUrlEditor((v) => !v)}
                className="text-[11px] font-semibold text-[#008069] hover:underline"
              >
                {showUrlEditor ? "Cancel" : "Change host"}
              </button>
            </div>

            {showUrlEditor ? (
              <form onSubmit={handleApplyBaseUrl} className="flex items-center gap-2">
                <input
                  type="text"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="http://192.168.1.10:3000"
                  className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#00a884]"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#00a884] hover:bg-[#008f70] text-white rounded-lg text-xs font-bold"
                >
                  Update QR
                </button>
              </form>
            ) : (
              <p className="text-[11px] font-mono text-slate-600 break-all bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                {pairingUrl || "Generating pairing URL..."}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyUrl}
                disabled={!pairingUrl}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors disabled:opacity-50"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>

              {localTestUrl && (
                <a
                  href={localTestUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#e7f8f4] hover:bg-[#d1f3eb] text-[#008069] border border-[#b2e8dc] text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Test Pairing Page Here</span>
                </a>
              )}

              <button
                type="button"
                onClick={createSession}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
              >
                <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin")} />
                <span>New QR</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: WhatsApp Web Style QR Frame */}
        <div className="flex flex-col items-center flex-shrink-0">
          <div className="relative w-[272px] h-[272px] bg-white rounded-2xl border-2 border-slate-200 shadow-inner flex items-center justify-center p-2">
            {/* Corner brackets styled like WhatsApp Web */}
            <span className="pointer-events-none absolute top-2 left-2 w-6 h-6 border-t-4 border-l-4 border-[#00a884] rounded-tl-lg" />
            <span className="pointer-events-none absolute top-2 right-2 w-6 h-6 border-t-4 border-r-4 border-[#00a884] rounded-tr-lg" />
            <span className="pointer-events-none absolute bottom-2 left-2 w-6 h-6 border-b-4 border-l-4 border-[#00a884] rounded-bl-lg" />
            <span className="pointer-events-none absolute bottom-2 right-2 w-6 h-6 border-b-4 border-r-4 border-[#00a884] rounded-br-lg" />

            {error ? (
              <div className="text-center p-4 space-y-3">
                <p className="text-xs text-red-600 font-medium">{error}</p>
                <button
                  onClick={createSession}
                  className="px-3 py-1.5 rounded-xl bg-[#00a884] text-white text-xs font-bold hover:bg-[#008f70]"
                >
                  Retry
                </button>
              </div>
            ) : session?.status === "LINKED" ? (
              <div className="text-center p-4 space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#00a884] flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <div>
                  <h5 className="font-bold text-slate-900 text-sm">Device Linked!</h5>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                    {session.deviceName || "New device added"}
                  </p>
                </div>
                <button
                  onClick={createSession}
                  className="px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white text-xs font-bold transition-colors"
                >
                  Link Another Device
                </button>
              </div>
            ) : isLoading || (mode === "qr" && !qrDataUrl) ? (
              <div className="flex flex-col items-center space-y-2 text-slate-400">
                <RefreshCw className="w-8 h-8 animate-spin text-[#00a884]" />
                <span className="text-xs font-medium">Generating pairing code...</span>
              </div>
            ) : mode === "code" ? (
              <div className="w-full px-3 text-center space-y-4">
                <div className="w-11 h-11 rounded-2xl bg-[#e7f8f4] text-[#00a884] flex items-center justify-center mx-auto">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div className={cn(session?.status === "EXPIRED" && "opacity-30 blur-[2px]")}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Enter this code on your device
                  </p>
                  <div className="flex items-center justify-center gap-1 font-mono text-2xl font-extrabold tracking-widest text-[#111b21] bg-slate-50 border-2 border-[#00a884]/40 rounded-xl py-3 px-2 select-all">
                    {shortCode || "----"}
                  </div>
                </div>
                {session?.status === "EXPIRED" ? (
                  <button
                    type="button"
                    onClick={createSession}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white text-xs font-bold shadow-sm"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reload Code</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCopyShortCode}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white text-xs font-bold shadow-sm transition-colors"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Code Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Code</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Scannable QR Image */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrDataUrl}
                  alt="Scan this QR code to link a device"
                  className={cn(
                    "w-[244px] h-[244px] rounded-lg select-none transition-all",
                    session?.status === "EXPIRED" && "blur-sm opacity-30"
                  )}
                />

                {/* Small Center Emblem (Error correction H keeps QR scannable) */}
                {session?.status !== "EXPIRED" && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-11 h-11 rounded-xl bg-white shadow-md border-2 border-[#00a884] flex items-center justify-center">
                      <Smartphone className="w-5 h-5 text-[#00a884]" />
                    </div>
                  </div>
                )}

                {/* WhatsApp-style Expired Reload Overlay */}
                {session?.status === "EXPIRED" && (
                  <div className="absolute inset-0 flex items-center justify-center p-4">
                    <button
                      onClick={createSession}
                      className="flex flex-col items-center space-y-2 bg-[#00a884] hover:bg-[#008f70] text-white w-36 h-36 rounded-full justify-center shadow-xl transition-transform active:scale-95"
                    >
                      <RefreshCw className="w-8 h-8" />
                      <span className="text-[11px] font-bold uppercase tracking-wide text-center leading-tight px-3">
                        Click to reload QR code
                      </span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Live Status / Countdown Bar */}
          <div className="w-[272px] mt-3 space-y-1.5">
            {session?.status === "PENDING" && !error && (
              <>
                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full transition-all duration-1000 rounded-full",
                      remainingSeconds <= 15 ? "bg-amber-500" : "bg-[#00a884]"
                    )}
                    style={{ width: `${Math.min(100, (remainingSeconds / 60) * 100)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center space-x-1.5 text-slate-600 font-medium">
                    <span className="w-2 h-2 rounded-full bg-[#00a884] animate-pulse" />
                    <span>Waiting for scan...</span>
                  </span>
                  <span
                    className={cn(
                      "font-mono font-semibold",
                      remainingSeconds <= 15 ? "text-amber-600" : "text-slate-500"
                    )}
                  >
                    {remainingSeconds}s
                  </span>
                </div>
              </>
            )}

            {session?.status === "EXPIRED" && (
              <p className="text-center text-xs font-semibold text-amber-700">
                QR code expired — click reload to generate a new one
              </p>
            )}

            {session?.status === "LINKED" && (
              <p className="text-center text-xs font-semibold text-emerald-700">
                Synced with Authorized Linked Devices below
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
