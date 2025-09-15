import { mountTopbar, getToken, getJSON, postFile, $, setMsg, API_COOP } from './common.js';
mountTopbar("home");

const token = getToken();
const gate   = $('#gate');
const atajos = $('#atajos');

async function loadEstado(){
  try{
    const r = await getJSON(`${API_COOP}/estado-inicial`, token);
    const ai = (r.aporte_inicial || 'no_presentado').toLowerCase();
    const pf = (r.perfil || 'incompleto').toLowerCase();
    const un = (r.unidad || 'no_asignada').toLowerCase();

    setMsg($('#ai-estado'), map(ai), mapType(ai));
    setMsg($('#pf-estado'), map(pf), mapType(pf));

    const ok = (ai==='aprobado' && pf==='aprobado' && un==='asignada');
    if (ok){ gate.classList.add('hidden'); atajos.classList.remove('hidden'); }
    else   { gate.classList.remove('hidden'); atajos.classList.add('hidden'); }

  }catch(e){ setMsg($('#ai-estado'), 'Error consultando estado','bad'); }
}
function map(x){
  return {
    no_presentado:'Falta subir el comprobante.',
    pendiente:'En revisión.',
    aprobado:'Aprobado ✔',
    rechazado:'Rechazado ✖',
    incompleto:'Incompleto.',
  }[x] || x;
}
function mapType(x){
  return x==='aprobado' ? 'good' : (x==='rechazado' ? 'bad' : 'ok');
}

// subir AI
$('#form-ai')?.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const m = $('[data-msg-ai]');
  setMsg(m, "Subiendo…");
  const fd = new FormData(e.target);
  fd.append('tipo','aporte_inicial');
  fd.append('periodo','inicial');
  try{
    await postFile(`${API_COOP}/comprobantes`, fd, token);
    setMsg(m, "¡Enviado! Queda en revisión.", 'good');
    await loadEstado();
  }catch(err){
    const em = err?.message || err?.error || "No se pudo subir.";
    setMsg(m, em, 'bad');
  }
});

loadEstado();