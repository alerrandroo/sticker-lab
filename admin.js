
const SUPABASE_URL = window.STICKERLAB_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = window.STICKERLAB_SUPABASE_ANON_KEY || "";
const ADMIN_EMAIL = "nandoreis787@gmail.com";

const configured = !!(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase);
const db = configured
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const $ = id => document.getElementById(id);
let session = null;

function msg(id, text, bad = false) {
  $(id).textContent = text;
  $(id).style.color = bad ? "#ff9c9c" : "#9ee4ce";
}

async function adminRequest(method, body) {
  const response = await fetch("/.netlify/functions/admin-codes", {
    method,
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session.access_token}`
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Falha na solicitação.");
  return result;
}

async function showDashboard(user) {
  if (!user || user.email?.toLowerCase() !== ADMIN_EMAIL) {
    $("admin-login").classList.remove("admin-hidden");
    $("admin-dashboard").classList.add("admin-hidden");
    msg("admin-login-msg", "Esta conta não tem permissão de administrador.", true);
    return;
  }

  $("admin-login").classList.add("admin-hidden");
  $("admin-dashboard").classList.remove("admin-hidden");
  $("admin-who").textContent = `Conectado como ${user.email}`;
  await refreshCodes();
}

async function refreshCodes() {
  try {
    const data = await adminRequest("GET");
    $("codes-list").innerHTML = "";

    if (!data.codes?.length) {
      $("codes-list").textContent = "Nenhum código criado ainda.";
      return;
    }

    data.codes.forEach(c => {
      const row = document.createElement("div");
      row.className = "code-row";

      const left = document.createElement("div");
      const code = document.createElement("code");
      code.textContent = c.code;

      const meta = document.createElement("div");
      meta.textContent = `${c.permanent ? "Permanente" : c.duration_days + " dias"} · ${c.used_count}/${c.max_uses} usos`;

      left.append(code, meta);

      const status = document.createElement("span");
      status.textContent = c.revoked_at
        ? "Cancelado"
        : c.used_count >= c.max_uses
          ? "Esgotado"
          : "Disponível";

      row.append(left, status);
      $("codes-list").append(row);
    });
  } catch (error) {
    msg("create-msg", error.message, true);
  }
}

if (!configured) {
  msg("admin-login-msg", "Configure as variáveis do Supabase e publique novamente.", true);
}

$("admin-login-form").addEventListener("submit", async e => {
  e.preventDefault();

  if (!db) {
    msg("admin-login-msg", "Supabase não configurado.", true);
    return;
  }

  const { data, error } = await db.auth.signInWithPassword({
    email: $("admin-email").value.trim(),
    password: $("admin-password").value
  });

  if (error) {
    msg("admin-login-msg", error.message, true);
    return;
  }

  session = data.session;
  await showDashboard(data.user);
});

$("admin-logout").addEventListener("click", async () => {
  await db.auth.signOut();
  session = null;
  $("admin-dashboard").classList.add("admin-hidden");
  $("admin-login").classList.remove("admin-hidden");
});

$("create-codes-form").addEventListener("submit", async e => {
  e.preventDefault();

  try {
    const result = await adminRequest("POST", {
      quantity: Number($("code-quantity").value),
      duration: $("code-days").value,
      uses: Number($("code-uses").value)
    });

    $("new-codes").innerHTML = "";

    result.codes.forEach(item => {
      const codeValue = typeof item === "string" ? item : item.code;

      const p = document.createElement("p");
      const code = document.createElement("code");
      code.textContent = codeValue;

      const button = document.createElement("button");
      button.className = "btn btn-ghost";
      button.textContent = "Copiar";
      button.addEventListener("click", () => {
        navigator.clipboard.writeText(codeValue);
      });

      p.append(code, " ", button);
      $("new-codes").append(p);
    });

    msg("create-msg", `${result.codes.length} código(s) criado(s). Copie e guarde!`);
    await refreshCodes();
  } catch (error) {
    msg("create-msg", error.message, true);
  }
});

$("refresh-codes").addEventListener("click", refreshCodes);

if (db) {
  db.auth.getSession().then(async ({ data }) => {
    session = data.session;
    if (session) await showDashboard(session.user);
  });
                                       }
                                       
