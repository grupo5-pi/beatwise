function chaveDispensados() {
    return 'alertasDispensados_' + (sessionStorage.getItem('ID_FUNCIONARIO') || 'anonimo');
}

function lerDispensados() {
    try {
        return JSON.parse(localStorage.getItem(chaveDispensados())) || [];
    } catch (erro) {
        return [];
    }
}

function salvarDispensados(lista) {
    try {
        localStorage.setItem(chaveDispensados(), JSON.stringify(lista));
    } catch (erro) {
        console.log(erro);
    }
}

let alertasEmMemoria = [];

function mostrarAlertasComX(lista, container) {
    alertasEmMemoria = lista;

    if (lista.length > 0) {
        let textos = lista.map(function (alerta) { return alerta.texto; });
        salvarDispensados(lerDispensados().filter(function (texto) {
            return textos.indexOf(texto) >= 0;
        }));
    }

    desenharAlertas(container);
}

function desenharAlertas(container) {
    let dispensados = lerDispensados();
    container.innerHTML = '';

    alertasEmMemoria.forEach(function (alerta) {
        if (dispensados.indexOf(alerta.texto) >= 0) {
            return;
        }

        let linha = document.createElement('div');
        linha.className = 'dash-alerta dash-alerta-' + alerta.tipo;

        let icone = document.createElement('span');
        icone.className = 'dash-alerta-icone';
        icone.textContent = alerta.tipo == 'positivo' ? '✓' : '✗';

        let texto = document.createElement('span');
        texto.className = 'dash-alerta-texto';
        texto.textContent = alerta.texto;

        let fechar = document.createElement('button');
        fechar.type = 'button';
        fechar.className = 'dash-alerta-fechar';
        fechar.title = 'Dispensar este alerta';
        fechar.setAttribute('aria-label', 'Dispensar este alerta');
        fechar.textContent = '✕';
        fechar.onclick = function () {
            let lista = lerDispensados();
            lista.push(alerta.texto);
            salvarDispensados(lista);
            desenharAlertas(container);
        };

        linha.appendChild(icone);
        linha.appendChild(texto);
        linha.appendChild(fechar);
        container.appendChild(linha);
    });
}