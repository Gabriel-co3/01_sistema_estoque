const { obterPool } = require('./conexao');

async function registrarHistorico(
  conexao, idUsuario, acao, descricao, idRegistro
) {
  await conexao.execute(
    `INSERT INTO historico_tb
     (id_usuario, acao, descricao, entidade,
      id_registro, resultado)
     VALUES (?, ?, ?, 'categorias_tb', ?, 'SUCESSO')`,
    [idUsuario, acao, descricao, idRegistro]
  );
}

async function listarCategorias() {
  const [linhas] = await obterPool().execute(
    `SELECT id_categoria, nome_categoria,
            descricao_categoria, data_cadastro
     FROM categorias_tb
     ORDER BY nome_categoria, id_categoria`
  );

  return linhas;
}

async function cadastrarCategoria(
  dados, idAdministrador
) {
  const conexao = await obterPool().getConnection();

  try {
    await conexao.beginTransaction();

    const [resultado] = await conexao.execute(
      `INSERT INTO categorias_tb
       (nome_categoria, descricao_categoria)
       VALUES (?, ?)`,
      [dados.nome, dados.descricao]
    );

    await registrarHistorico(
      conexao,
      idAdministrador,
      'CATEGORIA_CRIADA',
      'Categoria cadastrada',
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

async function atualizarCategoria(
  id, dados, idAdministrador
) {
  const conexao = await obterPool().getConnection();

  try {
    await conexao.beginTransaction();

    const [resultado] = await conexao.execute(
      `UPDATE categorias_tb
       SET nome_categoria = ?,
           descricao_categoria = ?
       WHERE id_categoria = ?`,
      [dados.nome, dados.descricao, id]
    );

    if (resultado.affectedRows !== 1) {
      throw new Error('CATEGORIA_NAO_ENCONTRADA');
    }

    await registrarHistorico(
      conexao,
      idAdministrador,
      'CATEGORIA_ATUALIZADA',
      'Categoria atualizada',
      id
    );

    await conexao.commit();

    return true;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

async function excluirCategoria(
  id, idAdministrador
) {
  const conexao = await obterPool().getConnection();

  try {
    await conexao.beginTransaction();

    const [categorias] = await conexao.execute(
      `SELECT id_categoria
       FROM categorias_tb
       WHERE id_categoria = ?
       FOR UPDATE`,
      [id]
    );

    if (categorias.length !== 1) {
      throw new Error('CATEGORIA_NAO_ENCONTRADA');
    }

    const [produtos] = await conexao.execute(
      `SELECT COUNT(*) AS total
       FROM produtos_tb
       WHERE id_categoria = ?`,
      [id]
    );

    if (Number(produtos[0].total) > 0) {
      throw new Error('CATEGORIA_COM_PRODUTOS');
    }

    const [resultado] = await conexao.execute(
      `DELETE FROM categorias_tb
       WHERE id_categoria = ?`,
      [id]
    );

    if (resultado.affectedRows !== 1) {
      throw new Error('CATEGORIA_NAO_ENCONTRADA');
    }

    await registrarHistorico(
      conexao,
      idAdministrador,
      'CATEGORIA_EXCLUIDA',
      'Categoria excluída',
      id
    );

    await conexao.commit();

    return true;
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

module.exports = {
  listarCategorias,
  cadastrarCategoria,
  atualizarCategoria,
  excluirCategoria
};