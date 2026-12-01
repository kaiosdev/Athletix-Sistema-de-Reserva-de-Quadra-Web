# DER e Modelo Relacional: Athletix Web

Banco de dados: **PostgreSQL**. Script de criação: [`schema.sql`](../schema.sql).

## Diagrama Entidade-Relacionamento (DER)

```mermaid
erDiagram
    USUARIOS ||--o{ SESSOES : "possui"
    USUARIOS ||--o{ RESERVAS : "faz"
    QUADRAS  ||--o{ RESERVAS : "recebe"

    USUARIOS {
        SERIAL id PK
        VARCHAR nome
        VARCHAR email UK
        VARCHAR senha_hash
        VARCHAR perfil "cliente | admin"
        TIMESTAMP data_cadastro
    }
    SESSOES {
        UUID token PK
        INT usuario_id FK
        TIMESTAMP expira_em
    }
    QUADRAS {
        SERIAL id PK
        VARCHAR nome UK
        VARCHAR modalidade
        VARCHAR tamanho
        NUMERIC valor_hora
        TEXT descricao
    }
    RESERVAS {
        SERIAL id PK
        INT usuario_id FK
        INT quadra_id FK
        DATE data
        TIME hora_inicio
        TIME hora_fim
        VARCHAR status "ativa | cancelada"
        NUMERIC valor_total
        TIMESTAMP data_criacao
    }
```

## Modelo relacional

Notação: **sublinhado = chave primária (PK)**, *itálico = chave estrangeira (FK)*.

- **usuarios** (<u>id</u>, nome, email, senha_hash, perfil, data_cadastro)
- **sessoes** (<u>token</u>, *usuario_id* → usuarios.id, expira_em)
- **quadras** (<u>id</u>, nome, modalidade, tamanho, valor_hora, descricao)
- **reservas** (<u>id</u>, *usuario_id* → usuarios.id, *quadra_id* → quadras.id, data, hora_inicio, hora_fim, status, valor_total, data_criacao)

## Dicionário de dados

### usuarios

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | SERIAL | PK | Identificador |
| nome | VARCHAR(150) | NOT NULL | Nome do usuário |
| email | VARCHAR(150) | NOT NULL, UNIQUE | E-mail de login |
| senha_hash | VARCHAR(100) | NOT NULL | Senha criptografada com `crypt` + `gen_salt('bf')` (pgcrypto) |
| perfil | VARCHAR(10) | NOT NULL, padrão `cliente`, CHECK (`cliente`, `admin`) | Nível de acesso |
| data_cadastro | TIMESTAMP | NOT NULL, padrão `NOW()` | Data de cadastro |

### sessoes

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| token | UUID | PK, padrão `gen_random_uuid()` | Token de login enviado no cabeçalho `Authorization` |
| usuario_id | INT | NOT NULL, FK → usuarios(id) ON DELETE CASCADE | Dono da sessão |
| expira_em | TIMESTAMP | NOT NULL, padrão `NOW() + 8 horas` | Validade da sessão |

### quadras

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | SERIAL | PK | Identificador |
| nome | VARCHAR(100) | NOT NULL, UNIQUE | Nome da quadra |
| modalidade | VARCHAR(50) | NOT NULL | Esporte (Futsal, Vôlei etc.) |
| tamanho | VARCHAR(50) | - | Dimensões |
| valor_hora | NUMERIC(10,2) | NOT NULL, CHECK (≥ 0) | Preço por hora |
| descricao | TEXT | - | Descrição (ver observação abaixo) |

### reservas

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | SERIAL | PK | Identificador |
| usuario_id | INT | NOT NULL, FK → usuarios(id) ON DELETE CASCADE | Quem reservou |
| quadra_id | INT | NOT NULL, FK → quadras(id) ON DELETE RESTRICT | Quadra reservada |
| data | DATE | NOT NULL | Dia da reserva |
| hora_inicio | TIME | NOT NULL | Início |
| hora_fim | TIME | NOT NULL, CHECK (hora_fim > hora_inicio) | Fim |
| status | VARCHAR(10) | NOT NULL, padrão `ativa`, CHECK (`ativa`, `cancelada`) | Situação |
| valor_total | NUMERIC(10,2) | NOT NULL, CHECK (≥ 0) | Horas reservadas × valor_hora (calculado pela API) |
| data_criacao | TIMESTAMP | NOT NULL, padrão `NOW()` | Quando a reserva foi feita |

## Relacionamentos

| Relação | Cardinalidade | Ao excluir o "pai" |
|---|---|---|
| usuarios → sessoes | 1:N (um usuário pode ter várias sessões abertas) | As sessões são apagadas (CASCADE) |
| usuarios → reservas | 1:N (um usuário pode ter várias reservas) | As reservas são apagadas (CASCADE) |
| quadras → reservas | 1:N (uma quadra pode ter várias reservas) | **Bloqueado** (RESTRICT): não é possível excluir uma quadra que tem reservas |

## Regras no banco

- **Trigger `trg_valida_choque_horario`** (função `func_valida_choque_horario`): roda antes de cada INSERT ou UPDATE em `reservas`. Se já existir reserva **ativa** na mesma quadra, no mesmo dia e com horário sobreposto, a operação é recusada com o erro `P0001`. A API também verifica isso antes de gravar; o trigger é uma segunda camada de proteção.
- **Índices:** `idx_reservas_quadra_data` (quadra_id, data) acelera a consulta de disponibilidade; `idx_reservas_usuario` (usuario_id) acelera a listagem de reservas do usuário.
- **Dados iniciais:** três quadras de exemplo (Quadra 1 – Futsal, Quadra 2 – Vôlei, Quadra 3 – Basquete). O administrador é criado com `npm run criar-admin`.

## Observação sobre a coluna `descricao`

A foto, a localização e a situação "desativada" da quadra **não têm coluna própria**. O front-end (`public/js/dados.js`, funções `montarDescricao` e `parseDescricao`) grava essas informações dentro de `descricao`, neste formato:

```
[INATIVA] Img: <imagem em Base64> | Local: <localização> | <texto da descrição>
```

As partes `[INATIVA]`, `Img:` e `Local:` são opcionais.
