export function validate(body){
 if(!body||typeof body!=='object'||Array.isArray(body))return 'Dados inválidos.';
 if(body.website)return 'Solicitação inválida.';
 for(const k of ['name','email','kind','message','event_id'])if(typeof body[k]!=='string')return 'Preencha os campos obrigatórios.';
 if(body.name.trim().length<2||body.name.length>120)return 'Confira seu nome.';
 if(body.email.length>254||!/^\S+@\S+\.\S+$/.test(body.email))return 'Confira seu e-mail.';
 if(body.message.trim().length<15||body.message.length>2000)return 'Escreva uma proposta entre 15 e 2.000 caracteres.';
 if(!['palestra','oficina','indicacao','apoio','sugestao'].includes(body.kind)||!body.consent)return 'Confira a contribuição e o consentimento.';
 if(!/^[a-zA-Z0-9_-]{1,100}$/.test(body.event_id))return 'Encontro inválido.';
 return null;
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Método não permitido.'})}
 if(!String(req.headers['content-type']||'').startsWith('application/json'))return res.status(415).json({error:'Formato inválido.'});
 const origin=req.headers.origin;
 if(origin){try{if(new URL(origin).host!==req.headers.host)return res.status(403).json({error:'Origem não permitida.'})}catch{return res.status(403).json({error:'Origem inválida.'})}}
 const b=req.body,err=validate(b);if(err)return res.status(400).json({error:err});
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return res.status(503).json({error:'O envio ainda não está ativo. Nada foi registrado.'});
 try{
  const data={event_id:b.event_id==='general'?null:b.event_id,name:b.name.trim(),email:b.email.trim().toLowerCase(),kind:b.kind,message:b.message.trim(),consent:true,status:'pending'};
  const r=await fetch(`${url}/rest/v1/ppe_interests`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
  if(r.status===409)return res.status(409).json({error:'Já existe uma proposta equivalente deste e-mail para este encontro ou tema. Fale com a equipe para atualizar a proposta.'});
  if(!r.ok)return res.status(503).json({error:'Não foi possível registrar. O encontro pode não estar mais recebendo propostas. Tente novamente ou fale com a equipe.'});
  return res.status(201).json({status:'registered'});
 }catch{return res.status(503).json({error:'O envio não foi confirmado. Confira com a equipe antes de tentar novamente.'})}
}
