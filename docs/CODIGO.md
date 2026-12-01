# Descrição Técnica do Código: Athletix Web

Este documento explica as partes do código desenvolvidas por cada integrante: o que foi feito, por que foi feito assim e em quais arquivos.

| Integrante | Parte | Tarefas |
|---|---|---|
| [Kevily da Silva Oliveira](#kevily-da-silva-oliveira-validações-da-api) | Validações da API e documentação | B-01, B-02, D-01 a D-05 |
| [Kaio Sobral Moreira](#kaio-sobral-moreira-back-end-e-banco-de-dados) | Back-end e banco de dados | B-03, B-04, B-05 |
| [Matheus Damasceno Glória](#matheus-damasceno-glória-front-end) | Front-end | F-01 a F-05 |

Veja também a [estrutura de pastas](#estrutura-de-pastas) do projeto.

---

## Estrutura de pastas

```
Athletix-Sistema-de-Reserva-de-Quadra-Web/
├── server.js              # inicia o Express, serve as telas e liga os módulos da API
├── config.js              # porta do servidor (PORT, padrão 3000)
├── db.js                  # conexão com o PostgreSQL (pool da biblioteca pg)
├── schema.sql             # tabelas, trigger de choque de horário e quadras iniciais
├── package.json           # dependências e scripts (npm start, npm run criar-admin)
├── microservices/         # rotas da API, uma pasta por assunto
│   ├── auth/routes.js     #   cadastro, login, logout e usuário logado
│   ├── quadras/routes.js  #   CRUD de quadras e disponibilidade por data
│   ├── reservas/routes.js #   CRUD de reservas, cancelamento e regras de horário
│   └── usuarios/routes.js #   gestão de usuários (somente administrador)
├── utils/
│   ├── auth.js            # middlewares: autenticar, exigirAdmin e validarId
│   └── date.js            # funções de data e hora: hoje, agora, paraMinutos...
├── scripts/
│   └── criar-admin.js     # cria o primeiro administrador
├── public/                # front-end (HTML, CSS e JavaScript)
│   ├── index.html         #   página inicial com busca e filtros
│   ├── login.html         #   login
│   ├── cadastro.html      #   cadastro
│   ├── pages/             #   quadra.html, minhas-reservas.html e admin.html
│   ├── css/global.css     #   estilos e responsividade
│   └── js/                #   scripts das telas
│       ├── dados.js       #     função api() com fetch e token; acesso aos dados
│       ├── auth.js        #     cabeçalho, rodapé, login e cadastro
│       ├── home.js        #     página inicial
│       ├── quadra.js      #     calendário e horários da quadra
│       ├── reservas.js    #     minhas reservas e cancelamento
│       ├── admin.js       #     painel do administrador
│       └── arte.js        #     desenho da modalidade ou foto da quadra
└── docs/                  # documentação
    ├── BACKLOG.md         #   Kanban, Git Flow e divisão de tarefas
    ├── ROTAS.md           #   especificação das rotas da API
    ├── MODELO_RELACIONAL.md # DER e modelo relacional
    ├── CODIGO.md          #   este arquivo
    ├── Relatorio.pdf      #   relatório técnico
    └── wireframes/        #   wireframes das telas
```

**Como as camadas se ligam:** as telas de `public/` chamam a API pela função `api()` de `public/js/dados.js`; o `server.js` encaminha cada `/api/...` para o módulo certo em `microservices/`; os módulos usam os middlewares de `utils/auth.js` e as funções de `utils/date.js` e acessam o banco pelo `db.js`.

---

## Kevily da Silva Oliveira: validações da API

### B-01: Retornar 400 quando o id da rota não for um número

**Problema**

Nas rotas com `:id` (por exemplo `GET /api/quadras/:id`), o valor da URL ia direto para a consulta SQL. Quando não era um número, como em `/api/quadras/abc`, o PostgreSQL gerava um erro de tipo e a API respondia **500 (erro interno)**, quando o certo é **400 (requisição inválida)**.

**Solução**

Criei a função middleware `validarId` em `utils/auth.js`:

```js
function validarId(req, res, next, id) {
    if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
        return res.status(400).json({ erro: 'O id informado deve ser um número inteiro positivo.' });
    }
    next();
}
```

E a liguei nos módulos `quadras`, `usuarios` e `reservas` com:

```js
router.param('id', validarId);
```

**Como funciona**

- A expressão regular `^[1-9]\d*$` aceita só inteiros positivos: recusa letras, negativos, decimais e zero.
- O limite `2147483647` é o maior valor do tipo `INT`/`SERIAL` do PostgreSQL. Acima dele o banco também daria erro.
- Se o id é válido, `next()` deixa a requisição seguir para a rota.
- O `router.param` do Express executa a função sempre que uma rota do módulo tem o parâmetro `:id`. Assim a validação fica em um lugar só e vale para todas as rotas (`GET`, `PUT`, `DELETE`, `PATCH /:id/cancelar` e `/:id/disponibilidade`), sem repetir código.
- O módulo `auth` não foi alterado porque não tem rotas com `:id`.

**Arquivos**

| Arquivo | Alteração |
|---|---|
| `utils/auth.js` | Nova função `validarId`, exportada no `module.exports` |
| `microservices/quadras/routes.js` | Importa `validarId` e adiciona `router.param('id', validarId)` |
| `microservices/usuarios/routes.js` | Importa `validarId` e adiciona `router.param('id', validarId)` |
| `microservices/reservas/routes.js` | Importa `validarId` e adiciona `router.param('id', validarId)` |

---

### B-02: Impedir reserva em horário que já passou no dia atual

**Problema**

A função `validarPeriodo` já recusava datas passadas (`data < hoje()`). Mas, para o dia de hoje, aceitava horários que já tinham passado: às 15h ainda era possível reservar hoje às 08h.

**Solução**

Em `utils/date.js`, criei a função `agora()`, que devolve a hora atual do servidor no formato `HH:MM`:

```js
function agora() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
```

Em `microservices/reservas/routes.js`, na função `validarPeriodo`, acrescentei:

```js
if (data === hoje() && paraMinutos(horaInicio) <= paraMinutos(agora())) {
    return 'Não é possível reservar em um horário que já passou.';
}
```

**Como funciona**

- A regra só vale quando a data da reserva é **hoje**.
- `paraMinutos` (função que já existia) converte os horários em minutos desde 00:00, para comparar números em vez de textos.
- Como `validarPeriodo` é usada na criação (`POST /api/reservas`) e na edição (`PUT /api/reservas/:id`), a regra vale para as duas.
- A API responde **400** com a mensagem de erro, e o front exibe essa mensagem ao usuário.

**Por que validar no back-end se o front já esconde esses horários?**

O front (`public/js/quadra.js`) marca os horários passados como indisponíveis, mas qualquer pessoa pode chamar a API diretamente, sem passar pela tela. A regra de negócio precisa ser garantida no servidor.

**Arquivos**

| Arquivo | Alteração |
|---|---|
| `utils/date.js` | Nova função `agora()`, exportada no `module.exports` |
| `microservices/reservas/routes.js` | Importa `agora` e adiciona a verificação em `validarPeriodo` |

---

### Documentação

Também fiz a documentação do projeto:

| Tarefa | Entrega | Local |
|---|---|---|
| D-01 | Wireframes das 9 telas | `docs/wireframes/` |
| D-02 | DER, modelo relacional e dicionário de dados | `docs/MODELO_RELACIONAL.md` |
| D-03 | Instalação e execução | `README.md` |
| D-04 | Especificação das rotas | `docs/ROTAS.md` |
| D-05 | Relatório técnico | `docs/Relatorio.pdf` |

---

## Kaio Sobral Moreira: back-end e banco de dados

### B-04: Banco de dados

**Objetivo**

Guardar usuários, quadras e reservas no PostgreSQL e impedir dados inválidos já no banco.

**Solução**

O arquivo `schema.sql` cria quatro tabelas:

| Tabela | O que guarda |
|---|---|
| `usuarios` | nome, e-mail, senha criptografada e perfil (`cliente` ou `admin`) |
| `sessoes` | token de login, o usuário dono dele e quando expira |
| `quadras` | nome, modalidade, tamanho, valor por hora e descrição |
| `reservas` | usuário, quadra, data, horários, situação e valor total |

**Como funciona**

- `UNIQUE` impede dois usuários com o mesmo e-mail e duas quadras com o mesmo nome.
- `CHECK` limita o perfil e a situação da reserva, recusa valores negativos e exige que o fim seja depois do início.
- `ON DELETE CASCADE`: ao excluir um usuário, as sessões e reservas dele são excluídas.
- `ON DELETE RESTRICT`: uma quadra com reservas não pode ser excluída.
- Dois índices aceleram a busca de reservas por quadra e data e por usuário.
- O trigger `trg_valida_choque_horario` roda antes de inserir ou alterar uma reserva e recusa a operação se já houver reserva ativa no mesmo período.
- No final, o script cadastra três quadras de exemplo.

**Arquivos**

| Arquivo | Função |
|---|---|
| `schema.sql` | Tabelas, índices, trigger e quadras iniciais |

---

### B-05: Servidor e conexão com o banco

**Objetivo**

Subir o servidor, entregar as telas e ligar a API ao PostgreSQL, na mesma estrutura usada em aula.

**Como funciona**

- `server.js` usa `express.json()` para ler o corpo das requisições e `express.static` para entregar a pasta `public/`.
- Cada módulo é registrado com `app.use`, por exemplo `/api/reservas`.
- Depois dos módulos, uma rota responde **404** para endereços que não existem na API, e um tratamento de erros responde em JSON.
- `db.js` cria um `Pool` da biblioteca `pg`, testa a conexão ao iniciar e é importado pelos módulos.
- Os dados de conexão vêm das variáveis de ambiente. Quando elas não existem, são usados os valores padrão.
- `config.js` define a porta do servidor.

**Arquivos**

| Arquivo | Função |
|---|---|
| `server.js` | Inicialização do servidor e registro dos módulos |
| `db.js` | Conexão com o PostgreSQL |
| `config.js` | Porta do servidor |

---

### B-03: Rotas da API

Cada assunto fica em uma pasta de `microservices/`, com o seu `routes.js` e um router do Express. Todas as consultas usam parâmetros (`$1`, `$2`), para que o texto digitado pelo usuário não seja executado como SQL. Os erros são respondidos no formato `{ "erro": "mensagem" }`.

#### Autenticação

**Problema**

Era preciso identificar quem está usando o sistema sem guardar a senha em texto puro.

**Solução**

```js
`INSERT INTO usuarios (nome, email, senha_hash)
 VALUES ($1, $2, crypt($3, gen_salt('bf')))
 RETURNING id, nome, email, perfil`
```

**Como funciona**

- `crypt` e `gen_salt`, da extensão `pgcrypto`, gravam só o hash da senha.
- No login, a consulta compara `senha_hash = crypt($2, senha_hash)`. O resultado só é igual quando a senha está correta.
- Depois do cadastro ou do login, é criada uma linha na tabela `sessoes`. O token é um UUID gerado pelo banco (`gen_random_uuid()`) e vale por 8 horas.
- O front envia o token no cabeçalho `Authorization: Bearer <token>`.
- O middleware `autenticar` procura o token na tabela, confere a validade e guarda o usuário em `req.usuario`. Sem sessão válida, responde **401**.
- O middleware `exigirAdmin` responde **403** quando o usuário não é administrador.
- O logout apaga a sessão do banco.

#### Quadras e usuários

- Qualquer usuário logado consulta as quadras. Cadastrar, editar e excluir é só para o administrador.
- `GET /api/quadras/:id/disponibilidade` devolve os horários ocupados na data escolhida.
- As rotas de usuários são todas do administrador, que não pode excluir a própria conta nem tirar o próprio acesso.
- Códigos de erro do PostgreSQL viram respostas claras: `23505` (valor repetido) e a exclusão de quadra com reservas respondem **409**.
- Para criar o primeiro administrador existe o comando `npm run criar-admin`.

#### Reservas

**Problema**

Duas reservas não podem ocupar a mesma quadra no mesmo horário.

**Solução**

```js
`SELECT 1 FROM reservas
 WHERE quadra_id = $1 AND data = $2 AND status = 'ativa'
   AND id <> $3
   AND $4::time < hora_fim AND $5::time > hora_inicio
 LIMIT 1`
```

**Como funciona**

- Dois períodos se chocam quando o novo começa antes do outro terminar **e** termina depois do outro começar. Assim, uma reserva das 12h às 13h é aceita depois de outra das 10h às 12h.
- Na edição, o `id <> $3` faz a reserva não entrar em choque com ela mesma.
- A função `existeConflito` faz essa verificação na API, e o trigger repete a conferência no banco. Nos dois casos a resposta é **409**.
- `calcularValor` multiplica as horas reservadas pelo valor por hora da quadra.
- O administrador vê todas as reservas. O cliente vê e altera só as próprias, regra conferida pela função `buscarPermitida`.
- A listagem aceita filtros por data, quadra, situação e usuário, usando `JOIN` para trazer os nomes.
- Cancelar muda a situação para `cancelada` e libera o horário. Excluir de vez é só para o administrador.

**Arquivos**

| Arquivo | Função |
|---|---|
| `microservices/auth/routes.js` | Cadastro, login, logout e usuário logado |
| `microservices/quadras/routes.js` | CRUD de quadras e disponibilidade |
| `microservices/usuarios/routes.js` | Gerenciamento de usuários |
| `microservices/reservas/routes.js` | CRUD de reservas e regras de negócio |
| `utils/auth.js` | `autenticar`, `exigirAdmin` e leitura do token |
| `utils/date.js` | Validação e formatação de datas e horários |
| `scripts/criar-admin.js` | Criação do administrador |

---

## Matheus Damasceno Glória: front-end

### F-01 e F-05: Base do front-end, cliente da API e responsividade

**Objetivo**

Construir a base visual e estrutural do sistema em HTML, CSS e JavaScript puros, centralizando a comunicação com a API e garantindo adaptação a diferentes tamanhos de tela.

**Solução**

- Folha de estilos única (`css/global.css`) com variáveis de cores, componentes reutilizáveis e regras responsivas para desktop, tablet e celular.
- Camada centralizada (`js/dados.js`) que encapsula todas as chamadas `fetch()` para `/api/*`.

**Como funciona**

- A função `api()` injeta automaticamente o cabeçalho `Authorization: Bearer <token>` a partir da sessão salva no `localStorage` e encerra a sessão caso o servidor responda **401**.
- As datas são formatadas localmente (`fmtISO`) para evitar deslocamentos de fuso horário na comunicação com o banco.
- Para manter o esquema do PostgreSQL intacto, localização, status ativo/inativo e foto da quadra (em Base64) são estruturados e extraídos da coluna `descricao`.
- No CSS, grids e formulários se reorganizam automaticamente abaixo de `768px`, e tabelas administrativas viram cartões legíveis em telas menores.

**Arquivos**

| Arquivo | Função |
|---|---|
| `public/css/global.css` | Design system, temas, acessibilidade e regras responsivas |
| `public/js/dados.js` | Cliente HTTP da API e formatação de dados |
| `public/js/arte.js` | Renderização de fotos reais ou ilustrações SVG das modalidades |

---

### F-02: Autenticação, layout compartilhado e controle de acesso

**Objetivo**

Permitir cadastro e login de usuários, manter o cabeçalho padronizado e proteger páginas restritas por perfil.

**Solução**

- Telas dedicadas de entrada (`login.html`) e criação de conta (`cadastro.html`) com validação antes do envio.
- Script compartilhado (`js/auth.js`) carregado em todas as páginas.

**Como funciona**

- `montarLayout()` gera dinamicamente o menu superior e o rodapé conforme o estado de login e o perfil (`cliente` ou `admin`), evitando repetição de HTML.
- Páginas que definem o atributo `data-perfil` no `<body>` redirecionam automaticamente usuários não autenticados ou sem permissão para o login.
- Caso um visitante tente reservar uma quadra antes de entrar, o endereço da quadra fica salvo no `sessionStorage` para retorná-lo direto após o login.
- O botão **Sair** chama `/api/auth/logout` e limpa os dados locais da sessão.

**Arquivos**

| Arquivo | Função |
|---|---|
| `public/login.html` | Formulário de autenticação com opção de exibir/ocultar senha |
| `public/cadastro.html` | Formulário de cadastro de novos clientes |
| `public/js/auth.js` | Menu dinâmico, guarda de rotas, avisos e envio de login/cadastro |

---

### F-03: Vitrine pública e painel administrativo de quadras

**Objetivo**

Exibir o catálogo de quadras com busca e filtros para os jogadores e oferecer ao administrador o gerenciamento completo do espaço esportivo.

**Solução**

- Página inicial (`index.html`) com busca instantânea por nome ou bairro, filtro por modalidade, faixa de preço e disponibilidade no dia.
- Painel administrativo (`pages/admin.html`) com visão geral (KPIs e gráfico por modalidade), CRUD de quadras, controle de reservas e gestão de usuários.

**Como funciona**

- Na home (`js/home.js`), o sistema cruza as quadras cadastradas com as reservas ativas do dia para indicar quantos horários ainda estão livres hoje.
- No painel admin (`js/admin.js`), o administrador pode cadastrar, editar, desativar ou excluir quadras, além de selecionar uma foto do dispositivo que é comprimida via `<canvas>` antes do envio.
- Quando uma quadra possui reservas vinculadas e o banco recusa a exclusão (`ON DELETE RESTRICT`), a interface orienta o uso da opção **Desativar** para preservar o histórico.

**Arquivos**

| Arquivo | Função |
|---|---|
| `public/index.html` | Vitrine inicial com barra de pesquisa e filtros |
| `public/js/home.js` | Filtragem em tempo real e cálculo de horários livres hoje |
| `public/pages/admin.html` | Estrutura do painel administrativo e modais de cadastro/edição |
| `public/js/admin.js` | Indicadores, CRUD de quadras com upload de imagem, reservas e usuários |

---

### F-04: Calendário de disponibilidade e gestão de reservas

**Objetivo**

Permitir que o cliente visualize datas e horários disponíveis, realize reservas em blocos contínuos e acompanhe ou cancele seus agendamentos.

**Solução**

- Página de detalhes da quadra (`pages/quadra.html`) com calendário mensal interativo e modal de revisão antes da confirmação.
- Área do cliente (`pages/minhas-reservas.html`) com destaque para a próxima partida e histórico filtrável.

**Como funciona**

- `js/quadra.js` classifica os dias do mês em cinco estados visuais (disponível, poucos horários, sem disponibilidade, passado e selecionado) e diferencia horários **ocupados** de horários **já encerrados** no dia atual.
- O jogador pode selecionar um ou mais horários seguidos, com cálculo automático do período (`horaInicio` até `horaFim`) e do valor total antes de abrir o `<dialog>` de revisão.
- Em `js/reservas.js`, reservas futuras exibem a situação **Ativa**, reservas antigas são mostradas como **Concluída** e o cancelamento é permitido mediante confirmação até 2 horas antes do início da partida.

**Arquivos**

| Arquivo | Função |
|---|---|
| `public/pages/quadra.html` | Ficha técnica da quadra, calendário e modal de revisão |
| `public/js/quadra.js` | Lógica do calendário, seleção contínua de horários e envio da reserva |
| `public/pages/minhas-reservas.html` | Página de acompanhamento das reservas do cliente |
| `public/js/reservas.js` | Listagem, filtros por situação e cancelamento com confirmação |

