const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");
const ADMIN_EMAIL = "nandoreis787@gmail.com";
const headers = {"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
const reply=(status,body)=>({statusCode:status,headers,body:JSON.stringify(body)});
exports.handler=async(event)=>{
  if(event.httpMethod==="OPTIONS")return {statusCode:204,headers,body:""};
  if(!["GET","POST"].includes(event.httpMethod))return reply(405,{error:"Método não permitido."});
  const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return reply(500,{error:"Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis da Netlify."});
  const token=(event.headers.authorization||event.headers.Authorization||"").replace(/^Bearer\s+/i,"");
  if(!token)return reply(401,{error:"Faça login para continuar."});
  const supabase=createClient(url,key,{auth:{persistSession:false}});
  const {data:{user},error:userError}=await supabase.auth.getUser(token);
  if(userError||!user)return reply(401,{error:"Sessão inválida ou expirada."});
  if((user.email||"").toLowerCase()!==ADMIN_EMAIL)return reply(403,{error:"Somente o administrador principal pode usar esta função."});
  if(event.httpMethod==="GET"){
    const {data,error}=await supabase.from("vip_codes").select("code,duration_days,permanent,max_uses,used_count,revoked_at,created_at").order("created_at",{ascending:false}).limit(100);
    if(error)return reply(500,{error:error.message});
    return reply(200,{codes:data||[]});
  }
  let body={};try{body=JSON.parse(event.body||"{}");}catch{return reply(400,{error:"JSON inválido."});}
  const quantity=Number(body.quantity), uses=Number(body.uses), duration=body.duration;
  if(!Number.isInteger(quantity)||quantity<1||quantity>50)return reply(400,{error:"Quantidade deve ser de 1 a 50."});
  if(!Number.isInteger(uses)||uses<1||uses>100)return reply(400,{error:"Usos por código deve ser de 1 a 100."});
  const permanent=duration==="permanent", days=Number(duration);
  if(!permanent&&![7,15,30,90,365].includes(days))return reply(400,{error:"Duração inválida."});
  const rows=[], plain=[];
  for(let i=0;i<quantity;i++){
    const code="STK-VIP-"+crypto.randomBytes(5).toString("hex").toUpperCase();
    plain.push(code);rows.push({code,duration_days:permanent?null:days,permanent,max_uses:uses,used_count:0,created_by:user.id});
  }
  const {error}=await supabase.from("vip_codes").insert(rows);
  if(error)return reply(500,{error:"Não foi possível criar os códigos: "+error.message});
  return reply(200,{codes:plain});
};
