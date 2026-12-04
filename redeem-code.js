const { createClient } = require("@supabase/supabase-js");
const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(status,body)=>({statusCode:status,headers,body:JSON.stringify(body)});
exports.handler=async(event)=>{
  if(event.httpMethod==="OPTIONS")return {statusCode:204,headers,body:""};
  if(event.httpMethod!=="POST")return reply(405,{error:"Método não permitido."});
  const url=process.env.SUPABASE_URL,serviceKey=process.env.SUPABASE_SERVICE_ROLE_KEY,anonKey=process.env.SUPABASE_ANON_KEY;
  if(!url||!serviceKey||!anonKey)return reply(500,{error:"Configure as variáveis do Supabase na Netlify."});
  const token=(event.headers.authorization||event.headers.Authorization||"").replace(/^Bearer\s+/i,"");
  if(!token)return reply(401,{error:"Entre na sua conta primeiro."});
  const adminClient=createClient(url,serviceKey,{auth:{persistSession:false}});
  const {data:{user},error:userError}=await adminClient.auth.getUser(token);
  if(userError||!user)return reply(401,{error:"Sessão inválida."});
  let body={};try{body=JSON.parse(event.body||"{}");}catch{return reply(400,{error:"Pedido inválido."});}
  const code=String(body.code||"").trim().toUpperCase();
  if(!/^STK-VIP-[A-F0-9]{10}$/.test(code))return reply(400,{error:"Formato de código inválido."});
  // Use a chave pública com o JWT do usuário para que auth.uid() dentro do RPC
  // identifique corretamente quem está resgatando o código.
  const userClient=createClient(url,anonKey,{auth:{persistSession:false},global:{headers:{Authorization:`Bearer ${token}`}}});
  const {data,error}=await userClient.rpc("redeem_vip_code",{p_code:code});
  if(error)return reply(400,{error:error.message.includes("CODE_")?"Código inválido, expirado ou já utilizado.":error.message});
  return reply(200,{success:true,profile:data});
};
