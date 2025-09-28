// js/common.js
export const API_COOP     = 'http://127.0.0.1:8002/api';
export const API_USUARIOS = 'http://127.0.0.1:8001/api';

export const $ = (sel, ctx = document) => ctx.querySelector(sel);

export function setMsg(el, text, kind = 'ok') {
  if (!el) return;
  el.textContent = text;
  el.classList.remove('ok','good','bad');
  el.classList.add(kind);
}

export function getToken() {
  const qs = new URLSearchParams(location.hash.slice(1));
  let t = qs.get('token') || localStorage.getItem('token') || '';
  if (qs.get('token')) localStorage.setItem('token', t);
  return t;
}

async function handleJsonResponse(r) {
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(data?.msg || data?.message || ('HTTP ' + r.status));
    e.status = r.status;
    e.body = data;
    throw e;
  }
  return data;
}

// ===== Authorization helper =====
function authHeaders(token) {
  const t = token || getToken();
  return t ? { 'Authorization': 'Bearer ' + t } : {};
}

// ===== HTTP helpers =====
export async function getJSON(url, token) {
  const r = await fetch(url, {
    headers: {
      'Accept': 'application/json',
      ...authHeaders(token)
    }
  });
  return handleJsonResponse(r);
}

export async function postJSON(url, payload, token) {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...authHeaders(token)
    },
    body: JSON.stringify(payload ?? {})
  });
  return handleJsonResponse(r);
}

export async function putJSON(url, payload, token) {
  const r = await fetch(url, {
    method: 'PUT',
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...authHeaders(token)
    },
    body: JSON.stringify(payload ?? {})
  });
  return handleJsonResponse(r);
}

export async function postFile(url, formData, token) {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      ...authHeaders(token) // ¡sin Content-Type! lo pone el browser
    },
    body: formData
  });
  return handleJsonResponse(r);
}

/* ========================= Nombre del socio ========================= */
async function fetchNombreSocio() {
  // intenta /me y luego /perfil; acepta nombre_completo como fallback
  try {
    const me = await getJSON(`${API_USUARIOS}/me`);
    const u  = me?.user || me || {};
    return u.nombre || u.nombre_completo || u.name || '';
  } catch {
    try {
      const r = await getJSON(`${API_USUARIOS}/perfil`);
      const u = r?.user || r?.perfil || r || {};
      return u.nombre || u.nombre_completo || u.name || '';
    } catch {
      return '';
    }
  }
}

/* ========================= Topbar con nombre + logout ========================= */
export async function mountTopbar(active = '') {
  // crea o reutiliza la barra
  let tb = $('.topbar');
  if (!tb) {
    tb = document.createElement('div');
    tb.className = 'topbar';
    tb.innerHTML = `
      <div class="wrap">
        <a href="index.html" data-nav="home">Inicio</a>
        <a href="pagos.html" data-nav="pagos">Pagos</a>
        <a href="horas.html" data-nav="horas">Horas</a>
        <a href="perfil.html" data-nav="perfil">Perfil</a>
        <a href="unidad.html" data-nav="unidad">Unidad</a>
        <span class="spacer"></span>
        <span id="top-username" class="muted"></span>
        <button id="btn-logout" type="button" title="Cerrar sesión">Salir</button>
      </div>
    `;
    document.body.prepend(tb);
  }

  // resaltar sección activa
  if (active) {
    document.querySelectorAll('.topbar a[data-nav]')
      .forEach(a => a.classList.toggle('active', a.dataset.nav === active));
  }

  // logout
  $('#btn-logout')?.addEventListener('click', () => {
    try { localStorage.removeItem('token'); } catch {}
    location.href = 'login.html';
  });

  // pintar nombre si hay token
  const t = getToken();
  const nameEl = $('#top-username');
  if (!t) {
    if (nameEl) nameEl.textContent = '';
    return;
  }

  const nombre = await fetchNombreSocio();
  if (nameEl) nameEl.textContent = nombre ? `Hola, ${nombre}` : '';

  // si existe el span del Home, también lo completamos
  const welcomeEl = $('#nombre-socio');
  if (welcomeEl && nombre) welcomeEl.textContent = nombre;
}

// (opcional) forzar pintar el nombre del Home
export async function paintWelcomeName() {
  const el = $('#nombre-socio');
  if (!el) return;
  const nombre = await fetchNombreSocio();
  el.textContent = nombre || '';
}

console.log('common.js loaded v=topbar-name-fix2', { API_COOP, API_USUARIOS });