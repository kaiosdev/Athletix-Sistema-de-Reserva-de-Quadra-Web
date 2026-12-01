const pool = require('../db');

// pega o token que vem no cabeçalho da requisição
// se não vier ou estiver no formato errado retorna null
function lerToken(req) {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    const formatoUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (tipo !== 'Bearer' || !formatoUUID.test(token || '')) return null;
    return token;
}

// verifica se o usuario esta logado olhando a tabela sessoes
async function autenticar(req, res, next) {
    try {
        const token = lerToken(req);
        if (!token) return res.status(401).json({ erro: 'Autenticação necessária.' });

        const { rows } = await pool.query(
            `SELECT u.id, u.perfil
             FROM sessoes s
             JOIN usuarios u ON u.id = s.usuario_id
             WHERE s.token = $1 AND s.expira_em > NOW()`,
            [token]
        );
        if (rows.length === 0) {
            return res.status(401).json({ erro: 'Sessão inválida ou expirada. Faça login novamente.' });
        }
        req.usuario = { id: rows[0].id, perfil: rows[0].perfil };
        next();
    } catch (err) {
        res.status(500).json({ erro: err.message });
    }
}

// só deixa passar se for administrador
function exigirAdmin(req, res, next) {
    if (!req.usuario || req.usuario.perfil !== 'admin') {
        return res.status(403).json({ erro: 'Acesso restrito ao administrador.' });
    }
    next();
}

// confere se o id da rota é um numero
function validarId(req, res, next, id) {
    if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647) {
        return res.status(400).json({ erro: 'O id informado deve ser um número inteiro positivo.' });
    }
    next();
}

module.exports = { autenticar, exigirAdmin, lerToken, validarId };
