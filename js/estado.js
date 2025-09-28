import { mountTopbar, getToken, getJSON, $, API_COOP, setMsg } from './common.js';

document.addEventListener('DOMContentLoaded', init);

function renderKPIs(arr) {
  const kpisEl = $('#kpis');
  if (!kpisEl) return;

  if (!arr.length) {
    kpisEl.innerHTML = `<p class="msg ok">No hay datos de comprobantes cargados todavía.</p>`;
    return;
  }

  kpisEl.innerHTML = arr.map(({ name, val }) => `
    <div class="kpi">
      <div class="name">${name}</div>
      <div class="val">${val}</div>
    </div>
  `).join('');
}

async function load(token) {
  const kpisEl = $('#kpis');
  try {
    const list = await getJSON(`${API_COOP}/comprobantes/estado`, token);
    const items = (list?.items || list) || [];

    const count = (tipo, estado) =>
      items.filter(x => x.tipo === tipo && x.estado === estado).length;

    renderKPIs([
      { name: "Mensuales aprobados",     val: count('aporte_mensual', 'aprobado') },
      { name: "Mensuales pendientes",    val: count('aporte_mensual', 'pendiente') },
      { name: "Compensatorios aprobados",val: count('compensatorio', 'aprobado') },
      { name: "Compensatorios pendientes",val: count('compensatorio', 'pendiente') },
    ]);
  } catch (err) {
    console.error("Error al cargar estado:", err);
    setMsg(kpisEl, "No se pudo cargar el estado de cuenta.", "bad");
  }
}

function init() {
  mountTopbar("estado");
  const token = getToken();

  if (!token) {
    renderKPIs([]);
    $('#kpis').innerHTML = `<p class="msg bad">No hay sesión activa. Iniciá desde la Landing.</p>`;
    return;
  }

  load(token);
}