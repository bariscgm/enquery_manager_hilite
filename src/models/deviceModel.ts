import prisma from "@/lib/prisma";
import crypto from "crypto";

export interface RegisterDeviceInput {
  deviceName: string;
  deviceType?: "DESKTOP" | "MOBILE" | "TABLET" | "UNKNOWN";
  browser?: string;
  os?: string;
  ipAddress?: string;
  isRemembered?: boolean;
}

export const DeviceModel = {
  async getAll() {
    return await prisma.linkedDevice.findMany({
      orderBy: { lastActive: "desc" },
    });
  },

  async getByToken(token: string) {
    return await prisma.linkedDevice.findUnique({
      where: { token },
    });
  },

  async registerOrUpdate(token: string | null, input: RegisterDeviceInput) {
    const now = new Date();

    if (token) {
      const existing = await prisma.linkedDevice.findUnique({
        where: { token },
      });

      if (existing) {
        return await prisma.linkedDevice.update({
          where: { token },
          data: {
            lastActive: now,
            ipAddress: input.ipAddress || existing.ipAddress,
            browser: input.browser || existing.browser,
            os: input.os || existing.os,
            deviceName: input.deviceName || existing.deviceName,
            isRemembered: input.isRemembered !== undefined ? input.isRemembered : existing.isRemembered,
          },
        });
      }
    }

    // Generate new unique token for device linking
    const newToken = crypto.randomBytes(32).toString("hex");

    return await prisma.linkedDevice.create({
      data: {
        token: newToken,
        deviceName: input.deviceName || "Admin Browser",
        deviceType: input.deviceType || "DESKTOP",
        browser: input.browser || "Chrome / WebKit",
        os: input.os || "Windows / MacOS",
        ipAddress: input.ipAddress || "127.0.0.1",
        isRemembered: input.isRemembered ?? true,
        lastActive: now,
      },
    });
  },

  async heartbeat(token: string) {
    return await prisma.linkedDevice.update({
      where: { token },
      data: {
        lastActive: new Date(),
      },
    });
  },

  async revoke(idOrToken: string) {
    const isObjectId = /^[a-fA-F0-9]{24}$/.test(idOrToken);
    return await prisma.linkedDevice.deleteMany({
      where: isObjectId
        ? { OR: [{ id: idOrToken }, { token: idOrToken }] }
        : { token: idOrToken },
    });
  },

  async toggleRemember(token: string, isRemembered: boolean) {
    return await prisma.linkedDevice.update({
      where: { token },
      data: { isRemembered },
    });
  },

  async createPairingSession(ttlSeconds: number = 60) {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + ttlSeconds * 1000);

    // Clean up old expired sessions
    await prisma.devicePairingSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: new Date(now.getTime() - 10 * 60 * 1000) } },
          { status: "EXPIRED", createdAt: { lt: new Date(now.getTime() - 10 * 60 * 1000) } },
        ],
      },
    });

    const code = crypto.randomBytes(16).toString("hex");

    return await prisma.devicePairingSession.create({
      data: {
        code,
        status: "PENDING",
        expiresAt,
      },
    });
  },

  async getPairingSession(code: string) {
    const normalized = code.trim().replace(/[^a-fA-F0-9]/g, "").toLowerCase();
    if (!normalized) return null;

    const session =
      normalized.length === 32
        ? await prisma.devicePairingSession.findUnique({ where: { code: normalized } })
        : normalized.length >= 6
          ? await prisma.devicePairingSession.findFirst({
              where: { code: { startsWith: normalized } },
              orderBy: { createdAt: "desc" },
            })
          : null;

    if (!session) return null;

    if (session.status === "PENDING" && session.expiresAt.getTime() <= Date.now()) {
      return await prisma.devicePairingSession.update({
        where: { code: session.code },
        data: { status: "EXPIRED" },
      });
    }

    return session;
  },

  async completePairingSession(
    code: string,
    existingToken: string | null,
    input: RegisterDeviceInput
  ) {
    const session = await this.getPairingSession(code);
    if (!session) {
      return { error: "Invalid pairing code. Please check the code or reload a new QR.", status: 404 as const };
    }
    if (session.status === "EXPIRED") {
      return { error: "This pairing code has expired. Please reload a new code on desktop.", status: 410 as const };
    }
    if (session.status === "LINKED") {
      return { error: "This pairing code has already been used to link a device.", status: 409 as const };
    }

    const device = await this.registerOrUpdate(existingToken, input);

    const updatedSession = await prisma.devicePairingSession.update({
      where: { code: session.code },
      data: {
        status: "LINKED",
        deviceId: device.id,
        deviceName: device.deviceName,
        linkedAt: new Date(),
      },
    });

    return { device, session: updatedSession };
  },
};
