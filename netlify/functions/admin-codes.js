
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const ADMIN_EMAIL = "nandoreis787@gmail.com";

export default async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  if (req.method === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (req.method !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: "Método não permitido." })
    };
  }

  try {
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anonKey || !serviceKey) {
      throw new Error("Configuração do Supabase incompleta.");
    }

    const token = req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: "Faça login primeiro." })
      };
    }

    const authClient = createClient(url, anonKey);
    const { data: authData, error: authError } =
      await authClient.auth.getUser(token);

    if (authError || !authData.user) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: "Sessão inválida." })
      };
    }

    if (authData.user.email !== ADMIN_EMAIL) {
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ error: "Acesso negado." })
      };
    }

    const body = JSON.parse(req.body || "{}");
    const quantity = Number(body.quantity ?? 1);
    const durationDays = Number(body.duration_days);
    const maxUses = Number(body.max_uses ?? 1);

    if (
      !Number.isInteger(quantity) || quantity < 1 || quantity > 100 ||
      !Number.isInteger(durationDays) || durationDays < 1 ||
      !Number.isInteger(maxUses) || maxUses < 1
    ) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Dados inválidos." })
      };
    }

    const adminClient = createClient(url, serviceKey);

    const codes = Array.from({ length: quantity }, () => ({
      code: randomBytes(6).toString("hex").toUpperCase(),
      duration_days: durationDays,
      max_uses: maxUses,
      uses: 0,
      created_by: authData.user.id
    }));

    const { data, error } = await adminClient
      .from("vip_codes")
      .insert(codes)
      .select("code, duration_days, max_uses, uses");

    if (error) throw error;

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true, codes: data })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message })
    };
  }
};
                      
