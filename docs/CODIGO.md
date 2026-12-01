# Descrição Técnica do Código: Athletix Web

Este documento explica as partes do código desenvolvidas por cada integrante: o que foi feito, por que foi feito assim e em quais arquivos.

| Integrante | Parte | Tarefas |
|---|---|---|
| [Kevily da Silva Oliveira](#kevily-da-silva-oliveira-validações-da-api) | Validações da API e documentação | B-01, B-02, D-01 a D-05 |
| [Kaio Sobral Moreira](#kaio-sobral-moreira-back-end-e-banco-de-dados) | Back-end e banco de dados | *(a preencher)* |
| [Matheus Damasceno Glória](#matheus-damasceno-glória-front-end) | Front-end | *(a preencher)* |

> **Como adicionar a sua parte:** na branch `feature/docs-codigo`, edite este arquivo (✏️) e substitua o "(a preencher)" da sua seção. Para manter tudo padronizado, use os mesmos tópicos: **Problema/Objetivo**, **Solução**, **Como funciona** e **Arquivos**.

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

*(a preencher)*

---

## Matheus Damasceno Glória: front-end

*(a preencher)*
