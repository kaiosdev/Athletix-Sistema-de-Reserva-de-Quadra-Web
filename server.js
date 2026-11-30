// importando biblioteca
const express = require('express');
// caminho do diretorio
const path = require('path');
// import do arquivo config.js
const config = require('./config');

const app = express();

// camada de rede
// Cadastro/edição de quadras carrega a foto em Base64 dentro do JSON: limite maior só nesta rota.
app.use('/api/quadras', express.json({ limit: '5mb' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// servicos
app.use('/api/auth', require('./microservices/auth/routes'));
app.use('/api/usuarios', require('./microservices/usuarios/routes'));
app.use('/api/quadras', require('./microservices/quadras/routes'));
app.use('/api/reservas', require('./microservices/reservas/routes'));

// rota inexistente na API
app.use('/api', (req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada.' });
});

// tratamento de erros: sempre responde JSON (o front usa resp.json() para ler a mensagem)
app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ erro: 'Os dados enviados são grandes demais. Escolha uma foto menor.' });
    }
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ erro: 'JSON inválido na requisição.' });
    }
    console.error(err);
    res.status(500).json({ erro: 'Erro interno do servidor.' });
});

// inicializacao do sistema
app.listen(config.port, () => {
    console.log('Athletix rodando no endereco http://localhost:' + config.port);
});
