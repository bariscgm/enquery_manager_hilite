"use client";

import React, { useState } from "react";
import {
  Smartphone,
  Laptop,
  Tablet,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  Bell,
  RefreshCw,
  Clock,
  MapPin,
  Lock,
  QrCode,
} from "lucide-react";
import { LinkedDeviceDTO } from "@/models/types";
import { cn } from "@/lib/utils";
import { WhatsAppQrLinkCard } from "@/views/WhatsAppQrLinkCard";
import { WhatsAppConnectCard, WhatsAppLeadPrefill } from "@/views/WhatsAppConnectCard";

interface LinkedDevicesViewProps {
  devices: LinkedDeviceDTO[];
  onToggleRemember: (token: string, isRemembered: boolean) => Promise<void>;
  onRevokeDevice: (id: string) => Promise<void>;
  onRefreshDevices: () => Promise<void>;
  onSaveToLead?: (lead: WhatsAppLeadPrefill) => void;
}

export const LinkedDevicesView: React.FC<LinkedDevicesViewProps> = ({
  devices,
  onToggleRemember,
  onRevokeDevice,
  onRefreshDevices,
  onSaveToLead,
}) => {
  const [notificationStatus, setNotificationStatus] = useState<string>("");
  const [isSyncing, setIsSyncing] = useState(false);
  const [showQrScanner, setShowQrScanner] = useState(true);

  const currentDevice = devices.find((d) => d.isCurrent) || devices[0];

  const handleTestNotification = () => {
    if (!("Notification" in window)) {
      alert("This browser does not support desktop notifications.");
      return;
    }

    if (Notification.permission === "granted") {
      new Notification("EnquiryDesk Delivery Reminder", {
        body: "You have 1 customer delivery due today (Sneha Patel - Horizon Healthcare)!",
        icon: "/favicon.ico",
      });
      setNotificationStatus("Notification sent! Check your system tray.");
    } else {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") {
          new Notification("EnquiryDesk Linked Device Alert", {
            body: "Your device is now linked for delivery & enquiry follow-up reminders!",
          });
          setNotificationStatus("Device notification permission granted!");
        } else {
          setNotificationStatus("Notification permission was denied.");
        }
      });
    }
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await onRefreshDevices();
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-6 mb-12">
      {/* Hero: Remember Option & Linked Device Explanation */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 shadow-xl border border-slate-800">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span>Persistent Session & Linked Device Control</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Remembering Option & Authorized Devices
          </h2>

          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            When the <strong>"Remember This Device"</strong> option is enabled, your admin session and
            delivery reminders are securely remembered on this browser for 365 days. You can also view
            and manage all other linked phones and workstations authorized to manage customer enquiries.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={() => setShowQrScanner((v) => !v)}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f70] text-white text-xs font-bold transition-all shadow-sm active:scale-95"
            >
              <QrCode className="w-4 h-4" />
              <span>{showQrScanner ? "Hide QR / Link Code" : "Link a Device (QR / Code)"}</span>
            </button>

            <button
              onClick={handleTestNotification}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-sm active:scale-95"
            >
              <Bell className="w-4 h-4" />
              <span>Test Linked Device Reminder Alert</span>
            </button>

            <button
              onClick={handleManualSync}
              disabled={isSyncing}
              className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-all border border-white/20 disabled:opacity-50"
            >
              <RefreshCw className={cn("w-4 h-4", isSyncing && "animate-spin")} />
              <span>Refresh Sessions</span>
            </button>

            {notificationStatus && (
              <span className="text-xs text-emerald-400 font-medium">
                {notificationStatus}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Real WhatsApp Account QR Connection */}
      <WhatsAppConnectCard onSaveToLead={onSaveToLead} />

      {/* WhatsApp Web Style QR Pairing Panel */}
      {showQrScanner && (
        <WhatsAppQrLinkCard
          onDeviceLinked={onRefreshDevices}
          onClose={() => setShowQrScanner(false)}
        />
      )}

      {/* Current Device Card */}
      {currentDevice && (
        <div className="bg-white rounded-2xl border-2 border-blue-500/60 p-5 shadow-sm space-y-3 relative overflow-hidden">
          <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] uppercase font-bold tracking-wider px-3 py-1 rounded-bl-xl shadow-xs">
            This Device (Active)
          </div>

          <div className="flex items-start space-x-4">
            <div className="p-3 rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
              {currentDevice.deviceType === "MOBILE" ? (
                <Smartphone className="w-6 h-6" />
              ) : currentDevice.deviceType === "TABLET" ? (
                <Tablet className="w-6 h-6" />
              ) : (
                <Laptop className="w-6 h-6" />
              )}
            </div>

            <div className="flex-1">
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-slate-900">{currentDevice.deviceName}</h3>
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Online</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-500 mt-2">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">OS</span>
                  <span className="font-medium text-slate-700">{currentDevice.os || "Unknown"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Browser</span>
                  <span className="font-medium text-slate-700">{currentDevice.browser || "Unknown"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">IP Address</span>
                  <span className="font-medium font-mono text-slate-700">
                    {currentDevice.ipAddress || "127.0.0.1"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Last Active</span>
                  <span className="font-medium text-slate-700">Just now</span>
                </div>
              </div>

              {/* "Remembering Option" Toggle */}
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-800 block">
                    Remember this device for future visits
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Saves encrypted token in cookies so you stay logged in without entering admin PIN
                  </span>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={currentDevice.isRemembered}
                    onChange={(e) => onToggleRemember(currentDevice.token, e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* All Linked Devices List */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-slate-900">
              Authorized Linked Devices ({devices.length})
            </h3>
            <p className="text-xs text-slate-500">
              Devices paired with admin privileges for managing customer enquiries and receiving alerts
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {devices.map((device) => {
            const isThis = device.id === currentDevice?.id;

            return (
              <div
                key={device.id}
                className={cn(
                  "p-4 flex items-center justify-between hover:bg-slate-50/80 transition-colors",
                  isThis && "bg-blue-50/20"
                )}
              >
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-slate-100 text-slate-600 border border-slate-200">
                    {device.deviceType === "MOBILE" ? (
                      <Smartphone className="w-5 h-5 text-purple-600" />
                    ) : device.deviceType === "TABLET" ? (
                      <Tablet className="w-5 h-5 text-amber-600" />
                    ) : (
                      <Laptop className="w-5 h-5 text-blue-600" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-sm text-slate-900">{device.deviceName}</span>
                      {isThis && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                          Current
                        </span>
                      )}
                      {device.isRemembered ? (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Remembered
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-500">
                          Temporary
                        </span>
                      )}
                    </div>

                    <div className="flex items-center space-x-3 text-xs text-slate-500 mt-0.5">
                      <span>{device.browser}</span>
                      <span>•</span>
                      <span>{device.os}</span>
                      <span>•</span>
                      <span className="font-mono">{device.ipAddress}</span>
                      <span>•</span>
                      <span>Active: {new Date(device.lastActive).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                {/* Revoke / Unlink Action */}
                {!isThis ? (
                  <button
                    onClick={() => {
                      if (confirm(`Unlink and revoke access for "${device.deviceName}"?`)) {
                        onRevokeDevice(device.id);
                      }
                    }}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Unlink Device</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-400 italic pr-2">Current session</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
