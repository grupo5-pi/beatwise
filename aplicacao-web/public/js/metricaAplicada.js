function idAnaliseAplicada() {
    return new URLSearchParams(window.location.search).get("analise");
}

function queryAnalise() {
    let id = idAnaliseAplicada();
    if (!id) return "";
    return "?analise=" + encodeURIComponent(id) +
        "&idFuncionario=" + encodeURIComponent(sessionStorage.getItem("ID_FUNCIONARIO") || "");
}

async function mostrarMetricaAplicada(paginaSemFiltro) {
    let id = idAnaliseAplicada();
    let aviso = document.getElementById("metrica-aplicada");
    if (!id || !aviso) return;

    let link = `<a href="${paginaSemFiltro}" style="color: inherit; text-decoration: underline;">`;

    try {
        let resposta = await fetch("/metricas/" + encodeURIComponent(id) +
            "?idFuncionario=" + encodeURIComponent(sessionStorage.getItem("ID_FUNCIONARIO") || ""));
        let analise = await resposta.json();
        if (!resposta.ok) throw new Error(analise.mensagem || "Análise não encontrada.");

        let nome = String(analise.nome).replace(/&/g, "&amp;").replace(/</g, "&lt;");
        aviso.innerHTML = `<div class="dash-alerta dash-alerta-positivo">
            <span class="dash-alerta-icone">✓</span>
            <span>Métrica aplicada: <strong>${nome}</strong> · ${Number(analise.totalMusicas).toLocaleString("pt-BR")} músicas
            · ${link}Remover filtro</a></span>
        </div>`;
    } catch (erro) {
        aviso.innerHTML = `<div class="dash-alerta dash-alerta-negativo">
            <span class="dash-alerta-icone">✗</span>
            <span>Não foi possível aplicar a métrica (${erro.message}). ${link}Ver sem filtro</a></span>
        </div>`;
    }
    aviso.hidden = false;
}
