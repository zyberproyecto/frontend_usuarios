// js/horas.js
import { mountTopbar, getToken, getJSON, postJSON, $, setMsg, API_COOP } from './common.js';

document.addEventListener('DOMContentLoaded', init);

async function init () {
  mountTopbar('horas');

  const token = getToken();
  if (!token) {
    setMsg($('#mh'), 'No hay sesión activa. Iniciá desde la Landing.', 'bad');
    $('#fh')?.setAttribute('disabled','disabled');
    return;
  }

  bindForm(token);
  await loadList(token);
}

function bindForm(token) {
  const form = $('#fh');
  const msg  = $('#mh');
  if (!form) return;

  // Normaliza y limita horas al rango 0–21
  form.horas_reportadas.addEventListener('input', () => {
    let v = parseInt(form.horas_reportadas.value || '0', 10);
    if (!Number.isFinite(v) || v < 0) v = 0;
    if (v > 21) v = 21;
    form.horas_reportadas.value = String(v);
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const semana_inicio  = (form.semana_inicio.value || '').trim(); // YYYY-MM-DD
    const horas          = parseInt(form.horas_reportadas.value || '0', 10);
    const motivo         = (form.motivo.value || '').trim();

    // Validaciones
    if (!semana_inicio) return setMsg(msg, 'Indicá la semana (fecha de lunes).', 'bad');
    if (!Number.isFinite(horas) || horas < 0 || horas > 21) {
      return setMsg(msg, 'Las horas deben estar entre 0 y 21.', 'bad');
    }
    // Verificar lunes (0 dom, 1 lun, …)
    const d = new Date(semana_inicio + 'T00:00:00');
    if (d.getDay() !== 1) return setMsg(msg, 'La fecha debe ser un lunes (inicio de semana).', 'bad');

    if (horas < 21 && motivo.length < 3) {
      return setMsg(msg, 'Si cargás menos de 21 horas, explicá el motivo.', 'bad');
    }

    setMsg(msg, 'Enviando…', 'ok');
    const btn = form.querySelector('button[type="submit"]');
    btn?.setAttribute('disabled','disabled');

    try {
      await postJSON(`${API_COOP}/horas`, {
        semana_inicio,
        horas_reportadas: horas,
        motivo: horas < 21 ? motivo : null
      }, token);

      setMsg(msg, '¡Registrado! Queda en revisión.', 'good');
      form.reset();
      await loadList(token);

    } catch (err) {
      const body = err?.body || err;
      const em =
        body?.errors?.semana_inicio?.[0] ||
        body?.errors?.horas_reportadas?.[0] ||
        body?.errors?.motivo?.[0] ||
        body?.message ||
        err?.message ||
        'No se pudo registrar';
      setMsg(msg, em, 'bad');
    } finally {
      btn?.removeAttribute('disabled');
    }
  });
}

async function loadList(token){
  const cont = $('#tabla');
  if (!cont) return;

  cont.innerHTML = '<p class="msg ok">Cargando…</p>';

  try{
    const r = await getJSON(`${API_COOP}/horas/mias`, token);
    const arr = Array.isArray(r?.items) ? r.items : (Array.isArray(r) ? r : []);

    if (!arr.length) {
      cont.innerHTML = "<p class='msg ok'>Sin registros aún.</p>";
      return;
    }

    // Orden por semana descendente
    arr.sort((a,b)=> String(b.semana_inicio).localeCompare(String(a.semana_inicio)));

    const rows = arr.map(h=>{
      const estado = (h.estado || 'pendiente').toLowerCase();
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
        </tr>
      `;
    }).join('');

    cont.innerHTML = `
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
  }catch{
    cont.innerHTML = "<p class='msg bad'>Error listando.</p>";
  }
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