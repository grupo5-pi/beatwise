var musicaModel = require("../models/dashGravadoraModel");
var metricaController = require("./metricaController");

// Se a dashboard foi aberta a partir de uma análise (?analise=ID&idFuncionario=ID),
// carrega a análise para que as consultas usem os filtros dela.
async function lerAnalise(req) {
  if (!req.query.analise) return { analise: null };

  var analise = await metricaController.analiseParaDashboard(req.query.analise, req.query.idFuncionario);
  if (!analise) {
    return { erro: 404, mensagem: "Análise não encontrada." };
  }
  if (analise.dashboard != "gravadora") {
    return { erro: 400, mensagem: "Essa análise não é da dashboard da Gravadora." };
  }
  return { analise: analise };
}

// Monta um handler que carrega a análise (se houver) e chama a consulta do model.
function responder(consulta) {
  return async function (req, res) {
    try {
      var lido = await lerAnalise(req);
      if (lido.erro) return res.status(lido.erro).json({ mensagem: lido.mensagem });

      var resultado = await consulta(lido.analise);
      res.status(200).json(resultado);
    } catch (erro) {
      console.error(erro);
      res.status(500).json(erro);
    }
  };
}

module.exports = {
  obterDiferencaClipe: responder(musicaModel.obterDiferencaClipe),
  obterMelhorGenero: responder(musicaModel.obterMelhorGenero),
  obterMelhorPlataforma: responder(musicaModel.obterMelhorPlataforma),
  obterFeatSolo: responder(musicaModel.obterFeatSolo),
  obterTipoAlbum: responder(musicaModel.obterTipoAlbum),
  obterDiferencaTipoAlbum: responder(musicaModel.obterDiferencaTipoAlbum),
  obterGeneroEngajamento: responder(musicaModel.obterGeneroEngajamento)
};
