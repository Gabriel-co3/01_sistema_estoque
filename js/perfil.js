const formSenha = document.querySelector('#formSenha');
const mensagemPerfil = document.querySelector(
  '#mensagemPerfil'
);

formSenha.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const atual = document.querySelector(
    '#senhaAtual'
  ).value;

  const nova = document.querySelector(
    '#senhaNova'
  ).value;

  const confirma = document.querySelector(
    '#senhaConfirma'
  ).value;

  if (nova !== confirma) {
    mensagemPerfil.textContent =
      'As novas senhas não são iguais.';

    mensagemPerfil.className =
      'small mt-3 text-danger';

    return;
  }

  if (nova.length < 12 || nova.length > 128) {
    mensagemPerfil.textContent =
      'A senha deve ter de 12 a 128 caracteres.';

    mensagemPerfil.className =
      'small mt-3 text-danger';

    return;
  }

  const botao = formSenha.querySelector(
    'button[type="submit"]'
  );

  botao.disabled = true;

  try {
    const resposta =
      await window.estoqueAPI.alterarSenhaPerfil(
        atual, nova
      );

    if (!resposta.ok) {
      mensagemPerfil.textContent = resposta.erro;
      mensagemPerfil.className =
        'small mt-3 text-danger';
      return;
    }

    formSenha.reset();

    mensagemPerfil.textContent =
      'Senha alterada. Encerrando sessão...';

    mensagemPerfil.className =
      'small mt-3 text-success';

    await window.estoqueAPI.sair();
  } catch (erro) {
    console.error(erro);

    mensagemPerfil.textContent =
      'Não foi possível alterar a senha.';

    mensagemPerfil.className =
      'small mt-3 text-danger';
  } finally {
    botao.disabled = false;
  }
});