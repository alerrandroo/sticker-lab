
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

  const reply = (statusCode, data) => ({
    statusCode,
    headers,
    body: JSON.stringify(data)
  });

  if (req.method === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (!["GET", "POST"].includes(req.method)) {
    return reply(405, { error: "Método não permitido." });
  }

  try {
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anonKey || !serviceKey) {
      throw new Error("Variáveis do Supabase não configuradas.");
    }

    const token = req.headers.authorization?.replace("Bearer ", "");
    if (!token) return reply(401, { error: "Faça login novamente." });

    const auth = createClient(url, anonKey);
    const { data: authData, error: authError } =
      await auth.auth.getUser(token);

    if (authError || !authData.user) {
      return reply(401, { error: "Sessão inválida." });
    }

    if (authData.user.email?.toLowerCase() !== ADMIN_EMAIL) {
      return reply(403, { error: "Acesso negado." });
    }

    const admin = createClient(url, serviceKey);

    if (req.method === "GET") {
      const { data, error } = await admin
        .from("vip_codes")
        .select("code, duration_days, max_uses, uses, created_at, revoked_at")
        .order("created_at", { ascending: false });

      if (error) throw error;

      return reply(200, {
        success: true,
        codes: data.map(c => ({ ...c, used_count: c.uses }))
      });
    }

    const body = JSON.parse(req.body || "{}");
    const quantity = Number(body.quantity ?? 1);
    const duration = Number(body.duration_days ?? body.duration);
    const maxUses = Number(body.max_uses ?? body.uses ?? 1);

    if (
      !Number.isInteger(quantity) || quantity < 1 || quantity > 50 ||
      !Number.isInteger(duration) || duration < 1 ||
      !Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100
    ) {
      return reply(400, { error: "Dados inválidos." });
    }

    const codes = Array.from({ length: quantity }, () => ({
      code: randomBytes(6).toString("hex").toUpperCase(),
      duration_days: duration,
      max_uses: maxUses,
      uses: 0,
      created_by: authData.user.id
    }));

    const { data, error } = await admin
      .from("vip_codes")
      .insert(codes)
      .select("code, duration_days, max_uses, uses, created_at, revoked_at");

    if (error) throw error;

    return reply(200, { success: true, codes: data });
  } catch (error) {
    return reply(500, { error: error.message || "Erro interno." });
  }
};
