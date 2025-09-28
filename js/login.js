// js/login.js
import { API_USUARIOS, $, setMsg, postJSON, getJSON, mountTopbar } from './common.js';

document.addEventListener('DOMContentLoaded', init);

function looksLikeEmail(v){ return /@/.test(String(v||'')); }
function normalizeCI(v){ return String(v||'').replace(/\D/g,'').slice(0,8); }

async function init() {
  // topbar mínima (sin requerir token)
  await mountTopbar('');

  const form = $('#lf');
  const msg  = $('#lm');
  const user = $('#lg-user');

  // si ya hay token, mandamos a home
  const t = localStorage.getItem('token');
  if (t) {
    location.href = getNext() || 'index.html';
    return;
  }

  // normalizar CI on input si no es email
  user?.addEventListener('input', () => {
    const raw = user.value;
    user.value = looksLikeEmail(raw) ? raw.trim() : normalizeCI(raw);
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = (user?.value || '').trim();
    const login = looksLikeEmail(raw) ? raw : normalizeCI(raw);
    const password = ($('#lg-pass')?.value || '');

    if (!login || !password) {
      return setMsg(msg, 'Completá usuario y contraseña.', 'bad');
    }

    setMsg(msg, 'Verificando…', 'ok');

    try {
      // 1) Login (ahora permitimos estado pendiente: el Home mostrará los "gates")
      const r = await postJSON(`${API_USUARIOS}/login`, { login, password });
      const token = r?.token || r?.access_token || r?.data?.token || r?.data?.access_token;
      if (!token) throw new Error('No llegó token de autenticación.');

      // 2) Guardar token
      try { localStorage.setItem('token', token); } catch {}

      // 3) (Opcional) Leer /me para saludar/estado; no bloquea el login si falla
      try {
        const me = await getJSON(`${API_USUARIOS}/me`, token);
        const perfil = me?.user || me?.data || me || {};
        const estado = String(perfil?.estado ?? perfil?.estado_registro ?? 'pendiente').toLowerCase();
        try { localStorage.setItem('zyber_estado', estado); } catch {}
      } catch {}

      setMsg(msg, 'Login OK. Entrando…', 'good');
      location.href = getNext() || 'index.html';
    } catch (err) {
      console.error('login error', err);
      const body = err?.body || err;
      const em =
        body?.errors?.login?.[0] ||
        body?.errors?.password?.[0] ||
        body?.message || err?.message || 'Credenciales inválidas.';
      setMsg(msg, em, 'bad');
    }
  });
}

function getNext(){
  const usp = new URLSearchParams(location.search);
  const next = usp.get('next');
  if (!next) return '';
  try {
    // evitar redirecciones externas
    const url = new URL(next, location.origin);
    if (url.origin === location.origin) return url.pathname + url.search + url.hash;
  } catch {}
  return '';
}