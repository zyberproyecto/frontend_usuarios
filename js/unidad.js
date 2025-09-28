import { mountTopbar, getToken, getJSON, $, API_COOP, setMsg } from './common.js';

document.addEventListener('DOMContentLoaded', init);

async function init() {
  mountTopbar("unidad");

  const token = getToken();
  const tbl = $('#tbl');

  if (!token) {
    tbl.innerHTML = '<p class="msg bad">No hay sesión activa. Iniciá desde la Landing.</p>';
    return;
  }

  await load(token);
}

async function load(token) {
  const tbl = $('#tbl');
  try {
    const r = await getJSON(`${API_COOP}/unidad/mia`, token);

    const u = r?.unidad || null;
    if (!u) {
      tbl.innerHTML = "<p class='msg ok'>Sin unidad asignada todavía.</p>";
      return;
    }

    // Campos seguros
    const codigo   = safe(u.codigo);
    const dorms    = safe(u.dormitorios);
    const m2       = safe(u.m2);
    const estado   = safe(u.estado_unidad ?? u.estado ?? '—');
    const asignada = safe(r?.fecha_asignacion ?? u.fecha_asignacion ?? '—');
    const descr    = safe(u.descripcion ?? '—');

    tbl.innerHTML = `
      <table class="tabla">
        <tbody>
          <tr><th style="width:220px;">Código</th><td>${codigo}</td></tr>
          <tr><th>Descripción</th><td>${descr}</td></tr>
          <tr><th>Dormitorios</th><td>${dorms}</td></tr>
          <tr><th>Superficie</th><td>${m2 ? `${escapeHtml(m2)} m²` : '—'}</td></tr>
          <tr><th>Estado</th><td>${estado}</td></tr>
          <tr><th>Fecha de asignación</th><td>${asignada}</td></tr>
        </tbody>
      </table>
    `;
  } catch (err) {
    console.error('GET /unidad/mia error:', err);
    tbl.innerHTML = "<p class='msg bad'>Error consultando tu unidad.</p>";
  }
}

/* utils */
function safe(v, fallback = '—') {
  if (v === null || v === undefined || v === '') return fallback;
  return escapeHtml(String(v));
}
function escapeHtml(s){
  return String(s ?? '')
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#39;');
}