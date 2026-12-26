import { setupWorker } from "msw/browser";
import { apiHandlers } from "./handlers";
import { SCENARIO_KEY, scenario } from "./scenario";

/** Liga a API falsa no navegador. Só é importado com `vite --mode mock` (main.tsx). */
export async function startMocks() {
  const worker = setupWorker(...apiHandlers);
  await worker.start({
    // Só a API passa pelo MSW; o resto (Vite, Keycloak falso, tiles) segue normal.
    onUnhandledRequest: "bypass",
    quiet: true,
  });
  mountScenarioPicker();
}

/** Selo fixo no canto: deixa claro que os dados são falsos e troca o cenário sem sair. */
function mountScenarioPicker() {
  const box = document.createElement("div");
  box.setAttribute("role", "note");
  box.style.cssText =
    "position:fixed;right:12px;bottom:12px;z-index:9999;display:flex;gap:8px;align-items:center;font:12px system-ui;background:#fef3c7;color:#78350f;border:1px solid #f59e0b;border-radius:8px;padding:6px 8px;box-shadow:0 2px 6px #0002";
  const label = document.createElement("label");
  label.textContent = "API falsa · cenário";
  label.htmlFor = "sentinel-mock-scenario";
  const select = document.createElement("select");
  select.id = "sentinel-mock-scenario";
  select.style.cssText = "font:12px system-ui;border:1px solid #d97706;border-radius:4px;background:#fff";
  for (const [value, text] of [
    ["normal", "Normal"],
    ["slow", "Lento"],
    ["flaky", "Instável"],
    ["empty", "Vazio"],
  ]) {
    const o = document.createElement("option");
    o.value = value!;
    o.textContent = text!;
    select.append(o);
  }
  select.value = scenario();
  select.addEventListener("change", () => {
    localStorage.setItem(SCENARIO_KEY, select.value);
    // Recarrega para o TanStack Query descartar o cache do cenário anterior.
    window.location.reload();
  });
  box.append(label, select);
  document.body.append(box);
}
