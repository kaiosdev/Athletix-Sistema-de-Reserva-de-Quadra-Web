/* CAMADA DE DADOS REAL: conectada ao backend Express + PostgreSQL (/api/*) */
const SESSAO = 'atletix_sessao';
const HORARIOS = ['08:00','09:00','10:00','11:00','14:00','15:00','16:00','17:00','18:00','19:00','20:00'];
const MODALIDADES = ['Vôlei','Basquete','Futsal','Futebol Society','Tênis'];

function fmtISO(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function somarUmaHora(h){const [hh,mm]=h.split(':').map(Number);return String(hh+1).padStart(2,'0')+':'+String(mm).padStart(2,'0');}
function paraMinutos(h){const [hh,mm]=h.split(':').map(Number);return hh*60+mm;}

const IMAGEM_VALIDA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function parseDescricao(desc=''){
  let texto = String(desc||'').trim();
  const ativa = !texto.startsWith('[INATIVA]');
  if(!ativa) texto = texto.replace(/^\[INATIVA\]\s*/,'');

  // Só aceita data URL de imagem em Base64 (evita injetar conteúdo arbitrário no atributo src)
  let imagem = '';
  const mImg = texto.match(/^Img:\s*([^|]+)\|\s*([\s\S]*)$/i);
  if(mImg){
    const candidata = mImg.at(1).trim();
    if(IMAGEM_VALIDA.test(candidata)) imagem = candidata;
    texto = mImg.at(2).trim();
  }

  const mLoc = texto.match(/^Local:\s*([^|]+)\|\s*([\s\S]*)$/i);
  if(mLoc) return { ativa, imagem, local: mLoc.at(1).trim(), texto: mLoc.at(2).trim() };
  return { ativa, imagem, local: '', texto };
}


// Formato gravado na coluna `descricao`: [INATIVA] Img: <base64> | Local: <local> | <texto>
function montarDescricao({imagem, local, texto, ativa=true}){
  const img = (imagem||'').trim();
  const loc = (local||'').replace(/\|/g,'-').trim(); // "|" é o separador do formato
  const meta = (IMAGEM_VALIDA.test(img) ? `Img: ${img} | ` : '') + (loc ? `Local: ${loc} | ` : '');
  return (ativa ? '' : '[INATIVA] ') + meta + (texto||'').trim();
}

function statusVisual(r){
  if(r.status === 'cancelada') return { codigo: 'cancelada', rotulo: 'Cancelada' };
  const hoje = fmtISO(new Date());
  const agora = new Date().toTimeString().slice(0,5);
  if(r.data < hoje || (r.data === hoje && r.horaFim <= agora)){
    return { codigo: 'concluida', rotulo: 'Concluída' };
  }
  return { codigo: 'ativa', rotulo: 'Ativa' };
}

function formatarQuadra(q){
  const meta = parseDescricao(q.descricao);
  return {
    id: q.id,
    nome: q.nome,
    modalidade: q.modalidade,
    tamanho: q.tamanho,
    valorHora: Number(q.valorHora),
    descricao: q.descricao,
    imagem: meta.imagem,
    local: meta.local,
    // Linha de apoio do card: só mostra o que existe no banco (sem endereço inventado)
    subtitulo: [meta.local ? '📍 ' + meta.local : '', q.tamanho || ''].filter(Boolean).join(' · '),
    descricaoLimpa: meta.texto,
    ativa: meta.ativa
  };
}

function formatarReserva(r){
  return {
    id: r.id,
    usuarioId: r.usuarioId,
    usuarioNome: r.usuarioNome || '',
    quadraId: r.quadraId,
    quadraNome: r.quadraNome || '',
    quadraLocal: '', // a rota de reservas não retorna a descrição da quadra; reservas.js completa a partir de /api/quadras
    modalidade: r.modalidade || '',
    data: String(r.data).slice(0, 10),
    horaInicio: String(r.horaInicio).slice(0, 5),
    horaFim: String(r.horaFim).slice(0, 5),
    status: r.status,
    valorTotal: Number(r.valorTotal)
  };
}

// Helper central de requisições HTTP com token Bearer automático
async function api(rota, opcoes = {}){
  const sessao = Dados.usuarioAtual();
  const headers = { 'Content-Type': 'application/json', ...(opcoes.headers || {}) };
  if(sessao && sessao.token) headers['Authorization'] = 'Bearer ' + sessao.token;

  const resp = await fetch('/api' + rota, { ...opcoes, headers });
  const dados = await resp.json().catch(() => ({}));
  if(!resp.ok){
    if(resp.status === 401) Dados.sair();
    throw new Error(dados.erro || 'Erro ao comunicar com o servidor.');
  }
  return dados;
}

const Dados = {
  async listarQuadras({incluirInativas=false}={}){
    try {
      const lista = (await api('/quadras')).map(formatarQuadra);
      return incluirInativas ? lista : lista.filter(q => q.ativa);
    } catch(e){
      return [];
    }
  },
  async obterQuadra(id){
    const q = await api('/quadras/' + id);
    return q ? formatarQuadra(q) : null;
  },
  async obterDisponibilidade(quadraId, data){
    return await api(`/quadras/${quadraId}/disponibilidade?data=${encodeURIComponent(data)}`);
  },
  async salvarQuadra(q){
    const corpo = JSON.stringify({
      nome: q.nome,
      modalidade: q.modalidade,
      tamanho: q.tamanho,
      valorHora: Number(q.valorHora),
      descricao: q.descricao
    });
    if(q.id) await api('/quadras/' + q.id, { method: 'PUT', body: corpo });
    else await api('/quadras', { method: 'POST', body: corpo });
  },
  async excluirQuadra(id){
    await api('/quadras/' + id, { method: 'DELETE' });
  },
  async listarReservas(f={}){
    const u = this.usuarioAtual();
    const rota = (u && u.perfil === 'admin') ? '/reservas' : '/reservas/minhas';
    let lista = (await api(rota)).map(formatarReserva);
    if(f.quadraId) lista = lista.filter(r => r.quadraId == f.quadraId);
    if(f.status) lista = lista.filter(r => r.status === f.status);
    if(f.data) lista = lista.filter(r => r.data === f.data);
    return lista;
  },
  async criarReserva({quadraId, data, horaInicio, horaFim}){
    const r = await api('/reservas', {
      method: 'POST',
      body: JSON.stringify({ quadraId: Number(quadraId), data, horaInicio, horaFim })
    });
    return formatarReserva(r);
  },
  async editarReserva(id, {quadraId, data, horaInicio, horaFim}){
    const r = await api('/reservas/' + id, {
      method: 'PUT',
      body: JSON.stringify({ quadraId: Number(quadraId), data, horaInicio, horaFim })
    });
    return formatarReserva(r);
  },
  async cancelarReserva(id){
    await api(`/reservas/${id}/cancelar`, { method: 'PATCH' });
  },
  async excluirReserva(id){
    await api('/reservas/' + id, { method: 'DELETE' });
  },
  async listarUsuarios(){
    return await api('/usuarios');
  },
  async salvarUsuario(u){
    const corpo = JSON.stringify({
      nome: u.nome,
      email: u.email,
      perfil: u.perfil,
      ...(u.senha ? { senha: u.senha } : {})
    });
    if(u.id) await api('/usuarios/' + u.id, { method: 'PUT', body: corpo });
    else await api('/usuarios', { method: 'POST', body: corpo });
  },
  async excluirUsuario(id){
    await api('/usuarios/' + id, { method: 'DELETE' });
  },
  async entrar(email, senha){
    const res = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha })
    });
    const sessao = { ...res.usuario, token: res.token };
    localStorage.setItem(SESSAO, JSON.stringify(sessao));
    return sessao;
  },
  async cadastrar({nome, email, senha}){
    const res = await api('/auth/cadastro', {
      method: 'POST',
      body: JSON.stringify({ nome, email, senha })
    });
    const sessao = { ...res.usuario, token: res.token };
    localStorage.setItem(SESSAO, JSON.stringify(sessao));
    return sessao;
  },
  usuarioAtual(){try{return JSON.parse(localStorage.getItem(SESSAO));}catch(e){return null;}},
  sair(){
    const s = this.usuarioAtual();
    if(s && s.token) fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + s.token } }).catch(()=>{});
    localStorage.removeItem(SESSAO);
  }
};