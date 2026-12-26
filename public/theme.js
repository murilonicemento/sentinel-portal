// Aplica o tema salvo (ou o do sistema) antes da primeira pintura, para não piscar claro no escuro.
// Arquivo externo porque a CSP não aceita script inline. A preferência não é dado sensível.
(function () {
  var pref = null;
  try {
    pref = localStorage.getItem("sentinel:theme");
  } catch (e) {}
  var dark =
    pref === "dark" || (pref !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
})();
