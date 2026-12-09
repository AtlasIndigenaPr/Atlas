// js/kobo.js
// Camada "Registros de Campo": respostas coletadas no KoboToolbox e espacializadas no mapa.
// Fluxo: Kobo → Planilha Google (publicada como CSV) → este arquivo → camada Leaflet atualizável.
// Depende do PapaParse (carregado por <script> no mapa.html) e do Leaflet (global L).

// ======================================================================
// CONFIGURAÇÃO — edite apenas este bloco
// ======================================================================
const KOBO_CONFIG = {
    // Link .csv gerado em Arquivo > Compartilhar > Publicar na web (aba desejada, formato CSV)
    csvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRrOM4C7o5rpYDKfFfOAzKfCkuLbtgQ9g61NUTO1butsM_A1balgFccfs3whCBoK3HVx-Kk0CDCr3CW/pub?gid=0&single=true&output=csv',

    titulo: 'Registros de Campo (Kobo)', // nome que aparece no controle de camadas
    ativaPorPadrao: true,                // já aparece ligada ao abrir o mapa
    atualizarACadaMin: 5,                // 0 = só atualiza ao abrir a página e pelo botão ↻

    // Colunas com a coordenada, em ordem de preferência. Se o formulário tiver uma
    // pergunta de ponto (geopoint), coloque o nome dela ANTES: ['LOCAL', 'start-geopoint']
    colunasGeo: ['start-geopoint', '_geolocation'],

    // Curadoria (opcional): se a planilha tiver uma coluna com este nome, só entram no mapa
    // os registros marcados como "sim". Sem a coluna, todos os registros com coordenada aparecem.
    colunaAprovacao: 'PUBLICAR',

    estilo: { radius: 8, fillColor: '#e67e22', color: '#ffffff', weight: 2, opacity: 1, fillOpacity: 0.9 }
};

const VALORES_APROVADO = ['sim', 's', 'x', 'yes', 'true', '1'];

// ======================================================================
// Utilidades
// ======================================================================

// Escapa HTML: as respostas vêm de um formulário aberto e não podem virar código na página
function esc(texto) {
    return String(texto ?? '').replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Pergunta com opção "outro": usa o campo de texto livre quando for o caso
function escolher(linha, coluna, colunaOutro) {
    const valor = String(linha[coluna] ?? '').trim();
    return valor.toLowerCase() === 'outro' ? String(linha[colunaOutro] ?? '').trim() : valor;
}

function formatarData(texto) {
    const m = String(texto ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(texto ?? '');
}

// Aceita "lat lng alt precisão" (formato do Kobo) ou "[lat, lng]". Devolve [lng, lat] (ordem GeoJSON).
function lerCoordenadas(linha) {
    for (const coluna of KOBO_CONFIG.colunasGeo) {
        const numeros = String(linha[coluna] ?? '').match(/-?\d+(?:\.\d+)?/g);
        if (!numeros || numeros.length < 2) continue;

        const lat = parseFloat(numeros[0]);
        const lng = parseFloat(numeros[1]);
        const valido = Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
        if (valido) return [lng, lat];
    }
    return null;
}

// ======================================================================
// Planilha (linhas do CSV) → GeoJSON
// ======================================================================
export function converterLinhas(linhas) {
    const colunaAprov = KOBO_CONFIG.colunaAprovacao;
    const filtrarAprovados = linhas.length > 0 && colunaAprov in linhas[0];
    const features = [];
    let semCoordenada = 0;

    linhas.forEach(linha => {
        if (filtrarAprovados &&
            !VALORES_APROVADO.includes(String(linha[colunaAprov] ?? '').trim().toLowerCase())) return;

        const coord = lerCoordenadas(linha);
        if (!coord) { semCoordenada++; return; }

        const foto = String(linha['FOTO'] ?? '').trim();

        features.push({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: coord },
            properties: {
                //municipio: String(linha['MUNICIPIO'] ?? '').trim() || 'Não informado',
                //terra: escolher(linha, 'TERRA', 'TERRA_OUTRO'),
                //comunidade: escolher(linha, 'COMUNIDADE', 'COMUNIDADE_OUTRO') || 'Sem identificação',
                tema: escolher(linha, 'TEMA', 'TEMA_OUTRO') || 'Geral',
                explicacao: String(linha['TEMA_EXPLICACAO'] ?? '').trim(),
                data: formatarData(linha['DATA'] || linha['today']),
                foto: /^https?:\/\//i.test(foto) ? foto : ''
            }
        });
    });

    console.info(`[Kobo] ${features.length} registros no mapa; ${semCoordenada} sem coordenada válida.`);
    return { type: 'FeatureCollection', features };
}

export async function buscarDadosKobo() {
    // Parâmetro único + no-store: evita o cache do navegador (o Google ainda pode levar ~5 min para republicar)
    const sep = KOBO_CONFIG.csvUrl.includes('?') ? '&' : '?';
    const resposta = await fetch(`${KOBO_CONFIG.csvUrl}${sep}_=${Date.now()}`, { cache: 'no-store' });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

    const { data } = Papa.parse(await resposta.text(), {
        header: true,
        skipEmptyLines: true,
        transformHeader: h => h.trim()
    });
    return converterLinhas(data);
}

// ======================================================================
// Popup
// ======================================================================
export function montarPopup(p) {
    const foto = p.foto
        ? `<img src="${esc(p.foto)}" alt="Foto" style="width:100%;height:auto;border-radius:4px;margin-bottom:8px;">`
        : '';

    const campos = [['Município', p.municipio], ['Terra Indígena', p.terra], ['Tema', p.tema]]
        .filter(([, valor]) => valor)
        .map(([rotulo, valor]) => `<p style="margin:3px 0;font-size:13px;"><b>${rotulo}:</b> ${esc(valor)}</p>`)
        .join('');

    const explicacao = p.explicacao
        ? `<div style="margin-top:6px;padding:6px 8px;background:#faf6f1;border-left:3px solid #d2691e;border-radius:3px;font-size:12px;line-height:1.4;max-height:140px;overflow-y:auto;white-space:pre-line;">${esc(p.explicacao)}</div>`
        : '';

    const data = p.data
        ? `<p style="margin:6px 0 0;font-size:12px;color:#666;"><b>Data:</b> ${esc(p.data)}</p>`
        : '';

    return `<div style="font-family:Arial,sans-serif;min-width:200px;">${foto}` +
           `<h4 style="margin:0 0 5px 0;color:#d2691e;">${esc(p.comunidade)}</h4>${campos}${explicacao}${data}</div>`;
}

// ======================================================================
// Controle de status: contador, hora da última atualização e botão ↻
// ======================================================================
function criarControleStatus(map, aoAtualizar) {
    let texto;
    const controle = L.control({ position: 'bottomleft' });

    controle.onAdd = () => {
        const div = L.DomUtil.create('div', 'info');
        div.style.cssText = 'padding:6px 10px;font-size:12px;display:flex;align-items:center;gap:8px;';
        texto = L.DomUtil.create('span', '', div);

        const botao = L.DomUtil.create('button', '', div);
        botao.type = 'button';
        botao.textContent = '↻';
        botao.title = 'Atualizar registros de campo';
        botao.style.cssText = 'cursor:pointer;border:1px solid #ccc;background:#fff;border-radius:4px;padding:1px 7px;font-size:14px;';

        L.DomEvent.disableClickPropagation(div);
        L.DomEvent.on(botao, 'click', () => aoAtualizar());
        return div;
    };
    controle.addTo(map);

    return {
        carregando: () => { texto.textContent = 'Atualizando registros de campo…'; },
        ok: (n) => {
            const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            texto.textContent = `${n} registro${n === 1 ? '' : 's'} de campo · atualizado às ${hora}`;
        },
        erro: () => { texto.textContent = 'Falha ao atualizar os registros de campo'; }
    };
}

// ======================================================================
// Ponto de entrada (chamado pelo main.js, depois do layerManager.init())
// ======================================================================
export function iniciarCamadaKobo(map, layerManager) {
    if (!map.getPane('koboPane')) {
        map.createPane('koboPane').style.zIndex = 620;
    }

    let popupAberto = false;
    let atualizando = false;

    const markerCluster = L.markerClusterGroup({
        maxClusterRadius: 40,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true
    });

    markerCluster.on('popupopen', () => { popupAberto = true; });
    markerCluster.on('popupclose', () => { popupAberto = false; });

    const status = criarControleStatus(map, () => atualizar());

    async function atualizar() {
        if (atualizando) return;
        atualizando = true;
        status.carregando();
        
        try {
            const geojson = await buscarDadosKobo();
            
            markerCluster.clearLayers();
            
            const camadaDados = L.geoJSON(geojson, {
                pointToLayer: (feature, latlng) => {
                    const icone = L.divIcon({
                        className: 'kobo-ponto-simples',
                        iconSize: [16, 16],
                        iconAnchor: [8, 8],
                        popupAnchor: [0, -8]
                    });
                    
                    return L.marker(latlng, { icon: icone, pane: 'koboPane' });
                },
                onEachFeature: (feature, layer) => {
                    layer.bindPopup(montarPopup(feature.properties), { maxWidth: 280 });
                }
            });
            
            markerCluster.addLayer(camadaDados);
            status.ok(geojson.features.length);
        } catch (erro) {
            console.error('[Kobo] Falha ao atualizar:', erro);
            status.erro();
        } finally {
            atualizando = false;
        }
    }

    layerManager.adicionarCamadaExterna('kobo_registros', markerCluster, KOBO_CONFIG.titulo, KOBO_CONFIG.ativaPorPadrao);

    atualizar();
    
    if (KOBO_CONFIG.atualizarACadaMin > 0) {
        setInterval(() => {
            if (!document.hidden && !popupAberto) atualizar();
        }, KOBO_CONFIG.atualizarACadaMin * 60 * 1000);
    }

    return markerCluster;
}