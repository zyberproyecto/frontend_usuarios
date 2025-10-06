(function () {
  const TOKEN_KEY = 'token';

  /** Obtener token del almacenamiento local */
  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  /** Guardar o eliminar token */
  function setToken(value) {
    try {
      if (value) localStorage.setItem(TOKEN_KEY, value);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {}
  }

  /** Devuelve la ruta actual (para redirigir con ?next=) */
  function currentPathWithQuery() {
    return location.pathname + location.search + location.hash;
  }

  /** Redirige al login conservando la URL actual */
  function goToLogin() {
    const next = encodeURIComponent(currentPathWithQuery());
    location.href = `login.html?next=${next}`;
  }

  /** 
   * requireAuth()
   * Comprueba si hay token. 
   * Si no lo hay (o es inválido), redirige a login.html.
   * No consulta a la API (/api/me); eso se hace desde index.html.
   */
  function requireAuth() {
    const raw = getToken();
    const t = (raw || '').trim();

    // Considerar inválidos los valores vacíos o corruptos
    const invalid =
      !t ||
      t.toLowerCase() === 'null' ||
      t.toLowerCase() === 'undefined';

    if (invalid) {
      goToLogin();
      return false;
    }
    return true;
  }

  /** Cerrar sesión manualmente (botón "Salir") */
  function logout() {
    setToken('');
    goToLogin();
  }

  // ===== Exponer en window para uso global =====
  window.requireAuth = requireAuth;
  window.logout = logout;
  window.__zyberAuth = { getToken, setToken };

  // ===== Sincronizar cierre de sesión entre pestañas =====
  window.addEventListener('storage', (e) => {
    if (e.key === TOKEN_KEY && !e.newValue) {
      // si se borra el token desde otra pestaña, recarga al login
      location.href = 'login.html';
    }
  });
})();