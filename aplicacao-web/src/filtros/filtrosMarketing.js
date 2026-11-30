var base = require("./filtrosDashboard");

var OPCOES = {
    viewsMin: {
        rotulo: "Views mínimas no YouTube",
        prefixoTag: "Views ",
        valores: [
            { valor: 0, rotulo: "Todas" },
            { valor: 1000000, rotulo: "1 mi+" },
            { valor: 10000000, rotulo: "10 mi+" },
            { valor: 100000000, rotulo: "100 mi+" },
            { valor: 1000000000, rotulo: "1 bi+" }
        ]
    },
    engajamentoMin: {
        rotulo: "Engajamento mínimo (curtidas + comentários ÷ views)",
        prefixoTag: "Engajamento ",
        valores: [
            { valor: 0, rotulo: "Todos" },
            { valor: 0.5, rotulo: "0,5%+" },
            { valor: 1, rotulo: "1%+" },
            { valor: 2, rotulo: "2%+" },
            { valor: 5, rotulo: "5%+" }
        ]
    }
};

function montarCondicao(chave, valor) {
    if (chave == "viewsMin") {
        return {
            sql: "EXISTS (SELECT 1 FROM youtubeBD yv WHERE yv.fkMusicaBD = m.id AND yv.visitas >= ?)",
            valores: [valor]
        };
    }
    if (chave == "engajamentoMin") {
        return {
            sql: "EXISTS (SELECT 1 FROM youtubeBD ye WHERE ye.fkMusicaBD = m.id AND ye.visitas > 0 " +
                "AND (IFNULL(ye.curtidas, 0) + IFNULL(ye.comentarios, 0)) / ye.visitas * 100 >= ?)",
            valores: [valor]
        };
    }
    return null;
}

function condicaoVideo(chave, valor, alias) {
    if (chave == "viewsMin") return alias + ".visitas >= " + Number(valor);
    if (chave == "engajamentoMin") {
        return "(" + alias + ".visitas > 0 AND (IFNULL(" + alias + ".curtidas, 0) + IFNULL(" + alias +
            ".comentarios, 0)) / " + alias + ".visitas * 100 >= " + Number(valor) + ")";
    }
    return null;
}

module.exports = base.criar(OPCOES, montarCondicao, condicaoVideo);
