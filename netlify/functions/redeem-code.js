
import { createClient } from "@supabase/supabase-js";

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

    if (!url || !anonKey) {
      throw new Error("Configuração do Supabase incompleta.");
    }

    const token = req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: "Faça login para ativar seu VIP." })
      };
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
      return {
        statusCode: 401,
        headers,
        body: JSON.stringify({ error: "Sua sessão expirou. Entre novamente." })
      };
    }

    const body = JSON.parse(req.body || "{}");
    const code = String(body.code || "").trim().toUpperCase();

    if (!code) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: "Digite seu código VIP." })
      };
    }

    const { data, error } = await supabase.rpc("redeem_vip_code", {
      p_code: code
    });

    if (error) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: error.message })
      };
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        result: data
      })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: error.message })
    };
  }
};
      
