const themeToggle = document.getElementById("themeToggle");
const authStatus = document.getElementById("authStatus");
const connectGoogle = document.getElementById("connectGoogle");
const disconnectGoogle = document.getElementById("disconnectGoogle");
const authError = document.getElementById("authError");

function applyTheme(theme) {
    const isLight = theme === "light";

    document.body.classList.toggle("light", isLight);
    themeToggle.textContent = isLight ? "🌙" : "☀️";
    themeToggle.setAttribute(
        "aria-label",
        isLight ? "Ativar tema escuro" : "Ativar tema claro"
    );
}

const savedTheme = localStorage.getItem("gkchat-theme");
applyTheme(savedTheme === "light" ? "light" : "dark");

themeToggle.addEventListener("click", () => {
    const nextTheme = document.body.classList.contains("light")
        ? "dark"
        : "light";

    localStorage.setItem("gkchat-theme", nextTheme);
    applyTheme(nextTheme);
});

async function checkServer() {
    const dot = document.getElementById("serverDot");
    const header = document.getElementById("serverStatus");
    const state = document.getElementById("serverState");
    const details = document.getElementById("serverDetails");

    try {
        const response = await fetch("/health", {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (data.status !== "online") {
            throw new Error("Servidor indisponível");
        }

        dot.style.background = "var(--green)";
        header.textContent = "Servidor online";
        state.textContent = "Online";
        details.textContent =
            `Última verificação: ${new Date().toLocaleTimeString("pt-BR")}`;
    } catch (error) {
        dot.style.background = "#e05252";
        header.textContent = "Servidor offline";
        state.textContent = "Desconectado";
        details.textContent = "Não foi possível contatar o servidor.";
    }
}

checkServer();
setInterval(checkServer, 5000);

function showAuthError(message) {
    authError.textContent = message;
    authError.hidden = !message;
}

async function checkAuthStatus() {
    authStatus.textContent = "Verificando autenticação...";
    connectGoogle.hidden = true;
    disconnectGoogle.hidden = true;

    try {
        const response = await fetch("/api/auth/status", {
            cache: "no-store",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        if (data.authenticated) {
            authStatus.textContent = "Conectado com Google";
            disconnectGoogle.hidden = false;
            return;
        }

        if (data.available === false) {
            authStatus.textContent = "OAuth não configurado";
            return;
        }

        authStatus.textContent = "Desconectado";
        connectGoogle.hidden = false;
    } catch {
        authStatus.textContent = "Autenticação indisponível";
        showAuthError("Não foi possível verificar o estado da autenticação.");
    }
}

disconnectGoogle.addEventListener("click", async () => {
    disconnectGoogle.disabled = true;
    disconnectGoogle.textContent = "Desconectando...";
    showAuthError("");

    try {
        const response = await fetch("/api/auth/logout", {
            method: "POST",
            cache: "no-store",
            credentials: "same-origin"
        });
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        authStatus.textContent = "Desconectado";
        disconnectGoogle.hidden = true;
        connectGoogle.hidden = false;
    } catch {
        showAuthError("Não foi possível encerrar a sessão. Tente novamente.");
    } finally {
        disconnectGoogle.disabled = false;
        disconnectGoogle.textContent = "Desconectar";
    }
});

connectGoogle.addEventListener("click", () => {
    connectGoogle.textContent = "Conectando...";
    connectGoogle.setAttribute("aria-disabled", "true");
});

const authErrorCode = new URLSearchParams(window.location.search).get("auth_error");
const authErrorMessages = {
    access_denied: "A autorização do Google foi cancelada.",
    connection_failed: "Não foi possível concluir a conexão com o Google.",
    scope_missing: "A autorização necessária para ler o YouTube não foi concedida."
};
if (authErrorMessages[authErrorCode]) {
    showAuthError(authErrorMessages[authErrorCode]);
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("auth_error");
    window.history.replaceState({}, "", cleanUrl);
}

checkAuthStatus();
