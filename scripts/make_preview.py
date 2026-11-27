from pathlib import Path
import json,base64
root=Path(__file__).resolve().parents[1]
data=json.loads((root/'dist/data.json').read_text())
for w in data['weeks']:
 for f in w.get('files',[]):
  p=root/'dist'/f['url'];mime='application/pdf' if p.suffix=='.pdf' else 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  f['url']='data:'+mime+';base64,'+base64.b64encode(p.read_bytes()).decode()
js=(root/'dist/app.js').read_text()
js=js.replace("const safeUrl=s=>{try{", "const safeUrl=s=>{if(/^data:application\\/(pdf|vnd\\.openxmlformats-officedocument\\.wordprocessingml\\.document);base64,[A-Za-z0-9+/=]+$/.test(s))return s;try{")
js=js.replace('target="_blank" rel="noopener noreferrer">${esc(label)}', 'target="_blank" rel="noopener noreferrer" ${url.startsWith("data:")?`download="${esc(label)}.${url.startsWith("data:application/pdf")?"pdf":"docx"}"`:""}>${esc(label)}')
start=js.index('(async()=>{try{const r=await fetch(\'data.json\')')
js=js[:start]+"D=JSON.parse(document.getElementById('curriculum-data').textContent);page=location.hash.slice(1)||'inicio';render();"
html=(root/'dist/index.html').read_text().replace('<link rel="stylesheet" href="style.css">','<style>'+(root/'dist/style.css').read_text()+'</style>').replace('<script src="app.js" defer></script>','')
html=html.replace('</body>', '<script type="application/json" id="curriculum-data">'+json.dumps(data,ensure_ascii=False).replace('<','\\u003c')+'</script><script>'+js.replace('</script>','<\\/script>')+'</script></body>')
(root/'Painel_Mentoras_PREVIA.html').write_text(html)
print('Prévia independente criada, com anexos incorporados.')
