var dashboardMarketingModel = require("../models/dashboardMarketingModel");
var metricaController = require("./metricaController");

// Se a dashboard foi aberta a partir de uma análise (?analise=ID&idFuncionario=ID),
// carrega a análise para que as consultas usem os filtros dela.
async function lerAnalise(req) {
    if (!req.query.analise) return { analise: null };

    var analise = await metricaController.analiseParaDashboard(req.query.analise, req.query.idFuncionario);
    if (!analise) {
        return { erro: 404, mensagem: "Análise não encontrada." };
    }
    if (analise.dashboard != "marketing") {
        return { erro: 400, mensagem: "Essa análise não é da dashboard de Marketing." };
    }
    return { analise: analise };
}

// Mantém só a primeira ocorrência de cada música (a lista já vem ordenada) e limita o total
function semRepetidas(lista, limite) {
    var vistos = {};
    var resultado = [];

    for (var i = 0; i < lista.length && resultado.length < limite; i++) {
        var chave = String(lista[i].nome).trim().toLowerCase();
        if (!vistos[chave]) {
            vistos[chave] = true;
            resultado.push(lista[i]);
        }
    }
    return resultado;
}

async function marketing(req, res) {
    try {
        var lido = await lerAnalise(req);
        if (lido.erro) return res.status(lido.erro).json({ mensagem: lido.mensagem });
        var analise = lido.analise;

        var r = await Promise.all([
            dashboardMarketingModel.melhorEngajamento(analise),
            dashboardMarketingModel.desbalanceio(analise),
            dashboardMarketingModel.engajamentoClipe(analise),
            dashboardMarketingModel.engajamentoFeat(analise),
            dashboardMarketingModel.mediaPlataformas(analise),
            dashboardMarketingModel.topYoutube(analise),
            dashboardMarketingModel.topSpotify(analise),
            dashboardMarketingModel.tiposLancamento(analise)
        ]);

        var melhor = null;
        if (r[0].length > 0) {
            var taxa = Number(r[0][0].taxa);
            var media = Number(r[0][0].mediaBase);

            melhor = {
                nome: r[0][0].nome,
                views: Number(r[0][0].views),
                likes: Number(r[0][0].likes),
                taxa: taxa,
                acima: media > 0 ? (taxa - media) / media * 100 : 0
            };
        }

        var desbalanceio = r[1].map(function (m) {
            return { nome: m.nome, views: Number(m.views), streams: Number(m.streams) };
        });

        // null = nenhuma música desse lado (acontece com filtros de clipe ou formato)
        var clipe = { com: null, sem: null };
        r[2].forEach(function (l) {
            if (l.clipe == 1) clipe.com = Number(l.taxa);
            else clipe.sem = Number(l.taxa);
        });

        var feat = { feat: null, solo: null };
        r[3].forEach(function (l) {
            if (l.feat == 1) feat.feat = Number(l.taxa);
            else feat.solo = Number(l.taxa);
        });

        var plataforma = {
            spotify: Number(r[4][0].spotify) || 0,
            youtube: Number(r[4][0].youtube) || 0
        };

        var topYoutube = semRepetidas(r[5], 5).map(function (m) {
            return { nome: m.nome, views: Number(m.views), likes: Number(m.likes) || 0 };
        });

        var topSpotify = semRepetidas(r[6], 5).map(function (m) {
            return { nome: m.nome, streamings: Number(m.streamings) };
        });

        var tiposLancamento = r[7].map(function (t) {
            return { nome: t.grupo, quantidade: Number(t.quantidade), totalViews: Number(t.totalViews) };
        });

        res.status(200).json({ melhor, desbalanceio, clipe, feat, plataforma, topYoutube, topSpotify, tiposLancamento });
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao carregar a dashboard de marketing.", detalhe: erro.sqlMessage || String(erro) });
    }
}

module.exports = { marketing };