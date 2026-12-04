
// Sticker Lab
const SUPABASE_URL = window.STICKERLAB_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = window.STICKERLAB_SUPABASE_ANON_KEY || "";
const ADMIN_EMAIL = "nandoreis787@gmail.com";
const MAX_SECONDS = 5;

const hasSupabaseConfig = Boolean(
  SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase
);

const db = hasSupabaseConfig
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const $ = (id) => document.getElementById(id);

let currentUser = null;
let profile = null;
let authMode = "login";
let videoUrl = null;
let audioUrl = null;
let convertedSticker = null;
let convertedUrl = null;

function showModal(id) {
  $(id).hidden = false;
}

function hideModal(id) {
  $(id).hidden = true;
}

function message(el, text, bad = false) {
  if (!el) return;
  el.textContent = text;
  el.style.color = bad ? "#ff9c9c" : "#9ee4ce";
}

function isVip() {
  return Boolean(
    profile?.vip_permanent ||
    (
      profile?.vip_expires_at &&
      new Date(profile.vip_expires_at) > new Date()
    )
  );
}

function clearExport() {
  if (convertedUrl) URL.revokeObjectURL(convertedUrl);

  convertedSticker = null;
  convertedUrl = null;

  $("export-preview").removeAttribute("src");
  $("download-btn").disabled = true;
  $("export-area").hidden = true;
  $("whatsapp-instructions").hidden = true;
  $("export-progress").hidden = true;
}

document.querySelectorAll("[data-close]").forEach((b) => {
  b.addEventListener("click", () => hideModal(b.dataset.close));
});

$("open-login").addEventListener("click", () => {
  showModal("auth-modal");
});

$("open-redeem").addEventListener("click", () => {
  showModal("redeem-modal");

  if (!currentUser) {
    message(
      $("redeem-message"),
      "Entre ou crie uma conta antes de resgatar seu código.",
      true
    );
  }
});

$("toggle-auth").addEventListener("click", () => {
  authMode = authMode === "login" ? "signup" : "login";

  $("auth-title").textContent =
    authMode === "login"
      ? "Entrar no Sticker Lab"
      : "Criar minha conta";

  $("auth-submit").textContent =
    authMode === "login" ? "Entrar" : "Criar conta";

  $("toggle-auth").textContent =
    authMode === "login"
      ? "Ainda não tenho conta. Criar cadastro"
      : "Já tenho conta. Entrar";
});

async function loadProfile() {
  if (!db || !currentUser) {
    profile = null;
    updatePlanUI();
    return;
  }

  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", currentUser.id)
    .maybeSingle();

  if (error) {
    console.error(error);
    message($("editor-message"), "Não foi possível carregar seu perfil.", true);
    return;
  }

  profile = data;
  updatePlanUI();
}

function updatePlanUI() {
  $("duration").max = String(MAX_SECONDS);

  if (!currentUser) {
    $("plan-pill").textContent = "Visitante · entre para começar";
    $("open-login").textContent = "Entrar";
    $("duration-help").textContent = "Máximo de 5 segundos";
    return;
  }

  $("open-login").textContent = "Minha conta";

  $("plan-pill").textContent =
    (isVip() ? "VIP" : "Grátis") + " · " + currentUser.email;

  $("duration-help").textContent =
    "Máximo de 5 segundos no plano " + (isVip() ? "VIP" : "grátis");

  if (Number($("duration").value) > MAX_SECONDS) {
    $("duration").value = String(MAX_SECONDS);
  }

  $("duration-value").textContent = $("duration").value;
}

if (db) {
  db.auth.getSession().then(async ({ data }) => {
    currentUser = data.session?.user || null;
    await loadProfile();
  });

  db.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    await loadProfile();
  });
} else {
  $("editor-message").textContent =
    "Para ativar contas e VIP, configure o Supabase seguindo o README incluído no projeto.";
}

// LOGIN E CADASTRO
$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!db) {
    message(
      $("auth-message"),
      "Supabase ainda não configurado. Veja o README.",
      true
    );
    return;
  }

  const email = $("auth-email").value.trim();
  const password = $("auth-password").value;

  const result =
    authMode === "signup"
      ? await db.auth.signUp({ email, password })
      : await db.auth.signInWithPassword({ email, password });

  if (result.error) {
    message($("auth-message"), result.error.message, true);
    return;
  }

  if (authMode === "signup" && !result.data.session) {
    message(
      $("auth-message"),
      "Cadastro criado! Confirme seu e-mail e depois entre."
    );
    return;
  }

  currentUser = result.data.user;

  await loadProfile();
  hideModal("auth-modal");

  message(
    $("editor-message"),
    "Conta conectada. Você já pode preparar sua prévia."
  );
});

// DURAÇÃO
$("duration").addEventListener("input", () => {
  if (Number($("duration").value) > MAX_SECONDS) {
    $("duration").value = String(MAX_SECONDS);
  }

  $("duration-value").textContent = $("duration").value;
});

// SELEÇÃO DE VÍDEO
$("video-file").addEventListener("change", (e) => {
  const f = e.target.files[0];
  if (!f) return;

  clearExport();

  if (videoUrl) URL.revokeObjectURL(videoUrl);

  videoUrl = URL.createObjectURL(f);

  $("video-preview").src = videoUrl;
  $("video-preview").hidden = false;
  $("empty-preview").hidden = true;
  $("video-preview").load();

  message($("editor-message"), `Vídeo carregado: ${f.name}`);
});

// SELEÇÃO DE ÁUDIO
$("audio-file").addEventListener("change", (e) => {
  const f = e.target.files[0];
  if (!f) return;

  clearExport();

  if (audioUrl) URL.revokeObjectURL(audioUrl);

  audioUrl = URL.createObjectURL(f);

  $("audio-preview").src = audioUrl;
  $("audio-preview").hidden = false;
  $("audio-label").textContent = f.name;

  message($("editor-message"), `Áudio selecionado: ${f.name}`);
});

// LIMPAR EDITOR
$("clear-btn").addEventListener("click", () => {
  $("video-file").value = "";
  $("audio-file").value = "";

  if (videoUrl) URL.revokeObjectURL(videoUrl);
  if (audioUrl) URL.revokeObjectURL(audioUrl);

  videoUrl = null;
  audioUrl = null;

  clearExport();

  $("video-preview").removeAttribute("src");
  $("video-preview").hidden = true;
  $("empty-preview").hidden = false;

  $("audio-preview").removeAttribute("src");
  $("audio-preview").hidden = true;
  $("audio-label").textContent = "Escolher áudio";

  message($("editor-message"), "Editor limpo.");
  message($("export-message"), "");
});

// CONVERSÃO
$("preview-btn").addEventListener("click", async (event) => {
  event.preventDefault();

  if (!currentUser) {
    showModal("auth-modal");
    message(
      $("editor-message"),
      "Entre ou crie uma conta para continuar.",
      true
    );
    return;
  }

  if (!profile) {
    message(
      $("editor-message"),
      "Aguarde o carregamento do seu perfil e tente novamente.",
      true
    );
    return;
  }

  const file = $("video-file").files[0];
  const audioFile = $("audio-file").files[0] || null;

  if (!file) {
    message($("editor-message"), "Escolha um vídeo primeiro.", true);
    return;
  }

  const vip = isVip();

  if (!vip && profile.free_creation_used) {
    message(
      $("editor-message"),
      "Sua criação grátis já foi utilizada. Resgate um código VIP.",
      true
    );
    showModal("redeem-modal");
    return;
  }

  const duration = Number($("duration").value);

  if (
    !Number.isFinite(duration) ||
    duration < 0.5 ||
    duration > MAX_SECONDS
  ) {
    message(
      $("editor-message"),
      "Escolha uma duração entre 0,5 e 5 segundos.",
      true
    );
    return;
  }

  const button = $("preview-btn");
  const area = $("export-area");
  const progress = $("export-progress");

  button.disabled = true;
  area.hidden = false;
  progress.hidden = false;
  progress.value = 0;

  $("download-btn").disabled = true;
  $("whatsapp-instructions").hidden = true;

  if (convertedUrl) URL.revokeObjectURL(convertedUrl);
  convertedUrl = null;
  convertedSticker = null;

  message($("export-message"), "Carregando conversor...");

  try {
    const converter = await import("./sticker-export.js");

    message($("export-message"), "Convertendo vídeo e áudio...");

    const result = await converter.createSticker({
      file,
      audioFile,
      start: 0,
      duration,
      planMax: MAX_SECONDS,
      onProgress: (value) => {
        progress.value = value;
      }
    });

    // Consome a criação grátis somente após a conversão bem-sucedida.
    if (!vip) {
      message(
        $("export-message"),
        "Conversão concluída. Registrando sua criação..."
      );

      const { data: consumed, error } = await db.rpc(
        "consume_free_creation"
      );

      if (error) {
        console.error(error);
        throw new Error(
          "A conversão terminou, mas não foi possível registrar sua criação. Entre em contato com o administrador."
        );
      }

      if (consumed !== true) {
        await loadProfile();

        throw new Error(
          "Sua criação grátis já foi utilizada. Resgate um código VIP."
        );
      }

      profile.free_creation_used = true;
    }

    convertedSticker = result.blob;
    convertedUrl = URL.createObjectURL(convertedSticker);

    $("export-preview").src = convertedUrl;
    $("export-preview").load();

    $("download-btn").disabled = false;
    $("whatsapp-instructions").hidden = false;

    await loadProfile();

    message(
      $("export-message"),
      `Conversão concluída! ${result.duration} segundos · ${result.sizeKB} KB`
    );

    message(
      $("editor-message"),
      vip
        ? "Vídeo convertido! Seu acesso VIP continua ativo."
        : "Vídeo convertido! Sua criação grátis foi utilizada."
    );

  } catch (error) {
    console.error(error);

    message(
      $("export-message"),
      "Erro: " + (error.message || "Falha na conversão."),
      true
    );
  } finally {
    button.disabled = false;
    progress.hidden = true;
  }
});

// BAIXAR VÍDEO CONVERTIDO
$("download-btn").addEventListener("click", async () => {
  if (!convertedSticker) return;

  try {
    const converter = await import("./sticker-export.js");
    converter.downloadSticker(convertedSticker);
  } catch (error) {
    message($("export-message"), error.message, true);
  }
});

// RESGATAR CÓDIGO VIP
$("redeem-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!db || !currentUser) {
    showModal("auth-modal");
    message(
      $("redeem-message"),
      "Entre na sua conta antes de resgatar.",
      true
    );
    return;
  }

  const { data: { session } } = await db.auth.getSession();

  if (!session) {
    message($("redeem-message"), "Sua sessão expirou. Entre novamente.", true);
    return;
  }

  const response = await fetch("/.netlify/functions/redeem-code", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${session.access_token}`
    },
    body: JSON.stringify({
      code: $("redeem-code").value.trim()
    })
  });

  const result = await response.json();

  if (!response.ok) {
    message(
      $("redeem-message"),
      result.error || "Não foi possível resgatar o código.",
      true
    );
    return;
  }

  await loadProfile();

  message(
    $("redeem-message"),
    "VIP ativado com sucesso! Seu limite agora é de 5 segundos."
  );

  $("redeem-code").value = "";
});
