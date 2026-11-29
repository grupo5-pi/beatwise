var database = require("../database/config");
var CARACTERISTICAS = require("../filtros/caracteristicas").CARACTERISTICAS;
// Filtros próprios de cada dashboard (o Produtor usa as características musicais).
var FILTROS_POR_DASHBOARD = {
    gravadora: require("../filtros/filtrosGravadora"),
    marketing: require("../filtros/filtrosMarketing")
};

// Os gêneros de cada análise ficam na tabela metricaDashGenero;
// aqui eles voltam como uma lista separada por vírgula (ex: "Pop,Rock").
var CAMPOS = `
    md.id, md.nome, md.periodo, md.anoInicio, md.anoFim,
    (SELECT GROUP_CONCAT(g.nome ORDER BY g.nome SEPARATOR ',')
       FROM metricaDashGenero mg
       JOIN genero g ON g.id = mg.fkGenero
      WHERE mg.fkMetricaDash = md.id) AS generos,
    md.caracteristicas, md.totalMusicas, md.dataCriacao,
    md.dashboard, md.filtrosDashboard
`;

var ORDENACOES = {
    recentes: "dataCriacao DESC, id DESC",
    antigas: "dataCriacao ASC, id ASC",
    nome: "nome ASC",
    musicas: "totalMusicas DESC"
};

// Lista só as análises das dashboards que o funcionário pode ver.
function listar(idFuncionario, busca, ordem, dashboards) {
    var ordenarPor = ORDENACOES[ordem] || ORDENACOES.recentes;
    var instrucaoSql = `
        SELECT ${CAMPOS}
        FROM metricaDash md
        WHERE md.fkFuncionario = ? AND md.nome LIKE ? AND md.dashboard IN (?)
        ORDER BY ${ordenarPor};
    `;
    return database.executar(instrucaoSql, [idFuncionario, "%" + (busca || "") + "%", dashboards]);
}

function cargoDoFuncionario(idFuncionario) {
    var instrucaoSql = `SELECT fkCargo FROM funcionario WHERE id = ?;`;
    return database.executar(instrucaoSql, [idFuncionario])
        .then(function (linhas) { return linhas.length ? Number(linhas[0].fkCargo) : null; });
}

function buscarPorId(id, idFuncionario) {
    var instrucaoSql = `
        SELECT ${CAMPOS}
        FROM metricaDash md
        WHERE md.id = ? AND md.fkFuncionario = ?;
    `;
    return database.executar(instrucaoSql, [id, idFuncionario]);
}

// metricaDash.fkGenero é NOT NULL no banco, mas a análise pode ter vários
// gêneros (ou nenhum). A lista completa fica em metricaDashGenero; na coluna
// fkGenero vai o primeiro gênero escolhido, ou "Outros" quando não há filtro.
function idGeneroPrincipal(generos) {
    var instrucaoSql = `
        SELECT COALESCE(
            (SELECT id FROM genero WHERE nome = ?),
            (SELECT id FROM genero WHERE nome = 'Outros')
        ) AS id;
    `;
    return database.executar(instrucaoSql, [generos.length ? generos[0] : null])
        .then(function (linhas) { return linhas[0].id; });
}

function salvarGeneros(idMetrica, generos) {
    return database.executar(`DELETE FROM metricaDashGenero WHERE fkMetricaDash = ?;`, [idMetrica])
        .then(function () {
            if (!generos.length) return;
            var instrucaoSql = `
                INSERT INTO metricaDashGenero (fkMetricaDash, fkGenero)
                SELECT ?, id FROM genero WHERE nome IN (?);
            `;
            return database.executar(instrucaoSql, [idMetrica, generos]);
        });
}

async function cadastrar(a, idFuncionario) {
    var generos = a.generos || [];
    var instrucaoSql = `
        INSERT INTO metricaDash
            (nome, periodo, anoInicio, anoFim, fkGenero, caracteristicas,
             totalMusicas, dataCriacao, fkFuncionario, dashboard, filtrosDashboard)
        VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?);
    `;
    var resultado = await database.executar(instrucaoSql, [
        a.nome, a.periodo, a.anoInicio, a.anoFim, await idGeneroPrincipal(generos),
        JSON.stringify(a.caracteristicas), a.totalMusicas, idFuncionario,
        a.dashboard, JSON.stringify(a.filtrosDashboard || {})
    ]);
    await salvarGeneros(resultado.insertId, generos);
    return resultado;
}

async function atualizar(id, a, idFuncionario) {
    var generos = a.generos || [];
    var instrucaoSql = `
        UPDATE metricaDash SET
            nome = ?, periodo = ?, anoInicio = ?, anoFim = ?, fkGenero = ?,
            caracteristicas = ?, totalMusicas = ?, dashboard = ?, filtrosDashboard = ?
        WHERE id = ? AND fkFuncionario = ?;
    `;
    var resultado = await database.executar(instrucaoSql, [
        a.nome, a.periodo, a.anoInicio, a.anoFim, await idGeneroPrincipal(generos),
        JSON.stringify(a.caracteristicas), a.totalMusicas,
        a.dashboard, JSON.stringify(a.filtrosDashboard || {}), id, idFuncionario
    ]);
    if (resultado.affectedRows > 0) {
        await salvarGeneros(id, generos);
    }
    return resultado;
}

function excluir(id, idFuncionario) {
    var instrucaoSql = `DELETE FROM metricaDash WHERE id = ? AND fkFuncionario = ?;`;
    return database.executar(instrucaoSql, [id, idFuncionario]);
}

function listarGeneros() {
    var instrucaoSql = `
        SELECT g.nome AS genero, COUNT(*) AS total
        FROM musicaBD m
        JOIN genero g ON g.id = m.fkGenero
        WHERE g.nome <> 'Outros'
        GROUP BY g.id, g.nome
        ORDER BY total DESC, g.nome ASC;
    `;
    return database.executar(instrucaoSql);
}

function montarFiltro(filtros) {
    var condicoes = [];
    var valores = [];

    var faixas = filtros.caracteristicas || {};
    for (var coluna in faixas) {
        if (!CARACTERISTICAS[coluna]) continue;
        condicoes.push("s." + coluna + " BETWEEN ? AND ?");
        valores.push(faixas[coluna][0], faixas[coluna][1]);
    }

    if (filtros.generos && filtros.generos.length) {
        condicoes.push("g.nome IN (?)");
        valores.push(filtros.generos);
    }

    if (filtros.anoInicio && filtros.anoFim) {
        condicoes.push("m.anoLancamento BETWEEN ? AND ?");
        valores.push(filtros.anoInicio, filtros.anoFim);
    }

    var filtrosProprios = FILTROS_POR_DASHBOARD[filtros.dashboard];
    if (filtrosProprios) {
        var extras = filtrosProprios.condicoes(filtros.filtrosDashboard);
        condicoes = condicoes.concat(extras.lista);
        valores = valores.concat(extras.valores);
    }

    return {
        where: condicoes.length ? "WHERE " + condicoes.join(" AND ") : "",
        valores: valores
    };
}

// Usado pelas dashboards abertas a partir de uma análise (?analise=ID):
// "cte" é uma CTE "base" com os ids das músicas que passam nos filtros da análise,
// e "em(coluna)" gera a condição que limita a consulta a elas.
// Sem análise (ou sem filtros), nada muda nas consultas.
//
// "video(apelido)" gera as condições sobre os vídeos do YouTube (clipe, views...),
// para usar nas consultas que leem a youtubeBD.
function baseDaAnalise(analise) {
    var semFiltro = { cte: "", valores: [], em: function () { return ""; }, video: function () { return ""; } };
    if (!analise) return semFiltro;

    var filtro = montarFiltro(analise);
    if (!filtro.where) return semFiltro;

    var filtrosProprios = FILTROS_POR_DASHBOARD[analise.dashboard];

    return {
        video: function (apelido) {
            return filtrosProprios ? filtrosProprios.condicoesVideo(analise.filtrosDashboard, apelido) : "";
        },
        cte: `
            WITH base AS (
                SELECT DISTINCT m.id
                FROM spotifyBD s
                JOIN musicaBD m ON m.id = s.fkMusicaBD
                LEFT JOIN genero g ON g.id = m.fkGenero
                ${filtro.where}
            )`,
        valores: filtro.valores,
        em: function (coluna) { return ` AND ${coluna} IN (SELECT id FROM base)`; }
    };
}

function contarMusicas(filtros) {
    var filtro = montarFiltro(filtros);
    var instrucaoSql = `
        SELECT COUNT(DISTINCT CONCAT(m.nome, '|', IFNULL((
            SELECT MIN(a.nome)
              FROM musicaArtistaBD ma
              JOIN artistaBD a ON a.id = ma.fkArtistaBD
             WHERE ma.fkMusicaBD = m.id), ''))) AS total
        FROM spotifyBD s
        JOIN musicaBD m ON m.id = s.fkMusicaBD
        LEFT JOIN genero g ON g.id = m.fkGenero
        ${filtro.where};
    `;
    return database.executar(instrucaoSql, filtro.valores);
}

function listarMusicasFiltradas(filtros) {
    var filtro = montarFiltro(filtros);
    var instrucaoSql = `
        SELECT
            m.id,
            m.nome AS titulo,
            g.nome AS genero,
            m.anoLancamento,
            (SELECT MIN(a.nome)
               FROM musicaArtistaBD ma
               JOIN artistaBD a ON a.id = ma.fkArtistaBD
              WHERE ma.fkMusicaBD = m.id) AS artista,
            s.dancabilidade, s.energia, s.tonalidade, s.acustica,
            s.vivicidade, s.valenciaPositividade, s.tempoBPM,
            CAST(s.duracaoMs AS DECIMAL(20)) AS duracaoMs,
            CAST(s.fluxo AS DECIMAL(20)) AS streams,
            (SELECT MAX(CAST(y.visitas AS DECIMAL(20)))
               FROM youtubeBD y
              WHERE y.fkMusicaBD = m.id) AS views
        FROM spotifyBD s
        JOIN musicaBD m ON m.id = s.fkMusicaBD
        LEFT JOIN genero g ON g.id = m.fkGenero
        ${filtro.where}
        ORDER BY views DESC;
    `;
    return database.executar(instrucaoSql, filtro.valores);
}

module.exports = {
    listar, buscarPorId, cadastrar, atualizar, excluir,
    listarGeneros, contarMusicas, listarMusicasFiltradas, montarFiltro, cargoDoFuncionario,
    baseDaAnalise, FILTROS_POR_DASHBOARD
};