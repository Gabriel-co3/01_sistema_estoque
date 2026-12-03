'use strict';
const { obterPool } = require('./conexao');
function filtrosProdutos(f) {
  const partes = [];
  const valores = [];
  if (f.idCategoria !== null) {
    partes.push('p.id_categoria = ?');
    valores.push(f.idCategoria);
  }
  return {
    where: partes.length
      ? ' WHERE ' + partes.join(' AND ')
      : '',
    valores
  };
}
function filtrosMovimentos(f) {
  const partes = [];
  const valores = [];
  if (f.idCategoria !== null) {
    partes.push('p.id_categoria = ?');
    valores.push(f.idCategoria);
  }
  partes.push('m.data_movimentacao >= ?');
  valores.push(f.inicio + ' 00:00:00');
  partes.push(
    'm.data_movimentacao < DATE_ADD(?, INTERVAL 1 DAY)'
  );
  valores.push(f.fim);
  return {
    where: ' WHERE ' + partes.join(' AND '),
    valores
  };
}
async function listarCategorias() {
  const [linhas] = await obterPool().execute(
    `SELECT id_categoria, nome_categoria
     FROM categorias_tb
     ORDER BY nome_categoria`
  );
  return linhas;
}
async function consultarIndicadores(f) {
  const filtro = filtrosProdutos(f);
  const [linhas] = await obterPool().execute(
    `SELECT
       COUNT(*) AS total_produtos,
       COALESCE(SUM(
         CASE WHEN p.estoque_atual = 0
         THEN 1 ELSE 0 END
       ), 0) AS zerados,
       COALESCE(SUM(
         CASE WHEN
           p.estoque_atual <= p.estoque_minimo
         THEN 1 ELSE 0 END
       ), 0) AS estoque_baixo,
       COALESCE(SUM(
         p.estoque_atual * p.preco_custo
       ), 0) AS valor_custo,
       COALESCE(SUM(
         p.estoque_atual * p.preco_venda
       ), 0) AS potencial_venda,
       COALESCE(SUM(
         CASE
           WHEN p.data_vencimento
             BETWEEN CURDATE()
             AND DATE_ADD(
               CURDATE(), INTERVAL 30 DAY
             )
           THEN 1 ELSE 0
         END
       ), 0) AS vencimentos
     FROM produtos_tb AS p
     ${filtro.where}`,
    filtro.valores
  );
  return linhas[0];
}
async function consultarCategorias(f) {
  const valores = [];
  let condicao = '';
  if (f.idCategoria !== null) {
    condicao = 'WHERE c.id_categoria = ?';
    valores.push(f.idCategoria);
  }
  const [linhas] = await obterPool().execute(
    `SELECT
       c.id_categoria,
       c.nome_categoria,
       COUNT(p.id_produto) AS total_produtos,
       COALESCE(
         SUM(p.estoque_atual), 0
       ) AS total_unidades
     FROM categorias_tb AS c
     LEFT JOIN produtos_tb AS p
       ON p.id_categoria = c.id_categoria
     ${condicao}
     GROUP BY
       c.id_categoria,
       c.nome_categoria
     ORDER BY
       total_produtos DESC,
       c.nome_categoria
     LIMIT 12`,
    valores
  );
  return linhas;
}
async function consultarMovimentos(f) {
  const filtro = filtrosMovimentos(f);
  const [linhas] = await obterPool().execute(
    `SELECT
       COUNT(*) AS operacoes,
       COALESCE(SUM(
         CASE WHEN
           m.tipo_movimentacao = 'ENTRADA'
         THEN m.quantidade ELSE 0 END
       ), 0) AS entradas,
       COALESCE(SUM(
         CASE WHEN
           m.tipo_movimentacao = 'SAIDA'
         THEN m.quantidade ELSE 0 END
       ), 0) AS saidas
     FROM movimentacoes_tb AS m
     INNER JOIN produtos_tb AS p
       ON p.id_produto = m.id_produto
     ${filtro.where}`,
    filtro.valores
  );
  return linhas[0];
}
async function consultarSerieDiaria(f) {
  const filtro = filtrosMovimentos(f);
  const [linhas] = await obterPool().execute(
    `SELECT
       DATE_FORMAT(
         m.data_movimentacao, '%Y-%m-%d'
       ) AS dia,
       COALESCE(SUM(
         CASE
           WHEN m.tipo_movimentacao = 'ENTRADA'
           THEN m.quantidade
           ELSE 0
         END
       ), 0) AS entradas,
       COALESCE(SUM(
         CASE
           WHEN m.tipo_movimentacao = 'SAIDA'
           THEN m.quantidade
           ELSE 0
         END
       ), 0) AS saidas
     FROM movimentacoes_tb AS m
     INNER JOIN produtos_tb AS p
       ON p.id_produto = m.id_produto
     ${filtro.where}
     GROUP BY
       DATE_FORMAT(
         m.data_movimentacao, '%Y-%m-%d'
       )
     ORDER BY dia`,
    filtro.valores
  );
  return linhas;
}
async function consultarAlertas(f) {
  const filtro = filtrosProdutos(f);
  const [linhas] = await obterPool().execute(
    `SELECT
       p.id_produto,
       p.nome_produto,
       c.nome_categoria,
       p.estoque_atual,
       p.estoque_minimo,
       DATE_FORMAT(
         p.data_vencimento,
         '%d/%m/%Y'
       ) AS vencimento,
       CASE
         WHEN p.estoque_atual = 0
           THEN 'ZERADO'
         WHEN p.estoque_atual <=
              p.estoque_minimo
           THEN 'BAIXO'
         WHEN p.data_vencimento
           < CURDATE()
           THEN 'VENCIDO'
         WHEN p.data_vencimento
           <= DATE_ADD(
             CURDATE(), INTERVAL 30 DAY
           )
           THEN 'VENCENDO'
         ELSE 'NORMAL'
       END AS situacao
     FROM produtos_tb AS p
     INNER JOIN categorias_tb AS c
       ON c.id_categoria = p.id_categoria
     ${filtro.where
       ? filtro.where + ' AND '
       : ' WHERE '}
     (
       p.estoque_atual <= p.estoque_minimo
       OR (
         p.data_vencimento IS NOT NULL
         AND p.data_vencimento <=
             DATE_ADD(
               CURDATE(), INTERVAL 30 DAY
             )
       )
     )
     ORDER BY
       CASE WHEN p.estoque_atual = 0
         THEN 0
         WHEN p.estoque_atual <=
              p.estoque_minimo
         THEN 1
         ELSE 2
       END,
       p.data_vencimento,
       p.nome_produto
     LIMIT 30`,
    filtro.valores
  );
  return linhas;
}
async function consultarRanking(f) {
  const filtro = filtrosMovimentos(f);
  const [linhas] = await obterPool().execute(
    `SELECT
       p.nome_produto,
       COALESCE(SUM(
         CASE WHEN
           m.tipo_movimentacao = 'SAIDA'
         THEN m.quantidade ELSE 0 END
       ), 0) AS total_saidas
     FROM movimentacoes_tb AS m
     INNER JOIN produtos_tb AS p
       ON p.id_produto = m.id_produto
     ${filtro.where}
     GROUP BY
       p.id_produto,
       p.nome_produto
     HAVING total_saidas > 0
     ORDER BY
       total_saidas DESC,
       p.nome_produto
     LIMIT 5`,
    filtro.valores
  );
  return linhas;
}
async function consultarDashboard(f) {
  console.log('[DASHBOARD] Filtros:', f);
  const tarefas = [
    ['Indicadores', consultarIndicadores(f)],
    ['Categorias', consultarCategorias(f)],
    ['Movimentações', consultarMovimentos(f)],
    ['Série diária', consultarSerieDiaria(f)],
    ['Alertas', consultarAlertas(f)],
    ['Ranking', consultarRanking(f)]
  ];
  const resultados = await Promise.allSettled(
    tarefas.map(tarefa => tarefa[1])
  );
  let encontrouErro = false;
  resultados.forEach((resultado, indice) => {
    const nome = tarefas[indice][0];
    if (resultado.status === 'fulfilled') {
      console.log(`[DASHBOARD] OK: ${nome}`);
    } else {
      encontrouErro = true;
      console.error(
        `[DASHBOARD] FALHOU: ${nome}`,
        resultado.reason
      );
    }
  });
  if (encontrouErro) {
    throw new Error(
      'FALHA_NAS_CONSULTAS_DASHBOARD'
    );
  }
  const [
    indicadores,
    categorias,
    movimentacoes,
    serieDiaria,
    alertas,
    ranking
  ] = resultados.map(resultado => resultado.value);
  return {
    indicadores,
    categorias,
    movimentacoes,
    serieDiaria,
    alertas,
    ranking,
    periodo: {
      inicio: f.inicio,
      fim: f.fim
    }
  };
}
module.exports = {
  listarCategorias,
  consultarDashboard
};