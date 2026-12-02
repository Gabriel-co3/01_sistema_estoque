const { obterPool } = require('./conexao');

const LIMITE = 1000;

function filtrosProdutos(f) {
  const regras = [];
  const parametros = [];

  if (f.idCategoria !== null) {
    regras.push('p.id_categoria = ?');
    parametros.push(f.idCategoria);
  }

  if (f.idProduto !== null) {
    regras.push('p.id_produto = ?');
    parametros.push(f.idProduto);
  }

  if (f.situacao === 'baixo') {
    regras.push(
      'p.estoque_atual <= p.estoque_minimo'
    );
  }

  if (f.situacao === 'zerado') {
    regras.push('p.estoque_atual = 0');
  }

  return {
    sql: regras.length
      ? ' WHERE ' + regras.join(' AND ')
      : '',
    parametros
  };
}

function filtrosMovimentacoes(f) {
  const regras = [];
  const parametros = [];

  if (f.idCategoria !== null) {
    regras.push('p.id_categoria = ?');
    parametros.push(f.idCategoria);
  }

  if (f.idProduto !== null) {
    regras.push('m.id_produto = ?');
    parametros.push(f.idProduto);
  }

  if (f.inicio !== null) {
    regras.push('m.data_movimentacao >= ?');
    parametros.push(f.inicio + ' 00:00:00');
  }

  if (f.fim !== null) {
    regras.push('m.data_movimentacao < ?');
    parametros.push(f.fim + ' 23:59:59.999999');
  }

  return {
    sql: regras.length
      ? ' WHERE ' + regras.join(' AND ')
      : '',
    parametros
  };
}

async function obterOpcoes() {
  const pool = obterPool();

  const [categorias] = await pool.execute(
    `SELECT id_categoria, nome_categoria
     FROM categorias_tb
     ORDER BY nome_categoria`
  );

  const [produtos] = await pool.execute(
    `SELECT id_produto, nome_produto,
            id_categoria
     FROM produtos_tb
     ORDER BY nome_produto`
  );

  return { categorias, produtos };
}

async function indicadoresProdutos(f) {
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
       ), 0) AS valor_estoque,

       COALESCE(SUM(
         CASE WHEN p.data_vencimento
           BETWEEN CURDATE()
           AND DATE_ADD(
             CURDATE(), INTERVAL 30 DAY
           )
         THEN 1 ELSE 0 END
       ), 0) AS vencimentos
     FROM produtos_tb AS p
     ${filtro.sql}`,
    filtro.parametros
  );

  return linhas[0];
}

async function indicadoresMovimentacoes(f) {
  const filtro = filtrosMovimentacoes(f);

  const [linhas] = await obterPool().execute(
    `SELECT
       COUNT(*) AS total_movimentacoes,

       COALESCE(SUM(
         CASE WHEN m.tipo_movimentacao =
           'ENTRADA'
         THEN m.quantidade ELSE 0 END
       ), 0) AS entradas,

       COALESCE(SUM(
         CASE WHEN m.tipo_movimentacao =
           'SAIDA'
         THEN m.quantidade ELSE 0 END
       ), 0) AS saidas
     FROM movimentacoes_tb AS m
     INNER JOIN produtos_tb AS p
       ON p.id_produto = m.id_produto
     ${filtro.sql}`,
    filtro.parametros
  );

  return linhas[0];
}

async function listarProdutos(f) {
  const filtro = filtrosProdutos(f);

  const [linhas] = await obterPool().execute(
    `SELECT
       p.id_produto,
       p.nome_produto,
       c.nome_categoria,
       p.codigo_barras,
       p.estoque_atual,
       p.estoque_minimo,
       p.preco_custo,
       p.preco_venda,
       p.estoque_atual * p.preco_custo
         AS valor_custo_total,
       DATE_FORMAT(
         p.data_vencimento,
         '%d/%m/%Y'
       ) AS vencimento
     FROM produtos_tb AS p
     INNER JOIN categorias_tb AS c
       ON c.id_categoria = p.id_categoria
     ${filtro.sql}
     ORDER BY p.nome_produto, p.id_produto
     LIMIT ${LIMITE + 1}`,
    filtro.parametros
  );

  return {
    linhas: linhas.slice(0, LIMITE),
    truncado: linhas.length > LIMITE
  };
}

async function listarMovimentacoes(f) {
  const filtro = filtrosMovimentacoes(f);

  const [linhas] = await obterPool().execute(
    `SELECT
       m.id_movimentacao,
       DATE_FORMAT(
         m.data_movimentacao,
         '%d/%m/%Y %H:%i'
       ) AS data_formatada,
       p.nome_produto,
       c.nome_categoria,
       u.nome_usuario,
       m.tipo_movimentacao,
       m.quantidade,
       m.estoque_anterior,
       m.estoque_posterior,
       m.observacao
     FROM movimentacoes_tb AS m
     INNER JOIN produtos_tb AS p
       ON p.id_produto = m.id_produto
     INNER JOIN categorias_tb AS c
       ON c.id_categoria = p.id_categoria
     INNER JOIN usuarios_tb AS u
       ON u.id_usuario = m.id_usuario
     ${filtro.sql}
     ORDER BY
       m.data_movimentacao DESC,
       m.id_movimentacao DESC
     LIMIT ${LIMITE + 1}`,
    filtro.parametros
  );

  return {
    linhas: linhas.slice(0, LIMITE),
    truncado: linhas.length > LIMITE
  };
}

async function consultarRelatorio(f) {
  const [
    produtos,
    movimentacoes,
    indicadores,
    totaisMovimentacoes
  ] = await Promise.all([
    listarProdutos(f),
    listarMovimentacoes(f),
    indicadoresProdutos(f),
    indicadoresMovimentacoes(f)
  ]);

  return {
    produtos,
    movimentacoes,
    indicadores,
    totaisMovimentacoes
  };
}

module.exports = {
  obterOpcoes,
  listarProdutos,
  listarMovimentacoes,
  consultarRelatorio
};