/* =====================================================================
   GALERIA EM TRILHOS — seção "Conteúdos" (index.html)
   As duas imagens entram pelos lados da tela e, quando a seção chega ao
   meio da tela, ficam paradas AO LADO das caixas (nunca atrás delas).
   ===================================================================== */
const secao = document.querySelector("#conteudos");
const trilhoEsqDir = document.querySelector(".galeria-trilho--esq-dir");
const trilhoDirEsq = document.querySelector(".galeria-trilho--dir-esq");

if (secao && (trilhoEsqDir || trilhoDirEsq)) {

    // ---------- AJUSTES ----------
    const CHEGADA = 0.7;  // ponto da rolagem em que as imagens chegam ao lado das caixas (0.5 = seção no meio da tela)
    const FOLGA = 24;     // espaço, em px, entre cada imagem e as caixas

    let ticking = false;
    let limites = { esq: 0, dir: 0 };   // bordas esquerda e direita do bloco de caixas, em relação à seção

    // Mede onde as caixas realmente começam e terminam (se adapta a qualquer tela)
    function medirCaixas() {
        const caixas = secao.querySelectorAll(".card");
        const sec = secao.getBoundingClientRect();
        let esq = Infinity;
        let dir = -Infinity;

        caixas.forEach((caixa) => {
            const r = caixa.getBoundingClientRect();
            esq = Math.min(esq, r.left - sec.left);
            dir = Math.max(dir, r.right - sec.left);
        });

        if (!caixas.length) esq = dir = secao.clientWidth / 2;   // sem caixas: usa o centro
        limites = { esq, dir };
    }

    function calcularProgressoSecao() {
        const rect = secao.getBoundingClientRect();
        const vh = window.innerHeight;

        const distanciaTotal = vh + rect.height;
        const percorrido = vh - rect.top;

        return Math.min(1, Math.max(0, percorrido / distanciaTotal));
    }

    function interpolar(inicio, fim, progresso) {
        return inicio + (fim - inicio) * progresso;
    }

    // Desacelera na chegada
    function suavizar(t) {
        return 1 - (1 - t) * (1 - t);
    }

    function atualizarTrilhos() {
        const progresso = calcularProgressoSecao();
        const larguraSecao = secao.clientWidth;

        // 0 → 1 até chegar ao lado das caixas; depois fica parada ali
        const t = suavizar(Math.min(1, progresso / CHEGADA));

        // 1) Trilho superior: entra pela esquerda e para À ESQUERDA das caixas
        if (trilhoEsqDir) {
            const largEsqDir = trilhoEsqDir.scrollWidth;
            const inicioEsqDir = -largEsqDir;                      // totalmente fora, à esquerda
            const fimEsqDir = limites.esq - FOLGA - largEsqDir;    // termina encostada (com folga) nas caixas

            const xEsqDir = interpolar(inicioEsqDir, fimEsqDir, t);
            trilhoEsqDir.style.setProperty("--trilho-x", `${xEsqDir}px`);
        }

        // 2) Trilho inferior: entra pela direita e para À DIREITA das caixas
        if (trilhoDirEsq) {
            const inicioDirEsq = larguraSecao;                     // totalmente fora, à direita
            const fimDirEsq = limites.dir + FOLGA;                 // termina encostada (com folga) nas caixas

            const xDirEsq = interpolar(inicioDirEsq, fimDirEsq, t);
            trilhoDirEsq.style.setProperty("--trilho-x", `${xDirEsq}px`);
        }

        ticking = false;
    }

    function onScrollOuResize() {
        if (!ticking) {
            window.requestAnimationFrame(atualizarTrilhos);
            ticking = true;
        }
    }

    window.addEventListener("scroll", onScrollOuResize, { passive: true });
    window.addEventListener("resize", () => { medirCaixas(); onScrollOuResize(); }, { passive: true });
    window.addEventListener("load", () => { medirCaixas(); onScrollOuResize(); });

    // Garante cálculo correto após o carregamento das imagens
    secao.querySelectorAll(".galeria-trilho img").forEach((img) => {
        if (!img.complete) {
            img.addEventListener("load", atualizarTrilhos, { once: true });
        }
    });

    medirCaixas();
    atualizarTrilhos();
}