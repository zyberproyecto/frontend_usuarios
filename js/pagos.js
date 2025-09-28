import { mountTopbar, getToken, getJSON, postFile, $, setMsg, API_COOP } from './common.js';

document.addEventListener('DOMContentLoaded', init);

function yyyymm() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${d.getFullYear()}-${m}`;
}

function fmt(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return '-';
  // Formato sencillo UY: separador decimal coma, miles punto
  return v.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

async function init() {
  mountTopbar('pagos');

  const token = getToken();
  if (!token) {
    setMsg($('#mm'), 'No hay sesión activa. Iniciá desde la Landing.', 'bad');
    $('#fm')?.setAttribute('disabled','disabled');
    return;
  }

  // Periodo por defecto (mes actual)
  const f = $('#fm');
  if (f && !f.periodo.value) f.periodo.value = yyyymm();

  bindForm(token);
  await loadList(token);
}

function bindForm(token) {
  const f = $('#fm');
  const m = $('#mm');
  if (!f) return;

  f.addEventListener('submit', async (e) => {
    e.preventDefault();

    const periodo = (f.periodo.value || '').trim();  // YYYY-MM
    const montoRaw = (f.monto.value || '').toString().replace(',', '.');
    const monto = Number(montoRaw);
    const archivo = f.archivo.files?.[0];

    if (!periodo) return setMsg(m, 'Indicá el período.', 'bad');
    if (!Number.isFinite(monto) || monto < 0) return setMsg(m, 'Monto inválido.', 'bad');
    if (!archivo) return setMsg(m, 'Adjuntá un archivo (PDF/JPG/PNG).', 'bad');

    const fd = new FormData();
    fd.set('tipo', 'aporte_mensual');
    fd.set('periodo', periodo);
    fd.set('monto', String(monto));
    fd.set('archivo', archivo);

    setMsg(m, 'Subiendo…', 'ok');
    const btn = f.querySelector('button[type="submit"]');
    btn?.setAttribute('disabled', 'disabled');

    try {
      await postFile(`${API_COOP}/comprobantes`, fd, token);
      setMsg(m, '¡Enviado! Queda en revisión.', 'good');

      // limpio inputs sin perder el periodo por defecto
      f.reset();
      f.periodo.value = yyyymm();

      await loadList(token);
    } catch (err) {
      console.error('POST /comprobantes error:', err);
      const msg = err?.body?.message || err?.message || 'No se pudo subir';
      setMsg(m, msg, 'bad');
    } finally {
      btn?.removeAttribute('disabled');
    }
  });
}

async function loadList(token) {
  const cont = $('#tabla');
  if (!cont) return;

  cont.innerHTML = '<p class="msg ok">Cargando…</p>';

  try {
    const list = await getJSON(`${API_COOP}/comprobantes/estado`, token);
    const arr = (list?.items || list) || [];

    if (!arr.length) {
      cont.innerHTML = "<p class='msg ok'>Sin registros.</p>";
      return;
    }

    // Ordenar: tipo mensual primero, luego por periodo descendente
    arr.sort((a, b) => {
      const ta = a.tipo || '';
      const tb = b.tipo || '';
      if (ta !== tb) return ta === 'aporte_mensual' ? -1 : 1;
      return String(b.periodo || '').localeCompare(String(a.periodo || ''));
    });

    const rows = arr.map(x => {
      const tipo = (x.tipo || x.tipo_aporte || '').toString();
      const estado = (x.estado || 'pendiente').toLowerCase();
      const cls = estado === 'aprobado' ? 'good' : (estado === 'rechazado' ? 'bad' : 'ok');

      const periodo = x.periodo || '—';
      const montoTxt = Number.isFinite(Number(x.monto)) ? `UYU ${fmt(x.monto)}` : '—';

      return `
        <tr>
          <td>${escapeHtml(tipo)} (${escapeHtml(periodo)})</td>
          <td>${montoTxt}</td>
          <td><span class="tag ${cls}">${capitalize(estado)}</span></td>
        </tr>
      `;
    }).join('');

    cont.innerHTML = `
      <table class="tabla">
        <thead>
          <tr>
            <th>Tipo / período</th>
            <th>Monto</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;

  } catch (err) {
    console.error('GET /comprobantes/estado error:', err);
    cont.innerHTML = "<p class='msg bad'>Error listando.</p>";
  }
}

/* utils */
function capitalize(s){ s = String(s||''); return s ? s[0].toUpperCase()+s.slice(1) : ''; }
function escapeHtml(s){
  return String(s ?? '')
    .replaceAll('&','&amp;')
    .replaceAll('<','&lt;')
    .replaceAll('>','&gt;')
    .replaceAll('"','&quot;')
    .replaceAll("'",'&#39;');
}