import crypto from "crypto";
import supabase from "@/lib/supabaseDb";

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
    const { data, error } = await supabase
      .from("LinkedDevice")
      .select("*")
      .order("lastActive", { ascending: false });

    if (error) throw new Error(error.message);
    return data || [];
  },

  async getByToken(token: string) {
    const { data, error } = await supabase
      .from("LinkedDevice")
      .select("*")
      .eq("token", token)
      .single();

    if (error && error.code !== "PGRST116") throw new Error(error.message);
    return data || null;
  },

  async registerOrUpdate(token: string | null, input: RegisterDeviceInput) {
    const now = new Date().toISOString();

    if (token) {
      const existing = await this.getByToken(token);
      if (existing) {
        const { data: updated, error } = await supabase
          .from("LinkedDevice")
          .update({
            lastActive: now,
            ipAddress: input.ipAddress || existing.ipAddress,
            browser: input.browser || existing.browser,
            os: input.os || existing.os,
            deviceName: input.deviceName || existing.deviceName,
            isRemembered:
              input.isRemembered !== undefined ? input.isRemembered : existing.isRemembered,
          })
          .eq("token", token)
          .select()
          .single();

        if (error) throw new Error(error.message);
        return updated;
      }
    }

    const newToken = crypto.randomBytes(32).toString("hex");

    const { data: created, error } = await supabase
      .from("LinkedDevice")
      .insert({
        token: newToken,
        deviceName: input.deviceName || "Admin Browser",
        deviceType: input.deviceType || "DESKTOP",
        browser: input.browser || "Chrome / WebKit",
        os: input.os || "Windows / MacOS",
        ipAddress: input.ipAddress || "127.0.0.1",
        isRemembered: input.isRemembered ?? true,
        lastActive: now,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return created;
  },

  async heartbeat(token: string) {
    const { data, error } = await supabase
      .from("LinkedDevice")
      .update({ lastActive: new Date().toISOString() })
      .eq("token", token)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async revoke(idOrToken: string) {
    const { error } = await supabase
      .from("LinkedDevice")
      .delete()
      .or(`id.eq.${idOrToken},token.eq.${idOrToken}`);

    if (error) throw new Error(error.message);
    return { deleted: true };
  },

  async toggleRemember(token: string, isRemembered: boolean) {
    const { data, error } = await supabase
      .from("LinkedDevice")
      .update({ isRemembered })
      .eq("token", token)
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  },

  async createPairingSession(ttlSeconds: number = 60) {
    const now = Date.now();
    const expiresAt = new Date(now + ttlSeconds * 1000).toISOString();
    const cutoff = new Date(now - 10 * 60 * 1000).toISOString();

    await supabase
      .from("DevicePairingSession")
      .delete()
      .lt("expiresAt", cutoff);

    const code = crypto.randomBytes(16).toString("hex");

    const { data, error } = await supabase
      .from("DevicePairingSession")
      .insert({
        code,
        status: "PENDING",
        expiresAt,
      })
      .select()
      .single();

    if (error) throw new Error(error.message);

    return {
      ...data,
      expiresAt: new Date(data.expiresAt),
      linkedAt: data.linkedAt ? new Date(data.linkedAt) : null,
    };
  },

  async getPairingSession(code: string) {
    const normalized = code.trim().replace(/[^a-fA-F0-9]/g, "").toLowerCase();
    if (!normalized) return null;

    let session: any = null;

    if (normalized.length === 32) {
      const { data, error } = await supabase
        .from("DevicePairingSession")
        .select("*")
        .eq("code", normalized)
        .single();
      if (error && error.code !== "PGRST116") throw new Error(error.message);
      session = data;
    } else if (normalized.length >= 6) {
      const { data, error } = await supabase
        .from("DevicePairingSession")
        .select("*")
        .like("code", `${normalized}%`)
        .order("createdAt", { ascending: false })
        .limit(1);
      if (error) throw new Error(error.message);
      session = data?.[0] || null;
    }

    if (!session) return null;

    const expiresAtDate = new Date(session.expiresAt);
    if (session.status === "PENDING" && expiresAtDate.getTime() <= Date.now()) {
      const { data: updated, error } = await supabase
        .from("DevicePairingSession")
        .update({ status: "EXPIRED" })
        .eq("code", session.code)
        .select()
        .single();

      if (error) throw new Error(error.message);
      session = updated;
    }

    return {
      ...session,
      expiresAt: new Date(session.expiresAt),
      linkedAt: session.linkedAt ? new Date(session.linkedAt) : null,
    };
  },

  async completePairingSession(
    code: string,
    existingToken: string | null,
    input: RegisterDeviceInput
  ) {
    const session = await this.getPairingSession(code);
    if (!session) {
      return {
        error: "Invalid pairing code. Please check the code or reload a new QR.",
        status: 404 as const,
      };
    }
    if (session.status === "EXPIRED") {
      return {
        error: "This pairing code has expired. Please reload a new code on desktop.",
        status: 410 as const,
      };
    }
    if (session.status === "LINKED") {
      return {
        error: "This pairing code has already been used to link a device.",
        status: 409 as const,
      };
    }

    const device = await this.registerOrUpdate(existingToken, input);

    const { data: updatedSession, error } = await supabase
      .from("DevicePairingSession")
      .update({
        status: "LINKED",
        deviceId: device.id,
        deviceName: device.deviceName,
        linkedAt: new Date().toISOString(),
      })
      .eq("code", session.code)
      .select()
      .single();

    if (error) throw new Error(error.message);

    return {
      device,
      session: {
        ...updatedSession,
        expiresAt: new Date(updatedSession.expiresAt),
        linkedAt: updatedSession.linkedAt ? new Date(updatedSession.linkedAt) : null,
      },
    };
  },
};
