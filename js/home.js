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

  setMsg($('#ai-estado'), 'Verificando…', 'ok');
  setMsg($('#pf-estado'), 'Verificando…', 'ok');

  if (!token) {
    setMsg($('#ai-estado'), 'No hay sesión. Iniciá desde la Landing.', 'bad');
    setMsg($('#pf-estado'), 'No hay sesión. Iniciá desde la Landing.', 'bad');
    pintarNombre(null);
    gate?.classList.remove('hidden');
    atajos?.classList.add('hidden');
    return;
  }

  await loadNombre(token);
  await loadEstado(token, gate, atajos);

  // Subida de Aporte Inicial
  $('#form-ai')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const msg  = $('[data-msg-ai]');
    const btn  = form.querySelector('button[type="submit"], .btn');

    setMsg(msg, 'Subiendo…');

    // ---- Validaciones cliente ----
    // monto >= 0
    const montoRaw = (form.monto?.value ?? '').toString().replace(',', '.');
    const monto = Number(montoRaw);
    if (!Number.isFinite(monto) || monto < 0) {
      setMsg(msg, 'Monto inválido (debe ser número ≥ 0).', 'bad');
      return;
    }

    // archivo presente y tipo permitido
    const file = form.archivo?.files?.[0];
    if (!file) {
      setMsg(msg, 'Seleccioná un archivo (PDF/JPG/PNG).', 'bad');
      return;
    }
    const okTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!okTypes.includes(file.type)) {
      setMsg(msg, 'Formato no permitido. Solo PDF/JPG/PNG.', 'bad');
      return;
    }
    // hasta 8 MB (coincide con validación del backend)
    if (file.size > 8 * 1024 * 1024) {
      setMsg(msg, 'El archivo supera 8 MB.', 'bad');
      return;
    }

    // ---- Envío multipart/form-data ----
    const fd = new FormData(form);
    fd.set('monto', String(monto));   // normalizado
    fd.append('tipo', 'aporte_inicial'); // NO enviar periodo para inicial

    btn?.setAttribute('disabled', 'disabled');
    try {
      await postFile(`${API_COOP}/comprobantes`, fd, token);
      setMsg(msg, '¡Enviado! Queda en revisión.', 'good');
      form.reset();
      await loadEstado(token, gate, atajos); // refresca panel
    } catch (err) {
      const em =
        err?.errors?.archivo?.[0] ||
        err?.errors?.monto?.[0]   ||
        err?.errors?.tipo?.[0]    ||
        err?.msg || err?.err || err?.message || 'No se pudo subir.';
      setMsg(msg, em, 'bad');
    } finally {
      btn?.removeAttribute('disabled');
    }
  });
}

/* ============================
   Datos del socio (nombre)
   ============================ */
async function loadNombre(token) {
  try {
    const me = await getJSON(`${API_USUARIOS}/me`, token);
    const u = me?.user ?? me ?? {};
    const nombre =
      u.nombre ??
      (u.primer_nombre && u.primer_apellido ? `${u.primer_nombre} ${u.primer_apellido}` : null) ??
      u.nombre_completo ?? u.name ?? u.email ?? '';
    pintarNombre(nombre);
  } catch {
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
    if (e?.status === 401) {
      setMsg($('#ai-estado'), 'Sesión inválida para la API de Cooperativa.', 'bad');
      setMsg($('#pf-estado'), 'Sesión inválida para la API de Cooperativa.', 'bad');
      gate?.classList.remove('hidden'); atajos?.classList.add('hidden');
      return;
    }
    if (e?.status === 403) {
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