'use strict';

const { obterPool } = require('./conexao');

function criarFiltros(f) {
  const condicoes = [];
  const valores = [];

  condicoes.push('h.data_hora >= ?');
  valores.push(f.inicio);

  condicoes.push(
    'h.data_hora < DATE_ADD(?, INTERVAL 1 DAY)'
  );
  valores.push(f.fim);

  if (f.idUsuario !== null) {
    condicoes.push('h.id_usuario = ?');
    valores.push(f.idUsuario);
  }

  if (f.acao !== '') {
    condicoes.push('h.acao = ?');
    valores.push(f.acao);
  }

  if (f.entidade !== '') {
    condicoes.push('h.entidade = ?');
    valores.push(f.entidade);
  }

  if (f.resultado !== '') {
    condicoes.push('h.resultado = ?');
    valores.push(f.resultado);
  }

  if (f.busca !== '') {
    condicoes.push(
      '(h.descricao LIKE ? OR h.acao LIKE ?)'
    );

    const termo = '%' +
      f.busca.replace(/[!%_]/g, '!$&') +
      '%';

    valores.push(termo, termo);
  }

  return {
    where: ' WHERE ' + condicoes.join(' AND '),
    valores
  };
}

async function obterOpcoes() {
  const pool = obterPool();

  const [
    [usuarios],
    [acoes],
    [entidades],
    [resultados]
  ] = await Promise.all([
    pool.execute(
      `SELECT id_usuario, nome_usuario
       FROM usuarios_tb
       ORDER BY nome_usuario`
    ),
    pool.execute(
      `SELECT DISTINCT acao
       FROM historico_tb
       WHERE acao IS NOT NULL
       ORDER BY acao`
    ),
    pool.execute(
      `SELECT DISTINCT entidade
       FROM historico_tb
       WHERE entidade IS NOT NULL
       ORDER BY entidade`
    ),
    pool.execute(
      `SELECT DISTINCT resultado
       FROM historico_tb
       WHERE resultado IS NOT NULL
       ORDER BY resultado`
    )
  ]);

  return {
    usuarios,
    acoes,
    entidades,
    resultados
  };
}

async function consultarIndicadores(f) {
  const filtro = criarFiltros(f);

  const [linhas] = await obterPool().execute(
    `SELECT
       COUNT(*) AS total_eventos,

       COUNT(DISTINCT h.id_usuario)
         AS usuarios_distintos,

       COALESCE(SUM(
         CASE WHEN h.resultado = 'SUCESSO'
         THEN 1 ELSE 0 END
       ), 0) AS sucessos,

       COALESCE(SUM(
         CASE WHEN
           h.resultado IS NOT NULL
           AND h.resultado <> 'SUCESSO'
         THEN 1 ELSE 0 END
       ), 0) AS outros_resultados

     FROM historico_tb AS h
     ${filtro.where}`,
    filtro.valores
  );

  return linhas[0];
}

async function consultarRegistros(f) {
  const filtro = criarFiltros(f);
  const deslocamento =
    (f.pagina - 1) * f.limite;

  const [linhas] = await obterPool().execute(
    `SELECT
       h.id_historico,
       h.id_usuario,

       COALESCE(
         u.nome_usuario,
         'Usuário não identificado'
       ) AS nome_usuario,

       h.acao,
       h.descricao,
       h.entidade,
       h.id_registro,
       h.resultado,

       DATE_FORMAT(
         h.data_hora,
         '%d/%m/%Y %H:%i:%s'
       ) AS data_formatada

     FROM historico_tb AS h
     LEFT JOIN usuarios_tb AS u
       ON u.id_usuario = h.id_usuario

     ${filtro.where}

     ORDER BY
       h.data_hora DESC,
       h.id_historico DESC

     LIMIT ? OFFSET ?`,
    [
      ...filtro.valores,
      f.limite,
      deslocamento
    ]
  );

  return linhas;
}

async function consultarAuditoria(f) {
  const [indicadores, registros] =
    await Promise.all([
      consultarIndicadores(f),
      consultarRegistros(f)
    ]);

  const total = Number(
    indicadores.total_eventos || 0
  );

  return {
    indicadores,
    registros,
    paginacao: {
      pagina: f.pagina,
      limite: f.limite,
      total,
      totalPaginas: Math.max(
        1,
        Math.ceil(total / f.limite)
      )
    }
  };
}

module.exports = {
  obterOpcoes,
  consultarAuditoria
};