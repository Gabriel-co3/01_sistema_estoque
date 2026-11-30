const { obterPool } = require('./conexao');

async function registrarHistorico(
  conexao, idUsuario, acao, descricao, idRegistro
) {
  await conexao.execute(
    `INSERT INTO historico_tb
       (id_usuario, acao, descricao, entidade,
        id_registro, resultado)
     VALUES (?, ?, ?, 'produtos_tb', ?, 'SUCESSO')`,
    [idUsuario, acao, descricao, idRegistro]
  );
}

async function listarProdutos() {
  const [linhas] = await obterPool().execute(
    `SELECT
       p.id_produto,
       p.id_categoria,
       c.nome_categoria,
       p.nome_produto,
       p.codigo_barras,
       p.preco_custo,
       p.preco_venda,
       p.estoque_atual,
       p.estoque_minimo,
       p.imagem,
       DATE_FORMAT(
         p.data_vencimento, '%Y-%m-%d'
       ) AS data_vencimento
     FROM produtos_tb AS p
     INNER JOIN categorias_tb AS c
       ON p.id_categoria = c.id_categoria
     ORDER BY p.id_produto DESC`
  );

  return linhas;
}

async function listarCategorias() {
  const [linhas] = await obterPool().execute(
    `SELECT id_categoria, nome_categoria
     FROM categorias_tb
     ORDER BY nome_categoria`
  );

  return linhas;
}

async function imagemVinculada(nome) {
  const [linhas] = await obterPool().execute(
    `SELECT id_produto
     FROM produtos_tb
     WHERE imagem = ?
     LIMIT 1`,
    [nome]
  );

  return linhas.length === 1;
}

async function cadastrarProduto(
  dados, imagem, idAdministrador
) {
  const conexao = await obterPool().getConnection();

  try {
    await conexao.beginTransaction();

    const [resultado] = await conexao.execute(
      `INSERT INTO produtos_tb
       (id_categoria, nome_produto, codigo_barras,
        preco_custo, preco_venda,
        estoque_atual, estoque_minimo,
        imagem, data_vencimento)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dados.idCategoria,
        dados.nome,
        dados.codigoBarras,
        dados.precoCusto,
        dados.precoVenda,
        dados.estoqueAtual,
        dados.estoqueMinimo,
        imagem,
        dados.vencimento
      ]
    );

    await registrarHistorico(
      conexao,
      idAdministrador,
      'PRODUTO_CRIADO',
      'Cadastro de produto',
      resultado.insertId
    );

    await conexao.commit();

    return resultado.insertId;

  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

async function atualizarProduto(
  id, dados, imagemNova, removerImagem,
  idAdministrador
) {
  const conexao = await obterPool().getConnection();

  try {
    await conexao.beginTransaction();

    const [linhas] = await conexao.execute(
      `SELECT imagem
       FROM produtos_tb
       WHERE id_produto = ?
       FOR UPDATE`,
      [id]
    );

    if (linhas.length !== 1) {
      throw new Error('PRODUTO_NAO_ENCONTRADO');
    }

    const imagemAnterior = linhas[0].imagem;

    let imagemFinal = imagemAnterior;

    if (removerImagem) imagemFinal = null;
    if (imagemNova) imagemFinal = imagemNova;

    await conexao.execute(
      `UPDATE produtos_tb
       SET id_categoria = ?,
           nome_produto = ?,
           codigo_barras = ?,
           preco_custo = ?,
           preco_venda = ?,
           estoque_atual = ?,
           estoque_minimo = ?,
           imagem = ?,
           data_vencimento = ?
       WHERE id_produto = ?`,
      [
        dados.idCategoria,
        dados.nome,
        dados.codigoBarras,
        dados.precoCusto,
        dados.precoVenda,
        dados.estoqueAtual,
        dados.estoqueMinimo,
        imagemFinal,
        dados.vencimento,
        id
      ]
    );

    await registrarHistorico(
      conexao,
      idAdministrador,
      'PRODUTO_ATUALIZADO',
      'Atualização de produto',
      id
    );

    await conexao.commit();

    return {
      imagemAnterior:
        imagemAnterior !== imagemFinal
          ? imagemAnterior
          : null
    };

  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

async function excluirProduto(id, idAdministrador) {
  const conexao = await obterPool().getConnection();

  try {
    await conexao.beginTransaction();

    const [linhas] = await conexao.execute(
      `SELECT imagem
       FROM produtos_tb
       WHERE id_produto = ?
       FOR UPDATE`,
      [id]
    );

    if (linhas.length !== 1) {
      throw new Error('PRODUTO_NAO_ENCONTRADO');
    }

    const [resultado] = await conexao.execute(
      `DELETE FROM produtos_tb
       WHERE id_produto = ?`,
      [id]
    );

    if (resultado.affectedRows !== 1) {
      throw new Error('PRODUTO_NAO_ENCONTRADO');
    }

    await registrarHistorico(
      conexao,
      idAdministrador,
      'PRODUTO_EXCLUIDO',
      'Exclusão de produto',
      id
    );

    await conexao.commit();

    return {
      imagemAnterior: linhas[0].imagem
    };

  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

module.exports = {
  listarProdutos,
  listarCategorias,
  imagemVinculada,
  cadastrarProduto,
  atualizarProduto,
  excluirProduto
};