
import { createClient } from "@supabase/supabase-js";

export default async (request) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json"
  };

  const reply = (status, data) =>
    new Response(JSON.stringify(data), { status, headers });

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (request.method !== "POST") {
    return reply(405, { error: "Método não permitido." });
  }

  try {
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;

    if (!url || !anonKey) {
      throw new Error("Configuração do Supabase incompleta.");
    }

    const token = request.headers.get("authorization")
      ?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return reply(401, {
        error: "Faça login para ativar seu VIP."
      });
    }

    const supabase = createClient(url, anonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    });

    const { data: userData, error: userError } =
      await supabase.auth.getUser(token);

    if (userError || !userData.user) {
      return reply(401, {
        error: "Sua sessão expirou. Entre novamente."
      });
    }

    const body = await request.json();
    const code = String(body.code || "").trim().toUpperCase();

    if (!code) {
      return reply(400, {
        error: "Digite seu código VIP."
      });
    }

    const { data, error } = await supabase.rpc(
      "redeem_vip_code",
      { p_code: code }
    );

    if (error) {
      return reply(400, { error: error.message });
    }

    return reply(200, {
      success: true,
      result: data
    });

  } catch (error) {
    return reply(500, {
      error: error.message || "Erro interno."
    });
  }
};
