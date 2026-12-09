/* =====================================================================
   DADOS COMPARTILHADOS — lista de Análises Territoriais e Ficha Territorial
   Lê data/terras.json e padroniza campos, cores e textos de apoio.
   ===================================================================== */
window.Terras = (function () {

    const URL_DADOS = 'data/terras.json';
    const FONTE = '';   // ex.: 'FUNAI' — se preenchido, aparece no rodapé da ficha

    // Cor de cada fase (use as mesmas da legenda do mapa) + explicação curta
    const FASES = {
        'Regularizada': { cor: '#2e7d32', texto: 'Demarcada, homologada por decreto e registrada em cartório e na União (SPU).' },
        'Declarada':    { cor: '#f87f05', texto: 'Portaria declaratória publicada; limites autorizados para a demarcação física.' },
        'Delimitada':   { cor: '#b8860b', texto: 'Estudos de identificação aprovados e publicados; aguarda decisão do Ministério da Justiça.' }
    };
    const MODALIDADES = {
        'Tradicionalmente ocupada': 'Direito originário (art. 231 da Constituição), reconhecido pelo procedimento de demarcação do Decreto nº 1.775/1996.',
        'Reserva Indígena':         'Terra adquirida, doada ou desapropriada pela União para a posse permanente de povos indígenas.',
        'Dominial Indígena':        'Terra de propriedade da comunidade indígena, adquirida nos termos da lei civil.'
    };

    const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);
    const lista = txt => String(txt ?? '').split(',').map(s => s.trim()).filter(Boolean);
    const num = (n, casas = 2) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: casas });
    const corFase = fase => (FASES[fase] || {}).cor || '#777';
    // "COORDENACAO REGIONAL DE GUARAPUAVA" → "Coordenação Regional de Guarapuava"
    const bonito = s => String(s ?? '').toLowerCase()
        .replace(/(^|\s)\S/g, c => c.toUpperCase())
        .replace('Coordenacao', 'Coordenação').replace(/ De /g, ' de ');

    function carregar() {
        return fetch(URL_DADOS)
            .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
            .then(d => d.features);
    }

    // Campos do terras.json → nomes simples
    function ler(feicao) {
        const p = feicao.properties;
        return {
            cod: String(p.terrai_cod), nome: p.terrai_nom,
            etnias: lista(p.etnia_nome), municipios: lista(p.municipio_), ufs: lista(p.uf_sigla),
            ha: Number(p.superficie), fase: p.fase_ti, modalidade: p.modalidade,
            cr: bonito(p.cr), fronteira: p.faixa_fron === 'Sim', atualizado: p.data_atual
        };
    }

    return { carregar, ler, esc, num, corFase, FASES, MODALIDADES, FONTE };
})();