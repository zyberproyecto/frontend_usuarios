/* ========= Frontend Usuarios – JS =========
   Usa el token almacenado por la landing (localStorage.token)
   Endpoints (api-cooperativa):
   - GET  /api/me
   - GET  /api/horas
   - POST /api/horas           { semana, horas, motivo? }
   - GET  /api/comprobantes
   - POST /api/comprobantes    (multipart: tipo, archivo, monto?, fecha_pago?)
*/

const API_COOP_BASE = "http://127.0.0.1:8002";

// ---------- utils ----------
const $ = (sel, ctx = document) => ctx.querySelector(sel);

function captureHashTokenOnce() {
  // Permite que la landing te redirija como: .../index.html#token=XYZ
  try {
    const h = (window.location.hash || "").replace(/^#/, "");
    const params = new URLSearchParams(h);
    const t = params.get("token");
    if (t) {
      localStorage.setItem("token", t);
      // limpiar el hash para no dejar el token visible
      history.replaceState({}, document.title, window.location.pathname + window.location.search);
    }
  } catch {}
}

function token() {
  try { return localStorage.getItem("token") || ""; } catch { return ""; }
}
function authHeaders() {
  const t = token();
  return t ? { Authorization: "Bearer " + t } : {};
}
function logout(e) {
  if (e) e.preventDefault();
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("rol");
  } catch {}
  // login de la landing
  window.location.href = "../landing_page/login.html";
}
function mustBeLogged() {
  if (!token()) { logout(); return false; }
  return true;
}

// safety net: aunque no se haya inicializado, esto SIEMPRE captura el click
document.addEventListener("click", (ev) => {
  const el = ev.target.closest("#logout, [data-logout]");
  if (el) logout(ev);
});

async function getJSON(url) {
  const res  = await fetch(url, { headers: { Accept:"application/json", ...authHeaders() } });
  if ([401,403,419].includes(res.status)) { logout(); throw { message: "No autorizado" }; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
  return data;
}
async function postJSON(url, body) {
  const res  = await fetch(url, {
    method: "POST",
    headers: { "Accept":"application/json","Content-Type":"application/json", ...authHeaders() },
    body: JSON.stringify(body)
  });
  if ([401,403,419].includes(res.status)) { logout(); throw { message: "No autorizado" }; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
  return data;
}
async function postForm(url, formData) {
  const res  = await fetch(url, { method:"POST", headers: { ...authHeaders() }, body: formData });
  if ([401,403,419].includes(res.status)) { logout(); throw { message: "No autorizado" }; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw data;
  return data;
}

// ---------- perfil ----------
async function loadMe() {
  // Usamos /api/me de api-cooperativa (ya autenticado con Sanctum)
  const res = await getJSON(`${API_COOP_BASE}/api/me`);
  const user = res.user || res || {};
  const top = $("#topbarUser");
  if (top) {
    const nombre = [user.primer_nombre, user.primer_apellido].filter(Boolean).join(" ").trim();
    const ident  = nombre || user.nombre || user.ci_usuario || user.ci || user.email || "usuario";
    const rol    = (user.rol || "socio").toString().toLowerCase();
    top.textContent = `${ident} · ${rol}`;
  }
  return user;
}

// ---------- horas ----------
function renderHoras(boxState, listEl, sumEl, items) {
  if (!Array.isArray(items) || items.length === 0) {
    if (boxState) boxState.textContent = "Sin datos.";
    if (listEl) listEl.innerHTML = "";
    if (sumEl) sumEl.textContent = "";
    return;
  }
  if (boxState) boxState.textContent = "";
  if (listEl) {
    listEl.innerHTML = items
      .slice(0, 8)
      .map(h => {
        const semana = h.semana ?? "—";
        const hs     = typeof h.horas === "number" ? h.horas : (parseInt(h.horas,10) || 0);
        const est    = (h.estado || "").toString();
        return `<li><strong>${semana}</strong> — <span class="tag">${hs} h</span>${est ? `<small class="tag" style="background:#374151;margin-left:.35rem;">${est}</small>` : ""}</li>`;
      })
      .join("");
  }
  const total = items.slice(0, 8).reduce((a,b)=> a + (parseInt(b.horas,10) || 0), 0);
  if (sumEl) sumEl.textContent = `Total mostrado (últimos 8): ${total} h · Registros: ${items.length}`;
}

async function loadHorasInto(stateSel, listSel, sumSel) {
  const boxState = $(stateSel), listEl = $(listSel), sumEl = $(sumSel);
  if (!boxState || !listEl || !sumEl) return;
  try {
    boxState.textContent = "Cargando…";
    const j = await getJSON(`${API_COOP_BASE}/api/horas`);
    const items = j.items || [];
    renderHoras(boxState, listEl, sumEl, items);
  } catch(e) {
    boxState.textContent = e?.message || "Error de red.";
    listEl.innerHTML = "";
    sumEl.textContent = "";
  }
}

// ---------- comprobantes ----------
function renderComprobantes(stateEl, listEl, items) {
  if (!listEl || !stateEl) return;
  if (!Array.isArray(items) || items.length === 0) {
    stateEl.textContent = "Sin comprobantes.";
    listEl.innerHTML = "";
    return;
  }
  stateEl.textContent = "";
  listEl.innerHTML = items
    .slice(0, 12)
    .map(c => {
      const url   = c.archivo || c.url || "#";
      const meta  = [
        c.tipo ? `Tipo: ${c.tipo}` : "",
        c.fecha_pago ? `Fecha: ${c.fecha_pago}` : "",
        (c.estado ? `Estado: ${c.estado}` : ""),
        (c.monto != null ? `Monto: ${c.monto}` : "")
      ].filter(Boolean).join(" · ");
      return `<li>
        <a href="${url}" target="_blank" rel="noopener">Archivo</a>
        ${meta ? `<small> — ${meta}</small>` : ""}
      </li>`;
    })
    .join("");
}

async function loadComprobantesInto(stateSel, listSel) {
  const stateEl = $(stateSel), listEl = $(listSel);
  if (!stateEl || !listEl) return;
  try {
    stateEl.textContent = "Cargando…";
    const j = await getJSON(`${API_COOP_BASE}/api/comprobantes`);
    renderComprobantes(stateEl, listEl, j.items || []);
  } catch (err) {
    stateEl.textContent = err?.message || "No se pudo cargar.";
    listEl.innerHTML = "";
  }
}

/* ========== Inits ========== */
const Panel = {
  initDashboard() {
    if (!mustBeLogged()) return;
    loadMe().catch(()=>{});
    loadHorasInto("#hoursState", "#hoursList", "#hoursSummary");
    this.bindLogout();
  },

  initHoras() {
    if (!mustBeLogged()) return;
    loadMe().catch(()=>{});
    loadHorasInto("#hoursState", "#hoursList", "#hoursSummary");
    this.bindLogout();

    const f = $("#formHoras");
    const msg = $("#msgHoras");
    f?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (msg){ msg.style.color = "#A0AEC0"; msg.textContent = "Guardando…"; }

      // Campos esperados por la API:
      // semana (YYYY-Www o etiqueta), horas (int), motivo (obligatorio si horas<21)
      const semana = $("#semana")?.value?.trim() || $("#fecha")?.value?.trim() || ""; // compat con forms previos
      const horas  = parseInt($("#horas")?.value || $("#cantidad")?.value || "0", 10);
      const motivo = $("#motivo")?.value?.trim() || $("#descripcion")?.value?.trim() || "";

      if (horas < 21 && !motivo) {
        if (msg){ msg.style.color = "#ff6b6b"; msg.textContent = "Si las horas son menores a 21, indique un motivo."; }
        return;
      }

      try {
        await postJSON(`${API_COOP_BASE}/api/horas`, { semana, horas, motivo: motivo || null });
        if (msg){ msg.style.color = "limegreen"; msg.textContent = "Horas registradas."; }
        f.reset();
        loadHorasInto("#hoursState", "#hoursList", "#hoursSummary");
      } catch (err) {
        if (msg){ msg.style.color = "#ff6b6b"; msg.textContent = err?.message || "No se pudo guardar."; }
      }
    });
  },

  initComprobantes() {
    if (!mustBeLogged()) return;
    loadMe().catch(()=>{});
    this.bindLogout();

    // Si tu HTML tiene estos contenedores, se cargan automáticamente.
    loadComprobantesInto("#compState", "#compList");

    const f = $("#formComprobantes");
    const msg = $("#msgComp");

    f?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (msg){ msg.style.color = "#A0AEC0"; msg.textContent = "Subiendo…"; }

      const fd = new FormData(f);
      // Si tu form no trae "tipo", por defecto enviamos 'inicial'
      if (!fd.get("tipo")) fd.set("tipo", "inicial");

      try {
        await postForm(`${API_COOP_BASE}/api/comprobantes`, fd);
        if (msg){ msg.style.color = "limegreen"; msg.textContent = "Comprobante enviado para revisión."; }
        f.reset();
        loadComprobantesInto("#compState", "#compList");
      } catch (err) {
        if (msg){ msg.style.color = "#ff6b6b"; msg.textContent = err?.message || "No se pudo subir."; }
      }
    });
  },

  bindLogout() {
    $("#logout")?.addEventListener("click", logout);
  }
};

window.Panel = Panel;

// ------- Auto-init seguro por página -------
document.addEventListener("DOMContentLoaded", () => {
  // 1) Capturar token si vino en el hash
  captureHashTokenOnce();

  // 2) Detectar qué pantalla es y auto-inicializar
  const path = (location.pathname || "").toLowerCase();
  const has = (sel) => !!document.querySelector(sel);

  if (has("#hoursList") && has("#hoursSummary") && !has("#formHoras")) {
    // dashboard (index.html)
    Panel.initDashboard();
  } else if (has("#formHoras")) {
    // horas.html
    Panel.initHoras();
  } else if (has("#formComprobantes") || has("#compList")) {
    // comprobantes.html
    Panel.initComprobantes();
  } else {
    // por si se quiere usar en otra vista futura
    if (mustBeLogged()) loadMe().catch(()=>{});
  }
});