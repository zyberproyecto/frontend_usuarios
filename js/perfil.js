import { mountTopbar, getToken, getJSON, putJSON, $, setMsg, API_USUARIOS } from './common.js';
mountTopbar("perfil");
const token = getToken();

async function prefill(){
  try{
    const r = await getJSON(`${API_USUARIOS}/perfil`, token);
    const p = r?.perfil || {};
    const f = $('#f');
    f.ocupacion.value           = p.ocupacion ?? "";
    f.ingresos_nucleo.value     = p.ingresos_nucleo ?? "";
    f.integrantes_familia.value = p.integrantes_familia ?? "";
    f.contacto.value            = p.contacto ?? "";
    f.direccion.value           = p.direccion ?? "";
    f.acepta_ddjj.checked       = !!p.acepta_ddjj;
    f.acepta_reglamento.checked = !!p.acepta_reglamento;
  }catch{}
}
$('#f')?.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const f = e.target; const m = $('#m');
  setMsg(m,"Guardando…");
  const payload = {
    ocupacion: f.ocupacion.value.trim(),
    ingresos_nucleo: Number(f.ingresos_nucleo.value||0),
    integrantes_familia: Number(f.integrantes_familia.value||0),
    contacto: f.contacto.value.trim(),
    direccion: f.direccion.value.trim(),
    acepta_ddjj: f.acepta_ddjj.checked ? 1 : 0,
    acepta_reglamento: f.acepta_reglamento.checked ? 1 : 0,
  };
  try{
    await putJSON(`${API_USUARIOS}/perfil`, payload, token);
    setMsg(m,"¡Enviado! Queda en revisión.",'good');
  }catch(err){
    const em =
      err?.errors?.ocupacion?.[0] ||
      err?.errors?.ingresos_nucleo?.[0] ||
      err?.errors?.integrantes_familia?.[0] ||
      err?.errors?.contacto?.[0] ||
      err?.errors?.direccion?.[0] ||
      err?.errors?.acepta_ddjj?.[0] ||
      err?.errors?.acepta_reglamento?.[0] ||
      err?.message || "No se pudo guardar.";
    setMsg(m, em, 'bad');
  }
});
prefill();