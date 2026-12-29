"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  ArrowRight,
  QrCode,
} from "lucide-react";

function LinkDeviceContent() {
  const searchParams = useSearchParams();
  const code = searchParams.get("code") || "";

  const [status, setStatus] = useState<"CHECKING" | "READY" | "LINKING" | "LINKED" | "ERROR">(
    "CHECKING"
  );
  const [message, setMessage] = useState("");
  const [deviceName, setDeviceName] = useState("");
  const [isRemembered, setIsRemembered] = useState(true);
  const [linkedDeviceName, setLinkedDeviceName] = useState("");

  useEffect(() => {
    if (!code) {
      setStatus("ERROR");
      setMessage("Missing QR pairing code. Please scan a valid QR code from Linked Devices.");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/devices/pair?code=${encodeURIComponent(code)}`);
        const json = await res.json();
        if (cancelled) return;

        if (!json.success) {
          setStatus("ERROR");
          setMessage(json.error || "Invalid QR code.");
          return;
        }

        if (json.data.status === "EXPIRED") {
          setStatus("ERROR");
          setMessage("This QR code has expired. Click reload on the desktop screen and scan again.");
          return;
        }

        if (json.data.status === "LINKED") {
          setStatus("LINKED");
          setLinkedDeviceName(json.data.deviceName || "This device");
          return;
        }

        setStatus("READY");
      } catch {
        if (!cancelled) {
          setStatus("ERROR");
          setMessage("Could not verify QR code. Make sure you are connected to the same Wi-Fi.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [code]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("LINKING");
    setMessage("");

    try {
      const res = await fetch("/api/devices/pair/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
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

  const shortCode = code ? `${code.slice(0, 4)}-${code.slice(4, 8)}`.toUpperCase() : "";

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Top WhatsApp Web Style Bar */}
        <div className="bg-[#00a884] px-6 py-5 text-white text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mx-auto">
            <QrCode className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-lg font-bold">EnquiryFlow Device Pairing</h1>
          {shortCode && (
            <p className="text-xs text-emerald-50">
              Verification code:{" "}
              <span className="font-mono font-bold bg-white/20 px-2 py-0.5 rounded">
                {shortCode}
              </span>
            </p>
          )}
        </div>

        <div className="p-6">
          {status === "CHECKING" && (
            <div className="py-10 text-center space-y-3 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#00a884]" />
              <p className="text-sm font-medium">Verifying QR pairing session...</p>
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
              <Link
                href="/"
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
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
                    Stay paired on this device without needing to rescan the QR code.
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
