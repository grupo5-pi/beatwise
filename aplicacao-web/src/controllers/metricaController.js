var model = require("../models/metricaModel");
var caracteristicas = require("../filtros/caracteristicas");
var FILTROS_POR_DASHBOARD = model.FILTROS_POR_DASHBOARD;

var PERIODOS = ["5anos", "10anos", "todos", "personalizado"];

// Dashboards que já têm métricas implementadas (dá para criar análises).
var DASHBOARDS = ["produtor", "gravadora", "marketing"];

// Cada cargo só vê as métricas da sua dashboard; o Admin vê todas.
// Cargos: 1 Admin, 2 Empresa (Gravadora), 3 Produtor, 4 Marketing
var CARGO_ADMIN = 1;
var DASHBOARD_DO_CARGO = { 2: "gravadora", 3: "produtor", 4: "marketing" };
var TODAS_DASHBOARDS = ["produtor", "gravadora", "marketing"];

// O cargo vem do banco (não do navegador), para o usuário não conseguir trocar.
async function permissoesDe(idFuncionario) {
    var cargo = await model.cargoDoFuncionario(idFuncionario);
    if (cargo == null) return null;

    var visiveis = cargo == CARGO_ADMIN
        ? TODAS_DASHBOARDS.slice()
        : (DASHBOARD_DO_CARGO[cargo] ? [DASHBOARD_DO_CARGO[cargo]] : []);

    return {
        visiveis: visiveis,
        criaveis: visiveis.filter(function (d) { return DASHBOARDS.indexOf(d) >= 0; })
    };
}

// Busca a análise do funcionário, mas só se ela for de uma dashboard que ele pode ver.
async function analiseVisivel(id, idFuncionario) {
    var permissoes = await permissoesDe(idFuncionario);
    if (!permissoes) return null;

    var linhas = await model.buscarPorId(id, idFuncionario);
    if (linhas.length == 0) return null;

    var analise = formatar(linhas[0]);
    return permissoes.visiveis.indexOf(analise.dashboard) >= 0 ? analise : null;
}

async function generosDisponiveis() {
    var linhas = await model.listarGeneros();
    var nomes = [];
    for (var i = 0; i < linhas.length; i++) {
        var nomeGenero = linhas[i].genero || linhas[i].nome;
        if (nomeGenero) {
            nomes.push(nomeGenero);
        }
    }
    return nomes;
}

function lerFiltros(body, generosValidos) {
    var periodo = PERIODOS.indexOf(body.periodo) >= 0 ? body.periodo : "todos";
    var anoAtual = new Date().getFullYear();
    var anoInicio = null;
    var anoFim = null;

    if (periodo == "5anos") {
        anoInicio = anoAtual - 5;
        anoFim = anoAtual;
    } else if (periodo == "10anos") {
        anoInicio = anoAtual - 10;
        anoFim = anoAtual;
    } else if (periodo == "personalizado") {
        anoInicio = parseInt(body.anoInicio);
        anoFim = parseInt(body.anoFim);
        if (isNaN(anoInicio) || isNaN(anoFim) || anoInicio < 1900 || anoFim > anoAtual || anoInicio > anoFim) {
            return { erro: "Informe um período válido (de 1900 até " + anoAtual + ", com início antes do fim)." };
        }
    }

    var generos = Array.isArray(body.generos) ? body.generos : [];
    generos = generos.filter(function (g, i) {
        return generosValidos.indexOf(g) >= 0 && generos.indexOf(g) == i;
    });

    var dashboard = DASHBOARDS.indexOf(body.dashboard) >= 0 ? body.dashboard : "produtor";

    // Características musicais são filtros do Produtor;
    // Gravadora e Marketing têm os seus próprios (src/filtros/filtrosGravadora.js e filtrosMarketing.js).
    var faixas = {};
    var extras = {};
    if (dashboard == "produtor") {
        faixas = caracteristicas.normalizar(body.caracteristicas);
        if (!faixas) {
            return { erro: "Nas características musicais, o mínimo não pode ser maior que o máximo." };
        }
    } else if (FILTROS_POR_DASHBOARD[dashboard]) {
        extras = FILTROS_POR_DASHBOARD[dashboard].normalizar(body.filtrosDashboard);
    }

    return {
        filtros: {
            dashboard: dashboard,
            periodo: periodo,
            anoInicio: anoInicio,
            anoFim: anoFim,
            generos: generos,
            caracteristicas: faixas,
            filtrosDashboard: extras
        }
    };
}

function lerAnalise(body, generosValidos) {
    var nome = (body.nome || "").trim();
    if (nome.length < 3 || nome.length > 60) {
        return { erro: "O nome da análise deve ter entre 3 e 60 caracteres." };
    }

    var lido = lerFiltros(body, generosValidos);
    if (lido.erro) return lido;

    lido.filtros.nome = nome;
    return { analise: lido.filtros };
}

function formatar(linha) {
    return {
        id: linha.id,
        nome: linha.nome,
        periodo: linha.periodo,
        anoInicio: linha.anoInicio,
        anoFim: linha.anoFim,
        generos: linha.generos ? linha.generos.split(",") : [],
        caracteristicas: caracteristicas.normalizar(linha.caracteristicas) || {},
        totalMusicas: linha.totalMusicas,
        dataCriacao: linha.dataCriacao,
        dashboard: linha.dashboard || "produtor",
        filtrosDashboard: FILTROS_POR_DASHBOARD[linha.dashboard]
            ? FILTROS_POR_DASHBOARD[linha.dashboard].normalizar(linha.filtrosDashboard)
            : {}
    };
}

function idValido(valor) {
    var n = parseInt(valor);
    return !isNaN(n) && n > 0 ? n : null;
}

async function contar(filtros) {
    var resultado = await model.contarMusicas(filtros);
    return resultado[0] ? Number(resultado[0].total) : 0;
}

async function listar(req, res) {
    var idFuncionario = idValido(req.params.idFuncionario);
    if (!idFuncionario) return res.status(400).json({ mensagem: "Funcionário inválido." });
    try {
        var permissoes = await permissoesDe(idFuncionario);
        if (!permissoes) return res.status(404).json({ mensagem: "Funcionário não encontrado." });
        if (permissoes.visiveis.length == 0) return res.json([]);

        var linhas = await model.listar(idFuncionario, (req.query.busca || "").trim(), req.query.ordem, permissoes.visiveis);
        res.json(linhas.map(formatar));
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao carregar as análises." });
    }
}

async function buscar(req, res) {
    var id = idValido(req.params.id);
    var idFuncionario = idValido(req.query.idFuncionario);
    if (!id || !idFuncionario) return res.status(400).json({ mensagem: "Requisição inválida." });
    try {
        var analise = await analiseVisivel(id, idFuncionario);
        if (!analise) return res.status(404).json({ mensagem: "Análise não encontrada." });
        res.json(analise);
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao carregar a análise." });
    }
}

function numeroOuNulo(valor) {
    if (valor === null || valor === undefined || valor === "") return null;
    var n = Number(valor);
    return isNaN(n) ? null : n;
}

function semRepetidas(musicas) {
    var vistas = {};
    return musicas.filter(function (m) {
        var chave = m.titulo + "|" + (m.artista || "");
        if (vistas[chave]) return false;
        vistas[chave] = true;
        return true;
    });
}

async function dashboard(req, res) {
    var id = idValido(req.params.id);
    var idFuncionario = idValido(req.query.idFuncionario);
    if (!id || !idFuncionario) return res.status(400).json({ mensagem: "Requisição inválida." });
    try {
        var analise = await analiseVisivel(id, idFuncionario);
        if (!analise) return res.status(404).json({ mensagem: "Análise não encontrada." });

        var musicas = semRepetidas(await model.listarMusicasFiltradas(analise));

        res.json({
            analise: analise,
            musicas: musicas.map(function (m) {
                return {
                    id: m.id,
                    titulo: m.titulo,
                    artista: m.artista || "",
                    genero: m.genero,
                    anoLancamento: m.anoLancamento,
                    dancabilidade: numeroOuNulo(m.dancabilidade),
                    energia: numeroOuNulo(m.energia),
                    tonalidade: numeroOuNulo(m.tonalidade),
                    acustica: numeroOuNulo(m.acustica),
                    vivicidade: numeroOuNulo(m.vivicidade),
                    valenciaPositividade: numeroOuNulo(m.valenciaPositividade),
                    tempoBPM: numeroOuNulo(m.tempoBPM),
                    duracaoMs: numeroOuNulo(m.duracaoMs),
                    streams: numeroOuNulo(m.streams),
                    views: numeroOuNulo(m.views)
                };
            })
        });
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao carregar o dashboard da análise." });
    }
}

function listarCaracteristicas(req, res) {
    res.json(caracteristicas.CARACTERISTICAS);
}

// Opções dos filtros próprios de cada dashboard, para o front montar os chips.
function listarFiltrosDashboard(req, res) {
    var opcoes = {};
    for (var dashboard in FILTROS_POR_DASHBOARD) {
        opcoes[dashboard] = FILTROS_POR_DASHBOARD[dashboard].OPCOES;
    }
    res.json(opcoes);
}

// Usado pelas dashboards: carrega a análise salva para aplicar os filtros dela.
async function analiseParaDashboard(idAnalise, idFuncionario) {
    var id = idValido(idAnalise);
    var funcionario = idValido(idFuncionario);
    if (!id || !funcionario) return null;
    return analiseVisivel(id, funcionario);
}

// O front usa para montar a tela de Métricas conforme o cargo.
async function permissoes(req, res) {
    var idFuncionario = idValido(req.params.idFuncionario);
    if (!idFuncionario) return res.status(400).json({ mensagem: "Funcionário inválido." });
    try {
        var resultado = await permissoesDe(idFuncionario);
        if (!resultado) return res.status(404).json({ mensagem: "Funcionário não encontrado." });
        res.json(resultado);
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao carregar as permissões." });
    }
}

// Confere se o funcionário pode criar/editar métricas da dashboard pedida.
async function validarDashboard(idFuncionario, dashboard) {
    var permissoes = await permissoesDe(idFuncionario);
    if (!permissoes) return "Funcionário não encontrado.";
    if (permissoes.criaveis.length == 0) return "As métricas da sua dashboard ainda não estão disponíveis.";
    if (permissoes.criaveis.indexOf(dashboard) < 0) return "Você não tem permissão para criar métricas dessa dashboard.";
    return null;
}

async function listarGeneros(req, res) {
    try {
        res.json(await model.listarGeneros());
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao carregar os gêneros." });
    }
}

async function contagem(req, res) {
    try {
        var lido = lerFiltros(req.body, await generosDisponiveis());
        if (lido.erro) return res.status(400).json({ mensagem: lido.erro });
        res.json({ total: await contar(lido.filtros) });
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao contar as músicas." });
    }
}

async function cadastrar(req, res) {
    var idFuncionario = idValido(req.body.idFuncionario);
    if (!idFuncionario) return res.status(400).json({ mensagem: "Funcionário inválido." });

    try {
        var semPermissao = await validarDashboard(idFuncionario, req.body.dashboard);
        if (semPermissao) return res.status(403).json({ mensagem: semPermissao });

        var lido = lerAnalise(req.body, await generosDisponiveis());
        if (lido.erro) return res.status(400).json({ mensagem: lido.erro });

        lido.analise.totalMusicas = await contar(lido.analise);
        var resultado = await model.cadastrar(lido.analise, idFuncionario);
        res.status(201).json({ id: resultado.insertId, totalMusicas: lido.analise.totalMusicas });
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao salvar a análise." });
    }
}

async function atualizar(req, res) {
    var id = idValido(req.params.id);
    var idFuncionario = idValido(req.body.idFuncionario);
    if (!id || !idFuncionario) return res.status(400).json({ mensagem: "Requisição inválida." });

    try {
        if (!(await analiseVisivel(id, idFuncionario))) {
            return res.status(404).json({ mensagem: "Análise não encontrada." });
        }

        var semPermissao = await validarDashboard(idFuncionario, req.body.dashboard);
        if (semPermissao) return res.status(403).json({ mensagem: semPermissao });

        var lido = lerAnalise(req.body, await generosDisponiveis());
        if (lido.erro) return res.status(400).json({ mensagem: lido.erro });

        lido.analise.totalMusicas = await contar(lido.analise);
        var resultado = await model.atualizar(id, lido.analise, idFuncionario);
        if (resultado.affectedRows == 0) return res.status(404).json({ mensagem: "Análise não encontrada." });
        res.json({ ok: true, totalMusicas: lido.analise.totalMusicas });
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao salvar as alterações." });
    }
}

async function excluir(req, res) {
    var id = idValido(req.params.id);
    var idFuncionario = idValido(req.query.idFuncionario);
    if (!id || !idFuncionario) return res.status(400).json({ mensagem: "Requisição inválida." });
    try {
        if (!(await analiseVisivel(id, idFuncionario))) {
            return res.status(404).json({ mensagem: "Análise não encontrada." });
        }

        var resultado = await model.excluir(id, idFuncionario);
        if (resultado.affectedRows == 0) return res.status(404).json({ mensagem: "Análise não encontrada." });
        res.json({ ok: true });
    } catch (erro) {
        console.log(erro);
        res.status(500).json({ mensagem: "Erro ao excluir a análise." });
    }
}

module.exports = {
    listarCaracteristicas, listarFiltrosDashboard, listarGeneros, listar, buscar, dashboard,
    contagem, cadastrar, atualizar, excluir, analiseParaDashboard, permissoes
};