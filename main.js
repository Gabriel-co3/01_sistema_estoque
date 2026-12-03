'use strict';

// ==================================================
// 01 - IMPORTAÇÃO DAS BIBLIOTECAS
// ==================================================

const {
  app,
  BrowserWindow
} = require('electron');

const path = require('node:path');
const { fileURLToPath } = require('node:url');

// ==================================================
// 02 - IMPORTAÇÃO DOS MÓDULOS
// ==================================================

const {
  registrarHandlers
} = require('./ipc/handlers');

const {
  obterSessao
} = require('./auth/sessao');

const {
  fecharPool
} = require('./db/conexao');

const {
  registrarAdminPerfilHandlers
} = require('./ipc/admin_perfil');

const {
  fecharPoolAdmin
} = require('./db/admin_perfil');

const {
  registrarCategoriasHandlers
} = require('./ipc/categorias');

const {
  registrarProdutosHandlers
} = require('./ipc/produtos');

const {
  registrarMovimentacoesHandlers
} = require('./ipc/movimentacoes');

const {
  registrarRelatoriosHandlers
} = require('./ipc/relatorios');

const {
  registrarDashboardHandlers
} = require('./ipc/dashboard');

// NOVO - Auditoria
const {
  registrarAuditoriaHandlers
} = require('./ipc/auditoria');

// ==================================================
// 03 - PÁGINAS PERMITIDAS
// ==================================================

const paginasPermitidas = new Set([
  'index.html',
  'sistema.html',
  'produtos.html',
  'categorias.html',
  'movimentacoes.html',
  'relatorios.html',
  'dashboard.html',
  'auditoria.html',
  'usuarios.html',
  'perfil.html'
]);

// ==================================================
// 04 - PÁGINAS ADMINISTRATIVAS
// ==================================================

const paginasAdmin = new Set([
  'categorias.html',
  'relatorios.html',
  'dashboard.html',
  'auditoria.html',
  'usuarios.html'
]);

// ==================================================
// 05 - JANELA PRINCIPAL
// ==================================================

let janelaPrincipal;

function criarJanela() {
  janelaPrincipal = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 850,
    minHeight: 600,
    autoHideMenuBar: true,

    webPreferences: {
      preload: path.join(
        __dirname,
        'preload.js'
      ),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  janelaPrincipal.webContents.setWindowOpenHandler(
    () => ({ action: 'deny' })
  );

  // ==================================================
  // 06 - NAVEGAÇÃO CONTROLADA
  // ==================================================

  janelaPrincipal.webContents.on(
    'will-navigate',
    (evento, url) => {
      try {
        const arquivo = fileURLToPath(url);
        const nome = path.basename(arquivo);

        const permitido =
          path.dirname(arquivo) === __dirname &&
          paginasPermitidas.has(nome);

        const sessao = obterSessao();
        const autenticado = Boolean(sessao);

        const ehAdmin =
          Number(sessao?.nivel) === 1;

        const autorizado =
          permitido &&
          (
            nome === 'index.html' ||
            (
              autenticado &&
              (
                !paginasAdmin.has(nome) ||
                ehAdmin
              )
            )
          );

        if (autorizado) return;

        console.warn(
          '[NAVEGACAO BLOQUEADA]',
          nome
        );
      } catch (erro) {
        console.error(
          '[ERRO DE NAVEGACAO]',
          erro.message
        );
      }

      evento.preventDefault();
    }
  );

  // ==================================================
  // 07 - MONITORAMENTO DO CARREGAMENTO
  // ==================================================

  janelaPrincipal.webContents.on(
    'did-fail-load',
    (
      _evento,
      codigo,
      descricao,
      url,
      principal
    ) => {
      if (principal) {
        console.error(
          '[ERRO AO CARREGAR]',
          codigo,
          descricao,
          url
        );
      }
    }
  );

  // ==================================================
  // 08 - CARREGAMENTO INICIAL
  // ==================================================

  janelaPrincipal.loadFile(
    path.join(__dirname, 'index.html')
  );
}

// ==================================================
// 09 - INICIALIZAÇÃO DO ELECTRON
// ==================================================

app.whenReady().then(() => {
  registrarHandlers(
    () => janelaPrincipal
  );

  registrarAdminPerfilHandlers();

  registrarCategoriasHandlers(
    () => janelaPrincipal
  );

  registrarProdutosHandlers(
    () => janelaPrincipal
  );

  registrarMovimentacoesHandlers(
    () => janelaPrincipal
  );

  registrarRelatoriosHandlers(
    () => janelaPrincipal
  );

  registrarDashboardHandlers(
    () => janelaPrincipal
  );

  registrarAuditoriaHandlers(
    () => janelaPrincipal
  );

  criarJanela();

  app.on('activate', () => {
    if (
      BrowserWindow.getAllWindows().length === 0
    ) {
      criarJanela();
    }
  });
});

// ==================================================
// 10 - ENCERRAMENTO
// ==================================================

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  void fecharPool().catch(console.error);
  void fecharPoolAdmin().catch(console.error);
});