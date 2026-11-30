function criar(OPCOES, montarCondicao, condicaoVideo) {
    function normalizar(entrada) {
        if (typeof entrada == "string") {
            try { entrada = JSON.parse(entrada); } catch (e) { entrada = {}; }
        }
        if (!entrada || typeof entrada != "object") entrada = {};

        var saida = {};

        for (var chave in OPCOES) {
            var opcao = OPCOES[chave];
            var recebido = entrada[chave];

            if (opcao.multiplo) {
                var lista = Array.isArray(recebido) ? recebido.map(String) : [];
                var escolhidos = opcao.valores.filter(function (v) {
                    return lista.indexOf(String(v.valor)) >= 0;
                }).map(function (v) { return v.valor; });

                if (escolhidos.length > 0 && escolhidos.length < opcao.valores.length) {
                    saida[chave] = escolhidos;
                }
            } else if (recebido != null) {
                var item = opcao.valores.find(function (v) { return String(v.valor) == String(recebido); });
                if (item && item !== opcao.valores[0]) {
                    saida[chave] = item.valor;
                }
            }
        }

        return saida;
    }

    function condicoes(filtros) {
        var lista = [];
        var valores = [];
        filtros = normalizar(filtros || {});

        for (var chave in filtros) {
            var condicao = montarCondicao(chave, filtros[chave]);
            if (!condicao) continue;
            lista.push(condicao.sql);
            valores = valores.concat(condicao.valores || []);
        }

        return { lista: lista, valores: valores };
    }

    function condicoesVideo(filtros, alias) {
        if (!condicaoVideo) return "";
        filtros = normalizar(filtros || {});

        var sql = "";
        for (var chave in filtros) {
            var condicao = condicaoVideo(chave, filtros[chave], alias);
            if (condicao) sql += " AND " + condicao;
        }
        return sql;
    }

    return { OPCOES: OPCOES, normalizar: normalizar, condicoes: condicoes, condicoesVideo: condicoesVideo };
}

module.exports = { criar };
