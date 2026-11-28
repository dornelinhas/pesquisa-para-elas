const form = document.getElementById('login'), msg = document.getElementById('msg');
const area = new URLSearchParams(location.search).get('area');
if (['mentora', 'mentorada', 'admin'].includes(area)) form.usuario.value = area;
document.getElementById('ver').onchange = e => { form.senha.type = e.target.checked ? 'text' : 'password'; };
form.onsubmit = async e => {
  e.preventDefault(); msg.textContent = 'Entrando…';
  try {
    const r = await fetch('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario: form.usuario.value, senha: form.senha.value }) });
    const d = await r.json();
    if (!r.ok) { msg.textContent = d.error; return; }
    location.href = { mentora: '/mentoras/', mentorada: '/mentoradas/', admin: '/admin/' }[d.role];
  } catch { msg.textContent = 'Não foi possível entrar. Tente novamente.'; }
};
