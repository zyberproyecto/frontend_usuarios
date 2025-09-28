// frontend_usuarios/js/auth.js
// Guard sencillo para bloquear páginas del frontend de socios si no hay login.
// Usa localStorage['token'] (igual que tu login.js). No llama a la API todavía.

(function () {
  const TOKEN_KEY = 'token';

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; }
    catch { return ''; }
  }

  function setToken(v) {
    try {
      if (v) localStorage.setItem(TOKEN_KEY, v);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {}
  }

  function currentPathWithQuery() {
    return location.pathname + location.search + location.hash;
  }

  function goToLogin() {
    const next = encodeURIComponent(currentPathWithQuery());
    // login.html debe estar en la misma carpeta que esta página
    location.href = `login.html?next=${next}`;
  }

  /**
   * Bloquea la página si no hay token.
   * Por ahora NO valida contra /me para no tocar la API.
   * Más adelante, si querés, agregamos validación con fetch a /me.
   */
  function requireAuth() {
    const t = getToken();
    if (!t) {
      goToLogin();
      return false; // por si querés cortar ejecución del resto
    }
    return true;
  }

  /** Para botón "Salir" en el header */
  function logout() {
    setToken('');
    goToLogin();
  }

  // Exponer en window para usar desde los HTML sin módulos
  window.requireAuth = requireAuth;
  window.logout = logout;
  window.__zyberAuth = { getToken, setToken }; // utilitario por si lo necesitás
})();