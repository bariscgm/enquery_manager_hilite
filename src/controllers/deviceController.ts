import os from "os";
import { DeviceModel } from "@/models/deviceModel";

function parseDeviceFromHeaders(headers: Headers) {
  const userAgent = headers.get("user-agent") || "";
  const ip = headers.get("x-forwarded-for") || headers.get("x-real-ip") || "127.0.0.1";

  let deviceType: "DESKTOP" | "MOBILE" | "TABLET" = "DESKTOP";
  let browser = "Web Browser";
  let osName = "Desktop OS";

  if (/Mobile|Android|iPhone/i.test(userAgent)) {
    deviceType = /iPad|Tablet/i.test(userAgent) ? "TABLET" : "MOBILE";
  }

  if (/Windows/i.test(userAgent)) osName = "Windows";
  else if (/Macintosh|Mac OS X/i.test(userAgent)) osName = "macOS";
  else if (/Android/i.test(userAgent)) osName = "Android";
  else if (/iPhone|iPad/i.test(userAgent)) osName = "iOS";
  else if (/Linux/i.test(userAgent)) osName = "Linux";

  if (/Edg\//i.test(userAgent)) browser = "Microsoft Edge";
  else if (/Chrome\//i.test(userAgent)) browser = "Google Chrome";
  else if (/Safari\//i.test(userAgent) && !/Chrome\//i.test(userAgent)) browser = "Safari";
  else if (/Firefox\//i.test(userAgent)) browser = "Mozilla Firefox";

  const roleLabel =
    deviceType === "MOBILE" ? "Phone" : deviceType === "TABLET" ? "Tablet" : "Workstation";

  return {
    deviceType,
    browser,
    os: osName,
    ipAddress: ip.split(",")[0].trim(),
    defaultDeviceName: `${osName} (${browser}) - ${roleLabel}`,
  };
}

function getLocalLanIp(): string | null {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return null;
}

const PAIRING_TTL_SECONDS = 60;

export const DeviceController = {
  async list(currentToken?: string) {
    const devices = await DeviceModel.getAll();
    const formatted = devices.map((d) => ({
      ...d,
      isCurrent: currentToken ? d.token === currentToken : false,
    }));
    return { success: true, data: formatted };
  },

  async syncDevice(headers: Headers, cookiesToken?: string) {
    const parsed = parseDeviceFromHeaders(headers);

    const device = await DeviceModel.registerOrUpdate(cookiesToken || null, {
      deviceName: parsed.defaultDeviceName,
      deviceType: parsed.deviceType,
      browser: parsed.browser,
      os: parsed.os,
      ipAddress: parsed.ipAddress,
      isRemembered: true,
    });

    return { success: true, data: device };
  },

  async createPairingSession() {
    const session = await DeviceModel.createPairingSession(PAIRING_TTL_SECONDS);
    const remainingSeconds = Math.max(
      0,
      Math.ceil((session.expiresAt.getTime() - Date.now()) / 1000)
    );

    return {
      success: true,
      data: {
        code: session.code,
        status: session.status,
        deviceId: session.deviceId,
        deviceName: session.deviceName,
        expiresAt: session.expiresAt.toISOString(),
        linkedAt: session.linkedAt?.toISOString() || null,
        remainingSeconds,
        lanIp: getLocalLanIp(),
      },
    };
  },

  async getPairingStatus(code: string) {
    if (!code) {
      return { success: false, error: "Pairing code is required", status: 400 };
    }

    const session = await DeviceModel.getPairingSession(code);
    if (!session) {
      return { success: false, error: "Pairing session not found", status: 404 };
    }

    const remainingSeconds = Math.max(
      0,
      Math.ceil((session.expiresAt.getTime() - Date.now()) / 1000)
    );

    return {
      success: true,
      data: {
        code: session.code,
        status: session.status,
        deviceId: session.deviceId,
        deviceName: session.deviceName,
        expiresAt: session.expiresAt.toISOString(),
        linkedAt: session.linkedAt?.toISOString() || null,
        remainingSeconds,
      },
    };
  },

  async confirmPairing(
    code: string,
    headers: Headers,
    options?: { deviceName?: string; isRemembered?: boolean; existingToken?: string }
  ) {
    if (!code?.trim()) {
      return { success: false, error: "Pairing code is required", status: 400 };
    }

    const parsed = parseDeviceFromHeaders(headers);
    const customName = options?.deviceName?.trim();

    const result = await DeviceModel.completePairingSession(
      code.trim(),
      options?.existingToken || null,
      {
        deviceName: customName || parsed.defaultDeviceName,
        deviceType: parsed.deviceType,
        browser: parsed.browser,
        os: parsed.os,
        ipAddress: parsed.ipAddress,
        isRemembered: options?.isRemembered ?? true,
      }
    );

    if ("error" in result) {
      return { success: false, error: result.error, status: result.status };
    }

    return {
      success: true,
      data: {
        device: result.device,
        session: {
          code: result.session.code,
          status: result.session.status,
          deviceId: result.session.deviceId,
          deviceName: result.session.deviceName,
          linkedAt: result.session.linkedAt?.toISOString() || null,
        },
      },
    };
  },

  async toggleRemember(token: string, isRemembered: boolean) {
    const updated = await DeviceModel.toggleRemember(token, isRemembered);
    return { success: true, data: updated };
  },

  async revoke(idOrToken: string) {
    await DeviceModel.revoke(idOrToken);
    return { success: true, message: "Device session unlinked successfully" };
  },
};
