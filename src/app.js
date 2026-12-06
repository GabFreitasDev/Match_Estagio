const express = require('express');
const cors = require('cors');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/saude', (_req, res) => res.json({ ok: true }));
app.use('/auth', require('./routes/auth'));
app.use('/habilidades', require('./routes/habilidades'));
app.use('/candidatos', require('./routes/candidatos'));
app.use('/vagas', require('./routes/vagas'));
app.use('/candidaturas', require('./routes/candidaturas'));
app.use('/resumos-duvidas', require('./routes/resumosDuvidas'));
app.use('/relatorios', require('./routes/relatorios'));

app.use((_req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));
app.use(errorHandler);

module.exports = app;
