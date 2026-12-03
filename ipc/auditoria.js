'use strict';

const { ipcMain } = require('electron');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

const { obterSessao } = require('../auth/sessao');
const { obterPool } = require('../db/conexao');

const banco = require('../db/auditoria');

function idOpcional(valor) {
  if (
    valor === '' ||
    valor === null ||
    valor === undefined
  ) {
    return null;
  }

  if (
    !/^[1-9]\d*$/.test(String(valor))
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  const id = Number(valor);

  if (!Number.isSafeInteger(id)) {
    throw new Error('FILTRO_INVALIDO');
  }

  return id;
}

function textoOpcional(valor, maximo) {
  if (valor === null || valor === undefined) {
    return '';
  }

  if (typeof valor !== 'string') {
    throw new Error('FILTRO_INVALIDO');
  }

  const texto = valor.trim();

  if (texto.length > maximo) {
    throw new Error('FILTRO_INVALIDO');
  }

  return texto;
}

function validarData(valor) {
  if (
    typeof valor !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  const [ano, mes, dia] =
    valor.split('-').map(Number);

  if (ano < 2000 || ano > 2100) {
    throw new Error('FILTRO_INVALIDO');
  }

  const data = new Date(0);
  data.setUTCFullYear(ano, mes - 1, dia);
  data.setUTCHours(0, 0, 0, 0);

  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  return valor;
}

function validarFiltros(entrada) {
  if (
    !entrada ||
    typeof entrada !== 'object' ||
    Array.isArray(entrada)
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  const inicio = validarData(entrada.inicio);
  const fim = validarData(entrada.fim);

  const diferenca =
    Date.parse(fim + 'T00:00:00Z') -
    Date.parse(inicio + 'T00:00:00Z');

  if (
    diferenca < 0 ||
    diferenca > 366 * 86400000
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  const pagina = Number(entrada.pagina ?? 1);
  const limite = Number(entrada.limite ?? 20);

  if (
    !Number.isSafeInteger(pagina) ||
    pagina < 1 ||
    pagina > 100000 ||
    ![20, 50].includes(limite)
  ) {
    throw new Error('FILTRO_INVALIDO');
  }

  return {
    inicio,
    fim,
    pagina,
    limite,
    idUsuario: idOpcional(
      entrada.idUsuario
    ),
    acao: textoOpcional(
      entrada.acao, 120
    ),
    entidade: textoOpcional(
      entrada.entidade, 120
    ),
    resultado: textoOpcional(
      entrada.resultado, 120
    ),
    busca: textoOpcional(
      entrada.busca, 100
    )
  };
}

function registrarAuditoriaHandlers(obterJanela) {

  async function autorizar(evento) {
    const janela = obterJanela();

    if (
      !janela ||
      evento.sender !== janela.webContents ||
      evento.senderFrame !==
        janela.webContents.mainFrame
    ) {
      throw new Error('ORIGEM_INVALIDA');
    }

    let arquivo;

    try {
      arquivo = fileURLToPath(
        evento.senderFrame.url
      );
    } catch {
      throw new Error('ORIGEM_INVALIDA');
    }

    if (
      path.dirname(arquivo) !==
        path.resolve(__dirname, '..') ||
      path.basename(arquivo) !==
        'auditoria.html'
    ) {
      throw new Error('PAGINA_INVALIDA');
    }

    const sessao = obterSessao();

    if (!sessao) {
      throw new Error('LOGIN_NECESSARIO');
    }

    const id = Number(
      sessao.id ?? sessao.id_usuario
    );

    if (
      !Number.isSafeInteger(id) ||
      id < 1
    ) {
      throw new Error('SESSAO_INVALIDA');
    }

    const [linhas] = await obterPool().execute(
      `SELECT id_usuario
       FROM usuarios_tb
       WHERE id_usuario = ?
         AND ativo_usuario = 1
         AND nivel_usuario = 1`,
      [id]
    );

    if (linhas.length !== 1) {
      throw new Error('ACESSO_NEGADO');
    }
  }

  function tratarErro(erro) {
    console.error(
      '[AUDITORIA]',
      erro.code || erro.message
    );

    const mensagens = {
      ORIGEM_INVALIDA:
        'Origem não autorizada.',
      PAGINA_INVALIDA:
        'Página não autorizada.',
      LOGIN_NECESSARIO:
        'Faça login novamente.',
      SESSAO_INVALIDA:
        'Sessão inválida.',
      ACESSO_NEGADO:
        'Acesso exclusivo do administrador.',
      FILTRO_INVALIDO:
        'Confira os filtros e o período.',
      ER_NO_SUCH_TABLE:
        'Tabela de auditoria não encontrada.',
      ER_BAD_FIELD_ERROR:
        'Confira as colunas de historico_tb.',
      ER_TABLEACCESS_DENIED_ERROR:
        'Permissão insuficiente no MySQL.'
    };

    return {
      ok: false,
      mensagem:
        mensagens[erro.code] ||
        mensagens[erro.message] ||
        'Não foi possível consultar a auditoria.'
    };
  }

  async function executar(evento, funcao) {
    try {
      await autorizar(evento);

      return {
        ok: true,
        dados: await funcao()
      };
    } catch (erro) {
      return tratarErro(erro);
    }
  }

  ipcMain.handle(
    'auditoria:opcoes',
    (evento) => executar(
      evento,
      () => banco.obterOpcoes()
    )
  );

  ipcMain.handle(
    'auditoria:consultar',
    (evento, entrada) => executar(
      evento,
      () => banco.consultarAuditoria(
        validarFiltros(entrada)
      )
    )
  );
}

module.exports = {
  registrarAuditoriaHandlers
};