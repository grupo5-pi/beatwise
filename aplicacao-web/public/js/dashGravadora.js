function buscarDados(rota, mensagemErro) {
    return fetch("/dashGravadora/" + rota + queryAnalise())
        .then(function (resposta) {
            if (resposta.ok) {
                return resposta.json();
            } else {
                console.log(mensagemErro);
                throw new Error(mensagemErro);
            }
        }).catch(function (erro) {
            console.log(erro);
            return [];
        });
}

function retornarDiferencaClipe() {
    return buscarDados("obterDiferencaClipe", "Houve um erro ao buscar os dados das músicas com e sem clipe");
}

function retornarDiferencaTipoAlbum() {
    return buscarDados("obterDiferencaTipoAlbum", "Houve um erro ao buscar os dados de comparação entre tipos de álbuns");
}

function retornarGeneroEngajamento() {
    return buscarDados("obterGeneroEngajamento", "Houve um erro ao buscar os dados de diferença entre os generos");
}

function retornarMelhorGenero() {
    return buscarDados("obterMelhorGenero", "Houve um erro ao buscar o gênero com melhor desempenho");
}

function retornarMelhorPlataforma() {
    return buscarDados("obterMelhorPlataforma", "Houve um erro ao buscar a melhor plataforma");
}

function retornarFeatSolo() {
    return buscarDados("obterFeatSolo", "Houve um erro ao buscar o comparativo feat/solo");
}

function retornarTipoAlbum() {
    return buscarDados("obterTipoAlbum", "Houve um erro ao buscar os dados de tipo de álbum");
}
