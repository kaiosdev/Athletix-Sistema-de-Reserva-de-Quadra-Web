/* Layout compartilhado (cabeçalho/rodapé), utilitários, guarda de acesso e formulários de login/cadastro */
const BASE = document.body.dataset.base || '';
const $ = s => document.querySelector(s);
const brl = v => Number(v).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const dataBR = s => s.split('-').reverse().join('/');
const esc = t => { const e = document.createElement('div'); e.textContent = t; return e.innerHTML; };

function aviso(msg, erro){
  const a = $('#aviso');
  if(!a) return;
  a.textContent = msg;
  a.className = erro ? 'erro-t' : '';
  a.hidden = false;
  clearTimeout(aviso.t);
  aviso.t = setTimeout(() => a.hidden = true, 3600);
}

// Guarda de acesso: páginas com data-perfil exigem login com esse perfil
const usuario = Dados.usuarioAtual(), exige = document.body.dataset.perfil;
if(exige && (!usuario || usuario.perfil !== exige)) location.replace(BASE + 'login.html');

function montarLayout(){
  const arq = location.pathname.split('/').pop() || 'index.html';
  const link = (h, t) => `<a href="${BASE}${h}"${arq === h.split('/').pop() ? ' aria-current="page"' : ''}>${t}</a>`;
  let nav = link('index.html', 'Quadras');
  if(usuario){
    nav += usuario.perfil === 'admin' ? link('pages/admin.html', 'Painel') : link('pages/minhas-reservas.html', 'Minhas reservas');
    nav += `<span class="conta">${esc(usuario.nome.split(' ').at(0))}</span><button id="sair">Sair</button>`;
  } else {
    nav += link('login.html', 'Entrar') + `<a class="btn verde" href="${BASE}cadastro.html">Criar conta</a>`;
  }
  const marca = '<svg width="28" height="28" viewBox="0 0 26 26" aria-hidden="true"><rect x="1" y="4" width="24" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M13 4v18" stroke="currentColor" stroke-width="2"/><circle cx="13" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  if(document.body.dataset.layout !== 'admin'){
    document.body.insertAdjacentHTML('afterbegin', `<header class="topo"><div class="container"><a class="logo" href="${BASE}index.html">${marca}Atletix</a><nav aria-label="Principal">${nav}</nav></div></header>`);
  }
  document.body.insertAdjacentHTML('beforeend', '<footer>Atletix · Sistema de Reserva de Quadras Esportivas</footer><div id="aviso" role="status" hidden></div><dialog id="dlg-conf"><form method="dialog"><h2 id="conf-t"></h2><p id="conf-x" class="mut"></p><div class="acoes"><button class="btn" value="cancel">Voltar</button><button class="btn solido" id="conf-ok" value="ok"></button></div></form></dialog>');
  $('#sair')?.addEventListener('click', () => { Dados.sair(); location.href = BASE + 'index.html'; });
}

// Diálogo de confirmação para ações destrutivas; resolve true se o usuário confirmar
function confirmar(titulo, texto, rotulo){
  return new Promise(res => {
    const d = $('#dlg-conf');
    $('#conf-t').textContent = titulo;
    $('#conf-x').textContent = texto;
    $('#conf-ok').textContent = rotulo;
    d.returnValue = '';
    d.onclose = () => res(d.returnValue === 'ok');
    d.showModal();
  });
}

montarLayout();

// Redireciona preservando a quadra onde o usuário estava antes do login
function redirecionarAposLogin(u){
  const ret = sessionStorage.getItem('atletix_retorno');
  sessionStorage.removeItem('atletix_retorno');
  location.href = u.perfil === 'admin' ? BASE + 'pages/admin.html' : (ret || BASE + 'index.html');
}

// Login e cadastro (só atuam nas páginas que têm os formulários)
const emailOk = e => /^\S+@\S+\.\S+$/.test(e);

$('#ver')?.addEventListener('click', e => {
  const s = $('#senha'), m = s.type === 'password';
  s.type = m ? 'text' : 'password';
  e.currentTarget.setAttribute('aria-label', m ? 'Ocultar senha' : 'Mostrar senha');
});

$('#form-login')?.addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#email').value.trim(), senha = $('#senha').value;
  if(!emailOk(email) || !senha) return $('#erro').textContent = 'Informe um e-mail válido e a senha.';
  try {
    const u = await Dados.entrar(email, senha);
    redirecionarAposLogin(u);
  } catch(x){
    $('#erro').textContent = x.message;
  }
});

$('#form-cadastro')?.addEventListener('submit', async e => {
  e.preventDefault();
  const nome = $('#nome').value.trim(), email = $('#email').value.trim(), senha = $('#senha').value, erro = $('#erro');
  if(nome.length < 3) return erro.textContent = 'Informe seu nome completo.';
  if(!emailOk(email)) return erro.textContent = 'Informe um e-mail válido.';
  if(senha.length < 6) return erro.textContent = 'A senha precisa ter pelo menos 6 caracteres.';
  if(senha !== $('#conf').value) return erro.textContent = 'A confirmação não confere com a senha.';
  try {
    const u = await Dados.cadastrar({nome, email, senha});
    erro.textContent = '';
    aviso('Conta criada com sucesso! Entrando...');
    setTimeout(() => redirecionarAposLogin(u), 900);
  } catch(x){
    erro.textContent = x.message;
  }
});
