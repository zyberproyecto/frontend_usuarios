import { mountTopbar, getToken, getJSON, postFile, $, setMsg, API_COOP } from './common.js';

document.addEventListener('DOMContentLoaded', init);

/* ===== Helpers de fecha / formato ===== */
function yyyymm() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function parseYYYYMM(s) {
  const [y, m] = String(s || '').split('-').map(Number);
  return new Date(y, (m || 1) - 1, 1);
}
function addMonths(d, n) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  x.setDate(1);
  return x;
}
function nextMonths(n) {
  const out = [];
  const d0 = new Date();
  for (let i = 1; i <= n; i++) {
    const d = new Date(d0.getFullYear(), d0.getMonth() + i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}
function fmtMoney(n) {
  const v = Number(n);
  return Number.isFinite(v)
    ? v.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '-';
}
function capitalize(s) { s = String(s || ''); return s ? s[0].toUpperCase() + s.slice(1) : s; }
function escapeHtml(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/* ===== Página ===== */
async function init() {
  await mountTopbar('pagos');

  const token = getToken();
  if (!token) {
    setMsg($('#mm'), 'No hay sesión activa. Iniciá desde el login.', 'bad');
    $('#fm')?.setAttribute('disabled', 'disabled');
    return;
  }

  // Periodo por defecto (mes actual)
  const f = $('#fm');
  if (f && !f.periodo.value) f.periodo.value = yyyymm();

  bindForm(token);
  await loadEstadoCuenta(token);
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

    if (!/^\d{4}-\d{2}$/.test(periodo)) return setMsg(m, 'Indicá el período (AAAA-MM).', 'bad');
    if (!Number.isFinite(monto) || monto <= 0) return setMsg(m, 'Monto inválido.', 'bad');
    if (!archivo) return setMsg(m, 'Adjuntá un archivo (PDF/JPG/PNG).', 'bad');

    const fd = new FormData();
    fd.set('tipo', 'aporte_mensual');
    fd.set('periodo', periodo);
    fd.set('monto', String(monto));
    fd.set('archivo', archivo);

    const btn = f.querySelector('button[type="submit"]');
    setMsg(m, 'Subiendo…', 'ok');
    btn?.setAttribute('disabled', 'disabled');

    try {
      await postFile(`${API_COOP}/comprobantes`, fd, token);
      setMsg(m, '¡Enviado! Queda en revisión.', 'good');
      f.reset();
      f.periodo.value = yyyymm();
      await loadEstadoCuenta(token);
    } catch (err) {
      console.error('POST /comprobantes error:', err);
      const msg = err?.body?.msg || err?.body?.message || err?.message || 'No se pudo subir';
      setMsg(m, msg, 'bad');
    } finally {
      btn?.removeAttribute('disabled');
    }
  });
}

/**
 * Carga /comprobantes/estado y arma:
 * - meses desde el primer registro hasta el mes actual (pagado/pendiente/atrasado)
 * - próximos 6 meses “A vencer”
 */
async function loadEstadoCuenta(token) {
  const cont = $('#tabla');
  if (!cont) return;

  cont.innerHTML = '<p class="msg ok">Cargando…</p>';

  try {
    const r = await getJSON(`${API_COOP}/comprobantes/estado`, token);
    const list = Array.isArray(r?.items) ? r.items : (Array.isArray(r) ? r : []);
    const mensuales = list.filter(x => String(x.tipo || x.tipo_aporte || '') === 'aporte_mensual');

    // Monto mensual oficial (último monto cargado o 1500)
    let MONTO = 1500;
    const ultimoConMonto = mensuales.find(x => Number(x.monto) > 0);
    if (ultimoConMonto) MONTO = Number(ultimoConMonto.monto);

    // Rango de periodos (pasado)
    const hoy = new Date();
    let inicio;
    if (mensuales.length) {
      const masViejo = mensuales.map(x => x.periodo).filter(Boolean).sort()[0];
      inicio = masViejo ? parseYYYYMM(masViejo) : new Date(hoy.getFullYear(), 0, 1);
    } else {
      inicio = new Date(hoy.getFullYear(), 0, 1);
    }
    const fin = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

    // Índice por periodo
    const byPeriodo = {};
    mensuales.forEach(x => {
      const p = String(x.periodo || '');
      (byPeriodo[p] ||= []).push(x);
    });

    // Items de meses pasados
    const items = [];
    for (let d = new Date(inicio); d <= fin; d = addMonths(d, 1)) {
      const periodo = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const registros = byPeriodo[periodo] || [];
      const aprobado = registros.find(r => String(r.estado).toLowerCase() === 'aprobado');

      const venceDate = new Date(d); // 1 del mes + 30 días
      venceDate.setDate(venceDate.getDate() + 30);

      if (aprobado) {
        items.push({
          periodo,
          estado: 'pagado',
          monto: Number(aprobado.monto) || MONTO,
          vence: venceDate.toISOString().slice(0, 10),
          comprobante_id: aprobado.id || null
        });
      } else {
        const estado = (hoy > venceDate) ? 'atrasado' : 'pendiente';
        items.push({
          periodo,
          estado,
          monto: MONTO,
          vence: venceDate.toISOString().slice(0, 10),
          comprobante_id: null
        });
      }
    }

    // Próximos 6 meses "A vencer"
    const yaTiene = new Set(items.map(x => x.periodo));
    const futuros = nextMonths(6)
      .filter(p => !yaTiene.has(p))
      .map(p => {
        const vd = parseYYYYMM(p); vd.setDate(vd.getDate() + 30);
        return {
          periodo: p,
          estado: 'a vencer',
          monto: MONTO,
          vence: vd.toISOString().slice(0, 10),
          comprobante_id: null
        };
      });

    const all = [...items, ...futuros];

    // Resumen (no cuenta “a vencer” como adeudado)
    const resumen = { pagados: 0, pendientes: 0, atrasados: 0, adeudado: 0 };
    all.forEach(it => {
      if (it.estado === 'pagado') resumen.pagados++;
      else if (it.estado === 'pendiente') resumen.pendientes++;
      else if (it.estado === 'atrasado') { resumen.atrasados++; resumen.adeudado += (it.monto || MONTO); }
    });

    // Render
    const rows = all.slice().reverse().map(it => {
      const cls =
        it.estado === 'pagado'   ? 'good' :
        it.estado === 'atrasado' ? 'bad'  : 'ok';
      const label = it.estado === 'a vencer' ? 'A vencer' : capitalize(it.estado);
      return `
        <tr class="${cls}">
          <td>${escapeHtml(it.periodo)}</td>
          <td><span class="tag ${cls}">${label}</span></td>
          <td>UYU ${fmtMoney(it.monto)}</td>
          <td>${escapeHtml(it.vence)}</td>
          <td>${it.comprobante_id ? ('#' + it.comprobante_id) : '-'}</td>
        </tr>
      `;
    }).join('');

    cont.innerHTML = `
      <p class="muted" style="margin-bottom:8px">
        Pagados: <strong>${resumen.pagados}</strong> ·
        Pendientes: <strong>${resumen.pendientes}</strong> ·
        Atrasados: <strong>${resumen.atrasados}</strong> ·
        Adeudado: <strong>UYU ${fmtMoney(resumen.adeudado)}</strong>
      </p>
      <table class="tabla">
        <thead>
          <tr>
            <th>Periodo</th>
            <th>Estado</th>
            <th>Monto</th>
            <th>Vence</th>
            <th>Comprobante</th>
          </tr>
        </thead>
        <tbody>${rows || `<tr><td colspan="5" class="muted">Sin movimientos.</td></tr>`}</tbody>
      </table>
    `;
  } catch (err) {
    console.error('GET /comprobantes/estado error:', err);
    cont.innerHTML = "<p class='msg bad'>No se pudo cargar el estado de cuenta.</p>";
  }
}