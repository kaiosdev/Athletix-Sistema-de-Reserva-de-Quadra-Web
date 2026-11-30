/* Ilustrações vetoriais das modalidades + suporte a fotografia real cadastrada pelo admin */
function arteQuadra(mod){
  const paleta = {
    'Futsal': ['#0b4f8a', '#1565c0'],
    'Vôlei': ['#b4863c', '#c99a4e'],
    'Basquete': ['#8a4b1f', '#a65c29'],
    'Futebol Society': ['#0b6a3a', '#138a4e'],
    'Tênis': ['#9e472a', '#b85737']
  };
  const cores = paleta[mod] || ['#0b6a3a', '#138a4e'];
  const c1 = cores.at(0), c2 = cores.at(1);

  if(mod === 'Vôlei'){
    return `<svg viewBox="0 0 320 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="180" fill="${c2}"/>
      <rect x="28" y="20" width="264" height="140" fill="${c1}" stroke="#fff" stroke-width="3"/>
      <line x1="160" y1="14" x2="160" y2="166" stroke="#fff" stroke-width="4" stroke-dasharray="6 4"/>
      <line x1="116" y1="20" x2="116" y2="160" stroke="#fff" stroke-width="2" opacity=".85"/>
      <line x1="204" y1="20" x2="204" y2="160" stroke="#fff" stroke-width="2" opacity=".85"/>
    </svg>`;
  }

  return `<svg viewBox="0 0 320 180" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="320" height="180" fill="${c2}"/>
    <rect x="24" y="18" width="272" height="144" fill="${c1}" stroke="#fff" stroke-width="3"/>
    <line x1="160" y1="18" x2="160" y2="162" stroke="#fff" stroke-width="3"/>
    <circle cx="160" cy="90" r="24" fill="none" stroke="#fff" stroke-width="3"/>
    <rect x="24" y="54" width="38" height="72" fill="none" stroke="#fff" stroke-width="3"/>
    <rect x="258" y="54" width="38" height="72" fill="none" stroke="#fff" stroke-width="3"/>
  </svg>`;
}

function imagemQuadra(q){
  if(q && q.imagem){
    return `<img src="${q.imagem}" alt="Foto da ${esc(q.nome)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block">`;
  }
  return arteQuadra(q ? q.modalidade : 'Futsal');
}
