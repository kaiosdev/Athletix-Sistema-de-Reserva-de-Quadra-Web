# Athletix Web: Sistema de Reserva de Quadras Esportivas

Sistema web para reservar quadras esportivas. Clientes se cadastram, consultam as quadras e a disponibilidade de horários e fazem, alteram ou cancelam suas reservas. O administrador gerencia quadras, reservas e usuários por um painel próprio.

## Integrantes

| Integrante | Papel principal |
|---|---|
| Kaio Sobral Moreira | Back-end, banco de dados, revisão e integração |
| Matheus Damasceno Glória | Front-end |
| Kevily da Silva Oliveira | Documentação, validações e testes |

## Tecnologias

- **Back-end:** Node.js com Express 5
- **Banco de dados:** PostgreSQL, acessado pela biblioteca `pg`; senhas criptografadas com a extensão `pgcrypto`
- **Front-end:** HTML, CSS e JavaScript puros (pasta `public/`)

## Funcionalidades

- Cadastro, login e logout (sessão com token que expira em 8 horas)
- Listagem de quadras e consulta de horários ocupados por data
- Criação, edição e cancelamento de reservas, com cálculo automático do valor (horas × valor por hora)
- Bloqueio de choque de horário (na API e também por trigger no banco)
- Bloqueio de reservas em datas e horários que já passaram
- Painel do administrador: visão geral, cadastro e edição de quadras, gestão de reservas e de usuários

## Pré-requisitos

- [Node.js](https://nodejs.org/) instalado
- [PostgreSQL](https://www.postgresql.org/) instalado e em execução

## Instalação e execução

1. Clone o repositório e entre na pasta:

   ```bash
   git clone https://github.com/kaiosdev/Athletix-Sistema-de-Reserva-de-Quadra-Web.git
   cd Athletix-Sistema-de-Reserva-de-Quadra-Web
   ```

2. Instale as dependências:

   ```bash
   npm install
   ```

3. Crie o banco de dados `athletix_web` e execute o script `schema.sql` nele (pelo pgAdmin ou pelo terminal):

   ```bash
   psql -U postgres -c "CREATE DATABASE athletix_web;"
   psql -U postgres -d athletix_web -f schema.sql
   ```

   O script cria as tabelas, o trigger de choque de horário e três quadras de exemplo.

4. Configure a conexão, se necessário. Por padrão o sistema usa:

   | Variável | Padrão |
   |---|---|
   | `PG_USER` | `postgres` |
   | `PG_PASSWORD` | `1234` |
   | `PG_HOST` | `localhost` |
   | `PG_PORT` | `5432` |
   | `PG_DATABASE` | `athletix_web` |
   | `PORT` (porta do servidor) | `3000` |

   Se o seu PostgreSQL usa outra senha, defina a variável antes de iniciar. Exemplo no Linux/macOS: `export PG_PASSWORD=minhasenha`. No Windows (PowerShell): `$env:PG_PASSWORD="minhasenha"`.

5. Crie o usuário administrador:

   ```bash
   npm run criar-admin -- "Nome do Admin" admin@exemplo.com senha123
   ```

6. Inicie o servidor:

   ```bash
   npm start
   ```

7. Acesse **http://localhost:3000** no navegador.

## Estrutura de pastas

```
├── server.js            # Servidor Express: rotas, arquivos estáticos e tratamento de erros
├── config.js            # Porta do servidor
├── db.js                # Conexão com o PostgreSQL
├── schema.sql           # Tabelas, trigger e dados iniciais
├── microservices/       # Rotas da API, separadas por módulo
│   ├── auth/            # Cadastro, login, logout e usuário logado
│   ├── quadras/         # CRUD de quadras e disponibilidade
│   ├── reservas/        # CRUD, cancelamento e regras de reserva
│   └── usuarios/        # Gestão de usuários (administrador)
├── utils/               # Autenticação e funções de data/horário
├── scripts/             # criar-admin.js
├── public/              # Telas (HTML, CSS e JavaScript)
└── docs/                # Backlog, especificação das rotas e modelo do banco
```

## Documentação

- [Backlog e Git Flow](docs/BACKLOG.md)
- [Especificação das rotas da API](docs/ROTAS.md)
- [DER e modelo relacional](docs/MODELO_RELACIONAL.md)

## Licença

Distribuído sob a licença MIT. Veja o arquivo [LICENSE](LICENSE).
