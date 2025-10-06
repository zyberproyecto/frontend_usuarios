// =======================================================
// common.js — Helpers y configuración base del Frontend
// =======================================================
// Incluye helpers para fetch, manejo de token y topbar.
// =======================================================

// === ENDPOINTS ===
export const API_COOP     = 'http://127.0.0.1:8002/api';
export const API_USUARIOS = 'http://127.0.0.1:8001/api';

// === DOM helper ===
export const $ = (sel, ctx = document) => ctx.querySelector(sel);

// === Mensajes (estilos ok/good/bad) ===
export function setMsg(el, text, kind = 'ok') {
  if (!el) return;
  el.textContent = text;
  el.classList.remove('ok', 'good', 'bad');
  el.classList.add(kind);
}

// === Token (LocalStorage o URL hash) ===
export function getToken() {
  try {
    const qs = new URLSearchParams(location.hash.slice(1));
    let t = qs.get('token') || localStorage.getItem('token') || '';
    if (qs.get('token')) localStorage.setItem('token', t);
    t = (t || '').trim();
    // Limpieza automática
    if (!t || t.toLowerCase() === 'null' || t.toLowerCase() === 'undefined') {
      localStorage.removeItem('token');
      return '';
    }
    return t;
  } catch {
    return '';
  }
}

// === Helper general de respuesta JSON ===
async function handleJsonResponse(r) {
  let data = {};
  try { data = await r.json(); } catch {}
  if (!r.ok) {
    const e = new Error(data?.msg || data?.message || `HTTP ${r.status}`);
    e.status = r.status;
    e.body = data;
    throw e;
  }
  return data;
}

// === Headers con Authorization si hay token ===
function authHeaders(token) {
  const t = token || getToken();
  return t ? { 'Authorization': `Bearer ${t}` } : {};
}

// === FETCH HELPERS ===
export async function getJSON(url, token) {
  const r = await fetch(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      ...authHeaders(token)
    },
    credentials: 'omit'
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
    body: JSON.stringify(payload ?? {}),
    credentials: 'omit'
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
    body: JSON.stringify(payload ?? {}),
    credentials: 'omit'
  });
  return handleJsonResponse(r);
}

export async function postFile(url, formData, token) {
  const r = await fetch(url, {
    method: 'POST',
    headers: {
      ...authHeaders(token) // ⚠️ sin Content-Type
    },
    body: formData,
    credentials: 'omit'
  });
  return handleJsonResponse(r);
}

// =======================================================
// NOMBRE DEL SOCIO (usa /me o /perfil)
// =======================================================
async function fetchNombreSocio() {
  try {
    const me = await getJSON(`${API_USUARIOS}/me`);
    const u = me?.user || me || {};
    return u.nombre || u.nombre_completo || u.name || '';
  } catch (e) {
    console.warn('No se pudo leer /me:', e);
    try {
      const r = await getJSON(`${API_USUARIOS}/perfil`);
      const u = r?.user || r?.perfil || r || {};
      return u.nombre || u.nombre_completo || u.name || '';
    } catch {
      return '';
    }
  }
}

// =======================================================
// TOPBAR — menú superior + logout + saludo
// =======================================================
export async function mountTopbar(active = '') {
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

  // Resalta sección activa
  if (active) {
    document.querySelectorAll('.topbar a[data-nav]')
      .forEach(a => a.classList.toggle('active', a.dataset.nav === active));
  }

  // Botón salir
  $('#btn-logout')?.addEventListener('click', () => {
    try { localStorage.removeItem('token'); } catch {}
    location.href = 'login.html';
  });

  // Pintar nombre
  const t = getToken();
  const nameEl = $('#top-username');
  if (!t) {
    if (nameEl) nameEl.textContent = '';
    return;
  }

  const nombre = await fetchNombreSocio();
  if (nameEl) nameEl.textContent = nombre ? `Hola, ${nombre}` : '';

  // También llenar el <span id="nombre-socio"> del Home
  const welcomeEl = $('#nombre-socio');
  if (welcomeEl && nombre) welcomeEl.textContent = nombre;
}

// Forzar repintar nombre (opcional)
export async function paintWelcomeName() {
  const el = $('#nombre-socio');
  if (!el) return;
  const nombre = await fetchNombreSocio();
  el.textContent = nombre || '';
}

// Log inicial
console.log('✅ common.js cargado correctamente', {
  API_COOP,
  API_USUARIOS
});
