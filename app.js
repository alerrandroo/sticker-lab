// Sticker Lab — configure these two public Supabase values before deployment.
const SUPABASE_URL = window.STICKERLAB_SUPABASE_URL || "";
const SUPABASE_ANON_KEY = window.STICKERLAB_SUPABASE_ANON_KEY || "";
const ADMIN_EMAIL = "nandoreis787@gmail.com";
const hasSupabaseConfig = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase);
const db = hasSupabaseConfig ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
let currentUser = null;
let profile = null;
let authMode = "login";
let videoUrl = null;
let audioUrl = null;

function showModal(id){ $(id).hidden = false; }
function hideModal(id){ $(id).hidden = true; }
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",()=>hideModal(b.dataset.close)));
$("open-login").addEventListener("click",()=>{showModal("auth-modal");});
$("open-redeem").addEventListener("click",()=>{showModal("redeem-modal"); if(!currentUser) $("redeem-message").textContent="Entre ou crie uma conta antes de resgatar seu código.";});
$("toggle-auth").addEventListener("click",()=>{
  authMode = authMode === "login" ? "signup" : "login";
  $("auth-title").textContent = authMode === "login" ? "Entrar no Sticker Lab" : "Criar minha conta";
  $("auth-submit").textContent = authMode === "login" ? "Entrar" : "Criar conta";
  $("toggle-auth").textContent = authMode === "login" ? "Ainda não tenho conta. Criar cadastro" : "Já tenho conta. Entrar";
});
function message(el, text, bad=false){ el.textContent=text; el.style.color=bad?"#ff9c9c":"#9ee4ce"; }

async function loadProfile(){
  if(!db || !currentUser) return;
  const {data,error}=await db.from("profiles").select("*").eq("id",currentUser.id).maybeSingle();
  if(error){ console.error(error); return; }
  profile=data;
  updatePlanUI();
}
function updatePlanUI(){
  if(!currentUser){$("plan-pill").textContent="Visitante · entre para começar";$("open-login").textContent="Entrar";return;}
  $("open-login").textContent="Minha conta";
  const vip=profile?.vip_expires_at && new Date(profile.vip_expires_at)>new Date();
  const permanent=profile?.vip_permanent;
  const max=vip||permanent?20:15;
  $("plan-pill").textContent=(vip||permanent?"VIP":"Grátis")+" · "+currentUser.email;
  $("duration").max=String(max);
  $("duration-help").textContent=`Máximo de ${max} segundos no plano ${vip||permanent?"VIP":"grátis"}`;
  if(Number($("duration").value)>max){$("duration").value=String(max);$("duration-value").textContent=String(max);}
}
if(db){
  db.auth.getSession().then(async ({data})=>{currentUser=data.session?.user||null;await loadProfile();});
  db.auth.onAuthStateChange(async (_event,session)=>{currentUser=session?.user||null;await loadProfile();});
} else {
  $("editor-message").textContent="Para ativar contas e VIP, configure o Supabase seguindo o README incluído no projeto.";
}
$("auth-form").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!db){message($("auth-message"),"Supabase ainda não configurado. Veja o README.",true);return;}
  const email=$("auth-email").value.trim(), password=$("auth-password").value;
  const result=authMode==="signup"?await db.auth.signUp({email,password}):await db.auth.signInWithPassword({email,password});
  if(result.error){message($("auth-message"),result.error.message,true);return;}
  if(authMode==="signup"&&!result.data.session){message($("auth-message"),"Cadastro criado! Confirme seu e-mail e depois entre.");return;}
  currentUser=result.data.user;await loadProfile();hideModal("auth-modal");message($("editor-message"),"Conta conectada. Você já pode preparar sua prévia.");
});
$("duration").addEventListener("input",()=>{$("duration-value").textContent=$("duration").value;});
$("video-file").addEventListener("change",e=>{
  const f=e.target.files[0];if(!f)return;
  if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=URL.createObjectURL(f);
  $("video-preview").src=videoUrl;$("video-preview").hidden=false;$("empty-preview").hidden=true;
  $("video-preview").load();message($("editor-message"),`Vídeo carregado: ${f.name}`);
});
$("audio-file").addEventListener("change",e=>{
  const f=e.target.files[0];if(!f)return;
  if(audioUrl)URL.revokeObjectURL(audioUrl);audioUrl=URL.createObjectURL(f);
  $("audio-preview").src=audioUrl;$("audio-preview").hidden=false;$("audio-label").textContent=f.name;
});
$("preview-btn").addEventListener("click",async()=>{
  if(!currentUser){showModal("auth-modal");message($("editor-message"),"Entre ou crie uma conta para continuar.",true);return;}
  if(!videoUrl){message($("editor-message"),"Escolha um vídeo primeiro.",true);return;}
  const vip=profile?.vip_permanent||(profile?.vip_expires_at&&new Date(profile.vip_expires_at)>new Date());
  const max=vip?20:15;
  if(Number($("duration").value)>max){message($("editor-message"),`Seu plano permite até ${max} segundos.`,true);return;}
  if(!vip && profile?.free_creation_used){message($("editor-message"),"Sua criação grátis já foi utilizada. Resgate um código VIP para continuar.",true);showModal("redeem-modal");return;}
  const v=$("video-preview");v.currentTime=0;
  const cap=Number($("duration").value);
  try{await v.play();setTimeout(()=>{v.pause();v.currentTime=0;},cap*1000);}catch(_){}
  message($("editor-message"),"Prévia iniciada! A exportação/importação de figurinha com áudio será habilitada após integrar e validar o conversor compatível com WhatsApp.");
});
$("clear-btn").addEventListener("click",()=>{
  $("video-file").value="";$("audio-file").value="";
  if(videoUrl)URL.revokeObjectURL(videoUrl);if(audioUrl)URL.revokeObjectURL(audioUrl);
  videoUrl=audioUrl=null;$("video-preview").removeAttribute("src");$("video-preview").hidden=true;$("empty-preview").hidden=false;
  $("audio-preview").removeAttribute("src");$("audio-preview").hidden=true;$("audio-label").textContent="Escolher áudio";
  message($("editor-message"),"Editor limpo.");
});
$("redeem-form").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!db||!currentUser){showModal("auth-modal");message($("redeem-message"),"Entre na sua conta antes de resgatar.",true);return;}
  const {data:{session}}=await db.auth.getSession();
  const response=await fetch("/.netlify/functions/redeem-code",{method:"POST",headers:{"Content-Type":"application/json","Authorization":`Bearer ${session.access_token}`},body:JSON.stringify({code:$("redeem-code").value.trim()})});
  const result=await response.json();
  if(!response.ok){message($("redeem-message"),result.error||"Não foi possível resgatar o código.",true);return;}
  await loadProfile();message($("redeem-message"),"VIP ativado com sucesso! Seu limite agora é de 20 segundos.");$("redeem-code").value="";
});

// ===== INTEGRAÇÃO DO CONVERSOR STICKER LAB =====

let convertedSticker = null;
let convertedUrl = null;

$("preview-btn").addEventListener("click", async (event) => {
  event.preventDefault();
  event.stopImmediatePropagation();

  if (!currentUser) {
    showModal("auth-modal");
    message($("editor-message"), "Entre na sua conta para continuar.", true);
    return;
  }

  const file = $("video-file").files[0];

  if (!file) {
    message($("editor-message"), "Escolha um vídeo primeiro.", true);
    return;
  }

  const vip = Boolean(
    profile?.vip_permanent ||
    (profile?.vip_expires_at &&
      new Date(profile.vip_expires_at) > new Date())
  );

  if (!vip && profile?.free_creation_used) {
    message(
      $("editor-message"),
      "Sua criação grátis já foi utilizada. Resgate um código VIP.",
      true
    );
    showModal("redeem-modal");
    return;
  }

  const duration = Number($("duration").value);
  const planMax = vip ? 20 : 15;

  if (duration > planMax) {
    message($("editor-message"), "Tempo acima do limite do seu plano.", true);
    return;
  }

  const button = $("preview-btn");
  const area = $("export-area");
  const progress = $("export-progress");

  button.disabled = true;
  area.hidden = false;
  progress.hidden = false;
  progress.value = 0;

  message($("export-message"), "Carregando conversor...");

  try {
    const converter = await import("./sticker-export.js");

    message($("export-message"), "Convertendo seu vídeo...");

    const result = await converter.createSticker({
      file,
      start: 0,
      duration,
      planMax,
      onProgress: (value) => {
        progress.value = value;
      }
    });

    convertedSticker = result.blob;

    if (convertedUrl) URL.revokeObjectURL(convertedUrl);

    convertedUrl = URL.createObjectURL(convertedSticker);

    $("export-preview").src = convertedUrl;
    $("export-preview").load();

    $("download-btn").disabled = false;
    $("whatsapp-instructions").hidden = false;

    message(
      $("export-message"),
      `Conversão concluída! ${result.duration} segundos · ${result.sizeKB} KB`
    );

    message(
      $("editor-message"),
      "Vídeo convertido! Agora você pode salvar o resultado."
    );

  } catch (error) {
    console.error(error);

    message(
      $("export-message"),
      "Erro na conversão: " + error.message,
      true
    );
  } finally {
    button.disabled = false;
    progress.hidden = true;
  }
}, true);

$("download-btn").addEventListener("click", () => {
  if (!convertedSticker) return;

  import("./sticker-export.js").then((converter) => {
    converter.downloadSticker(convertedSticker);
  }).catch((error) => {
    message($("export-message"), error.message, true);
  });
});
  
