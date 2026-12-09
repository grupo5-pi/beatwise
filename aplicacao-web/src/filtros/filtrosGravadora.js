var base = require("./filtrosDashboard");

var OPCOES = {
    streamsMin: {
        rotulo: "Streams mínimos no Spotify",
        prefixoTag: "Streams ",
        valores: [
            { valor: 0, rotulo: "Todos" },
            { valor: 1000000, rotulo: "1 mi+" },
            { valor: 10000000, rotulo: "10 mi+" },
            { valor: 100000000, rotulo: "100 mi+" },
            { valor: 1000000000, rotulo: "1 bi+" }
        ]
    }
};

function montarCondicao(chave, valor) {
    if (chave == "streamsMin") return { sql: "s.fluxo >= ?", valores: [valor] };
    return null;
}

module.exports = base.criar(OPCOES, montarCondicao);
