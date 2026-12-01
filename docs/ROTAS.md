# Especificação das Rotas da API: Athletix Web

## Regras gerais

- **Endereço base:** `http://localhost:3000/api`
- **Formato:** requisições e respostas em JSON (`Content-Type: application/json`).
- **Autenticação:** exceto em `POST /auth/cadastro` e `POST /auth/login`, envie o cabeçalho
  `Authorization: Bearer <token>`. O token vem do cadastro ou do login e vale por 8 horas.
- **Erros** sempre chegam no formato `{ "erro": "mensagem" }`.
- **Datas** no formato `AAAA-MM-DD` e **horários** no formato `HH:MM` (24 h).
- **Ids nas rotas** (`:id`) devem ser números inteiros positivos.

### Códigos de resposta

| Código | Significado |
|---|---|
| 200 | Sucesso |
| 201 | Criado com sucesso |
| 400 | Dados inválidos ou faltando, JSON malformado ou id não numérico |
| 401 | Sem token, ou sessão inválida ou expirada |
| 403 | Sem permissão (não é administrador ou não é dono da reserva) |
| 404 | Registro ou rota não encontrado |
| 409 | Conflito: e-mail ou nome já cadastrado, choque de horário, quadra com reservas |
| 413 | Dados grandes demais (foto acima do limite de 5 MB na rota de quadras) |
| 500 | Erro interno do servidor |

### Perfis de acesso

| Acesso | Quem pode |
|---|---|
| Público | Qualquer pessoa, sem token |
| Logado | Qualquer usuário com token válido |
| Admin | Somente usuário com perfil `admin` |
| Dono ou admin | O usuário que fez a reserva, ou um administrador |

### Resumo

| Método | Rota | Acesso |
|---|---|---|
| POST | `/auth/cadastro` | Público |
| POST | `/auth/login` | Público |
| POST | `/auth/logout` | Logado |
| GET | `/auth/me` | Logado |
| GET | `/quadras` | Logado |
| GET | `/quadras/:id` | Logado |
| GET | `/quadras/:id/disponibilidade?data=` | Logado |
| POST | `/quadras` | Admin |
| PUT | `/quadras/:id` | Admin |
| DELETE | `/quadras/:id` | Admin |
| GET | `/usuarios` | Admin |
| POST | `/usuarios` | Admin |
| PUT | `/usuarios/:id` | Admin |
| DELETE | `/usuarios/:id` | Admin |
| GET | `/reservas` | Logado |
| GET | `/reservas/minhas` | Logado |
| GET | `/reservas/:id` | Dono ou admin |
| POST | `/reservas` | Logado |
| PUT | `/reservas/:id` | Dono ou admin |
| PATCH | `/reservas/:id/cancelar` | Dono ou admin |
| DELETE | `/reservas/:id` | Admin |

---

## 1. Autenticação (`/api/auth`)

Arquivo: `microservices/auth/routes.js`

### POST `/auth/cadastro`

Cria uma conta com perfil `cliente` e já faz o login.

**Corpo:**
```json
{ "nome": "Nome do Cliente", "email": "cliente@exemplo.com", "senha": "123456" }
```

**Resposta 201:**
```json
{
  "token": "uuid-da-sessao",
  "usuario": { "id": 2, "nome": "Nome do Cliente", "email": "cliente@exemplo.com", "perfil": "cliente" }
}
```

**Erros:**
- 400: `Nome, e-mail e senha são obrigatórios.`
- 400: `E-mail inválido.`
- 400: `A senha deve ter pelo menos 6 caracteres.`
- 409: `Já existe um usuário com este e-mail.`

### POST `/auth/login`

**Corpo:**
```json
{ "email": "cliente@exemplo.com", "senha": "123456" }
```

**Resposta 200:** igual à do cadastro (`token` + `usuario`).

**Erros:**
- 400: `E-mail e senha são obrigatórios.`
- 401: `E-mail ou senha incorretos.`

### POST `/auth/logout`

Encerra a sessão: apaga o token do banco.

**Resposta 200:**
```json
{ "ok": true }
```

### GET `/auth/me`

Retorna o usuário dono do token.

**Resposta 200:**
```json
{ "id": 2, "nome": "Nome do Cliente", "email": "cliente@exemplo.com", "perfil": "cliente" }
```

**Erros:** 401 (sem login) e 404 `Usuário não encontrado.`

---

## 2. Quadras (`/api/quadras`)

Arquivo: `microservices/quadras/routes.js`

**Formato de uma quadra:**
```json
{
  "id": 1,
  "nome": "Quadra 1",
  "modalidade": "Futsal",
  "tamanho": "40x20 m",
  "valorHora": 80,
  "descricao": "Quadra coberta com piso de alta resistência"
}
```

### GET `/quadras`

Lista todas as quadras em ordem alfabética.

**Resposta 200:** uma lista de quadras.

### GET `/quadras/:id`

**Resposta 200:** uma quadra.

**Erros:** 404 `Quadra não encontrada.`

### GET `/quadras/:id/disponibilidade?data=AAAA-MM-DD`

Retorna os horários **já ocupados** por reservas ativas na data informada.

**Exemplo:** `GET /api/quadras/1/disponibilidade?data=2026-12-05`

**Resposta 200:**
```json
{
  "quadraId": 1,
  "data": "2026-12-05",
  "ocupados": [ { "inicio": "18:00", "fim": "19:00" } ]
}
```

**Erros:**
- 400: `Informe a data no formato AAAA-MM-DD.`
- 404: `Quadra não encontrada.`

### POST `/quadras` (Admin)

**Corpo** (`nome`, `modalidade` e `valorHora` são obrigatórios):
```json
{
  "nome": "Quadra 4",
  "modalidade": "Tênis",
  "tamanho": "23x11 m",
  "valorHora": 90,
  "descricao": "Texto da descrição"
}
```

**Resposta 201:** a quadra criada.

**Erros:**
- 400: `Nome, modalidade e valor por hora são obrigatórios.`
- 400: `O valor por hora deve ser um número maior ou igual a zero.`
- 409: `Já existe uma quadra com este nome.`
- 413: `Os dados enviados são grandes demais. Escolha uma foto menor.`

> O front envia a foto, a localização e a marcação de quadra desativada dentro do campo `descricao`. Detalhes em [MODELO_RELACIONAL.md](MODELO_RELACIONAL.md).

### PUT `/quadras/:id` (Admin)

Mesmo corpo do POST.

**Resposta 200:** a quadra atualizada.

**Erros:** os mesmos do POST, mais 404 `Quadra não encontrada.`

### DELETE `/quadras/:id` (Admin)

**Resposta 200:**
```json
{ "ok": true }
```

**Erros:**
- 404: `Quadra não encontrada.`
- 409: `Não é possível excluir: existem reservas para esta quadra.`

---

## 3. Usuários (`/api/usuarios`): somente Admin

Arquivo: `microservices/usuarios/routes.js`. Todas as rotas retornam 403 `Acesso restrito ao administrador.` para quem não é admin.

**Formato de um usuário:**
```json
{ "id": 2, "nome": "Nome do Cliente", "email": "cliente@exemplo.com", "perfil": "cliente", "dataCadastro": "30/11/2026" }
```

### GET `/usuarios`

Lista todos os usuários em ordem alfabética.

**Resposta 200:** uma lista de usuários.

### POST `/usuarios`

**Corpo** (`perfil` é opcional e vale `cliente` se não for enviado):
```json
{ "nome": "Novo Usuário", "email": "novo@exemplo.com", "senha": "123456", "perfil": "admin" }
```

**Resposta 201:** o usuário criado.

**Erros:**
- 400: `Nome, e-mail e senha são obrigatórios.`
- 400: `A senha deve ter pelo menos 6 caracteres.`
- 400: `Perfil inválido.`
- 409: `Já existe um usuário com este e-mail.`

### PUT `/usuarios/:id`

**Corpo** (`senha` é opcional; se não for enviada, a senha atual é mantida):
```json
{ "nome": "Nome Editado", "email": "novo@exemplo.com", "perfil": "cliente" }
```

**Resposta 200:** o usuário atualizado.

**Erros:**
- 400: `Nome, e-mail e perfil são obrigatórios.`
- 400: `Perfil inválido.`
- 400: `Você não pode remover seu próprio perfil de administrador.`
- 400: `A senha deve ter pelo menos 6 caracteres.`
- 404: `Usuário não encontrado.`
- 409: `Já existe um usuário com este e-mail.`

### DELETE `/usuarios/:id`

Exclui o usuário. As sessões e as reservas dele também são apagadas (CASCADE).

**Resposta 200:**
```json
{ "ok": true }
```

**Erros:**
- 400: `Você não pode excluir a própria conta.`
- 404: `Usuário não encontrado.`

---

## 4. Reservas (`/api/reservas`): todas exigem login

Arquivo: `microservices/reservas/routes.js`

**Formato de uma reserva:**
```json
{
  "id": 10,
  "usuarioId": 2,
  "usuarioNome": "Nome do Cliente",
  "quadraId": 1,
  "quadraNome": "Quadra 1",
  "modalidade": "Futsal",
  "data": "2026-12-05",
  "dataBR": "05/12/2026",
  "horaInicio": "18:00",
  "horaFim": "19:00",
  "status": "ativa",
  "valorTotal": 80
}
```

`valorTotal` é calculado pela API: (horas entre início e fim) × `valorHora` da quadra.

### GET `/reservas`

Lista reservas da mais recente para a mais antiga. O **admin** vê todas; o **cliente** vê só as próprias.

**Filtros opcionais na URL:** `data` (AAAA-MM-DD), `quadraId`, `status` (`ativa` ou `cancelada`) e `usuarioId` (este só vale para o admin).

**Exemplo:** `GET /api/reservas?data=2026-12-05&status=ativa`

**Resposta 200:** uma lista de reservas.

**Erros:**
- 400: `Data inválida. Use AAAA-MM-DD.`
- 400: `Status inválido.`

### GET `/reservas/minhas`

Histórico de reservas do usuário logado.

**Resposta 200:** uma lista de reservas.

### GET `/reservas/:id`

**Resposta 200:** uma reserva.

**Erros:**
- 403: `Você não tem permissão para acessar esta reserva.`
- 404: `Reserva não encontrada.`

### POST `/reservas`

**Corpo:**
```json
{ "quadraId": 1, "data": "2026-12-05", "horaInicio": "18:00", "horaFim": "19:00" }
```
O admin pode enviar também `"usuarioId"` para reservar em nome de outro usuário. O cliente sempre reserva para si.

**Resposta 201:** a reserva criada.

**Erros:**
- 400: `Informe a quadra.`
- 400: `Data, horário de início e horário de fim são obrigatórios.`
- 400: `Data inválida. Use o formato AAAA-MM-DD.`
- 400: `Horário inválido. Use o formato HH:MM.`
- 400: `O horário de fim deve ser posterior ao horário de início.`
- 400: `Não é possível reservar em uma data passada.`
- 400: `Não é possível reservar em um horário que já passou.`
- 400: `Usuário ou quadra inexistente.`
- 404: `Quadra não encontrada.`
- 409: `Choque de horário: a quadra já está reservada neste período.`

### PUT `/reservas/:id`

Altera quadra, data ou horário. Só funciona para reservas **ativas**.

**Corpo:** igual ao do POST (sem `usuarioId`).

**Resposta 200:** a reserva atualizada.

**Erros:** os mesmos do POST, mais:
- 400: `Reservas canceladas não podem ser alteradas.`
- 403: `Você não tem permissão para acessar esta reserva.`
- 404: `Reserva não encontrada.`

### PATCH `/reservas/:id/cancelar`

Muda o status para `cancelada`. O registro continua no banco.

**Resposta 200:** a reserva com `"status": "cancelada"`.

**Erros:**
- 400: `A reserva já está cancelada.`
- 403: `Você não tem permissão para acessar esta reserva.`
- 404: `Reserva não encontrada.`

### DELETE `/reservas/:id` (Admin)

Exclui a reserva definitivamente.

**Resposta 200:**
```json
{ "ok": true }
```

**Erros:**
- 403: `Acesso restrito ao administrador.`
- 404: `Reserva não encontrada.`

---

## Erros gerais (`server.js`)

| Situação | Código | Mensagem |
|---|---|---|
| Rota da API que não existe | 404 | `Rota não encontrada.` |
| JSON malformado no corpo | 400 | `JSON inválido na requisição.` |
| Corpo grande demais | 413 | `Os dados enviados são grandes demais. Escolha uma foto menor.` |
| `:id` não numérico | 400 | `O id informado deve ser um número inteiro positivo.` |
| Sem token | 401 | `Autenticação necessária.` |
| Token expirado ou inválido | 401 | `Sessão inválida ou expirada. Faça login novamente.` |
| Erro inesperado | 500 | `Erro interno do servidor.` |
