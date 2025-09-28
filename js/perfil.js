import { mountTopbar, getToken, getJSON, postJSON, $, setMsg, API_COOP } from './common.js';

document.addEventListener('DOMContentLoaded', init);

async function init() {
  mountTopbar('perfil');

  const token = getToken();
  const m = $('#m');

  if (!token) {
    setMsg(m, 'No hay sesión activa. Iniciá desde la Landing.', 'bad');
    $('#f')?.setAttribute('disabled', 'disabled');
    return;
  }

  await prefill(token);
  bindForm(token);
}

async function prefill(token) {
  try {
    const r = await getJSON(`${API_COOP}/perfil`, token); // GET perfil (API Cooperativa)
    const p = r?.perfil || {};
    const f = $('#f');
    if (!f) return;

    f.ocupacion.value                   = p.ocupacion ?? '';
    f.ingresos_nucleo_familiar.value    = safeNum(p.ingresos_nucleo_familiar);
    f.integrantes_familia.value         = safeNum(p.integrantes_familia, 1);
    f.contacto.value                    = p.contacto ?? '';
    f.direccion.value                   = p.direccion ?? '';
    f.acepta_declaracion_jurada.checked = !!p.acepta_declaracion_jurada;
    f.acepta_reglamento_interno.checked = !!p.acepta_reglamento_interno;

    setMsg($('#m'), 'Datos cargados.', 'ok');
  } catch (err) {
    console.warn('No se pudo prellenar el perfil:', err);
    setMsg($('#m'), 'No se pudo cargar tus datos (podés completarlos y guardar).', 'ok');
  }
}

function bindForm(token) {
  const f = $('#f');
  const m = $('#m');
  if (!f) return;

  // Normalizaciones mínimas
  f.ingresos_nucleo_familiar.addEventListener('input', () => {
    const v = Math.max(0, toInt(f.ingresos_nucleo_familiar.value));
    f.ingresos_nucleo_familiar.value = String(v);
  });
  f.integrantes_familia.addEventListener('input', () => {
    const v = Math.max(1, toInt(f.integrantes_familia.value));
    f.integrantes_familia.value = String(v);
  });

  f.addEventListener('submit', async (e) => {
    e.preventDefault();

    const payload = {
      ocupacion: (f.ocupacion.value || '').trim(),
      ingresos_nucleo_familiar: toInt(f.ingresos_nucleo_familiar.value),
      integrantes_familia: toInt(f.integrantes_familia.value, 1),
      contacto: (f.contacto.value || '').trim(),
      direccion: (f.direccion.value || '').trim(),
      acepta_declaracion_jurada: !!f.acepta_declaracion_jurada.checked,
      acepta_reglamento_interno: !!f.acepta_reglamento_interno.checked,
    };

    // Validaciones rápidas de UX (el backend valida otra vez)
    if (!payload.ocupacion) return setMsg(m, 'Indicá tu ocupación.', 'bad');
    if (payload.ingresos_nucleo_familiar < 0) return setMsg(m, 'Ingresos inválidos.', 'bad');
    if (payload.integrantes_familia < 1) return setMsg(m, 'Cantidad de integrantes inválida.', 'bad');
    if (!payload.contacto) return setMsg(m, 'Indicá un teléfono de contacto.', 'bad');
    if (!payload.direccion) return setMsg(m, 'Indicá tu dirección.', 'bad');
    if (!payload.acepta_declaracion_jurada || !payload.acepta_reglamento_interno) {
      return setMsg(m, 'Debés aceptar la Declaración Jurada y el Reglamento interno.', 'bad');
    }

    setMsg(m, 'Guardando…', 'ok');
    const btn = f.querySelector('button[type="submit"]');
    btn?.setAttribute('disabled', 'disabled');

    try {
      await postJSON(`${API_COOP}/perfil`, payload, token); // POST perfil (API Cooperativa)

      setMsg(m, '¡Enviado! Queda en revisión.', 'good');

      // Redirigir después de 1 segundo al inicio de socios
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 1000);

    } catch (err) {
      const body = err?.body || err;
      const em =
        body?.errors?.ocupacion?.[0] ||
        body?.errors?.ingresos_nucleo_familiar?.[0] ||
        body?.errors?.integrantes_familia?.[0] ||
        body?.errors?.contacto?.[0] ||
        body?.errors?.direccion?.[0] ||
        body?.errors?.acepta_declaracion_jurada?.[0] ||
        body?.errors?.acepta_reglamento_interno?.[0] ||
        body?.message ||
        err?.message ||
        'No se pudo guardar.';
      setMsg(m, em, 'bad');
    } finally {
      btn?.removeAttribute('disabled');
    }
  });
}

/* utils */
function toInt(v, min = 0) {
  const n = Number(String(v || '').replace(',', '.'));
  if (!Number.isFinite(n)) return min;
  return Math.trunc(n);
}
function safeNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : String(fallback);
}