
const SUPABASE_URL = window.STICKERLAB_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = window.STICKERLAB_SUPABASE_ANON_KEY || "";
const ADMIN_EMAIL = "nandoreis787@gmail.com";

const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);

let session = null;

function message(id, text, error = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.style.color = error ? "#ff9c9c" : "#9ee4ce";
}

async function request(method, body) {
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

async function refreshCodes() {
  try {
    const result = await request("GET");
    const list = $("codes-list");
    list.replaceChildren();

    if (!result.codes?.length) {
      list.textContent = "Nenhum código criado ainda.";
      return;
    }

    result.codes.forEach(item => {
      const row = document.createElement("p");
      row.textContent =
        `${item.code} — ${item.uses}/${item.max_uses} usos — ` +
        `${item.duration_days} dias — ` +
        (item.revoked_at ? "Cancelado" : "Disponível");
      list.appendChild(row);
    });
  } catch (error) {
    message("create-msg", error.message, true);
  }
}

async function showDashboard(user) {
  if (user.email?.toLowerCase() !== ADMIN_EMAIL) {
    message("admin-login-msg", "Acesso não autorizado.", true);
    return;
  }

  $("admin-login").classList.add("admin-hidden");
  $("admin-dashboard").classList.remove("admin-hidden");
  $("admin-who").textContent = `Conectado como ${user.email}`;

  await refreshCodes();
}

$("admin-login-form").addEventListener("submit", async event => {
  event.preventDefault();

  if (!db) {
    message("admin-login-msg", "Supabase não configurado.", true);
    return;
  }

  const { data, error } = await db.auth.signInWithPassword({
    email: $("admin-email").value.trim(),
    password: $("admin-password").value
  });

  if (error) {
    message("admin-login-msg", error.message, true);
    return;
  }

  session = data.session;
  await showDashboard(data.user);
});

$("create-codes-form").addEventListener("submit", async event => {
  event.preventDefault();

  try {
    const result = await request("POST", {
      quantity: Number($("code-quantity").value),
      duration_days: Number($("code-days").value),
      max_uses: Number($("code-uses").value)
    });

    $("new-codes").replaceChildren();

    result.codes.forEach(item => {
      const p = document.createElement("p");
      p.textContent = item.code;

      const button = document.createElement("button");
      button.textContent = "Copiar";
      button.type = "button";
      button.addEventListener("click", () =>
        navigator.clipboard.writeText(item.code)
      );

      p.append(" ", button);
      $("new-codes").appendChild(p);
    });

    message("create-msg", "Códigos criados com sucesso!");
    await refreshCodes();
  } catch (error) {
    message("create-msg", error.message, true);
  }
});

$("refresh-codes").addEventListener("click", refreshCodes);

$("admin-logout").addEventListener("click", async () => {
  if (db) await db.auth.signOut();
  session = null;
  location.reload();
});

if (db) {
  db.auth.getSession().then(async ({ data }) => {
    session = data.session;
    if (session) await showDashboard(session.user);
  });
}
