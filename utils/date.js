// Formata datas para dd/mm/aaaa
function dataBR(data) {
    if (!data) return '';
    const d = new Date(data);
    if (isNaN(d.getTime())) return String(data);
    const dia = String(d.getUTCDate()).padStart(2, '0');
    const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
    return dia + '/' + mes + '/' + d.getUTCFullYear();
}

// Transforma a hora em minutos para poder comparar
function paraMinutos(hora) {
    const [h, m] = String(hora).split(':');
    return parseInt(h, 10) * 60 + parseInt(m, 10);
}

// Confere se a hora está no formato hh:mm
function horaValida(hora) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(hora));
}

// Confere se a data está no formato aaaa-mm-dd e se ela existe
function dataValida(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(data))) return false;
    const d = new Date(data + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === data;
}

// Pega a data de hoje no formato aaaa-mm-dd
function hoje() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Pega a hora atual no formato hh:mm
function agora() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

module.exports = { dataBR, paraMinutos, horaValida, dataValida, hoje, agora };
