const { ipcMain } = require('electron');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const { obterSessao } = require('../auth/sessao');
const { obterPool } = require('../db/conexao');
const categorias = require('../db/categorias');

function registrarCategoriasHandlers(obterJanela) {

  async function autorizar(evento) {
    const janela = obterJanela();

    if (
      !janela ||
      evento.sender !== janela.webContents ||
      evento.senderFrame !== janela.webContents.mainFrame
    ) {
      throw new Error('ORIGEM_INVALIDA');
    }

    let arquivo;

    try {
      arquivo = fileURLToPath(evento.senderFrame.url);
    } catch {
      throw new Error('ORIGEM_INVALIDA');
    }

    if (
      path.dirname(arquivo) !== path.resolve(__dirname, '..') ||
      path.basename(arquivo) !== 'categorias.html'
    ) {
      throw new Error('PAGINA_INVALIDA');
    }

    const sessao = obterSessao();

    if (!sessao) {
      throw new Error('LOGIN_NECESSARIO');
    }

    const idUsuario = Number(
      sessao.id ?? sessao.id_usuario
    );

    if (
      !Number.isSafeInteger(idUsuario) ||
      idUsuario < 1
    ) {
      throw new Error('SESSAO_INVALIDA');
    }

    const [linhas] = await obterPool().execute(
      `SELECT id_usuario
       FROM usuarios_tb
       WHERE id_usuario = ?
         AND nivel_usuario = 1
         AND ativo_usuario = 1`,
      [idUsuario]
    );

    if (linhas.length !== 1) {
      throw new Error('ACESSO_NEGADO');
    }

    return idUsuario;
  }

  function tratarErro(erro) {
    console.error(
      '[CATEGORIAS]',
      erro.code || erro.message
    );

    const mensagens = {
      ORIGEM_INVALIDA: 'Origem não autorizada.',
      PAGINA_INVALIDA: 'Página não autorizada.',
      LOGIN_NECESSARIO: 'Faça login novamente.',
      SESSAO_INVALIDA: 'Sessão inválida.',
      ACESSO_NEGADO: 'Acesso exclusivo do administrador.',
      CATEGORIA_NAO_ENCONTRADA: 'Categoria não encontrada.',
      CATEGORIA_COM_PRODUTOS:
        'Não é possível excluir uma categoria que possui produtos.',
      ER_DUP_ENTRY: 'Já existe uma categoria com esse nome.',
      ER_ROW_IS_REFERENCED_2:
        'Não é possível excluir uma categoria vinculada a produtos.'
    };

    return {
      ok: false,
      mensagem: mensagens[erro.code] ||
        mensagens[erro.message] ||
        'Não foi possível concluir a operação.'
    };
  }

  function validarDados(dados) {
    if (
      !dados ||
      typeof dados.nome !== 'string' ||
      typeof dados.descricao !== 'string'
    ) {
      throw new Error('DADOS_INVALIDOS');
    }

    const nome = dados.nome.trim();
    const descricao = dados.descricao.trim();

    if (
      nome.length < 2 ||
      nome.length > 80 ||
      descricao.length > 255
    ) {
      throw new Error('DADOS_INVALIDOS');
    }

    return { nome, descricao };
  }

  function validarId(valor) {
    const id = Number(valor);

    if (!Number.isSafeInteger(id) || id < 1) {
      throw new Error('ID_INVALIDO');
    }

    return id;
  }

  async function executar(evento, funcao) {
    try {
      const idAdministrador = await autorizar(evento);
      const dados = await funcao(idAdministrador);

      return { ok: true, dados };
    } catch (erro) {
      if (erro.message === 'DADOS_INVALIDOS') {
        return {
          ok: false,
          mensagem: 'Informe um nome de 2 a 80 caracteres e uma descrição de até 255.'
        };
      }

      if (erro.message === 'ID_INVALIDO') {
        return {
          ok: false,
          mensagem: 'Identificador inválido.'
        };
      }

      return tratarErro(erro);
    }
  }

  ipcMain.handle(
    'categorias:listar',
    (evento) => executar(
      evento,
      () => categorias.listarCategorias()
    )
  );

  ipcMain.handle(
    'categorias:criar',
    (evento, dados) => executar(
      evento,
      (idAdministrador) =>
        categorias.cadastrarCategoria(
          validarDados(dados),
          idAdministrador
        )
    )
  );

  ipcMain.handle(
    'categorias:atualizar',
    (evento, id, dados) => executar(
      evento,
      (idAdministrador) =>
        categorias.atualizarCategoria(
          validarId(id),
          validarDados(dados),
          idAdministrador
        )
    )
  );

  ipcMain.handle(
    'categorias:excluir',
    (evento, id) => executar(
      evento,
      (idAdministrador) =>
        categorias.excluirCategoria(
          validarId(id),
          idAdministrador
        )
    )
  );
}

module.exports = { registrarCategoriasHandlers };