// js/horas.js
import { mountTopbar, getToken, getJSON, postJSON, $, setMsg, API_COOP } from './common.js';

document.addEventListener('DOMContentLoaded', init);

async function init () {
  // Topbar
  await mountTopbar('horas');

  const token = getToken();
  const form  = $('#fh');
  const msg   = $('#mh');
  const tabla = $('#tabla');

  if (!token) {
    setMsg(msg, 'No hay sesión activa. Iniciá desde el login.', 'bad');
    disableForm(form, true);
    return;
  }

  bindForm(token);
  await cargarSemanas(token, tabla, msg, form);
}

function bindForm(token) {
  const form = $('#fh');
  const msg  = $('#mh');
  if (!form) return;

  // Normaliza y limita horas al rango 0–21
  form.horas_reportadas?.addEventListener('input', () => {
    let v = parseInt(form.horas_reportadas.value || '0', 10);
    if (!Number.isFinite(v) || v < 0) v = 0;
    if (v > 21) v = 21;
    form.horas_reportadas.value = String(v);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const semana_inicio  = (form.semana_inicio?.value || '').trim(); // YYYY-MM-DD
    const horas          = parseInt(form.horas_reportadas?.value || '0', 10);
    const motivo         = (form.motivo?.value || '').trim();

    // Validaciones
    if (!semana_inicio) return setMsg(msg, 'Indicá la semana (fecha de lunes).', 'bad');
    if (!Number.isFinite(horas) || horas < 0 || horas > 21) {
      return setMsg(msg, 'Las horas deben estar entre 0 y 21.', 'bad');
    }
    // Verificar que sea lunes (0 dom, 1 lun, …)
    const d = new Date(semana_inicio + 'T00:00:00');
    if (d.getDay() !== 1) return setMsg(msg, 'La fecha debe ser un lunes (inicio de semana).', 'bad');

    if (horas < 21 && motivo.length < 3) {
      return setMsg(msg, 'Si cargás menos de 21 horas, explicá el motivo.', 'bad');
    }

    setMsg(msg, 'Enviando…', 'ok');
    disableForm(form, true);

    try {
      await postJSON(`${API_COOP}/horas`, {
        semana_inicio,
        horas_reportadas: horas,
        motivo: horas < 21 ? motivo : null
      }, token);

      setMsg(msg, '¡Registrado! Queda en revisión.', 'good');
      form.reset();
      await cargarSemanas(token, $('#tabla'), msg, form);

    } catch (err) {
      handleHorasError(err, form, msg);
    } finally {
      // Si fue bloqueante (422/403/401) el propio handler no re-habilita
      const st = errStatus(err);
      if (st !== 422 && st !== 403 && st !== 401) disableForm(form, false);
    }
  });
}

/* ========================= Carga de semanas ========================= */
async function cargarSemanas(token, contenedor, msg, form) {
  contenedor.innerHTML = '<p class="msg ok">Cargando…</p>';

  try {
    const r = await getJSON(`${API_COOP}/horas/mias`, token);
    const arr = Array.isArray(r?.items) ? r.items : (Array.isArray(r) ? r : []);

    if (!arr.length) {
      contenedor.innerHTML = "<p class='msg ok'>Todavía no registraste horas.</p>";
      setMsg(msg, '', 'ok');
      return;
    }

    // Orden por semana descendente
    arr.sort((a,b)=> String(b.semana_inicio).localeCompare(String(a.semana_inicio)));

    const rows = arr.map(h=>{
      const estado = String(h.estado || 'pendiente').toLowerCase();
      const cls = estado === 'aprobado' ? 'good' : (estado === 'rechazado' ? 'bad' : 'ok');
      const fin = h.semana_fin ? ` → ${escapeHtml(h.semana_fin)}` : '';
      const mot = h.motivo ? ` — <em>${escapeHtml(h.motivo)}</em>` : '';
      const nota= h.nota_admin ? ` — <small>${escapeHtml(h.nota_admin)}</small>` : '';
      return `
        <tr>
          <td>${escapeHtml(h.semana_inicio)}${fin}</td>
          <td style="text-align:center;">${Number(h.horas_reportadas ?? 0)}</td>
          <td><span class="tag ${cls}">${capitalize(estado)}</span></td>
          <td>${mot || ''}</td>
          <td>${nota || ''}</td>
        </tr>`;
    }).join('');

    contenedor.innerHTML = `
      <table class="tabla">
        <thead>
          <tr>
            <th>Semana</th>
            <th style="text-align:center;">Horas</th>
            <th>Estado</th>
            <th>Motivo</th>
            <th>Nota admin</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    setMsg(msg, '', 'ok');

  } catch (err) {
    const st = errStatus(err);

    if (st === 403) {
      contenedor.innerHTML = '<p class="msg ok">Disponible cuando tu cuenta esté aprobada.</p>';
      setMsg(msg, 'Tu cuenta aún no está aprobada para ver/registrar horas.', 'ok');
      disableForm(form, true);
      return;
    }
    if (st === 422) {
      contenedor.innerHTML = '<p class="msg ok">Necesitás una unidad activa para ver/registrar horas.</p>';
      setMsg(msg, 'No tenés una unidad activa.', 'ok');
      disableForm(form, true);
      return;
    }
    if (st === 401) {
      try { localStorage.removeItem('token'); } catch {}
      location.href = 'login.html?next=horas.html';
      return;
    }

    contenedor.innerHTML = "<p class='msg bad'>No se pudo cargar la lista.</p>";
    setMsg(msg, err?.message || 'Error al cargar.', 'bad');
  }
}

/* ========================= Helpers ========================= */

function handleHorasError(err, form, msg) {
  const st   = errStatus(err);
  const body = err?.body || {};
  const em =
    body?.msg ||
    body?.message ||
    (st === 422 ? 'No tenés una unidad activa. No podés registrar horas todavía.' :
    st === 403 ? 'Tu cuenta aún no está aprobada para registrar horas.' :
    st === 401 ? 'Sesión vencida. Iniciá sesión de nuevo.' :
    'No se pudo registrar');

  setMsg(msg, em, (st === 401 || st === 403 || st === 422) ? 'ok' : 'bad');

  if (st === 422 || st === 403) {
    disableForm(form, true); // bloqueo UX hasta que cambie el estado
  }
  if (st === 401) {
    try { localStorage.removeItem('token'); } catch {}
    location.href = 'login.html?next=horas.html';
  }
}

function disableForm(form, on) {
  form?.querySelectorAll('input, textarea, button')?.forEach(el => {
    el.toggleAttribute('disabled', !!on);
  });
}

function errStatus(err) {
  return (err && typeof err.status === 'number') ? err.status : undefined;
}

/* utils */
function capitalize(s){ s = String(s||''); return s ? s[0].toUpperCase() + s.slice(1) : ''; }
function escapeHtml(s){
  return String(s ?? '')
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#39;');
}