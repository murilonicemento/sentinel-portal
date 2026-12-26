import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const root = createRoot(document.getElementById("root")!);

/**
 * config.ts valida as variáveis VITE_* na importação. Carregamos o resto depois, para mostrar
 * uma mensagem clara em vez de uma tela em branco quando falta alguma.
 */
async function start() {
  // `pnpm dev:mock`: API falsa no navegador. Fora do modo mock (e no build) este bloco some.
  if (import.meta.env.DEV && import.meta.env.MODE === "mock") {
    await (await import("./mocks/browser")).startMocks();
  }
  let App: typeof import("./App").App;
  try {
    ({ App } = await import("./App"));
  } catch (error) {
    console.error(error);
    root.render(
      <main style={{ fontFamily: "system-ui", padding: 32 }}>
        <h1>Configuração inválida</h1>
        <p>Confira as variáveis VITE_* (veja .env.example). A aplicação não abre sem elas.</p>
      </main>,
    );
    return;
  }
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
