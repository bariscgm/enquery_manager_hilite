"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  Inbox,
  Plus,
  User,
  UserPlus,
  X,
  Image as ImageIcon,
  Mic,
  Square,
  Volume2,
  ArrowLeft,
  Search,
  Users,
  KeyRound,
  Copy,
  Check,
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
  pairingCode?: string | null;
  pairingPhone?: string | null;
  phoneNumber: string | null;
  pushName: string | null;
  lastError: string | null;
  connectedAt: string | null;
  isServerless: boolean;
}

interface WhatsAppMessageItem {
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

interface WhatsAppInboxChat {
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
  messages: WhatsAppMessageItem[];
}

interface WhatsAppContactItem {
  chatJid: string;
  name: string;
  savedName: string | null;
  pushName: string | null;
  isSavedContact: boolean;
  profilePicUrl: string | null;
  phone: string;
}

export interface WhatsAppLeadPrefill {
  customerName: string;
  customerPhone: string;
  productSummary: string;
  notes: string;
  source: string;
}

interface WhatsAppConnectCardProps {
  onSaveToLead?: (lead: WhatsAppLeadPrefill) => void;
}

function ContactAvatar({
  profilePicUrl,
  name,
  size = "md",
}: {
  profilePicUrl: string | null;
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "lg"
      ? "w-16 h-16 text-lg"
      : size === "sm"
        ? "w-8 h-8 text-xs"
        : "w-10 h-10 text-sm";

  if (profilePicUrl) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={profilePicUrl}
        alt={name}
        className={cn(
          sizeClass,
          "rounded-full object-cover border border-slate-200 flex-shrink-0 bg-slate-100"
        )}
      />
    );
  }

  const initials = name
    .replace(/[^a-zA-Z0-9 ]/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <div
      className={cn(
        sizeClass,
        "rounded-full bg-[#e7f8f4] text-[#008069] border border-[#b2e8dc] font-bold flex items-center justify-center flex-shrink-0"
      )}
    >
      {initials || <User className="w-4 h-4" />}
    </div>
  );
}

export const WhatsAppConnectCard: React.FC<WhatsAppConnectCardProps> = ({
  onSaveToLead,
}) => {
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
  const [linkPhoneInput, setLinkPhoneInput] = useState("");
  const [pairCodeError, setPairCodeError] = useState("");
  const [isRequestingCode, setIsRequestingCode] = useState(false);
  const [copiedPairCode, setCopiedPairCode] = useState(false);

  // Inbox & Contacts state
  const [chats, setChats] = useState<WhatsAppInboxChat[]>([]);
  const [contacts, setContacts] = useState<WhatsAppContactItem[]>([]);
  const [sidebarTab, setSidebarTab] = useState<"chats" | "contacts">("chats");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeContactFallback, setActiveContactFallback] =
    useState<WhatsAppContactItem | null>(null);
  const [selectedChatJid, setSelectedChatJid] = useState<string>("");
  const [mobilePane, setMobilePane] = useState<"list" | "chat">("list");
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [showNewChat, setShowNewChat] = useState(false);
  const [newChatPhone, setNewChatPhone] = useState("");
  const [newChatText, setNewChatText] = useState(
    "Hello from EnquiryFlow! Your order enquiry update is ready."
  );
  const [sendFeedback, setSendFeedback] = useState<string>("");
  const [isSending, setIsSending] = useState(false);

  // Media: image file picker + voice recorder
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelRecordingRef = useRef<boolean>(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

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

  const fetchContacts = useCallback(async () => {
    try {
      const res = await fetch("/api/whatsapp/contacts");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setContacts(json.data);
      }
    } catch {
      // ignore transient errors
    }
  }, []);

  const fetchInbox = useCallback(async () => {
    try {
      const [inboxRes] = await Promise.all([fetch("/api/whatsapp/inbox"), fetchContacts()]);
      const json = await inboxRes.json();
      if (json.success && json.data?.chats) {
        const list: WhatsAppInboxChat[] = json.data.chats;
        setChats(list);
        setSelectedChatJid((prev) => {
          if (prev && list.some((c) => c.chatJid === prev)) return prev;
          return prev || list[0]?.chatJid || "";
        });
      }
    } catch {
      // ignore transient polling errors
    }
  }, [fetchContacts]);

  const autoStartedRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/whatsapp");
      const json = await res.json();
      if (json.success && json.data) {
        setWaState(json.data);
        await renderQr(json.data.qr);
        if (json.data.status === "CONNECTED") {
          await fetchInbox();
        } else if (
          json.data.status === "DISCONNECTED" &&
          !json.data.isServerless &&
          !autoStartedRef.current
        ) {
          autoStartedRef.current = true;
          const postRes = await fetch("/api/whatsapp", { method: "POST" });
          const postJson = await postRes.json();
          if (postJson.data) {
            setWaState(postJson.data);
            await renderQr(postJson.data.qr);
          }
        }
      }
    } catch {
      // ignore transient error
    }
  }, [renderQr, fetchInbox]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (waState.status === "CONNECTING" || waState.status === "QR_READY") {
      const interval = setInterval(fetchStatus, 2500);
      return () => clearInterval(interval);
    }
    if (waState.status === "CONNECTED") {
      const interval = setInterval(fetchInbox, 3000);
      return () => clearInterval(interval);
    }
  }, [waState.status, fetchStatus, fetchInbox]);

  // Voice recording timer
  useEffect(() => {
    if (!isRecording) return;
    const t = setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [isRecording]);

  const handleConnect = async () => {
    setIsActionLoading(true);
    setSendFeedback("");
    setPairCodeError("");
    try {
      const res = await fetch("/api/whatsapp", { method: "POST" });
      const json = await res.json();
      if (json.data) {
        setWaState(json.data);
        await renderQr(json.data.qr);
        if (json.data.status === "CONNECTED") {
          await fetchInbox();
        }
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkPhoneInput.trim()) return;
    setIsRequestingCode(true);
    setPairCodeError("");
    try {
      const res = await fetch("/api/whatsapp/pair-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: linkPhoneInput.trim() }),
      });
      const json = await res.json();
      if (!json.success) {
        setPairCodeError(json.error || "Could not generate pairing code.");
        return;
      }
      if (json.data) {
        setWaState(json.data);
        await renderQr(json.data.qr);
      }
    } catch (err: any) {
      setPairCodeError(err.message || "Failed to request pairing code.");
    } finally {
      setIsRequestingCode(false);
    }
  };

  const handleCopyPairCode = async () => {
    if (!waState.pairingCode) return;
    try {
      await navigator.clipboard.writeText(waState.pairingCode);
      setCopiedPairCode(true);
      setTimeout(() => setCopiedPairCode(false), 2000);
    } catch {
      // ignore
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
        setChats([]);
        setSelectedChatJid("");
        setShowProfilePanel(false);
      }
    } finally {
      setIsActionLoading(false);
    }
  };

  const existingChat = chats.find((c) => c.chatJid === selectedChatJid) || null;
  const selectedChat: WhatsAppInboxChat | null =
    existingChat ||
    (activeContactFallback && activeContactFallback.chatJid === selectedChatJid
      ? {
          ...activeContactFallback,
          lastMessage: "",
          lastTimestamp: Date.now(),
          messageCount: 0,
          messages: [],
        }
      : null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredChats = normalizedQuery
    ? chats.filter(
        (c) =>
          c.name.toLowerCase().includes(normalizedQuery) ||
          c.phone.toLowerCase().includes(normalizedQuery) ||
          c.lastMessage.toLowerCase().includes(normalizedQuery)
      )
    : chats;

  const filteredContacts = normalizedQuery
    ? contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(normalizedQuery) ||
          c.phone.toLowerCase().includes(normalizedQuery) ||
          (c.pushName?.toLowerCase().includes(normalizedQuery) ?? false)
      )
    : contacts;

  const handleSaveChatToLead = (chat: WhatsAppInboxChat) => {
    if (!onSaveToLead) return;

    const latestIncoming = [...chat.messages]
      .reverse()
      .find((m) => !m.fromMe);

    const recentContext = chat.messages
      .slice(-5)
      .map((m) => `${m.fromMe ? "Admin" : chat.name}: ${m.text}`)
      .join("\n");

    const cleanDigits = chat.phone.replace(/[^0-9]/g, "");
    const formattedPhone = cleanDigits ? `+${cleanDigits}` : chat.phone;

    onSaveToLead({
      customerName: chat.savedName || chat.pushName || chat.name,
      customerPhone: formattedPhone,
      productSummary: latestIncoming?.text || chat.lastMessage || "WhatsApp enquiry",
      notes: `Imported from WhatsApp chat (${formattedPhone}):\n${recentContext}`,
      source: "WhatsApp",
    });
  };

  const handleReplySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChat || !replyText.trim()) return;
    setIsSending(true);
    setSendFeedback("");
    try {
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: selectedChat.phone, text: replyText.trim() }),
      });
      const json = await res.json();
      if (!json.success) {
        setSendFeedback(`Error: ${json.error}`);
      } else {
        setReplyText("");
        await fetchInbox();
      }
    } catch (err: any) {
      setSendFeedback(`Error: ${err.message}`);
    } finally {
      setIsSending(false);
    }
  };

  const uploadAndSendMedia = async (
    phone: string,
    file: Blob,
    filename: string,
    mediaType: "image" | "audio",
    caption?: string
  ) => {
    setIsSending(true);
    setSendFeedback("");
    try {
      const formData = new FormData();
      formData.append("phone", phone);
      formData.append("mediaType", mediaType);
      formData.append("ptt", mediaType === "audio" ? "true" : "false");
      if (caption?.trim()) {
        formData.append("caption", caption.trim());
      }
      formData.append("file", file, filename);

      const res = await fetch("/api/whatsapp/send-media", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!json.success) {
        setSendFeedback(`Error: ${json.error}`);
      } else {
        if (mediaType === "image") setReplyText("");
        await fetchInbox();
      }
    } catch (err: any) {
      setSendFeedback(`Error: ${err.message}`);
    } finally {
      setIsSending(false);
    }
  };

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedChat) return;
    await uploadAndSendMedia(selectedChat.phone, file, file.name, "image", replyText);
  };

  const handleStartVoiceRecord = async () => {
    if (!selectedChat) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      alert("Microphone recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported("audio/ogg; codecs=opus")
        ? "audio/ogg; codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm; codecs=opus")
          ? "audio/webm; codecs=opus"
          : "audio/webm";

      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        setRecordingSeconds(0);

        if (cancelRecordingRef.current || audioChunksRef.current.length === 0) {
          return;
        }

        const blob = new Blob(audioChunksRef.current, { type: preferredMime });
        const ext = preferredMime.includes("ogg") ? "ogg" : "webm";
        await uploadAndSendMedia(
          selectedChat.phone,
          blob,
          `voice-${Date.now()}.${ext}`,
          "audio"
        );
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSeconds(0);
      setIsRecording(true);
    } catch (err: any) {
      alert(`Microphone access denied: ${err.message}`);
    }
  };

  const handleStopAndSendVoice = () => {
    cancelRecordingRef.current = false;
    mediaRecorderRef.current?.stop();
  };

  const handleCancelVoice = () => {
    cancelRecordingRef.current = true;
    mediaRecorderRef.current?.stop();
  };

  const handleNewChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSending(true);
    setSendFeedback("");
    try {
      const res = await fetch("/api/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: newChatPhone, text: newChatText }),
      });
      const json = await res.json();
      if (!json.success) {
        setSendFeedback(`Error: ${json.error}`);
      } else {
        setSendFeedback(`Sent to ${json.data.to}!`);
        setShowNewChat(false);
        setNewChatPhone("");
        await fetchInbox();
      }
    } catch (err: any) {
      setSendFeedback(`Error: ${err.message}`);
    } finally {
      setIsSending(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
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
              WhatsApp Account &amp; Message Inbox
            </h3>
            <p className="text-[11px] text-emerald-100">
              Auto-reconnecting session • Supports text, images, voice messages &amp; Save to Lead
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
            ? "Connected • Auto-Sync"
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
      <div className="p-6 space-y-5">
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
                on Railway / Render / VPS) to scan and view your WhatsApp inbox.
              </p>
            </div>
          </div>
        ) : waState.status === "CONNECTED" ? (
          <>
            {/* Connected Account Bar */}
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-3">
                <div className="w-11 h-11 rounded-2xl bg-[#25D366] text-white flex items-center justify-center shadow-sm">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-sm">
                    {waState.pushName || "WhatsApp Connected"}
                  </h4>
                  <p className="text-xs font-mono text-emerald-800 flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    <span>{waState.phoneNumber || "Linked"}</span>
                    {waState.connectedAt && (
                      <span className="text-slate-500 font-sans ml-1">
                        • Stable Auto-Reconnect On
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewChat((v) => !v)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-[#128c7e] hover:bg-[#0e7368] text-white text-xs font-semibold transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Message</span>
                </button>
                <button
                  type="button"
                  onClick={fetchInbox}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
                <button
                  onClick={handleDisconnect}
                  disabled={isActionLoading}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-red-200 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              </div>
            </div>

            {/* Optional New Chat Composer */}
            {showNewChat && (
              <form
                onSubmit={handleNewChatSend}
                className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Start New WhatsApp Message
                  </h5>
                  {sendFeedback && (
                    <span className="text-xs font-medium text-emerald-700">{sendFeedback}</span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={newChatPhone}
                    onChange={(e) => setNewChatPhone(e.target.value)}
                    placeholder="Phone with country code (e.g. 919876543210)"
                    className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#128c7e]"
                  />
                  <input
                    type="text"
                    required
                    value={newChatText}
                    onChange={(e) => setNewChatText(e.target.value)}
                    placeholder="Type message..."
                    className="sm:col-span-2 px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#128c7e]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewChat(false)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSending}
                    className="inline-flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-[#128c7e] hover:bg-[#0e7368] text-white text-xs font-bold disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSending ? "Sending..." : "Send"}</span>
                  </button>
                </div>
              </form>
            )}

            {/* 2-Pane WhatsApp Message Inbox */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[430px] bg-slate-50">
              {/* Left Pane: Chats & Synced Contacts (WhatsApp Web style) */}
              <div
                className={cn(
                  "bg-white border-b md:border-b-0 md:border-r border-slate-200 flex-col",
                  mobilePane === "chat" && selectedChat ? "hidden md:flex" : "flex"
                )}
              >
                {/* Chats / Contacts Tabs */}
                <div className="px-3 pt-2.5 pb-2 border-b border-slate-200 bg-slate-50 space-y-2">
                  <div className="grid grid-cols-2 gap-1 bg-slate-200/70 p-0.5 rounded-xl text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setSidebarTab("chats")}
                      className={cn(
                        "flex items-center justify-center space-x-1.5 py-1.5 rounded-lg transition-all",
                        sidebarTab === "chats"
                          ? "bg-white text-[#008069] shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      <Inbox className="w-3.5 h-3.5" />
                      <span>Chats ({chats.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSidebarTab("contacts")}
                      className={cn(
                        "flex items-center justify-center space-x-1.5 py-1.5 rounded-lg transition-all",
                        sidebarTab === "contacts"
                          ? "bg-white text-[#008069] shadow-2xs"
                          : "text-slate-600 hover:text-slate-900"
                      )}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Contacts ({contacts.length})</span>
                    </button>
                  </div>

                  {/* WhatsApp Web Style Search */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        sidebarTab === "chats"
                          ? "Search chats or numbers..."
                          : "Search saved contacts..."
                      }
                      className="w-full pl-8 pr-3 py-1.5 bg-white rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#128c7e]"
                    />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto max-h-[360px] divide-y divide-slate-100">
                  {sidebarTab === "chats" ? (
                    filteredChats.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400 space-y-2">
                        <MessageCircle className="w-8 h-8 mx-auto text-slate-300" />
                        <p className="font-medium text-slate-500">
                          {searchQuery ? "No matching chats" : "No messages yet"}
                        </p>
                        <p>
                          Switch to <strong>Contacts ({contacts.length})</strong> to start a chat
                          with any saved WhatsApp contact.
                        </p>
                      </div>
                    ) : (
                      filteredChats.map((chat) => {
                        const isActive = chat.chatJid === selectedChat?.chatJid;
                        return (
                          <button
                            key={chat.chatJid}
                            type="button"
                            onClick={() => {
                              setActiveContactFallback(null);
                              setSelectedChatJid(chat.chatJid);
                              setMobilePane("chat");
                            }}
                            className={cn(
                              "w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-start space-x-3",
                              isActive && "bg-[#e7f8f4]"
                            )}
                          >
                            <ContactAvatar
                              profilePicUrl={chat.profilePicUrl}
                              name={chat.name}
                              size="md"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-bold text-xs text-slate-900 truncate">
                                    {chat.name}
                                  </span>
                                  {chat.isSavedContact && (
                                    <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 flex-shrink-0">
                                      Saved
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-400 flex-shrink-0">
                                  {new Date(chat.lastTimestamp).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                              {!chat.isSavedContact && chat.name !== chat.phone && (
                                <span className="block text-[10px] font-mono text-slate-400 truncate">
                                  {chat.phone}
                                </span>
                              )}
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {chat.lastMessage}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )
                  ) : filteredContacts.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400 space-y-2">
                      <Users className="w-8 h-8 mx-auto text-slate-300" />
                      <p className="font-medium text-slate-500">
                        {searchQuery ? "No matching contacts" : "Syncing WhatsApp contacts..."}
                      </p>
                      <p>Saved contacts from your WhatsApp account appear here automatically.</p>
                    </div>
                  ) : (
                    filteredContacts.map((contact) => {
                      const isActive = contact.chatJid === selectedChat?.chatJid;
                      return (
                        <button
                          key={contact.chatJid}
                          type="button"
                          onClick={() => {
                            setActiveContactFallback(contact);
                            setSelectedChatJid(contact.chatJid);
                            setMobilePane("chat");
                          }}
                          className={cn(
                            "w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors flex items-center space-x-3",
                            isActive && "bg-[#e7f8f4]"
                          )}
                        >
                          <ContactAvatar
                            profilePicUrl={contact.profilePicUrl}
                            name={contact.name}
                            size="md"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-xs text-slate-900 truncate">
                                {contact.name}
                              </span>
                              {contact.isSavedContact && (
                                <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 flex-shrink-0">
                                  Saved
                                </span>
                              )}
                            </div>
                            {!contact.isSavedContact && (
                              <span className="block text-[11px] font-mono text-slate-500 truncate mt-0.5">
                                {contact.phone}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Pane: Active Chat Thread, Profile Drawer & Media Reply */}
              <div
                className={cn(
                  "md:col-span-2 flex-col bg-[#efeae2] relative",
                  mobilePane === "list" && selectedChat ? "hidden md:flex" : "flex"
                )}
              >
                {selectedChat ? (
                  <>
                    {/* Chat Header */}
                    <div className="px-3 sm:px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => setMobilePane("list")}
                          className="md:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 flex-shrink-0"
                          title="Back to chats"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowProfilePanel((v) => !v)}
                          className="flex items-center space-x-2.5 sm:space-x-3 text-left hover:bg-slate-50 rounded-xl px-1.5 py-1 transition-colors min-w-0"
                          title="View contact profile"
                        >
                        <ContactAvatar
                          profilePicUrl={selectedChat.profilePicUrl}
                          name={selectedChat.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h5 className="text-xs font-bold text-slate-900 truncate">
                              {selectedChat.name}
                            </h5>
                            {selectedChat.isSavedContact && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">
                                Saved Contact
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 truncate">
                            {selectedChat.phone} • Click for profile
                          </p>
                        </div>
                      </button>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowProfilePanel((v) => !v)}
                          className={cn(
                            "inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors",
                            showProfilePanel
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                          )}
                        >
                          <User className="w-3.5 h-3.5" />
                          <span>Profile</span>
                        </button>

                        {onSaveToLead && (
                          <button
                            type="button"
                            onClick={() => handleSaveChatToLead(selectedChat)}
                            className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-xs transition-colors"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Save to Lead</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Contact Profile Card */}
                    {showProfilePanel && (
                      <div className="bg-white border-b border-slate-200 p-4 flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 shadow-sm">
                        <div className="flex items-center space-x-4">
                          <ContactAvatar
                            profilePicUrl={selectedChat.profilePicUrl}
                            name={selectedChat.name}
                            size="lg"
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-bold text-sm text-slate-900">
                                {selectedChat.name}
                              </h4>
                              {selectedChat.isSavedContact ? (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                  Saved in Contacts
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                                  Unsaved Number
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-mono text-slate-600">
                              {selectedChat.phone}
                            </p>
                            {selectedChat.pushName &&
                              selectedChat.savedName &&
                              selectedChat.pushName !== selectedChat.savedName && (
                                <p className="text-[11px] text-slate-500">
                                  WhatsApp Profile Name:{" "}
                                  <span className="font-medium text-slate-700">
                                    {selectedChat.pushName}
                                  </span>
                                </p>
                              )}
                            <p className="text-[11px] text-slate-400">
                              {selectedChat.messageCount} message
                              {selectedChat.messageCount > 1 ? "s" : ""} in current session
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {onSaveToLead && (
                            <button
                              type="button"
                              onClick={() => handleSaveChatToLead(selectedChat)}
                              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors"
                            >
                              <UserPlus className="w-4 h-4" />
                              <span>Save to Lead Sector</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowProfilePanel(false)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                            title="Close profile"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Messages Scroll (Text + Images + Voice Messages) */}
                    <div className="flex-1 overflow-y-auto max-h-[300px] p-4 space-y-2.5">
                      {selectedChat.messages.map((m) => (
                        <div
                          key={m.id}
                          className={cn("flex", m.fromMe ? "justify-end" : "justify-start")}
                        >
                          <div
                            className={cn(
                              "max-w-[80%] rounded-2xl px-3.5 py-2 shadow-2xs text-xs space-y-1.5",
                              m.fromMe
                                ? "bg-[#d9fdd3] text-slate-900 rounded-tr-xs"
                                : "bg-white text-slate-900 rounded-tl-xs"
                            )}
                          >
                            {!m.fromMe && (
                              <span className="block text-[10px] font-bold text-[#008069]">
                                {selectedChat.savedName || m.senderName}
                              </span>
                            )}

                            {/* Image Message */}
                            {m.mediaType === "image" && m.hasMedia && (
                              <a
                                href={`/api/whatsapp/media?id=${encodeURIComponent(m.id)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={`/api/whatsapp/media?id=${encodeURIComponent(m.id)}`}
                                  alt={m.text || "WhatsApp image"}
                                  className="rounded-xl max-h-56 w-auto object-cover border border-black/10"
                                />
                              </a>
                            )}

                            {/* Voice / Audio Message */}
                            {m.mediaType === "audio" && m.hasMedia && (
                              <div className="space-y-1">
                                <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-[#008069]">
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>{m.isVoiceNote ? "Voice Message" : "Audio"}</span>
                                </div>
                                <audio
                                  controls
                                  preload="metadata"
                                  src={`/api/whatsapp/media?id=${encodeURIComponent(m.id)}`}
                                  className="h-8 max-w-[240px]"
                                />
                              </div>
                            )}

                            {/* Text or Caption */}
                            {!(m.mediaType === "audio" && m.hasMedia) &&
                              !(m.mediaType === "image" && m.hasMedia && m.text === "Photo") && (
                                <p className="whitespace-pre-wrap break-words">{m.text}</p>
                              )}

                            <span className="block text-[10px] text-slate-400 text-right">
                              {new Date(m.timestamp).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Reply Bar with Image Upload & Voice Recorder */}
                    <div className="p-3 bg-slate-100 border-t border-slate-200 space-y-1.5">
                      {sendFeedback && (
                        <p className="text-[11px] text-red-600 font-medium px-1">{sendFeedback}</p>
                      )}

                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleImageFileSelected}
                        className="hidden"
                      />

                      {isRecording ? (
                        <div className="flex items-center justify-between bg-white px-3.5 py-2 rounded-xl border border-red-200">
                          <div className="flex items-center space-x-2 text-xs font-bold text-red-600">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse" />
                            <span>Recording Voice Note ({formatTimer(recordingSeconds)})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleCancelVoice}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleStopAndSendVoice}
                              className="inline-flex items-center space-x-1 px-3 py-1 rounded-lg bg-[#128c7e] hover:bg-[#0e7368] text-white text-xs font-bold"
                            >
                              <Square className="w-3 h-3 fill-current" />
                              <span>Send Voice</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <form onSubmit={handleReplySubmit} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => imageInputRef.current?.click()}
                            disabled={isSending}
                            title="Send Image (uses text box as optional caption)"
                            className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-600 hover:text-[#128c7e] border border-slate-200 transition-colors disabled:opacity-50"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={handleStartVoiceRecord}
                            disabled={isSending}
                            title="Record Voice Message"
                            className="p-2 rounded-xl bg-white hover:bg-slate-50 text-slate-600 hover:text-red-600 border border-slate-200 transition-colors disabled:opacity-50"
                          >
                            <Mic className="w-4 h-4" />
                          </button>

                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder={`Message or caption for ${selectedChat.name}...`}
                            className="flex-1 px-3.5 py-2 bg-white rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#128c7e]"
                          />

                          <button
                            type="submit"
                            disabled={isSending || !replyText.trim()}
                            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#128c7e] hover:bg-[#0e7368] text-white text-xs font-bold transition-colors disabled:opacity-50"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send</span>
                          </button>
                        </form>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500 space-y-2">
                    <Inbox className="w-10 h-10 text-slate-400" />
                    <p className="text-xs font-semibold">Select a chat to view messages</p>
                    <p className="text-[11px] text-slate-400 max-w-xs">
                      Or click <strong>New Message</strong> above to send a WhatsApp update to any
                      customer.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </>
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

              <div className="flex flex-wrap items-center gap-2">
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

              {/* Generate Link Code for Phone (WhatsApp Pairing Code) */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-2 text-xs font-bold text-slate-800">
                    <KeyRound className="w-4 h-4 text-[#128c7e]" />
                    <span>Generate WhatsApp Link Code (for your phone)</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  WhatsApp generates a pairing code for your phone number. Type your WhatsApp number (e.g.{" "}
                  <code className="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono">
                    919876543210
                  </code>
                  ) to get your <strong>Link Code</strong> here, then enter that code inside{" "}
                  <strong>WhatsApp → Linked Devices → Link with phone number instead</strong>.
                </p>

                <form
                  onSubmit={handleRequestPairingCode}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <input
                    type="tel"
                    required
                    value={linkPhoneInput}
                    onChange={(e) => setLinkPhoneInput(e.target.value)}
                    placeholder="919876543210"
                    className="flex-1 px-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#128c7e]"
                  />
                  <button
                    type="submit"
                    disabled={isRequestingCode}
                    className="inline-flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors disabled:opacity-50"
                  >
                    {isRequestingCode ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Getting Code...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Get Link Code</span>
                      </>
                    )}
                  </button>
                </form>

                {pairCodeError && (
                  <p className="text-xs text-red-600 font-medium">{pairCodeError}</p>
                )}

                {waState.pairingCode && (
                  <div className="bg-white border-2 border-[#128c7e]/40 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                        Enter in WhatsApp ({waState.pairingPhone})
                      </span>
                      <span className="font-mono text-xl font-extrabold tracking-widest text-[#111b21] select-all">
                        {waState.pairingCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyPairCode}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#e7f8f4] hover:bg-[#d1f3eb] text-[#008069] text-xs font-bold"
                    >
                      {copiedPairCode ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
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
