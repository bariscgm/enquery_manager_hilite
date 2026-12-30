"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ArrowRight,
  KeyRound,
} from "lucide-react";

function formatLinkCode(raw: string): string {
  const cleaned = raw.replace(/[^a-fA-F0-9]/g, "").toUpperCase().slice(0, 8);
  if (cleaned.length > 4) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
  }
  return cleaned;
}

function LinkDeviceContent() {
  const searchParams = useSearchParams();
  const initialUrlCode = searchParams.get("code") || "";

  const [activeCode, setActiveCode] = useState(initialUrlCode);
  const [manualCodeInput, setManualCodeInput] = useState("");
  const [status, setStatus] = useState<
    "ENTER_CODE" | "CHECKING" | "READY" | "LINKING" | "LINKED" | "ERROR"
  >(initialUrlCode ? "CHECKING" : "ENTER_CODE");
  const [message, setMessage] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [isRemembered, setIsRemembered] = useState(true);
  const [linkedDeviceName, setLinkedDeviceName] = useState("");

  const verifyCode = useCallback(async (codeToCheck: string) => {
    const trimmed = codeToCheck.trim();
    if (!trimmed) {
      setStatus("ENTER_CODE");
      setMessage("Please enter the 8-character pairing code shown on your desktop.");
      return;
    }

    setStatus("CHECKING");
    setMessage("");

    try {
      const res = await fetch(`/api/devices/pair?code=${encodeURIComponent(trimmed)}`);
      const json = await res.json();

      if (!json.success) {
        setStatus("ERROR");
        setMessage(json.error || "Invalid pairing code.");
        return;
      }

      if (json.data.status === "EXPIRED") {
        setStatus("ERROR");
        setMessage("This pairing code has expired. Click reload on the desktop screen and try again.");
        return;
      }

      if (json.data.status === "LINKED") {
        setStatus("LINKED");
        setLinkedDeviceName(json.data.deviceName || "This device");
        return;
      }

      setActiveCode(json.data.code);
      setStatus("READY");
    } catch {
      setStatus("ERROR");
      setMessage("Could not verify pairing code. Please check your internet connection.");
    }
  }, []);

  useEffect(() => {
    if (initialUrlCode) {
      verifyCode(initialUrlCode);
    }
  }, [initialUrlCode, verifyCode]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyCode(manualCodeInput);
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("LINKING");
    setMessage("");

    try {
      const res = await fetch("/api/devices/pair/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: activeCode,
          deviceName: deviceName.trim() || undefined,
          isRemembered,
        }),
      });
      const json = await res.json();

      if (!json.success) {
        setStatus("ERROR");
        setMessage(json.error || "Failed to link device.");
        return;
      }

      setLinkedDeviceName(json.data?.device?.deviceName || "Your device");
      setStatus("LINKED");
    } catch {
      setStatus("ERROR");
      setMessage("Network error while linking device. Please try again.");
    }
  };

  const shortCode = activeCode
    ? `${activeCode.slice(0, 4)}-${activeCode.slice(4, 8)}`.toUpperCase()
    : "";

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Top WhatsApp Web Style Bar */}
        <div className="bg-[#00a884] px-6 py-5 text-white text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-lg font-bold">EnquiryFlow Device Pairing</h1>
          {shortCode && status !== "ENTER_CODE" && (
            <p className="text-xs text-emerald-50">
              Verification code:{" "}
              <span className="font-mono font-bold bg-white/20 px-2 py-0.5 rounded">
                {shortCode}
              </span>
            </p>
          )}
        </div>

        <div className="p-6">
          {status === "ENTER_CODE" && (
            <form onSubmit={handleManualSubmit} className="space-y-5">
              <div className="text-center space-y-1">
                <h2 className="text-base font-bold text-slate-900">Enter Link Code</h2>
                <p className="text-xs text-slate-500">
                  Open <strong>Linked Device → Link Code</strong> on your desktop and enter the
                  8-character code below.
                </p>
              </div>

              <div>
                <input
                  type="text"
                  value={manualCodeInput}
                  onChange={(e) => setManualCodeInput(formatLinkCode(e.target.value))}
                  placeholder="ABCD-1234"
                  maxLength={9}
                  autoFocus
                  className="w-full px-4 py-3.5 text-center font-mono text-2xl font-extrabold tracking-widest uppercase rounded-2xl border-2 border-slate-200 focus:border-[#00a884] focus:outline-none focus:ring-2 focus:ring-[#00a884]/20"
                />
                {message && (
                  <p className="text-xs text-red-600 text-center mt-2">{message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={manualCodeInput.replace(/[^a-fA-F0-9]/g, "").length < 6}
                className="w-full py-3 rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white font-bold text-sm shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
              >
                <span>Verify Code</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center">
                <Link href="/" className="text-xs text-slate-500 hover:text-slate-800 hover:underline">
                  Back to Dashboard
                </Link>
              </div>
            </form>
          )}

          {status === "CHECKING" && (
            <div className="py-10 text-center space-y-3 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#00a884]" />
              <p className="text-sm font-medium">Verifying pairing code...</p>
            </div>
          )}

          {status === "ERROR" && (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                <AlertCircle className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-slate-900">Unable to Link Device</h2>
                <p className="text-xs text-slate-500">{message}</p>
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCode("");
                    setStatus("ENTER_CODE");
                    setMessage("");
                  }}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#00a884] text-white text-xs font-bold hover:bg-[#008f70]"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Enter Another Code</span>
                </button>
                <Link
                  href="/"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                >
                  <span>Dashboard</span>
                </Link>
              </div>
            </div>
          )}

          {(status === "READY" || status === "LINKING") && (
            <form onSubmit={handleConfirm} className="space-y-5">
              <div className="flex items-center space-x-3 p-3.5 rounded-2xl bg-[#e7f8f4] border border-[#b2e8dc]">
                <div className="p-2.5 rounded-xl bg-white text-[#00a884] shadow-xs">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Link this device?</h2>
                  <p className="text-xs text-slate-600">
                    Authorize this browser to manage enquiries &amp; receive delivery alerts.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Device Label (optional)
                </label>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder="e.g. Shop Phone, Sales Manager iPhone"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#00a884]"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Leave empty to auto-detect your OS and browser name.
                </p>
              </div>

              <label className="flex items-start space-x-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isRemembered}
                  onChange={(e) => setIsRemembered(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#00a884] rounded"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-800 block">
                    Remember this device for 365 days
                  </span>
                  <span className="text-slate-500">
                    Stay paired on this device without needing to rescan or re-enter the code.
                  </span>
                </div>
              </label>

              <button
                type="submit"
                disabled={status === "LINKING"}
                className="w-full py-3 rounded-xl bg-[#00a884] hover:bg-[#008f70] active:scale-[0.99] text-white font-bold text-sm shadow-md flex items-center justify-center space-x-2 transition-all disabled:opacity-60"
              >
                {status === "LINKING" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Linking Device...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Link This Device</span>
                  </>
                )}
              </button>
            </form>
          )}

          {status === "LINKED" && (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#00a884] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-slate-900">Device Linked!</h2>
                <p className="text-xs text-slate-600">
                  <strong>{linkedDeviceName}</strong> is now paired with EnquiryFlow.
                </p>
                <p className="text-[11px] text-slate-400">
                  Your desktop Linked Devices list has updated automatically.
                </p>
              </div>
              <Link
                href="/"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white text-sm font-bold shadow-sm transition-colors"
              >
                <span>Open EnquiryFlow</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LinkDevicePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
          <Loader2 className="w-8 h-8 animate-spin text-[#00a884]" />
        </div>
      }
    >
      <LinkDeviceContent />
    </Suspense>
  );
}
