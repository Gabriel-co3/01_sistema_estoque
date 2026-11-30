const {
  ipcMain, dialog, app
} = require('electron');

const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const { fileURLToPath } = require('node:url');

const { obterSessao } = require('../auth/sessao');
const { obterPool } = require('../db/conexao');

const banco = require('../db/produtos');

const LIMITE_IMAGEM = 2 * 1024 * 1024;

const PADRAO_NOME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

function identificarImagem(buffer) {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(
      Buffer.from('89504e470d0a1a0a', 'hex')
    )
  ) {
    return { tipo: 'image/png', extensao: 'png' };
  }

  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { tipo: 'image/jpeg', extensao: 'jpg' };
  }

  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { tipo: 'image/webp', extensao: 'webp' };
  }

  return null;
}

function pastaImagens() {
  return path.join(
    app.getPath('userData'),
    'produtos'
  );
}

async function prepararPasta() {
  await fs.mkdir(pastaImagens(), {
    recursive: true
  });
}

function validarImagem(buffer) {
  if (
    !Buffer.isBuffer(buffer) ||
    buffer.length === 0 ||
    buffer.length > LIMITE_IMAGEM
  ) {
    throw new Error('IMAGEM_INVALIDA');
  }

  const formato = identificarImagem(buffer);

  if (!formato) {
    throw new Error('IMAGEM_INVALIDA');
  }

  return formato;
}

function lerDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') {
    throw new Error('IMAGEM_INVALIDA');
  }

  if (dataUrl.length > 3000000) {
    throw new Error('IMAGEM_INVALIDA');
  }

  const partes = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(
    dataUrl
  );

  if (!partes) {
    throw new Error('IMAGEM_INVALIDA');
  }

  const buffer = Buffer.from(partes[2], 'base64');
  const formato = validarImagem(buffer);

  if (formato.tipo !== partes[1]) {
    throw new Error('IMAGEM_INVALIDA');
  }

  return { buffer, formato };
}

async function salvarImagem(dataUrl) {
  const { buffer, formato } = lerDataUrl(dataUrl);

  await prepararPasta();

  const nome = `${randomUUID()}.${formato.extensao}`;

  await fs.writeFile(
    path.join(pastaImagens(), nome),
    buffer,
    { flag: 'wx' }
  );

  return nome;
}

async function removerImagem(nome) {
  if (
    typeof nome !== 'string' ||
    !PADRAO_NOME.test(nome)
  ) {
    return;
  }

  try {
    if (await banco.imagemVinculada(nome)) {
      return;
    }

    await fs.unlink(
      path.join(pastaImagens(), nome)
    );
  } catch (erro) {
    if (erro.code !== 'ENOENT') {
      console.error(
        '[IMAGEM]',
        erro.code || erro.message
      );
    }
  }
}

function validarId(valor) {
  const id = Number(valor);

  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error('ID_INVALIDO');
  }

  return id;
}

function validarDinheiro(valor) {
  const texto = String(valor ?? '');

  if (
    !/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(texto)
  ) {
    throw new Error('DADOS_INVALIDOS');
  }

  return texto;
}

function validarQuantidade(valor) {
  const numero = Number(valor);

  if (
    !Number.isSafeInteger(numero) ||
    numero < 0 ||
    numero > 10000000
  ) {
    throw new Error('DADOS_INVALIDOS');
  }

  return numero;
}

function validarData(valor) {
  if (valor === '' || valor == null) {
    return null;
  }

  if (
    typeof valor !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    throw new Error('DADOS_INVALIDOS');
  }

  const [ano, mes, dia] = valor.split('-').map(Number);

  const data = new Date(0);
  data.setUTCFullYear(ano, mes - 1, dia);
  data.setUTCHours(0, 0, 0, 0);

  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    throw new Error('DADOS_INVALIDOS');
  }

  return valor;
}

function validarProduto(dados) {
  if (!dados || typeof dados !== 'object') {
    throw new Error('DADOS_INVALIDOS');
  }

  const nome = String(dados.nome ?? '').trim();

  if (
    nome.length < 2 ||
    nome.length > 150
  ) {
    throw new Error('DADOS_INVALIDOS');
  }

  const codigo = String(
    dados.codigoBarras ?? ''
  ).trim();

  if (
    codigo !== '' &&
    !/^\d{8,14}$/.test(codigo)
  ) {
    throw new Error('DADOS_INVALIDOS');
  }

  return {
    idCategoria: validarId(dados.idCategoria),
    nome,
    codigoBarras: codigo || null,
    precoCusto: validarDinheiro(
      dados.precoCusto
    ),
    precoVenda: validarDinheiro(
      dados.precoVenda
    ),
    estoqueAtual: validarQuantidade(
      dados.estoqueAtual
    ),
    estoqueMinimo: validarQuantidade(
      dados.estoqueMinimo
    ),
    vencimento: validarData(
      dados.vencimento
    )
  };
}

function tratarErro(erro) {
  console.error(
    '[PRODUTOS]',
    erro.code || erro.message
  );

  const mensagens = {
    ORIGEM_INVALIDA: 'Origem não autorizada.',
    PAGINA_INVALIDA: 'Página não autorizada.',
    LOGIN_NECESSARIO: 'Faça login novamente.',
    SESSAO_INVALIDA: 'Sessão inválida.',
    ACESSO_NEGADO: 'Acesso exclusivo do administrador.',
    ID_INVALIDO: 'Identificador inválido.',
    DADOS_INVALIDOS: 'Revise os dados informados.',
    IMAGEM_INVALIDA:
      'Selecione uma imagem JPG, PNG ou WebP de até 2 MB.',
    PRODUTO_NAO_ENCONTRADO: 'Produto não encontrado.',
    ER_DUP_ENTRY: 'Código de barras ou registro duplicado.',
    ER_NO_REFERENCED_ROW_2:
      'A categoria selecionada não existe.',
    ER_ROW_IS_REFERENCED_2:
      'Este produto possui registros relacionados e não pode ser excluído.'
  };

  return {
    ok: false,
    mensagem: mensagens[erro.code] ||
      mensagens[erro.message] ||
      'Não foi possível concluir a operação.'
  };
}

function registrarProdutosHandlers(obterJanela) {

  async function autorizar(evento, admin = false) {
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
      path.dirname(arquivo) !==
        path.resolve(__dirname, '..') ||
      path.basename(arquivo) !== 'produtos.html'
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
      `SELECT id_usuario, nivel_usuario
       FROM usuarios_tb
       WHERE id_usuario = ?
         AND ativo_usuario = 1`,
      [id]
    );

    if (linhas.length !== 1) {
      throw new Error('ACESSO_NEGADO');
    }

    const ehAdmin =
      Number(linhas[0].nivel_usuario) === 1;

    if (admin && !ehAdmin) {
      throw new Error('ACESSO_NEGADO');
    }

    return {
      id,
      ehAdmin
    };
  }

  async function executar(evento, admin, funcao) {
    try {
      const usuario = await autorizar(
        evento, admin
      );

      const dados = await funcao(usuario);

      return {
        ok: true,
        dados
      };
    } catch (erro) {
      return tratarErro(erro);
    }
  }

  ipcMain.handle(
    'produtos:listar',
    (evento) => executar(
      evento, false,
      () => banco.listarProdutos()
    )
  );

  ipcMain.handle(
    'produtos:categorias',
    (evento) => executar(
      evento, false,
      () => banco.listarCategorias()
    )
  );

  ipcMain.handle(
    'produtos:selecionarImagem',
    (evento) => executar(
      evento, true,
      async () => {
        const janela = obterJanela();

        const escolha = await dialog.showOpenDialog(
          janela,
          {
            title: 'Selecionar imagem do produto',
            properties: ['openFile'],
            filters: [
              {
                name: 'Imagens',
                extensions: [
                  'jpg', 'jpeg', 'png', 'webp'
                ]
              }
            ]
          }
        );

        if (escolha.canceled) {
          return { cancelado: true };
        }

        const arquivo = escolha.filePaths[0];

        const info = await fs.stat(arquivo);

        if (
          !info.isFile() ||
          info.size === 0 ||
          info.size > LIMITE_IMAGEM
        ) {
          throw new Error('IMAGEM_INVALIDA');
        }

        const buffer = await fs.readFile(arquivo);
        const formato = validarImagem(buffer);

        return {
          cancelado: false,
          dataUrl:
            `data:${formato.tipo};base64,` +
            buffer.toString('base64')
        };
      }
    )
  );

  ipcMain.handle(
    'produtos:imagem',
    (evento, nome) => executar(
      evento, false,
      async () => {
        if (
          typeof nome !== 'string' ||
          !PADRAO_NOME.test(nome)
        ) {
          return null;
        }

        if (!(await banco.imagemVinculada(nome))) {
          return null;
        }

        try {
          const arquivo = path.join(
            pastaImagens(), nome
          );

          const info = await fs.stat(arquivo);

          if (
            !info.isFile() ||
            info.size > LIMITE_IMAGEM
          ) {
            return null;
          }

          const buffer = await fs.readFile(arquivo);
          const formato = validarImagem(buffer);

          return (
            `data:${formato.tipo};base64,` +
            buffer.toString('base64')
          );
        } catch {
          return null;
        }
      }
    )
  );

  ipcMain.handle(
    'produtos:criar',
    (evento, entrada) => executar(
      evento, true,
      async (usuario) => {
        const dados = validarProduto(
          entrada?.dados
        );

        let imagemNova = null;

        try {
          if (entrada?.imagemDataUrl != null) {
            imagemNova = await salvarImagem(
              entrada.imagemDataUrl
            );
          }

          return await banco.cadastrarProduto(
            dados,
            imagemNova,
            usuario.id
          );
        } catch (erro) {
          if (imagemNova) {
            await removerImagem(imagemNova);
          }

          throw erro;
        }
      }
    )
  );

  ipcMain.handle(
    'produtos:atualizar',
    (evento, entrada) => executar(
      evento, true,
      async (usuario) => {
        const id = validarId(entrada?.id);
        const dados = validarProduto(
          entrada?.dados
        );

        const remover = (
          entrada?.removerImagem === true
        );

        let imagemNova = null;

        try {
          if (entrada?.imagemDataUrl != null) {
            imagemNova = await salvarImagem(
              entrada.imagemDataUrl
            );
          }

          const resultado =
            await banco.atualizarProduto(
              id,
              dados,
              imagemNova,
              remover,
              usuario.id
            );

          if (resultado.imagemAnterior) {
            await removerImagem(
              resultado.imagemAnterior
            );
          }

          return true;
        } catch (erro) {
          if (imagemNova) {
            await removerImagem(imagemNova);
          }

          throw erro;
        }
      }
    )
  );

  ipcMain.handle(
    'produtos:excluir',
    (evento, valor) => executar(
      evento, true,
      async (usuario) => {
        const id = validarId(valor);

        const resultado =
          await banco.excluirProduto(
            id,
            usuario.id
          );

        if (resultado.imagemAnterior) {
          await removerImagem(
            resultado.imagemAnterior
          );
        }

        return true;
      }
    )
  );
}

module.exports = {
  registrarProdutosHandlers
};