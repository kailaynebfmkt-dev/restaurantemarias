/* Google Analytics 4 do Marias: carrega só no domínio oficial e só depois do "Aceitar".
   Para trocar o ID da métrica, mude somente a linha GA_ID abaixo. */
(function () {
  'use strict';

  var GA_ID = 'G-XXXXXXXXXX';                      /* <- COLOQUE AQUI o ID da métrica do GA4 */
  var DOMINIO_OFICIAL = 'www.restaurantemarias.com.br';
  var CHAVE = 'marias_cookies';                    /* guarda "aceito" ou "recusado" */
  var VALIDADE_MS = 180 * 24 * 60 * 60 * 1000;     /* pergunta de novo depois de 180 dias */

  var oficial = location.hostname === DOMINIO_OFICIAL;
  var idValido = /^G-[A-Z0-9]{6,}$/.test(GA_ID) && GA_ID !== 'G-XXXXXXXXXX';
  var carregado = false;

  /* ---------- escolha do visitante ---------- */
  function lerEscolha() {
    try {
      var o = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (o && (o.v === 'aceito' || o.v === 'recusado') && Date.now() - o.t < VALIDADE_MS) return o.v;
    } catch (e) {}
    return null;
  }
  function gravarEscolha(v) {
    try { localStorage.setItem(CHAVE, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {}
  }

  /* ---------- Analytics ---------- */
  function carregarGA() {
    if (carregado || !oficial || !idValido) return;
    carregado = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag('js', new Date());
    /* page_view enviado uma única vez, sem o #âncora, para cada visita contar só uma vez */
    gtag('config', GA_ID, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false
    });
    gtag('event', 'page_view', {
      page_location: location.origin + location.pathname + location.search,
      page_title: document.title
    });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  }

  /* ---------- eventos dos botões (só o nome do evento e o local do botão) ---------- */
  function localDoBotao(el) {
    if (el.closest('.zap-flutua')) return 'whatsapp_flutuante';
    if (el.closest('.gaveta')) return 'menu_celular';
    if (el.closest('.topo')) return 'topo';
    if (el.closest('.rodape')) return 'rodape';
    var sec = el.closest('section[id]');
    return sec ? sec.id : 'pagina';
  }
  function nomeDoEvento(href) {
    if (/^https:\/\/wa\.me\//.test(href)) return 'clique_whatsapp';
    if (/^https:\/\/www\.google\.com\/maps\/search\//.test(href)) return 'clique_como_chegar';
    if (/^https:\/\/www\.instagram\.com\//.test(href)) return 'clique_instagram';
    return null;
  }
  document.addEventListener('click', function (e) {
    if (!carregado || !window.gtag || !e.target.closest) return;
    var a = e.target.closest('a[href]');
    if (!a) return;
    var nome = nomeDoEvento(a.getAttribute('href'));
    if (nome) gtag('event', nome, { local_botao: localDoBotao(a) });
  }, true);

  /* ---------- aviso de cookies ---------- */
  function mostrarAviso() {
    var css = document.createElement('style');
    css.textContent =
      '.cookies{position:fixed;z-index:70;left:clamp(12px,2.4vw,28px);bottom:calc(clamp(12px,2.4vw,28px) + env(safe-area-inset-bottom));max-width:min(440px,calc(100vw - 24px));padding:18px 20px;border-radius:var(--raio,18px);background:var(--vinho,#3A0806);color:var(--creme,#FCE4B8);border:1px solid rgba(217,165,91,.45);box-shadow:0 18px 40px -12px rgba(0,0,0,.6);font:500 .86rem/1.5 var(--ui,system-ui,sans-serif);opacity:0;transform:translateY(14px);transition:opacity .4s,transform .4s var(--ease,ease)}' +
      '.cookies.on{opacity:1;transform:none}' +
      '.cookies p{margin:0 0 14px}' +
      '.cookies-botoes{display:flex;gap:10px;flex-wrap:wrap}' +
      '.cookies .btn{min-height:44px;padding:10px 20px;font-size:.72rem;flex:1 1 120px}' +
      '@media (prefers-reduced-motion:reduce){.cookies{transition:none;transform:none}}';
    document.head.appendChild(css);

    var box = document.createElement('div');
    box.className = 'cookies';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Aviso de cookies');
    box.innerHTML =
      '<p>Usamos cookies do Google Analytics só para contar as visitas e saber de onde elas vêm. Não pedimos nem guardamos seu nome ou telefone.</p>' +
      '<div class="cookies-botoes">' +
      '<button type="button" class="btn btn-brasa" data-c="aceito">Aceitar</button>' +
      '<button type="button" class="btn btn-ouro" data-c="recusado">Recusar</button>' +
      '</div>';
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-c]');
      if (!b) return;
      gravarEscolha(b.getAttribute('data-c'));
      if (b.getAttribute('data-c') === 'aceito') carregarGA();
      box.classList.remove('on');
      setTimeout(function () { box.remove(); css.remove(); }, 450);
    });
    document.body.appendChild(box);
    requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add('on'); }); });
  }

  function iniciar() {
    var escolha = lerEscolha();
    if (escolha === 'aceito') { carregarGA(); return; }
    if (escolha === 'recusado') return;
    if (!oficial) return;          /* em testes e prévias não aparece aviso nem carrega nada */
    /* espera a abertura animada terminar para o aviso não competir com ela */
    var t0 = Date.now();
    (function esperar() {
      var intro = document.documentElement.classList.contains('intro-on');
      if (intro && Date.now() - t0 < 9000) return setTimeout(esperar, 400);
      setTimeout(mostrarAviso, 1200);
    })();
  }

  if (document.readyState === 'complete') iniciar();
  else window.addEventListener('load', iniciar);
})();
