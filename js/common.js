// home.js
import {
  mountTopbar, getToken, getJSON, postFile,
  $, setMsg, API_COOP, API_USUARIOS
} from './common.js';

document.addEventListener('DOMContentLoaded', init);

async function init () {
  mountTopbar('home');

  const token  = getToken();
  const gate   = $('#gate');
  const atajos = $('#atajos');

  // Mensajes por defecto (evita UI vacía)
  setMsg($('#ai-estado'), 'Verificando…', 'ok');
  setMsg($('#pf-estado'), 'Verificando…', 'ok');

  // Sin token: NO golpeamos APIs → evitamos loop
  if (!token) {
    setMsg($('#ai-estado'), 'No hay sesión. Iniciá desde la Landing.', 'bad');
    setMsg($('#pf-estado'), 'No hay sesión. Iniciá desde la Landing.', 'bad');
    pintarNombre(null);
    gate?.classList.remove('hidden');
    atajos?.classList.add('hidden');
    return;
  }

  // Traer nombre del socio
  await loadNombre(token);

  // Estado inicial (manejo fino de 401/403)
  await loadEstado(token, gate, atajos);

  // Subida de Aporte Inicial
  $('#form-ai')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = $('[data-msg-ai]');
    setMsg(m, 'Subiendo…');

    // Tomo el form y creo el FormData
    const fd = new FormData(e.target);
    // Campos obligatorios
    fd.append('tipo', 'aporte_inicial');
    // ⚠️ NO enviar "periodo" para aporte_inicial (rompe validación)

    try {
      await postFile(`${API_COOP}/comprobantes`, fd, token);
      setMsg(m, '¡Enviado! Queda en revisión.', 'good');
      await loadEstado(token, gate, atajos); // refresca paneles
      // Opcional: limpiar inputs
      // e.target.reset();
    } catch (err) {
      const em =
        err?.errors?.archivo?.[0] ||
        err?.errors?.monto?.[0]   ||
        err?.errors?.tipo?.[0]    ||
        err?.err || err?.message || 'No se pudo subir.';
      setMsg(m, em, 'bad');
    }
  });
}

/* ============================
   Datos del socio (nombre)
   ============================ */
async function loadNombre(token) {
  try {
    const me = await getJSON(`${API_USUARIOS}/me`, token);
    // Soporta distintos formatos de respuesta (/me)
    const u = me?.user ?? me ?? {};
    const nombre =
      u.nombre ??
      (u.primer_nombre && u.primer_apellido ? `${u.primer_nombre} ${u.primer_apellido}` : null) ??
      u.nombre_completo ?? u.name ?? u.email ?? '';
    pintarNombre(nombre);
  } catch {
    // Si falla /me no rompemos la pantalla
    pintarNombre(null);
  }
}

function pintarNombre(nombre) {
  const el = $('#nombre-socio');
  if (!el) return;
  el.textContent = nombre ? String(nombre) : '';
}

/* ============================
   Estado inicial (sin loops)
   ============================ */
async function loadEstado(token, gate, atajos) {
  try {
    const r  = await getJSON(`${API_COOP}/estado-inicial`, token);
    const s  = r?.estado || {};
    const ai = String(s.aporte_inicial ?? 'no_presentado').toLowerCase();
    const pf = String(s.perfil         ?? 'incompleto').toLowerCase();
    const un = String(s.unidad         ?? 'no_asignada').toLowerCase();

    setMsg($('#ai-estado'), map(ai), mapType(ai));
    setMsg($('#pf-estado'), map(pf), mapType(pf));

    const ok = (ai === 'aprobado' && pf === 'aprobado' && un === 'asignada');
    if (ok) { gate?.classList.add('hidden'); atajos?.classList.remove('hidden'); }
    else    { gate?.classList.remove('hidden'); atajos?.classList.add('hidden'); }

  } catch (e) {
    // ⚠️ Importante: NO redirijas, NO recargues → evitamos bucle
    if (e?.status === 401) {
      setMsg($('#ai-estado'), 'Sesión inválida para la API de Cooperativa.', 'bad');
      setMsg($('#pf-estado'), 'Sesión inválida para la API de Cooperativa.', 'bad');
      gate?.classList.remove('hidden'); atajos?.classList.add('hidden');
      return;
    }
    if (e?.status === 403) {
      // Logueado pero sin aprobación todavía
      setMsg($('#ai-estado'), 'Esperá aprobación del backoffice.', 'ok');
      setMsg($('#pf-estado'), 'Tu cuenta aún no está aprobada.', 'ok');
      gate?.classList.remove('hidden'); atajos?.classList.add('hidden');
      return;
    }
    setMsg($('#ai-estado'), 'Error consultando estado.', 'bad');
    setMsg($('#pf-estado'), 'Error consultando estado.', 'bad');
  }
}

/* ============================
   Helpers de UI
   ============================ */
function map(x) {
  return {
    no_presentado: 'Falta subir el comprobante.',
    pendiente:     'En revisión.',
    aprobado:      'Aprobado ✔',
    rechazado:     'Rechazado ✖',
    incompleto:    'Incompleto.',
  }[x] || x;
}
function mapType(x) {
  return x === 'aprobado' ? 'good' : (x === 'rechazado' ? 'bad' : 'ok');
}