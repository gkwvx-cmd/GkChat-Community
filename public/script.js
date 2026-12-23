const themeToggle = document.getElementById("themeToggle");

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
