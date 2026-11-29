var database = require("../database/config");
var metricaModel = require("./metricaModel");

var montarBase = metricaModel.baseDaAnalise;

function melhorEngajamento(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
        ${base.cte}
        SELECT m.nome,
               y.visitas + 0 AS views,
               y.curtidas AS likes,
               y.curtidas / (y.visitas + 0) * 100 AS taxa,
               (SELECT AVG(y2.curtidas / (y2.visitas + 0)) * 100
                FROM youtubeBD y2
                WHERE y2.visitas + 0 > 0 ${base.em("y2.fkMusicaBD")}${base.video("y2")}) AS mediaBase
        FROM youtubeBD y
        JOIN musicaBD m ON m.id = y.fkMusicaBD
        WHERE y.visitas + 0 >= 1000000 ${base.em("y.fkMusicaBD")}${base.video("y")}
        ORDER BY y.curtidas / (y.visitas + 0) DESC
        LIMIT 1;
    `;
    return database.executar(instrucaoSql, base.valores);
}

function desbalanceio(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
        ${base.cte}
        SELECT m.nome,
               y.visitas + 0 AS views,
               s.fluxo + 0 AS streams
        FROM musicaBD m
        JOIN youtubeBD y ON y.fkMusicaBD = m.id
        JOIN spotifyBD s ON s.fkMusicaBD = m.id
        WHERE y.visitas + 0 >= 1000000 AND s.fluxo + 0 >= 1000000 ${base.em("m.id")}${base.video("y")}
        ORDER BY GREATEST(y.visitas + 0, s.fluxo + 0) / LEAST(y.visitas + 0, s.fluxo + 0) DESC
        LIMIT 1;
    `;
    return database.executar(instrucaoSql, base.valores);
}

function engajamentoClipe(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
        ${base.cte}
        SELECT videoOficial AS clipe,
               SUM(IFNULL(curtidas, 0) + IFNULL(comentarios, 0)) / SUM(visitas + 0) * 100 AS taxa
        FROM youtubeBD
        WHERE visitas + 0 > 0 ${base.em("fkMusicaBD")}${base.video("youtubeBD")}
        GROUP BY videoOficial;
    `;
    return database.executar(instrucaoSql, base.valores);
}

function engajamentoFeat(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
        ${base.cte}
        SELECT IF(a.qtd > 1, 1, 0) AS feat,
               SUM(IFNULL(y.curtidas, 0) + IFNULL(y.comentarios, 0)) / SUM(y.visitas + 0) * 100 AS taxa
        FROM youtubeBD y
        JOIN (SELECT fkMusicaBD, COUNT(*) AS qtd
              FROM musicaArtistaBD
              GROUP BY fkMusicaBD) a ON a.fkMusicaBD = y.fkMusicaBD
        WHERE y.visitas + 0 > 0 ${base.em("y.fkMusicaBD")}${base.video("y")}
        GROUP BY IF(a.qtd > 1, 1, 0);
    `;
    return database.executar(instrucaoSql, base.valores);
}

function mediaPlataformas(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
    ${base.cte}
    SELECT
         spotify,
         youtube,
         CASE WHEN youtube > spotify THEN 'YouTube' ELSE 'Spotify' END AS plataforma,
         (ABS(youtube - spotify) / LEAST(youtube, spotify)) * 100 AS porcentagem
     FROM (
         SELECT
             (SELECT SUM(fluxo) FROM spotifyBD
                 WHERE fkMusicaBD IN (SELECT fkMusicaBD FROM youtubeBD) ${base.em("fkMusicaBD")}) AS spotify,
             (SELECT SUM(visitas) FROM youtubeBD
                 WHERE fkMusicaBD IN (SELECT fkMusicaBD FROM spotifyBD) ${base.em("fkMusicaBD")}${base.video("youtubeBD")}) AS youtube
     ) AS totais`;

    return database.executar(instrucaoSql, base.valores);
}

function topYoutube(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
        ${base.cte}
        SELECT m.nome,
               y.visitas + 0 AS views,
               y.curtidas AS likes
        FROM youtubeBD y
        JOIN musicaBD m ON m.id = y.fkMusicaBD
        WHERE y.visitas + 0 > 0 ${base.em("y.fkMusicaBD")}${base.video("y")}
        ORDER BY y.visitas + 0 DESC
        LIMIT 30;
    `;
    return database.executar(instrucaoSql, base.valores);
}

function topSpotify(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
        ${base.cte}
        SELECT m.nome,
               s.fluxo + 0 AS streamings
        FROM spotifyBD s
        JOIN musicaBD m ON m.id = s.fkMusicaBD
        WHERE s.fluxo + 0 > 0 ${base.em("s.fkMusicaBD")}
        ORDER BY s.fluxo + 0 DESC
        LIMIT 30;
    `;
    return database.executar(instrucaoSql, base.valores);
}


function tiposLancamento(analise) {
    var base = montarBase(analise);
    var instrucaoSql = `
        ${base.cte}
        SELECT CONCAT(IF(a.qtd > 1, 'Feat', 'Solo'), ' - ',
                      IF(al.qtd = 1, 'Single', 'Álbum')) AS grupo,
               COUNT(DISTINCT m.id) AS quantidade,
               SUM(y.visitas + 0) AS totalViews
        FROM musicaBD m
        JOIN youtubeBD y ON y.fkMusicaBD = m.id
        JOIN (SELECT fkMusicaBD, COUNT(*) AS qtd
              FROM musicaArtistaBD
              GROUP BY fkMusicaBD) a ON a.fkMusicaBD = m.id
        JOIN (SELECT fkAlbumBD, COUNT(*) AS qtd
              FROM musicaBD
              GROUP BY fkAlbumBD) al ON al.fkAlbumBD = m.fkAlbumBD
        WHERE y.visitas + 0 > 0 ${base.em("m.id")}${base.video("y")}
        GROUP BY grupo;
    `;
    return database.executar(instrucaoSql, base.valores);
}

module.exports = {
    melhorEngajamento,
    desbalanceio,
    engajamentoClipe,
    engajamentoFeat,
    mediaPlataformas,
    topYoutube,
    topSpotify,
    tiposLancamento
};
