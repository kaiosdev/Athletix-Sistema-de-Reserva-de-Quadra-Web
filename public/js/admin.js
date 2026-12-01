/* Painel administrativo: KPIs, gestão de quadras (com ativar/desativar), reservas e usuários */
let quadras = [], reservas = [], usuarios = [];

function abrirAba(id){
  const alvo = document.getElementById(id) ? id : 'painel';
  document.querySelectorAll('main > section').forEach(s => {
    s.hidden = (s.id !== alvo);
  });
  document.querySelectorAll('.lateral a[href^="#"]').forEach(a => {
    if(a.getAttribute('href') === '#' + alvo) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function desenharPainel(){
  const hoje = fmtISO(new Date());
  const ativas = reservas.filter(r => r.status === 'ativa');
  const deHoje = ativas.filter(r => r.data === hoje);
  const receita = ativas.reduce((s, r) => s + Number(r.valorTotal), 0);
  const quadrasAtivas = quadras.filter(q => q.ativa).length;

  const itensKpi = [
    { t: 'Reservas ativas', v: ativas.length },
    { t: 'Jogos hoje', v: deHoje.length },
    { t: 'Quadras ativas', v: `${quadrasAtivas} de ${quadras.length}` },
    { t: 'Receita ativa', v: brl(receita) }
  ];

  $('#kpis').innerHTML = itensKpi
    .map(k => `<div class="card"><span class="mut">${k.t}</span><b style="display:block;font-size:1.6rem;margin-top:6px">${k.v}</b></div>`)
    .join('');

  const porMod = MODALIDADES
    .map(m => ({ mod: m, qtd: ativas.filter(r => r.modalidade === m).length }))
    .filter(item => item.qtd > 0);

  const max = Math.max(1, ...porMod.map(item => item.qtd));
  $('#grafico').innerHTML = porMod.length
    ? porMod.map(item => `<div class="bar-l"><span>${item.mod}</span><div class="bar"><i style="width:${item.qtd/max*100}%"></i></div><b>${item.qtd}</b></div>`).join('')
    : '<p class="mut">Sem reservas ativas ainda.</p>';

  const proximas = ativas
    .filter(r => statusVisual(r).codigo === 'ativa')
    .sort((a, b) => (a.data + a.horaInicio).localeCompare(b.data + b.horaInicio))
    .slice(0, 5);

  $('#proximas-adm').innerHTML = proximas.length
    ? proximas.map(r => `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--borda)">
        <div><strong>${esc(r.quadraNome)}</strong><div class="mut">${esc(r.usuarioNome)} · ${dataBR(r.data)} (${r.horaInicio}–${r.horaFim})</div></div>
        <span class="badge ativa">${brl(r.valorTotal)}</span>
      </div>`).join('')
    : '<p class="mut">Nenhuma reserva futura agendada.</p>';
}

function desenharQuadras(){
  $('#q-lista').innerHTML = quadras.map(q => `<article class="card q-card" style="${q.ativa ? '' : 'opacity:.72'}">
    <div class="q-img">
      ${imagemQuadra(q)}
      <span class="etiqueta">${esc(q.modalidade)}</span>
    </div>
    <div class="corpo">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <h3 style="margin:0">${esc(q.nome)}</h3>
        <span class="badge ${q.ativa ? 'ativa' : 'inativa'}">${q.ativa ? 'Ativa' : 'Desativada'}</span>
      </div>
      ${q.subtitulo ? `<span class="local-tag">${esc(q.subtitulo)}</span>` : ''}
      <p>${esc(q.descricaoLimpa)}</p>
      <div class="q-rod" style="flex-wrap:wrap;gap:6px">
        <span class="preco">${brl(q.valorHora)}<small class="mut">/h</small></span>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn peq" data-edq="${q.id}">Editar</button>
          <button class="btn peq" data-toggleq="${q.id}">${q.ativa ? 'Desativar' : 'Reativar'}</button>
          <button class="btn peq verm" data-exq="${q.id}">Excluir</button>
        </div>
      </div>
    </div>
  </article>`).join('');
}

function desenharReservas(){
  const t = $('#f-busca').value.trim().toLowerCase(), st = $('#f-st').value;
  const f = reservas.filter(r =>
    (!t || r.usuarioNome.toLowerCase().includes(t) || r.quadraNome.toLowerCase().includes(t)) &&
    (!st || statusVisual(r).codigo === st)
  );
  $('#r-lista').innerHTML = f.length
    ? f.map(r => {
        const sv = statusVisual(r);
        return `<tr>
          <td data-rot="Cliente">${esc(r.usuarioNome)}</td>
          <td data-rot="Quadra">${esc(r.quadraNome)}</td>
          <td data-rot="Data">${dataBR(r.data)}</td>
          <td data-rot="Horário">${r.horaInicio} às ${r.horaFim}</td>
          <td data-rot="Valor">${brl(r.valorTotal)}</td>
          <td data-rot="Situação"><span class="badge ${sv.codigo}">${sv.rotulo}</span></td>
          <td data-rot="Ações" style="display:flex;gap:6px;flex-wrap:wrap">
            ${r.status === 'ativa' ? `<button class="btn peq verm" data-cancr="${r.id}">Cancelar</button>` : ''}
            <button class="btn peq" data-exr="${r.id}" title="Excluir registro definitivamente">Excluir</button>
          </td>
        </tr>`;
      }).join('')
    : '<tr><td colspan="7" class="mut">Nenhuma reserva encontrada.</td></tr>';
}

function desenharUsuarios(){
  $('#u-lista').innerHTML = usuarios.map(u => `<tr>
    <td data-rot="Nome">${esc(u.nome)}</td>
    <td data-rot="E-mail">${esc(u.email)}</td>
    <td data-rot="Perfil"><span class="badge ${u.perfil === 'admin' ? 'ativa' : 'concluida'}">${u.perfil === 'admin' ? 'Administrador' : 'Cliente'}</span></td>
    <td data-rot="Ações" style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="btn peq" data-edu="${u.id}">Editar</button>
      ${u.id !== usuario.id ? `<button class="btn peq verm" data-exu="${u.id}">Excluir</button>` : '<span class="mut" style="font-size:.82rem">Conta atual</span>'}
    </td>
  </tr>`).join('');
}

async function tudo(){
  quadras = await Dados.listarQuadras({incluirInativas: true});
  reservas = await Dados.listarReservas();
  usuarios = await Dados.listarUsuarios();
  desenharPainel();
  desenharQuadras();
  desenharReservas();
  desenharUsuarios();
}

// Redimensiona e comprime a foto escolhida para caber leve no banco sem alterar o backend
function comprimirImagem(arquivo){
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxL = 960; // largura suficiente para card e página de detalhes
        const escala = Math.min(1, maxL / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff'; // PNG transparente não vira fundo preto no JPEG
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        // Reduz a qualidade até caber no limite aceito pelo servidor (~500 KB)
        for(const qualidade of [0.78, 0.65, 0.52, 0.4]){
          const dataUrl = canvas.toDataURL('image/jpeg', qualidade);
          if(dataUrl.length <= 600000) return resolve(dataUrl);
        }
        reject(new Error('A foto é muito grande mesmo após a compressão. Escolha uma imagem menor.'));
      };
      img.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
      img.src = leitor.result;
    };
    leitor.onerror = () => reject(new Error('Erro ao abrir o arquivo.'));
    leitor.readAsDataURL(arquivo);
  });
}

function atualizarPreviewFoto(src){
  $('#fq-preview').innerHTML = src
    ? `<div style="display:flex;align-items:center;gap:10px">
         <img src="${src}" alt="Prévia da quadra" style="width:96px;height:58px;object-fit:cover;border-radius:8px;border:1px solid var(--borda)">
         <button type="button" class="btn peq verm" id="fq-remover-img">Remover foto</button>
       </div>`
    : '<span class="mut" style="font-size:.82rem">Nenhuma foto selecionada (será usada a ilustração padrão da modalidade).</span>';
}

$('#fq-arquivo').addEventListener('change', async e => {
  const arq = e.target.files && e.target.files.item(0);
  if(!arq) return;
  $('#fq-erro').textContent = '';
  try {
    const base64 = await comprimirImagem(arq);
    $('#fq-img').value = base64;
    atualizarPreviewFoto(base64);
  } catch(err){
    $('#fq-erro').textContent = err.message;
  }
});


$('#fq-preview').onclick = e => {
  if(e.target.id === 'fq-remover-img'){
    $('#fq-img').value = '';
    $('#fq-arquivo').value = '';
    atualizarPreviewFoto('');
  }
};

// --- Modal Quadra ---
function modalQuadra(q){
  $('#fq-titulo').textContent = q ? 'Editar quadra' : 'Nova quadra';
  $('#fq-id').value = q ? q.id : '';
  $('#fq-nome').value = q ? q.nome : '';
  $('#fq-mod').value = q ? q.modalidade : MODALIDADES.at(0);
  $('#fq-local').value = q ? q.local : '';
  $('#fq-img').value = q ? (q.imagem || '') : '';
  $('#fq-arquivo').value = '';
  atualizarPreviewFoto($('#fq-img').value);
  $('#fq-tam').value = q ? q.tamanho : '';
  $('#fq-val').value = q ? q.valorHora : '';
  $('#fq-desc').value = q ? q.descricaoLimpa : '';
  $('#fq-erro').textContent = '';
  $('#dlg-q').showModal();
}

$('#nova-q').onclick = () => modalQuadra();
$('#fq-fechar').onclick = () => $('#dlg-q').close();

$('#form-q').onsubmit = async e => {
  e.preventDefault();
  const id = $('#fq-id').value;
  const existente = id ? quadras.find(x => x.id == id) : null;
  const nome = $('#fq-nome').value.trim();
  const local = $('#fq-local').value.trim();
  const valorHora = Number($('#fq-val').value);
  if(nome.length < 3) return $('#fq-erro').textContent = 'Informe o nome da quadra.';
  if(!local) return $('#fq-erro').textContent = 'Informe a localização ou bairro.';
  if(!(valorHora > 0)) return $('#fq-erro').textContent = 'O valor por hora deve ser maior que zero.';

  try {
    await Dados.salvarQuadra({
      id: id || undefined,
      nome,
      modalidade: $('#fq-mod').value,
      tamanho: $('#fq-tam').value.trim(),
      valorHora,
        descricao: montarDescricao({
        imagem: $('#fq-img').value.trim(),
        local,
        texto: $('#fq-desc').value.trim(),
        ativa: existente ? existente.ativa : true
      })

    });
    $('#dlg-q').close();
    aviso('Quadra salva com sucesso.');
    await tudo();
  } catch(x){
    $('#fq-erro').textContent = x.message;
  }
};

$('#q-lista').onclick = async e => {
  const ed = e.target.dataset.edq, tg = e.target.dataset.toggleq, ex = e.target.dataset.exq;
  if(ed) return modalQuadra(quadras.find(q => q.id == ed));
  if(tg){
    const q = quadras.find(x => x.id == tg);
    if(!q) return;
    await Dados.salvarQuadra({
      id: q.id,
      nome: q.nome,
      modalidade: q.modalidade,
      tamanho: q.tamanho,
      valorHora: q.valorHora,
      descricao: montarDescricao({imagem: q.imagem, local: q.local, texto: q.descricaoLimpa, ativa: !q.ativa})
    });
    aviso(q.ativa ? 'Quadra desativada. Ela não aparecerá para novas reservas.' : 'Quadra reativada com sucesso.');
    await tudo();
  }
  if(ex){
    try {
      if(!await confirmar('Excluir quadra?', 'Só é possível excluir quadras sem reservas vinculadas. Caso possua histórico, utilize "Desativar".', 'Excluir')) return;
      await Dados.excluirQuadra(ex);
      aviso('Quadra excluída.');
      await tudo();
    } catch(x){
      aviso(x.message, true);
    }
  }
};

// --- Ações Reservas ---
$('#r-lista').onclick = async e => {
  const canc = e.target.dataset.cancr, ex = e.target.dataset.exr;
  if(canc){
    if(!await confirmar('Cancelar esta reserva?', 'O horário voltará a ficar disponível na agenda.', 'Cancelar reserva')) return;
    try {
      await Dados.cancelarReserva(canc);
      aviso('Reserva cancelada.');
      await tudo();
    } catch(x){ aviso(x.message, true); }
  }
  if(ex){
    if(!await confirmar('Excluir registro da reserva?', 'Esta ação remove definitivamente o registro do banco de dados.', 'Excluir')) return;
    await Dados.excluirReserva(ex);
    aviso('Registro excluído.');
    await tudo();
  }
};

// --- Modal Usuário ---
function modalUsuario(u){
  $('#fu-titulo').textContent = u ? 'Editar usuário' : 'Novo usuário';
  $('#fu-id').value = u ? u.id : '';
  $('#fu-nome').value = u ? u.nome : '';
  $('#fu-email').value = u ? u.email : '';
  $('#fu-perfil').value = u ? u.perfil : 'cliente';
  $('#fu-senha').value = '';
  $('#fu-senha').required = !u;
  $('#fu-senha-dica').textContent = u ? '(deixe em branco para manter)' : '(mín. 6 caracteres)';
  $('#fu-erro').textContent = '';
  $('#dlg-u').showModal();
}

$('#novo-u').onclick = () => modalUsuario();
$('#fu-fechar').onclick = () => $('#dlg-u').close();

$('#form-u').onsubmit = async e => {
  e.preventDefault();
  const id = $('#fu-id').value;
  const nome = $('#fu-nome').value.trim();
  const email = $('#fu-email').value.trim();
  const perfil = $('#fu-perfil').value;
  const senha = $('#fu-senha').value;
  if(nome.length < 3) return $('#fu-erro').textContent = 'Informe o nome completo.';
  if(!id && senha.length < 6) return $('#fu-erro').textContent = 'A senha deve ter pelo menos 6 caracteres.';
  if(id && senha && senha.length < 6) return $('#fu-erro').textContent = 'A nova senha deve ter pelo menos 6 caracteres.';

  try {
await Dados.salvarUsuario({id: id || undefined, nome, email, perfil, senha: senha || undefined});
$('#dlg-u').close();
aviso('Usuário salvo com sucesso.');
await tudo();
} catch(x){
  $('#fu-erro').textContent = x.message;
}};

$('#u-lista').onclick = async e => {
const ed = e.target.dataset.edu, ex = e.target.dataset.exu;
if(ed) return modalUsuario(usuarios.find(u => u.id == ed));
if(ex){
if(!await confirmar('Excluir usuário?', 'O usuário e suas reservas vinculadas serão removidos.', 'Excluir usuário')) return;
await Dados.excluirUsuario(ex);
aviso('Usuário excluído.');
await tudo();
}};

$('#adm-nome').textContent = usuario.nome;
$('#fq-mod').innerHTML = MODALIDADES.map(m => `<option>${m}</option>`).join('');
['f-busca', 'f-st'].forEach(id => $('#' + id).addEventListener('input', desenharReservas));
window.addEventListener('hashchange', () => abrirAba(location.hash.slice(1) || 'painel'));
abrirAba(location.hash.slice(1) || 'painel');
tudo();