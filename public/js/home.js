/* Página inicial: pesquisa por nome/localização e filtros (modalidade, faixa de preço, livre hoje) */
let quadras = [], livresHoje = {}, modalidade = 'Todas';
const FAIXAS = {
  '': Array(0, 1e9),
  '80': Array(0, 80),
  '120': Array(80.01, 120),
  '999': Array(120.01, 1e9)
};


function calcularLivresHoje(reservas){
  const hoje = fmtISO(new Date());
  const agora = new Date().toTimeString().slice(0, 5);
  quadras.forEach(q => {
    const resHoje = reservas.filter(r => r.quadraId == q.id && r.data === hoje && r.status === 'ativa');
    livresHoje[q.id] = HORARIOS.filter(h => {
      if(h <= agora) return false;
      const ini = paraMinutos(h), fim = ini + 60;
      return !resHoje.some(r => ini < paraMinutos(r.horaFim) && fim > paraMinutos(r.horaInicio));
    }).length;
  });
}

function filtrar(){
  const t = $('#busca').value.trim().toLowerCase();
  const [min, max] = FAIXAS[$('#preco').value];
  const so = $('#so-livres').checked;
  return quadras.filter(q =>
    (modalidade === 'Todas' || q.modalidade === modalidade) &&
    (q.nome.toLowerCase().includes(t) || q.local.toLowerCase().includes(t)) &&
    q.valorHora >= min && q.valorHora <= max &&
    (!so || livresHoje[q.id] > 0)
  );
}

function desenhar(){
  const f = filtrar();
  $('#contagem').textContent = f.length + (f.length === 1 ? ' quadra encontrada' : ' quadras encontradas');
  $('#lista').innerHTML = f.length
    ? f.map(q => {
        const n = livresHoje[q.id];
        return `<article class="card q-card">
          <div class="q-img">${imagemQuadra(q)}<span class="etiqueta">${esc(q.modalidade)}</span></div>
          <div class="corpo">
            <h3>${esc(q.nome)}</h3>
            ${q.subtitulo ? `<span class="local-tag">${esc(q.subtitulo)}</span>` : ''}
            <p>${esc(q.descricaoLimpa)}</p>
            <span class="livres${n ? '' : ' zero'}">${n ? n + (n === 1 ? ' horário livre hoje' : ' horários livres hoje') : 'Sem horários hoje'}</span>
            <div class="q-rod">
              <span class="preco">${brl(q.valorHora)}<small class="mut"> /hora</small></span>
              <a class="btn verde" href="pages/quadra.html?id=${q.id}" aria-label="Ver detalhes de ${esc(q.nome)}">Ver detalhes</a>
            </div>
          </div>
        </article>`;
      }).join('')
    : '<div class="vazio"><p><strong>Nenhuma quadra encontrada com esses filtros.</strong></p><button class="btn" id="limpar-f">Limpar filtros</button></div>';
}

function limpar(){
  $('#busca').value = '';
  $('#preco').value = '';
  $('#so-livres').checked = false;
  marcar('Todas');
}

function marcar(m){
  modalidade = m;
  document.querySelectorAll('.chip').forEach(c => {
    const on = c.textContent === m;
    c.classList.toggle('ativo', on);
    c.setAttribute('aria-pressed', on);
  });
  desenhar();
}

(async () => {
  quadras = await Dados.listarQuadras();
  calcularLivresHoje(await Dados.listarReservas());
  $('#hero-arte').innerHTML = arteQuadra('Futsal');
  $('#chips').innerHTML = ['Todas', ...MODALIDADES].map(m => `<button class="chip" aria-pressed="false">${m}</button>`).join('');
  $('#chips').onclick = e => { if(e.target.matches('.chip')) marcar(e.target.textContent); };
  ['busca', 'preco', 'so-livres'].forEach(id => $('#' + id).addEventListener('input', desenhar));
  $('#form-busca').onsubmit = e => { e.preventDefault(); desenhar(); $('#lista').scrollIntoView({behavior:'smooth'}); };
  $('#lista').onclick = e => { if(e.target.id === 'limpar-f') limpar(); };
  marcar('Todas');
})();
