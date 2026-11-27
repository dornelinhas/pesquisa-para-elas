export default async function handler(req,res){
 if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Método não permitido.'})}
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)return res.status(503).json({error:'Conteúdo ao vivo ainda não configurado.'});
 try{
  const headers={apikey:key};
  const paths=['ppe_weeks?select=content&order=number','ppe_events?select=content&order=event_date','ppe_settings?select=content&id=eq.program','ppe_form_links?select=number,audience,release_date,url&order=number'];
  const replies=await Promise.all(paths.map(p=>fetch(`${url}/rest/v1/${p}`,{headers,signal:AbortSignal.timeout(7000)})));
  if(replies.some(r=>!r.ok))throw Error('read failed');
  const [weeks,events,settings,form_links]=await Promise.all(replies.map(r=>r.json()));
  if(weeks.length!==15)throw Error('incomplete curriculum');
  res.setHeader('Cache-Control','public, s-maxage=60, stale-while-revalidate=120');
  return res.status(200).json({...settings[0]?.content,weeks:weeks.map(x=>x.content),events:events.map(x=>x.content),form_links,accepts_interests:true});
 }catch{return res.status(503).json({error:'A atualização não pôde ser consultada. Use o conteúdo de referência.'})}
}
