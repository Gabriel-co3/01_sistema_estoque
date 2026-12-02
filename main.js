'use strict';
// ==================================================
// 01 - IMPORTAÇÃO DAS BIBLIOTECAS
// ==================================================
const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
// ==================================================
// 02 - IMPORTAÇÃO DOS MÓDULOS DO SISTEMA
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
// NOVO - Módulo de relatórios
const {
  registrarRelatoriosHandlers
} = require('./ipc/relatorios');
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
  'usuarios.html',
  'perfil.html'
]);
// ==================================================
// 04 - PÁGINAS EXCLUSIVAS DO ADMINISTRADOR
// ==================================================
const paginasAdmin = new Set([
  'categorias.html',
  'relatorios.html',
  'usuarios.html'
]);
// ==================================================
// 05 - VARIÁVEL DA JANELA PRINCIPAL
// ==================================================
let janelaPrincipal;
// ==================================================
// 06 - CRIAÇÃO DA JANELA PRINCIPAL
// ==================================================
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
  // ==================================================
  // 07 - BLOQUEAR ABERTURA DE NOVAS JANELAS
  // ==================================================
  janelaPrincipal.webContents.setWindowOpenHandler(
    () => ({ action: 'deny' })
  );
  // ==================================================
  // 08 - CONTROLE DE NAVEGAÇÃO E PERMISSÕES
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
  // 09 - MONITORAMENTO DE ERROS DE CARREGAMENTO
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
  // 10 - CARREGAMENTO DA TELA DE LOGIN
  // ==================================================
  janelaPrincipal.loadFile(
    path.join(__dirname, 'index.html')
  );
}
// ==================================================
// 11 - INICIALIZAÇÃO DO ELECTRON
// ==================================================
app.whenReady().then(() => {
  // Handlers gerais e autenticação
  registrarHandlers(
    () => janelaPrincipal
  );
  // Administração e perfil
  registrarAdminPerfilHandlers();
  // Categorias
  registrarCategoriasHandlers(
    () => janelaPrincipal
  );
  // Produtos
  registrarProdutosHandlers(
    () => janelaPrincipal
  );
  // Movimentações de estoque
  registrarMovimentacoesHandlers(
    () => janelaPrincipal
  );
  // NOVO - Relatórios de estoque
  registrarRelatoriosHandlers(
    () => janelaPrincipal
  );
  // Criar janela principal
  criarJanela();
  // Reabrir janela no macOS
  app.on('activate', () => {
    if (
      BrowserWindow.getAllWindows().length === 0
    ) {
      criarJanela();
    }
  });
});
// ==================================================
// 12 - ENCERRAMENTO DAS JANELAS
// ==================================================
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
// ==================================================
// 13 - ENCERRAMENTO DAS CONEXÕES MYSQL
// ==================================================
app.on('before-quit', () => {
  void fecharPool().catch(console.error);
  void fecharPoolAdmin().catch(console.error);
});

