const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let profiles=[];
async function api(path,method='GET',body){
  const r=await fetch(path,{method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
  const raw=await r.text();let data={};try{data=raw?JSON.parse(raw):{}}catch{}
  if(!r.ok){console.error('[Lote único de mentoras]',{path,method,status:r.status,detail:raw});throw new Error(data.error||raw||('Erro HTTP '+r.status))}
  return data;
}
function renderPreview(){
  const parsed=JSON.parse($('#payload').value);
  if(!Array.isArray(parsed)||parsed.length!==14)throw new Error('A prévia precisa conter exatamente 14 mentoras.');
  profiles=parsed;
  const rows=profiles.map((p,i)=>'<tr><td>'+(i+1)+'</td><td>'+esc(p.full_name)+' → <strong>'+esc(p.name)+'</strong></td><td>'+esc(p.email)+'</td><td>'+esc(p.area||'Área pendente')+(p.areas?.length?'<br><small>'+p.areas.map(esc).join('; ')+'</small>':'')+'</td><td>'+(p.editions||[]).join(', ')+'</td><td class="pending">Foto do Drive pendente de envio</td><td>'+(p.existing_id?'Atualizar; manter público':'Criar como rascunho')+'</td></tr>').join('');
  $('#preview-table').innerHTML='<div class="csv-preview-table-wrap"><table><thead><tr><th>Ordem</th><th>Nome completo → site</th><th>E-mail principal</th><th>Área e adicionais</th><th>Edição</th><th>Foto</th><th>Ação</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
  $('#import').disabled=false;$('#report').textContent='Prévia pronta: '+profiles.length+' linhas. Nenhum perfil foi gravado ainda.';
}
async function runBatch(){
  $('#import').disabled=true;$('#preview').disabled=true;
  const report={created:0,updated:0,errors:[],photosUploaded:[],photosPending:[],secondaryEmails:[]};
  let all;
  try{all=await api('/api/admin?tabela=pessoas')}catch(e){$('#report').textContent='Falha ao ler os perfis existentes: '+e.message;$('#import').disabled=false;$('#preview').disabled=false;return}
  const mentors=all.filter(p=>p.audience==='mentora');
  const emailMatches=(email)=>mentors.filter(p=>String(p.contact_email||'').toLowerCase().split(/[\\s,;]+/).includes(String(email).toLowerCase()));
  for(let i=0;i<profiles.length;i++){
    const p=profiles[i], label='Linha '+p.source_row+' ('+p.name+')';
    try{
      const matches=emailMatches(p.email);
      if(matches.length>1)throw new Error('Mais de um perfil existente usa este e-mail.');
      let old=matches[0]||null;
      if(p.existing_id&&(!old||old.id!==p.existing_id))throw new Error('O perfil existente da Pró Dai não foi localizado pelo e-mail; atualização interrompida por segurança.');
      if(old&&String(old.name).normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()==='pro dai'&&p.name!=='Pró Dai')throw new Error('O e-mail corresponde ao perfil protegido da Pró Dai, mas o nome recebido não corresponde.');
      const id=old?.id||crypto.randomUUID();
      let photoUrl=old?.photo_url||null;
      if(p.photo_drive_url){
        try{
          const uploaded=await api('/api/admin?acao=foto-drive','POST',{drive_url:p.photo_drive_url,profile_id:id});
          photoUrl=uploaded.url;report.photosUploaded.push(p.name);
        }catch(error){report.photosPending.push(p.name+': '+error.message)}
      }
      const isProDai=p.name==='Pró Dai'&&!!old;
      const row={
        id,audience:'mentora',full_name:p.full_name,name:p.name,role:'Mentora',
        area:p.area||null,areas:p.areas||[],bio:p.bio||null,photo_url:photoUrl,
        photo_alt:'Foto de '+p.name,public_authorized:isProDai?old.public_authorized===true:false,
        visible:isProDai?old.visible===true:false,sort_order:i+1,editions:['2026'],include_future_editions:false,
        linkedin_description:null,linkedin_url:null,contact_email:p.email,contact_social:null,contact_social_url:null,
        research_project:p.research_project||null,research_project_url:null,experience:null,message:null,
        external_url:p.external_url||null,external_label:p.external_label||null
      };
      await api('/api/admin?tabela=pessoas','PUT',{row});
      if(old)report.updated++;else report.created++;
      if((p.additional_emails||[]).length)report.secondaryEmails.push(p.name+': '+p.additional_emails.join(', '));
    }catch(error){report.errors.push(label+': '+error.message)}
  }
  const blanks={
    'Todos': 'LinkedIn, rede social, link do projeto, experiência como mentora, mensagem, outro link e autorização (exceto Pró Dai já autorizada).',
    'Lattes em branco': profiles.filter(p=>!p.external_url).map(p=>p.name),
    'Projeto em branco': profiles.filter(p=>!p.research_project).map(p=>p.name)
  };
  $('#report').textContent='Concluído. Criados: '+report.created+' · Atualizados: '+report.updated+' · Falharam: '+report.errors.length+'\n\nErros:\n'+(report.errors.join('\n')||'Nenhum')+'\n\nFotos enviadas ('+report.photosUploaded.length+'):\n'+(report.photosUploaded.join(', ')||'Nenhuma')+'\n\nFotos pendentes ('+report.photosPending.length+'):\n'+(report.photosPending.join('\n')||'Nenhuma')+'\n\nE-mails adicionais:\n'+(report.secondaryEmails.join('\n')||'Nenhum')+'\n\nCampos em branco:\n'+Object.entries(blanks).map(([k,v])=>k+': '+(Array.isArray(v)?v.join(', '):v)).join('\n'));
  console.log('[Lote único de mentoras] Relatório completo',report,blanks);
}
$('#preview').addEventListener('click',()=>{try{renderPreview()}catch(e){$('#report').textContent='Prévia interrompida: '+e.message;console.error('[Lote único de mentoras] Prévia inválida',e)}});
$('#import').addEventListener('click',runBatch);
