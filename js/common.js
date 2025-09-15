// Base URLs (ajusta si cambian puertos)
const API_USUARIOS = "http://127.0.0.1:8001/api";
const API_COOP     = "http://127.0.0.1:8002/api";

// Token: hash > localStorage
export function getToken() {
  const hashTok = new URLSearchParams(location.hash.replace(/^#/, '')).get('token');
  if (hashTok) {
    try { localStorage.setItem('token', hashTok); } catch {}
    history.replaceState(null, '', location.pathname + location.search);
    return hashTok;
  }
  try { return localStorage.getItem('token'); } catch { return null; }
}

export function authHeaders(t){ return t ? { Authorization: "Bearer " + t } : {}; }

export async function getJSON(url, token){
  const res = await fetch(url, { headers: {Accept:"application/json", ...authHeaders(token)} });
  const data = await res.json().catch(()=> ({}));
  if(!res.ok) throw data;
  return data;
}
export async function postJSON(url, body, token){
  const res = await fetch(url, {
    method:"POST",
    headers:{Accept:"application/json","Content-Type":"application/json", ...authHeaders(token)},
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(()=> ({}));
  if(!res.ok) throw data; return data;
}
export async function putJSON(url, body, token){
  const res = await fetch(url, {
    method:"PUT",
    headers:{Accept:"application/json","Content-Type":"application/json", ...authHeaders(token)},
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(()=> ({}));
  if(!res.ok) throw data; return data;
}
export async function postFile(url, formData, token){
  const res = await fetch(url, { method:"POST", headers:{...authHeaders(token)}, body: formData });
  const data = await res.json().catch(()=> ({}));
  if(!res.ok) throw data; return data;
}

// UI helpers
export const $  = (s, r=document)=> r.querySelector(s);
export const $$ = (s, r=document)=> Array.from(r.querySelectorAll(s));
export function setMsg(el, text, type){ if(!el) return; el.className="msg "+(type||""); el.textContent=text||""; }
export function fmt(n){ try{ return Number(n).toLocaleString('es-UY'); }catch{ return n; } }

// Topbar reusable
export function mountTopbar(activeId){
  const token = getToken();
  const target = document.createElement('div');
  target.className = "topbar";
  target.innerHTML = `
    <div class="wrap">
      <a href="index.html" id="nav-home">Inicio</a>
      <a href="perfil.html" id="nav-perfil">Mis datos</a>
      <a href="pagos.html" id="nav-pagos">Pagos</a>
      <a href="horas.html" id="nav-horas">Horas</a>
      <a href="unidad.html" id="nav-unidad">Unidad</a>
      <a href="estado.html" id="nav-estado">Estado de cuenta</a>
      <div class="spacer"></div>
      <button id="logout">Salir</button>
    </div>`;
  document.body.prepend(target);

  // marcar activo
  const act = document.getElementById('nav-'+activeId);
  if (act) act.classList.add('active');

  // logout
  document.getElementById('logout')?.addEventListener('click', () => {
    try{ localStorage.removeItem('token'); }catch{}
    location.href = "index.html";
  });

  if(!token){
    const b = document.createElement('div');
    b.className = "banner";
    b.innerHTML = `<div class="container">No hay sesión. Iniciá desde la Landing.</div>`;
    document.body.prepend(b);
  }
}
export { API_USUARIOS, API_COOP };