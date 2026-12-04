import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const ADMIN_EMAIL = "nandoreis787@gmail.com";

export default async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Content-Type": "application/json"
  };

  const response = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  if (req.method === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return response(405, { error: "Método não permitido." });
  }

  try {
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anonKey || !serviceKey) {
      throw new Error("Configure SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY no Netlify.");
    }

    const token = req.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      return response(401, { error: "Faça login novamente." });
    }

    const authClient = createClient(url, anonKey);
    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return response(401, { error: "Sessão inválida. Entre novamente." });
    }

    if (authData.user.email?.toLowerCase() !== ADMIN_EMAIL) {
      return response(403, { error: "Acesso negado." });
    }

    const adminClient = createClient(url, serviceKey);

    if (req.method === "GET") {
      const { data, error } = await adminClient
        .from("vip_codes")
        .select("code, duration_days, max_uses, uses, created_at, revoked_at")
        .order("created_at", { ascending: false });

      if (error) throw error;

      return response(200, {
        success: true,
        codes: (data || []).map((item) => ({
          ...item,
          used_count: item.uses
        }))
      });
    }

    const body = JSON.parse(req.body || "{}");
    const quantity = Number(body.quantity ?? 1);
    const durationValue = body.duration_days ?? body.duration;
    const durationDays =
      durationValue === "permanent" ? 36500 : Number(durationValue);
    const maxUses = Number(body.max_uses ?? body.uses ?? 1);

    if (
      !Number.isInteger(quantity) || quantity < 1 || quantity > 50 ||
      !Number.isInteger(durationDays) || durationDays < 1 ||
      !Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100
    ) {
      return response(400, { error: "Confira quantidade, duração e usos por código." });
    }

    const newCodes = Array.from({ length: quantity }, () => ({
      code: randomBytes(6).toString("hex").toUpperCase(),
      duration_days: durationDays,
      max_uses: maxUses,
      uses: 0,
      created_by: authData.user.id
    }));

    const { data, error } = await adminClient
      .from("vip_codes")
      .insert(newCodes)
      .select("code, duration_days, max_uses, uses, created_at, revoked_at");

    if (error) throw error;

    return response(200, {
      success: true,
      codes: (data || []).map((item) => ({
        ...item,
        used_count: item.uses
      }))
    });
  } catch (error) {
    return response(500, { error: error.message || "Erro interno." });
  }
};
