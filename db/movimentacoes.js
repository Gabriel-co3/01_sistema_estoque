'use strict';
const { obterPool } = require('./conexao');

async function listarProdutos() {
  const [linhas] = await obterPool().execute(
    `SELECT id_produto, nome_produto, estoque_atual, estoque_minimo
       FROM produtos_tb ORDER BY nome_produto, id_produto`
  );
  return linhas;
}

async function listarMovimentacoes(filtros) {
  const condicoes = [];
  const parametros = [];
  if (filtros.idProduto) {
    condicoes.push('m.id_produto = ?');
    parametros.push(filtros.idProduto);
  }
  if (filtros.tipo) {
    condicoes.push('m.tipo_movimentacao = ?');
    parametros.push(filtros.tipo);
  }
  if (filtros.inicio) {
    condicoes.push('m.data_movimentacao >= ?');
    parametros.push(`${filtros.inicio} 00:00:00`);
  }
  if (filtros.fim) {
    condicoes.push('m.data_movimentacao < DATE_ADD(?, INTERVAL 1 DAY)');
    parametros.push(filtros.fim);
  }
  const where = condicoes.length ? `WHERE ${condicoes.join(' AND ')}` : '';
  const limite = 100;
  const [linhas] = await obterPool().execute(
    `SELECT m.id_movimentacao, m.id_produto, p.nome_produto,
            m.id_usuario, u.nome_usuario, m.tipo_movimentacao,
            m.quantidade, m.estoque_anterior, m.estoque_posterior,
            m.observacao,
            DATE_FORMAT(m.data_movimentacao,'%d/%m/%Y %H:%i:%s') AS data_formatada
       FROM movimentacoes_tb AS m
       INNER JOIN produtos_tb AS p ON p.id_produto = m.id_produto
       INNER JOIN usuarios_tb AS u ON u.id_usuario = m.id_usuario
       ${where}
       ORDER BY m.id_movimentacao DESC LIMIT ${limite}`,
    parametros
  );
  return linhas;
}

async function registrarMovimentacao(dados, idUsuario) {
  const conexao = await obterPool().getConnection();
  try {
    await conexao.beginTransaction();
    const [produtos] = await conexao.execute(
      `SELECT id_produto, nome_produto, estoque_atual
         FROM produtos_tb WHERE id_produto = ? FOR UPDATE`,
      [dados.idProduto]
    );
    if (produtos.length !== 1) throw new Error('PRODUTO_NAO_ENCONTRADO');
    const anterior = Number(produtos[0].estoque_atual);
    if (!Number.isSafeInteger(anterior) || anterior < 0) {
      throw new Error('ESTOQUE_INVALIDO');
    }
    if (dados.tipo === 'SAIDA' && dados.quantidade > anterior) {
      throw new Error('ESTOQUE_INSUFICIENTE');
    }
    const posterior = dados.tipo === 'ENTRADA'
      ? anterior + dados.quantidade : anterior - dados.quantidade;
    if (!Number.isSafeInteger(posterior) || posterior > 2147483647) {
      throw new Error('ESTOQUE_INVALIDO');
    }
    const [alteracao] = await conexao.execute(
      'UPDATE produtos_tb SET estoque_atual = ? WHERE id_produto = ?',
      [posterior, dados.idProduto]
    );
    if (alteracao.affectedRows !== 1) throw new Error('PRODUTO_NAO_ENCONTRADO');
    const [insercao] = await conexao.execute(
      `INSERT INTO movimentacoes_tb
         (id_produto, id_usuario, tipo_movimentacao, quantidade,
          estoque_anterior, estoque_posterior, observacao)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [dados.idProduto, idUsuario, dados.tipo, dados.quantidade,
       anterior, posterior, dados.observacao]
    );
    await conexao.execute(
      `INSERT INTO historico_tb
         (id_usuario, acao, descricao, entidade, id_registro, resultado)
       VALUES (?, ?, ?, 'movimentacoes_tb', ?, 'SUCESSO')`,
      [idUsuario, dados.tipo === 'ENTRADA' ? 'ESTOQUE_ENTRADA' : 'ESTOQUE_SAIDA',
       `Produto ${dados.idProduto}; quantidade ${dados.quantidade}; saldo ${anterior} -> ${posterior}`,
       insercao.insertId]
    );
    await conexao.commit();
    return { idMovimentacao: insercao.insertId, estoqueAnterior: anterior, estoquePosterior: posterior };
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

module.exports = { listarProdutos, listarMovimentacoes, registrarMovimentacao };
