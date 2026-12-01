/* Área do cliente: consulta, filtros, regra de cancelamento (2h de antecedência) e histórico */
let minhas = [], filtro = '';

function podeCancelar(r){
  if(r.status !== 'ativa') return { ok: false, motivo: 'Reserva já cancelada.' };
  const inicio = new Date(`${r.data}T${r.horaInicio}:00`);
  const diffHoras = (inicio - new Date()) / (1000 * 60 * 60);
  if(diffHoras <= 0) return { ok: false, motivo: 'Esta reserva já ocorreu.' };
  if(diffHoras < 2) return { ok: false, motivo: 'Cancelamento permitido apenas com no mínimo 2h de antecedência.' };
  return { ok: true, motivo: '' };
}

function card(r, destaque){
  const st = statusVisual(r);
  const canc = podeCancelar(r);
  const botaoCancelar = st.codigo === 'ativa'
    ? (canc.ok
        ? `<button class="btn peq verm" data-cancelar="${r.id}">Cancelar reserva</button>`
        : `<button class="btn peq" disabled title="${esc(canc.motivo)}">Prazo de cancelamento encerrado</button>`)
    : '';

  return `<article class="card r-card${destaque ? ' dest' : ''}">
    <div>
      <span class="badge ${st.codigo}">${st.rotulo}</span>
      <h3>${esc(r.quadraNome)}</h3>
      ${r.quadraLocal ? `<p class="local-tag">📍 ${esc(r.quadraLocal)}</p>` : ''}
      <p class="mut">${esc(r.modalidade)} · ${dataBR(r.data)} · <strong>${r.horaInicio} às ${r.horaFim}</strong></p>
      ${st.codigo === 'ativa' && !canc.ok ? `<small class="mut" style="display:block;margin-top:4px">ℹ️ ${esc(canc.motivo)}</small>` : ''}
    </div>
    <div class="r-dir">
      <div class="preco">${brl(r.valorTotal)}</div>
      ${botaoCancelar}
    </div>
  </article>`;
}

function desenhar(){
  const ativas = minhas
    .filter(r => statusVisual(r).codigo === 'ativa')
    .sort((a, b) => (a.data + a.horaInicio).localeCompare(b.data + b.horaInicio));
  const prox = ativas.at(0);

  let h = prox
    ? `<section class="prox"><div><small class="mut">PRÓXIMA PARTIDA</small><h2>${esc(prox.quadraNome)}</h2>${prox.quadraLocal ? `<p class="local-tag">📍 ${esc(prox.quadraLocal)}</p>` : ''}<p>${esc(prox.modalidade)} · ${dataBR(prox.data)} · <strong>${prox.horaInicio} às ${prox.horaFim}</strong></p></div><div><div class="preco">${brl(prox.valorTotal)}</div><a class="btn verde" href="quadra.html?id=${prox.quadraId}" style="margin-top:8px">Ver quadra</a></div></section>`
    : `<section class="prox"><div><h2>Nenhuma partida agendada</h2><p class="mut">Escolha uma quadra e reserve seu próximo horário.</p></div><a class="btn verde" href="../index.html">Ver quadras</a></section>`;

  const lista = minhas.filter(r => !filtro || statusVisual(r).codigo === filtro);
  h += `<div class="barra" style="margin-top:24px;align-items:center"><h2 style="margin:0;flex:1">Histórico de reservas</h2>
    <label for="st" style="position:absolute;left:-999px">Filtrar por status</label>
    <select id="st" style="max-width:220px">
      <option value="">Todas (${minhas.length})</option>
      <option value="ativa"${filtro === 'ativa' ? ' selected' : ''}>Ativas</option>
      <option value="concluida"${filtro === 'concluida' ? ' selected' : ''}>Concluídas</option>
      <option value="cancelada"${filtro === 'cancelada' ? ' selected' : ''}>Canceladas</option>
    </select></div>
    <p class="mut" style="font-size:.88rem;margin:-6px 0 14px">Política de cancelamento: reservas ativas podem ser canceladas gratuitamente com até <strong>2 horas de antecedência</strong>.</p>`;

  h += lista.length
    ? `<div class="r-lista">${lista.map(r => card(r, prox && r.id === prox.id)).join('')}</div>`
    : '<div class="vazio"><p><strong>Nenhuma reserva encontrada nesta categoria.</strong></p></div>';

  $('#area').innerHTML = h;
}

async function carregar(){
  minhas = await Dados.listarReservas({usuarioId: usuario.id});
  // A localização vem do cadastro da quadra (banco); se a quadra não tiver, nada é exibido
  const porId = {};
  (await Dados.listarQuadras({incluirInativas: true})).forEach(q => { porId[q.id] = q.local; });
  minhas.forEach(r => { r.quadraLocal = porId[r.quadraId] || ''; });
  desenhar();
}

$('#area').addEventListener('change', e => {
  if(e.target.id === 'st'){ filtro = e.target.value; desenhar(); }
});

$('#area').addEventListener('click', async e => {
  const id = e.target.dataset.cancelar;
  if(!id) return;
  const r = minhas.find(x => x.id == id);
  if(!r) return;
  if(!await confirmar(
    'Cancelar esta reserva?',
    `${r.quadraNome} em ${dataBR(r.data)} (${r.horaInicio} às ${r.horaFim}). O horário voltará a ficar livre para outros jogadores.`,
    'Sim, cancelar reserva'
  )) return;

  try {
    await Dados.cancelarReserva(id);
    aviso('Reserva cancelada com sucesso.');
    await carregar();
  } catch(x){
    aviso(x.message, true);
  }
});

carregar();
