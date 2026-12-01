/* Detalhes da quadra + calendário de disponibilidade + seleção de intervalo contínuo + revisão */
const idQuadra = new URLSearchParams(location.search).get('id');
const hoje = fmtISO(new Date());
const POUCOS = 3; // até 3 horários livres = "poucos horários" (amarelo)

let quadra, reservas = [], mes = new Date(), diaSel = null, horasSel = [];
mes.setDate(1);

// Verifica se o bloco de 1h [h, h+1h] sobrepõe alguma reserva ativa no dia
function horarioOcupado(dia, h){
  const ini = paraMinutos(h), fim = ini + 60;
  return reservas.some(r =>
    r.data === dia && r.status === 'ativa' &&
    ini < paraMinutos(r.horaFim) && fim > paraMinutos(r.horaInicio)
  );
}

// Classifica cada slot do dia: 'ocupado' | 'indisponivel' | 'livre'
function estadoHorario(dia, h){
  if(horarioOcupado(dia, h)) return 'ocupado';
  const agora = new Date().toTimeString().slice(0, 5);
  if(dia < hoje || (dia === hoje && h <= agora)) return 'indisponivel';
  return 'livre';
}

const horasLivres = dia => HORARIOS.filter(h => estadoHorario(dia, h) === 'livre');

function desenharCalendario(){
  const ano = mes.getFullYear(), m = mes.getMonth(), ultimo = new Date(ano, m+1, 0).getDate();
  $('#mes-titulo').textContent = mes.toLocaleDateString('pt-BR', {month:'long', year:'numeric'});
  $('#ant').disabled = fmtISO(mes) <= hoje.slice(0,8)+'01';

  let h = ['D','S','T','Q','Q','S','S'].map(d=>`<span class="sem" aria-hidden="true">${d}</span>`).join('') + '<span></span>'.repeat(mes.getDay());
  for(let d=1; d<=ultimo; d++){
    const dia = fmtISO(new Date(ano, m, d));
    const passado = dia < hoje;
    const n = passado ? 0 : horasLivres(dia).length;
    const cls = passado ? 'passado' : n === 0 ? 'cheio' : n <= POUCOS ? 'poucos' : '';
    const txt = passado ? 'data passada indisponível' : n === 0 ? 'sem horários disponíveis' : `${n} ${n===1?'horário livre':'horários livres'}`;
    const bloqueado = passado || n === 0;
    h += `<button data-dia="${dia}" data-motivo="${txt}" class="${cls} ${dia===hoje?'hoje':''} ${dia===diaSel?'sel':''}" ${bloqueado?'aria-disabled="true"':''} aria-label="${d} de ${mes.toLocaleDateString('pt-BR',{month:'long'})}, ${txt}"${dia===diaSel?' aria-pressed="true"':''}>${d}</button>`;
  }
  $('#cal').innerHTML = h;
}

function periodoSelecionado(){
  if(!horasSel.length) return null;
  const ordenadas = [...horasSel].sort();
  const inicio = ordenadas.at(0);
  const fim = somarUmaHora(ordenadas.at(-1));
  const qtd = ordenadas.length;
  const valorTotal = Math.round(Number(quadra.valorHora) * qtd * 100) / 100;
  return { inicio, fim, qtd, valorTotal };
}

function desenharHoras(){
  $('#dia-titulo').textContent = diaSel
    ? new Date(diaSel+'T12:00').toLocaleDateString('pt-BR', {weekday:'long', day:'numeric', month:'long'})
    : 'Escolha uma data';

  $('#legenda-horas').hidden = !diaSel;
  $('#dica-horas').hidden = !diaSel;

  if(!diaSel){
    $('#horas').innerHTML = '<p class="mut" style="grid-column:1/-1">Selecione um dia verde ou amarelo no calendário para visualizar os horários.</p>';
  } else {
    $('#horas').innerHTML = HORARIOS.map(h => {
      const st = estadoHorario(diaSel, h);
      const sel = horasSel.includes(h);
      const cls = sel ? 'sel' : st === 'ocupado' ? 'ocupado' : st === 'indisponivel' ? 'indisponivel' : '';
      const rotulo = st === 'ocupado' ? 'Ocupado' : st === 'indisponivel' ? 'Indisponível' : `${h} às ${somarUmaHora(h)}`;
      return `<button data-hora="${h}" data-estado="${st}" class="${cls}" ${st!=='livre'?'aria-disabled="true"':''} aria-pressed="${sel}" title="${rotulo}">
        <span>${h}</span>
        <small>${st==='ocupado'?'Ocupado':st==='indisponivel'?'Encerrado':sel?'Selecionado':'Livre'}</small>
      </button>`;
    }).join('');
  }

  const p = periodoSelecionado();
  $('#resumo').innerHTML = diaSel && p
    ? `<dl>
        <dt>Quadra</dt><dd>${esc(quadra.nome)}</dd>
        ${quadra.local ? `<dt>Localização</dt><dd>${esc(quadra.local)}</dd>` : ''}
        <dt>Data</dt><dd>${dataBR(diaSel)}</dd>
        <dt>Período</dt><dd>${p.inicio} às ${p.fim} (${p.qtd} ${p.qtd===1?'hora':'horas'})</dd>
        <dt>Valor total</dt><dd>${brl(p.valorTotal)}</dd>
      </dl>`
    : '<span class="mut">Escolha uma data e selecione 1 ou mais horários seguidos para ver o resumo.</span>';

  $('#reservar').disabled = !(diaSel && p);
  $('#limpar').disabled = !(diaSel || p);
}

const redesenhar = () => { desenharCalendario(); desenharHoras(); };
async function carregarReservas(){
  reservas = await Dados.listarReservas({quadraId: quadra.id});
  redesenhar();
}

$('#ant').onclick = () => { mes.setMonth(mes.getMonth()-1); desenharCalendario(); };
$('#prox').onclick = () => { mes.setMonth(mes.getMonth()+1); desenharCalendario(); };

// Clique no calendário: informa o motivo se o dia estiver indisponível ou lotado (Heurística 1 e 9)
$('#cal').onclick = e => {
  const b = e.target.closest('[data-dia]');
  if(!b) return;
  if(b.getAttribute('aria-disabled') === 'true'){
    aviso(`Dia ${dataBR(b.dataset.dia)}: ${b.dataset.motivo}.`, true);
    return;
  }
  diaSel = b.dataset.dia;
  horasSel = [];
  redesenhar();
};

// Seleção inteligente de horários contínuos (ex: 18:00 + 19:00 = 18:00 às 20:00)
$('#horas').onclick = e => {
  const b = e.target.closest('[data-hora]');
  if(!b) return;
  const h = b.dataset.hora, st = b.dataset.estado;
  if(st === 'ocupado') return aviso(`O horário das ${h} já está ocupado por outra reserva.`, true);
  if(st === 'indisponivel') return aviso(`O horário das ${h} já passou e não está mais disponível.`, true);

  if(horasSel.includes(h)){
    const ord = [...horasSel].sort();
    if(h === ord.at(0) || h === ord.at(-1)) horasSel = horasSel.filter(x => x !== h);
    else horasSel = Array(h);
  } else if(horasSel.length === 0){
    horasSel = Array(h);
  } else {
    const idxNovo = HORARIOS.indexOf(h);
    const idxs = horasSel.map(x => HORARIOS.indexOf(x));
    const min = Math.min(...idxs), max = Math.max(...idxs);
    const ini = Math.min(min, idxNovo), fim = Math.max(max, idxNovo);
    const faixa = HORARIOS.slice(ini, fim + 1);
    const tudoLivre = faixa.every(slot => estadoHorario(diaSel, slot) === 'livre');
    if(tudoLivre){
      horasSel = faixa;
    } else {
      horasSel = Array(h);
      aviso('Há horários ocupados no meio do intervalo. Seleção reiniciada para ' + h + '.');
    }
  }
  desenharHoras();
};

$('#limpar').onclick = () => { diaSel = null; horasSel = []; redesenhar(); };

$('#reservar').onclick = () => {
  if(!usuario){
    sessionStorage.setItem('atletix_retorno', location.href);
    aviso('Faça login para concluir sua reserva. Redirecionando...', true);
    return setTimeout(() => location.href = '../login.html', 1400);
  }
  if(usuario.perfil !== 'cliente'){
    return aviso('Contas de administrador não realizam reservas. Entre como cliente.', true);
  }
  const p = periodoSelecionado();
  $('#rev-dados').innerHTML = `
    <dt>Quadra</dt><dd>${esc(quadra.nome)}</dd>
    <dt>Modalidade</dt><dd>${esc(quadra.modalidade)}</dd>
    ${quadra.local ? `<dt>Localização</dt><dd>${esc(quadra.local)}</dd>` : ''}
    <dt>Data</dt><dd>${dataBR(diaSel)}</dd>
    <dt>Horário</dt><dd>${p.inicio} às ${p.fim} (${p.qtd}h)</dd>
    <dt>Valor total</dt><dd>${brl(p.valorTotal)}</dd>`;
  $('#rev-erro').textContent = '';
  $('#dlg-rev').showModal();
};

$('#rev-voltar').onclick = () => $('#dlg-rev').close();

$('#enviar').onclick = async e => {
  const b = e.currentTarget;
  const p = periodoSelecionado();
  b.disabled = true; b.textContent = 'Confirmando...';
  await new Promise(r => setTimeout(r, 450));
  try {
    await Dados.criarReserva({
      quadraId: quadra.id,
      usuarioId: usuario.id,
      data: diaSel,
      horaInicio: p.inicio,
      horaFim: p.fim
    });
    $('#dlg-rev').close();
    aviso('Reserva confirmada com sucesso! Confira em "Minhas reservas".');
    horasSel = [];
  } catch(x){
    $('#rev-erro').textContent = x.message;
    horasSel = [];
  }
  b.disabled = false; b.textContent = 'Confirmar reserva';
  await carregarReservas();
};

(async () => {
  quadra = await Dados.obterQuadra(idQuadra);
  if(!quadra || !quadra.ativa){
    $('#conteudo').innerHTML = '<div class="painel"><h1>Quadra indisponível</h1><p>Esta quadra não existe ou está temporariamente desativada. <a href="../index.html"><u>Ver quadras disponíveis</u></a></p></div>';
    return;
  }
  document.title = quadra.nome + ' · Atletix';
  $('#migalha').textContent = quadra.nome;
  $('#capa').innerHTML = imagemQuadra(quadra);
  $('#info').innerHTML = `
    <span class="badge confirmada">${esc(quadra.modalidade)}</span>
    <h1>${esc(quadra.nome)}</h1>
    ${quadra.local ? `<p class="local-tag">📍 ${esc(quadra.local)}</p>` : ''}
    <p>${esc(quadra.descricaoLimpa)}</p>
    <div class="dados">
      ${quadra.tamanho ? `<div><span class="mut">Dimensões</span><b>${esc(quadra.tamanho)}</b></div>` : ''}
      <div><span class="mut">Valor</span><b>${brl(quadra.valorHora)}/hora</b></div>
      <div><span class="mut">Duração</span><b>A partir de 1 hora</b></div>
    </div>`;
  await carregarReservas();
})();
