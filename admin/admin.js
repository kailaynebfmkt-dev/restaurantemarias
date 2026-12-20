/* Área da cliente do Marias: anexar o cardápio → conferir → publicar. Sem bibliotecas, tudo em português. */
(function () {
  'use strict';

  /* ---------- utilidades ---------- */
  const $app = document.getElementById('app');
  const NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const sem = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  function h(tag, props, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'value') e.value = v;
      else if (k === 'checked') e.checked = !!v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const f of filhos.flat()) { if (f == null || f === false) continue; e.append(f.nodeType ? f : document.createTextNode(String(f))); }
    return e;
  }

  const hojeBR = () => { const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).forEach(x => { p[x.type] = x.value; }); return `${p.year}-${p.month}-${p.day}`; };
  const somar = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diaSem = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
  const curta = iso => iso.slice(8) + '/' + iso.slice(5, 7);
  const nomeDia = iso => NOMES[diaSem(iso)];
  const segundaDe = iso => somar(iso, -((diaSem(iso) + 6) % 7));
  const proximaSegunda = () => { const t = hojeBR(), d = diaSem(t); return somar(t, d === 1 ? 0 : (8 - d) % 7); };
  const IDX = { segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5 };

  function aviso(txt, ms = 3200) {
    document.querySelectorAll('.aviso-rapido').forEach(e => e.remove());
    const e = h('div', { class: 'aviso-rapido', role: 'status', text: txt }); document.body.append(e);
    setTimeout(() => e.remove(), ms);
  }

  class ErroApi extends Error { constructor(msg, status) { super(msg); this.status = status; } }
  async function api(caminho, { metodo = 'GET', corpo, bruto, cabecalhos } = {}) {
    const opc = { method: metodo, headers: { ...(cabecalhos || {}) }, credentials: 'same-origin' };
    if (bruto) opc.body = bruto; else if (corpo !== undefined) { opc.body = JSON.stringify(corpo); opc.headers['Content-Type'] = 'application/json'; }
    let r;
    try { r = await fetch(caminho, opc); } catch { throw new ErroApi('Sem conexão com a internet. Confira e tente de novo.', 0); }
    if (r.status === 401 && caminho !== '/api/login') { S.logada = false; renderizar(); throw new ErroApi('Sessão expirada. Entre de novo.', 401); }
    if (!r.ok) {
      let m = 'Algo deu errado. Tente de novo.';
      try { m = (await r.json()).erro || m; } catch { /* sem corpo */ }
      throw new ErroApi(m, r.status);
    }
    return r;
  }
  const apiJson = async (c, o) => (await api(c, o)).json();

  /* ---------- estado ---------- */
  const CHAVE_RASCUNHO = 'marias_rascunho_v1';
  const S = {
    logada: false, boot: null, aba: 'cardapio', passo: 'anexar',
    arquivos: [],            // {id, arq, estado, msg, dias}
    precisaData: false, primeiraSegunda: proximaSegunda(),
    rascunho: null,          // {dias:[...], origem}
    aberto: null,            // data do dia aberto
    publicados: null, fixos: null, fixosSujo: false,
    progresso: null, resultado: null,
  };

  function guardarRascunho() { try { if (S.rascunho) localStorage.setItem(CHAVE_RASCUNHO, JSON.stringify(S.rascunho)); else localStorage.removeItem(CHAVE_RASCUNHO); } catch { /* sem espaço */ } }
  function lerRascunhoSalvo() { try { const r = JSON.parse(localStorage.getItem(CHAVE_RASCUNHO) || 'null'); return r && Array.isArray(r.dias) && r.dias.length ? r : null; } catch { return null; } }

  /* ---------- estrutura geral ---------- */
  function renderizar() {
    $app.replaceChildren();
    if (!S.boot) { $app.append(h('p', { class: 'carregando', text: 'Carregando…' })); return; }
    if (!S.logada) { $app.append(telaLogin()); return; }
    $app.append(
      h('header', { class: 'topo' }, h('img', { src: '/fotos/01-logo-marias-transparente.webp', alt: 'Marias Restaurante' }), h('button', { class: 'sair', type: 'button', onclick: sair, text: 'Sair' })),
      h('nav', { class: 'abas', role: 'tablist', 'aria-label': 'Seções' }, ...[['cardapio', '📄 Cardápio'], ['publicados', '📅 Publicados'], ['fixos', '🥗 Itens fixos']].map(([id, t]) =>
        h('button', { class: 'aba', role: 'tab', type: 'button', 'aria-selected': S.aba === id ? 'true' : 'false', text: t, onclick: () => trocarAba(id) }))),
      h('main', { id: 'conteudo' }, S.aba === 'cardapio' ? telaCardapio() : S.aba === 'publicados' ? telaPublicados() : telaFixos()),
    );
    if (S.aba === 'publicados' && !S.publicados) carregarPublicados();
    if (S.aba === 'fixos' && !S.fixos) carregarFixos();
  }
  function trocarAba(id) { if (S.aba === 'fixos' && S.fixosSujo && id !== 'fixos' && !confirmarSaida()) return; S.aba = id; window.scrollTo(0, 0); renderizar(); }
  const confirmarSaida = () => window.confirm('Você mudou os itens fixos e ainda não salvou. Sair sem salvar?');
  async function sair() { try { await api('/api/login', { metodo: 'DELETE' }); } catch { /* ok */ } S.logada = false; renderizar(); }

  /* ---------- login ---------- */
  function telaLogin() {
    const msg = h('div', { class: 'aviso erro', hidden: true, role: 'alert' });
    const entrada = h('input', { type: 'password', id: 'senha', autocomplete: 'current-password', 'aria-label': 'Senha', placeholder: 'Digite a senha' });
    const btn = h('button', { class: 'btn grande', type: 'submit', text: 'Entrar' });
    const f = h('form', { onsubmit: async ev => {
      ev.preventDefault(); msg.hidden = true; btn.disabled = true; btn.textContent = 'Entrando…';
      try { await api('/api/login', { metodo: 'POST', corpo: { senha: entrada.value } }); S.logada = true; iniciarSessao(); }
      catch (e) { msg.textContent = e.message; msg.hidden = false; btn.disabled = false; btn.textContent = 'Entrar'; entrada.select(); }
    } },
      h('div', { class: 'campo' }, h('label', { for: 'senha', text: 'Senha' }), entrada), msg, btn);
    const naoConfig = S.boot && S.boot.configurada === false;
    return h('div', { class: 'entrada' },
      h('div', { class: 'marca' }, h('img', { src: '/fotos/01-logo-marias-transparente.webp', alt: 'Marias Restaurante' })),
      h('h1', { text: 'Cardápio do dia' }),
      h('p', { class: 'sub', text: 'Entre com a senha para enviar o cardápio.' }),
      naoConfig ? h('div', { class: 'aviso erro', text: 'A senha ainda não foi criada no sistema. Avise a agência (falta configurar ADMIN_PASSWORD na Vercel).' }) : f);
  }

  async function iniciarSessao() {
    S.publicados = null; S.fixos = null;
    const salvo = lerRascunhoSalvo();
    if (salvo && !S.rascunho) S.rascunhoSalvoPendente = salvo;
    renderizar();
  }

  /* ======================================================================
     ABA CARDÁPIO
     ====================================================================== */
  function telaCardapio() {
    const passos = [['anexar', '1 · Anexar'], ['conferir', '2 · Conferir'], ['publicar', '3 · Publicar']];
    const idx = passos.findIndex(p => p[0] === S.passo);
    const ol = h('ol', { class: 'passos' }, passos.map(([id, t], i) => h('li', { class: i === idx ? 'ativo' : i < idx ? 'feito' : '', text: t })));
    const corpo = S.passo === 'anexar' ? passoAnexar() : S.passo === 'conferir' ? passoConferir() : passoPublicar();
    return h('div', {}, ol, corpo);
  }

  /* ---- passo 1: anexar ---- */
  const TIPOS_OK = /\.(docx|pdf|jpe?g|png|webp)$/i;
  let proxId = 1;

  function adicionarArquivos(lista) {
    const recusados = [];
    for (const arq of lista) {
      if (!TIPOS_OK.test(arq.name) && !/^image\//.test(arq.type)) { recusados.push(arq.name); continue; }
      S.arquivos.push({ id: proxId++, arq, estado: 'esperando', msg: '', dias: null });
    }
    if (recusados.length) aviso('Esse tipo de arquivo não funciona: ' + recusados.join(', ') + '. Use Word, PDF ou foto.', 5000);
    S.precisaData = false; renderizar();
  }

  function passoAnexar() {
    const entrada = h('input', { type: 'file', multiple: true, accept: '.docx,.pdf,.jpg,.jpeg,.png,.webp,image/*', onchange: e => { adicionarArquivos([...e.target.files]); e.target.value = ''; } });
    const zona = h('label', { class: 'soltar', tabindex: '0' },
      h('span', { class: 'icone', 'aria-hidden': 'true', text: '📄' }),
      h('strong', { text: S.arquivos.length ? 'Anexar mais um arquivo' : 'Toque aqui para anexar o cardápio' }),
      h('span', { text: 'Pode ser Word (.docx), PDF ou foto. Pode enviar as 3 semanas de uma vez.' }), entrada);
    zona.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); entrada.click(); } });
    ['dragenter', 'dragover'].forEach(n => zona.addEventListener(n, e => { e.preventDefault(); zona.classList.add('sobre'); }));
    ['dragleave', 'drop'].forEach(n => zona.addEventListener(n, e => { e.preventDefault(); zona.classList.remove('sobre'); }));
    zona.addEventListener('drop', e => adicionarArquivos([...e.dataTransfer.files]));

    const lista = S.arquivos.length ? h('ul', { class: 'arquivos' }, S.arquivos.map(a => h('li', {},
      h('span', { class: 'nome', text: a.arq.name }),
      h('span', { class: 'estado ' + (a.estado === 'ok' ? 'ok' : a.estado === 'erro' ? 'erro' : ''), text: a.estado === 'esperando' ? 'pronto para ler' : a.estado === 'lendo' ? 'lendo…' : a.estado === 'ok' ? '✓ ' + a.dias.length + ' dia(s)' : a.msg }),
      a.estado === 'lendo' ? h('span', { class: 'girando' }) : h('button', { class: 'x', type: 'button', 'aria-label': 'Tirar ' + a.arq.name, text: '×', onclick: () => { S.arquivos = S.arquivos.filter(x => x.id !== a.id); S.precisaData = false; renderizar(); } })))) : null;

    const blocos = [];
    const salvo = S.rascunhoSalvoPendente;
    if (salvo) {
      blocos.push(h('div', { class: 'cartao' },
        h('h2', { text: 'Você tem um cardápio ainda não publicado' }),
        h('p', { class: 'sub', text: `${salvo.dias.length} dia(s) lidos antes. Quer continuar de onde parou?` }),
        h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
          h('button', { class: 'btn', type: 'button', text: 'Continuar', onclick: () => { S.rascunho = salvo; S.rascunhoSalvoPendente = null; S.passo = 'conferir'; S.aberto = null; renderizar(); } }),
          h('button', { class: 'btn claro', type: 'button', text: 'Descartar', onclick: () => { S.rascunhoSalvoPendente = null; guardarRascunho(); try { localStorage.removeItem(CHAVE_RASCUNHO); } catch { /* ok */ } renderizar(); } }))));
    }
    blocos.push(h('h1', { text: 'Enviar o cardápio' }), h('p', { class: 'sub', text: 'Anexe o documento do cardápio do jeito que você já faz hoje. O sistema lê, você confere e publica.' }), zona, lista);

    if (S.arquivos.some(a => a.estado === 'ok') && S.precisaData) {
      const campo = h('input', { type: 'date', id: 'seg1', value: S.primeiraSegunda, onchange: e => { S.primeiraSegunda = e.target.value; atualizarAvisoData(); } });
      const av = h('div', { class: 'aviso erro', id: 'aviso-data', hidden: true });
      const bt = h('button', { class: 'btn grande', type: 'button', id: 'continuar', text: 'Continuar', onclick: () => finalizarLeitura() });
      function atualizarAvisoData() {
        const ok = /^\d{4}-\d{2}-\d{2}$/.test(S.primeiraSegunda) && diaSem(S.primeiraSegunda) === 1;
        av.hidden = ok; bt.disabled = !ok;
        av.textContent = /^\d{4}-\d{2}-\d{2}$/.test(S.primeiraSegunda) ? `Esse dia cai numa ${nomeDia(S.primeiraSegunda).toLowerCase()}. Escolha uma segunda-feira.` : 'Escolha a data.';
      }
      blocos.push(h('div', { class: 'cartao' }, h('h2', { text: 'Qual é a data da primeira segunda-feira?' }),
        h('p', { class: 'sub', text: 'O documento não traz as datas. Escolha a segunda-feira em que começa a Semana ' + semanaInicial() + '; as outras datas eu calculo.' }),
        h('div', { class: 'campo' }, h('label', { for: 'seg1', text: 'Segunda-feira da Semana ' + semanaInicial() }), campo), av, bt));
      queueMicrotask(atualizarAvisoData);
    } else if (S.arquivos.some(a => a.estado === 'esperando' || a.estado === 'erro')) {
      const ocupado = S.arquivos.some(a => a.estado === 'lendo');
      blocos.push(h('button', { class: 'btn grande', type: 'button', disabled: ocupado, text: ocupado ? 'Lendo…' : 'Ler cardápio', onclick: lerTodos }));
    }
    return h('div', {}, ...blocos);
  }

  const semanaInicial = () => { const ns = S.arquivos.flatMap(a => a.dias || []).filter(d => !d.data).map(d => d.semana || 1); return ns.length ? Math.min(...ns) : 1; };

  async function prepararArquivo(arq) {
    // fotos grandes: reduz no próprio aparelho (limite de envio ~4 MB)
    if (/^image\//.test(arq.type) && arq.size > 2.5 * 1024 * 1024) {
      try {
        const bmp = await createImageBitmap(arq); const esc = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * esc); c.height = Math.round(bmp.height * esc);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        return await new Promise(res => c.toBlob(b => res(b || arq), 'image/jpeg', 0.86));
      } catch { return arq; }
    }
    return arq;
  }

  async function lerTodos() {
    for (const a of S.arquivos.filter(x => x.estado !== 'ok')) {
      a.estado = 'lendo'; a.msg = ''; renderizar();
      try {
        const corpo = await prepararArquivo(a.arq);
        const r = await apiJson('/api/ler', { metodo: 'POST', bruto: corpo, cabecalhos: { 'Content-Type': 'application/octet-stream', 'X-Nome': encodeURIComponent(a.arq.name) } });
        a.dias = r.dias; a.estado = 'ok';
      } catch (e) { if (e.status === 401) return; a.estado = 'erro'; a.msg = e.message; }
    }
    const lidos = S.arquivos.filter(a => a.estado === 'ok');
    if (!lidos.length) { renderizar(); return; }
    const todos = lidos.flatMap(a => a.dias);
    S.precisaData = todos.some(d => !d.data);
    if (S.precisaData) { renderizar(); document.getElementById('seg1')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    else finalizarLeitura();
  }

  function finalizarLeitura() {
    const todos = S.arquivos.filter(a => a.estado === 'ok').flatMap(a => a.dias);
    const base = S.primeiraSegunda, min = semanaInicial();
    const porData = new Map();
    for (const d of todos) {
      const data = d.data || somar(base, ((d.semana || 1) - min) * 7 + (IDX[sem(d.diaSemana)] - 1));
      porData.set(data, { ...d, data, diaSemana: nomeDia(data), incluir: true });
    }
    const dias = [...porData.values()].sort((a, b) => a.data < b.data ? -1 : 1);
    S.rascunho = { dias }; S.passo = 'conferir'; S.aberto = null; S.rascunhoSalvoPendente = null; S.arquivos = []; S.precisaData = false;
    guardarRascunho(); renderizar(); window.scrollTo(0, 0);
  }

  /* ---- passo 2: conferir ---- */
  const CAMPOS_LISTA = [['quentes', 'Pratos quentes'], ['guarnicoes', 'Guarnições'], ['grelhados', 'Grelhados na hora']];
  const resumoDia = d => { const p = []; const n = d.quentes.length + d.guarnicoes.length; if (n) p.push(n + ' pratos'); if (d.grelhados.length) p.push(d.grelhados.length + ' grelhados'); if (d.delivery.length) p.push(d.delivery.length + ' delivery'); return p.join(' · ') || 'sem pratos'; };

  function passoConferir() {
    const r = S.rascunho;
    if (!r) { S.passo = 'anexar'; return passoAnexar(); }
    if (!S.fixos) carregarFixos(false);
    const incluidos = r.dias.filter(d => d.incluir);
    const semanas = new Map();
    for (const d of r.dias) { const k = segundaDe(d.data); (semanas.get(k) || semanas.set(k, []).get(k)).push(d); }

    const topo = h('div', {},
      h('h1', { text: 'Confira o cardápio' }),
      h('p', { class: 'sub', text: `Encontrei ${r.dias.length} dia(s), de ${curta(r.dias[0].data)} a ${curta(r.dias[r.dias.length - 1].data)}. Toque em um dia para ver como vai ficar a arte e corrigir o que precisar.` }),
      h('div', { class: 'resumo' }, h('button', { class: 'btn claro pequeno', type: 'button', text: '← Voltar e trocar arquivo', onclick: () => { S.passo = 'anexar'; S.rascunho = null; guardarRascunho(); renderizar(); } })));
    const blocos = [...semanas.entries()].map(([seg, dias], i) => h('section', { class: 'semana' }, h('h3', { text: `Semana de ${curta(seg)}` }), dias.map(d => cartaoDia(d))));
    const barra = h('div', { class: 'barra-publicar' },
      h('span', { class: 'txt', text: `${incluidos.length} dia(s) serão publicados` }),
      h('button', { class: 'btn ouro', type: 'button', disabled: !incluidos.length, text: '✓ Aprovar e publicar', onclick: () => publicar() }));
    return h('div', {}, topo, ...blocos, barra);
  }

  function limpaParaEnvio(d) {
    return { data: d.data, quentes: d.quentes, guarnicoes: d.guarnicoes, grelhados: d.grelhados, saladasDia: d.saladasDia || [], sobremesasDia: d.sobremesasDia || [], delivery: d.delivery.map(o => ({ prato: o.prato, acompanha: o.acompanha || '' })) };
  }

  function editorLista(titulo, arr, { placeholder = 'Nome do prato', fixas } = {}) {
    const caixa = h('div', { class: 'bloco' });
    function montar() {
      caixa.replaceChildren(h('h4', { text: titulo }));
      if (fixas && fixas.length) caixa.append(h('div', { class: 'fixas', title: 'Itens fixos (aba Itens fixos)' }, fixas.map(t => h('span', { class: 'chip', text: t }))));
      arr.forEach((v, i) => {
        const inp = h('input', { type: 'text', value: v, placeholder, 'aria-label': `${titulo}, item ${i + 1}`, oninput: e => { arr[i] = e.target.value; caixa.dispatchEvent(new CustomEvent('mudou', { bubbles: true })); },
          onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); arr.splice(i + 1, 0, ''); montar(); caixa.querySelectorAll('input')[i + 1]?.focus(); } } });
        caixa.append(h('div', { class: 'linha-item' }, inp, h('button', { type: 'button', 'aria-label': 'Remover ' + (v || 'item'), text: '×', onclick: () => { arr.splice(i, 1); montar(); caixa.dispatchEvent(new CustomEvent('mudou', { bubbles: true })); } })));
      });
      caixa.append(h('button', { class: 'mais', type: 'button', text: '+ Adicionar', onclick: () => { arr.push(''); montar(); caixa.querySelectorAll('input')[arr.length - 1]?.focus(); } }));
    }
    montar(); return caixa;
  }

  function editorDelivery(d) {
    const caixa = h('div', { class: 'bloco' });
    function montar() {
      caixa.replaceChildren(h('h4', { text: 'Delivery (até 3 marmitas)' }));
      if (d.deliverySugerido) caixa.append(h('div', { class: 'aviso', text: 'Sugestão automática com pratos do buffet. O documento não traz o delivery: troque se for diferente.' }));
      d.delivery.forEach((o, i) => {
        const mudou = () => { d.deliverySugerido = false; caixa.dispatchEvent(new CustomEvent('mudou', { bubbles: true })); };
        caixa.append(h('div', { class: 'op-delivery' },
          h('div', { class: 'titulo' }, `Opção ${i + 1}`, h('button', { class: 'mais', type: 'button', style: 'min-height:34px;padding:2px 12px;border-style:solid', text: 'Remover', onclick: () => { d.delivery.splice(i, 1); mudou(); montar(); } })),
          h('div', { class: 'linha-item' }, h('input', { type: 'text', value: o.prato, placeholder: 'Prato da marmita', 'aria-label': `Opção ${i + 1}, prato`, oninput: e => { o.prato = e.target.value; mudou(); } })),
          h('div', { class: 'linha-item' }, h('input', { type: 'text', value: o.acompanha || '', placeholder: 'Acompanha (opcional): arroz, feijão, salada', 'aria-label': `Opção ${i + 1}, acompanhamentos`, oninput: e => { o.acompanha = e.target.value; mudou(); } }))));
      });
      if (d.delivery.length < 3) caixa.append(h('button', { class: 'mais', type: 'button', text: '+ Adicionar opção', onclick: () => { d.delivery.push({ prato: '', acompanha: '' }); montar(); } }));
    }
    montar(); return caixa;
  }

  function cartaoDia(d) {
    const aberto = () => S.aberto === d.data;
    const card = h('article', { class: 'dia' });
    let corpo = null, token = 0, timer = null;
    const chipDelivery = () => d.deliverySugerido ? h('span', { class: 'chip', text: 'conferir delivery' }) : null;

    function topo() {
      return h('div', { class: 'dia-topo', role: 'button', tabindex: '0', 'aria-expanded': String(aberto()), onclick: alternar, onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } } },
        h('div', { class: 'quando' }, `${nomeDia(d.data)}`, h('small', { text: curta(d.data) })),
        h('div', { class: 'res' }, resumoDia(d), ' ', chipDelivery()),
        d.incluir ? null : h('span', { class: 'chip alerta', text: 'não publicar' }),
        h('span', { class: 'seta', 'aria-hidden': 'true', text: '⌄' }));
    }
    function redesenhar() {
      card.className = 'dia' + (aberto() ? ' aberto' : '') + (d.incluir ? '' : ' fora');
      card.replaceChildren(topo());
      if (aberto()) { corpo = montarCorpo(); card.append(corpo); previa(); }
    }
    function alternar() { S.aberto = aberto() ? null : d.data; renderizar(); if (S.aberto) document.querySelector('.dia.aberto')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

    function montarCorpo() {
      const fx = S.fixos || { saladas: [], sobremesas: [] };
      d.saladasDia ||= []; d.sobremesasDia ||= [];
      const editor = h('div', {},
        ...CAMPOS_LISTA.map(([k, t]) => editorLista(t, d[k])),
        editorLista('Saladas só deste dia (opcional)', d.saladasDia, { placeholder: 'Ex.: Abacaxi', fixas: fx.saladas }),
        editorLista('Sobremesas só deste dia (opcional)', d.sobremesasDia, { placeholder: 'Ex.: Pudim', fixas: fx.sobremesas }),
        editorDelivery(d),
        h('label', { class: 'incluir' }, h('input', { type: 'checkbox', checked: d.incluir, onchange: e => { d.incluir = e.target.checked; guardarRascunho(); renderizar(); } }), 'Publicar este dia'));
      editor.addEventListener('mudou', () => { guardarRascunho(); clearTimeout(timer); marcarEspera(); timer = setTimeout(previa, 900); const r = card.querySelector('.res'); if (r) r.replaceChildren(resumoDia(d), ' ', chipDelivery() || ''); });
      return h('div', { class: 'dia-corpo' }, editor, h('div', { class: 'previas' }, previaCaixa('buffet', 'BUFFET'), previaCaixa('delivery', 'DELIVERY')));
    }
    const ampliar = e => { const f = modal([h('img', { src: e.target.src, alt: e.target.alt, style: 'width:100%;border-radius:14px;max-width:460px;margin:0 auto' }), h('div', { class: 'acoes' }, h('button', { class: 'btn', type: 'button', text: 'Fechar', onclick: () => f.remove() }))], true); };
    const previaCaixa = (tipo, rot) => h('div', { class: 'previa', 'data-tipo': tipo }, h('img', { alt: `Prévia da arte de ${tipo} de ${nomeDia(d.data)}`, hidden: true, onclick: ampliar }), h('span', { class: 'rot', text: rot }), h('div', { class: 'espera', text: 'Montando a arte…' }));
    function marcarEspera() { card.querySelectorAll('.previa .espera').forEach(e => { e.hidden = false; e.textContent = 'Atualizando…'; }); }

    async function previa() {
      const meu = ++token;
      for (const tipo of ['buffet', 'delivery']) {
        const caixa = card.querySelector(`.previa[data-tipo="${tipo}"]`); if (!caixa) return;
        const img = caixa.querySelector('img'), espera = caixa.querySelector('.espera');
        if (tipo === 'delivery' && !d.delivery.some(o => (o.prato || '').trim())) { img.hidden = true; espera.hidden = false; espera.textContent = 'Sem opções de delivery neste dia: essa arte não será criada.'; continue; }
        if (tipo === 'buffet' && !(d.quentes.concat(d.guarnicoes, d.grelhados).some(x => (x || '').trim()))) { img.hidden = true; espera.hidden = false; espera.textContent = 'Sem pratos do buffet neste dia.'; continue; }
        try {
          const r = await api('/api/preview', { metodo: 'POST', corpo: { dia: limpaParaEnvio(d), tipo } });
          if (meu !== token) return;
          const url = URL.createObjectURL(await r.blob()); const velha = img.src; img.src = url; img.hidden = false; espera.hidden = true; if (velha.startsWith('blob:')) URL.revokeObjectURL(velha);
        } catch (e) { if (meu !== token) return; img.hidden = true; espera.hidden = false; espera.textContent = e.message; }
      }
    }
    redesenhar();
    return card;
  }

  /* ---- passo 3: publicar ---- */
  async function publicar() {
    const dias = S.rascunho.dias.filter(d => d.incluir);
    S.passo = 'publicar'; S.resultado = null; S.progresso = { etapa: 'Guardando o cardápio…', feito: 0, total: dias.length + 1, erro: null }; renderizar(); window.scrollTo(0, 0);
    try {
      await apiJson('/api/publicar', { metodo: 'POST', corpo: { dias: dias.map(limpaParaEnvio) } });
      S.progresso.feito = 1;
      const datas = dias.map(d => d.data).filter(x => diaSem(x) >= 1 && diaSem(x) <= 5);
      await gerarArtes(datas, S.progresso);
      S.resultado = { datas }; S.rascunho = null; guardarRascunho(); S.publicados = null; S.progresso = null;
    } catch (e) { if (S.progresso) S.progresso.erro = e.message; }
    renderizar();
  }

  async function gerarArtes(datas, prog) {
    for (let i = 0; i < datas.length; i++) {
      prog.etapa = `Gerando as artes de ${nomeDia(datas[i]).toLowerCase()}, ${curta(datas[i])} (${i + 1} de ${datas.length})…`;
      atualizarProgresso(prog);
      let tentativa = 0;
      for (;;) { try { await apiJson('/api/publicar', { metodo: 'POST', corpo: { gerar: datas[i] } }); break; } catch (e) { if (e.status === 401 || ++tentativa >= 2) throw e; } }
      prog.feito += 1; atualizarProgresso(prog);
    }
  }
  function atualizarProgresso(p) {
    const b = document.querySelector('#prog-barra'), t = document.querySelector('#prog-texto');
    if (b) b.style.width = Math.round((p.feito / p.total) * 100) + '%'; if (t) t.textContent = p.etapa;
  }

  function passoPublicar() {
    if (S.resultado) {
      const grupos = agruparSemanas(S.resultado.datas.map(data => ({ data })));
      return h('div', {},
        h('div', { class: 'cartao', style: 'text-align:center;padding:28px 18px' },
          h('div', { style: 'font-size:3rem', 'aria-hidden': 'true', text: '🎉' }), h('h1', { text: 'Publicado!' }),
          h('p', { class: 'sub', text: 'O site já mostra o cardápio de cada dia, sozinho, na data certa. As artes estão prontas para baixar.' })),
        h('div', { class: 'cartao' }, h('h2', { text: 'Baixar as artes' }),
          grupos.map(g => h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn ouro grande', type: 'button', text: `⬇ Baixar todas da semana de ${curta(g.segunda)} (ZIP)`, onclick: ev => baixarZip(g.dias.map(d => d.data), `marias-semana-${g.segunda}.zip`, ev.currentTarget) })))),
        h('div', { style: 'display:grid;gap:10px;margin-top:6px' },
          h('button', { class: 'btn', type: 'button', text: 'Ver cardápios publicados', onclick: () => { S.aba = 'publicados'; S.passo = 'anexar'; S.resultado = null; renderizar(); } }),
          h('button', { class: 'btn claro', type: 'button', text: 'Enviar outro cardápio', onclick: () => { S.passo = 'anexar'; S.resultado = null; renderizar(); } })));
    }
    const p = S.progresso || { etapa: '', feito: 0, total: 1 };
    return h('div', { class: 'cartao' },
      h('h1', { text: p.erro ? 'Não deu certo' : 'Publicando…' }),
      p.erro ? h('div', { class: 'aviso erro', role: 'alert', text: p.erro }) : h('p', { class: 'sub', id: 'prog-texto', text: p.etapa }),
      h('div', { class: 'barra' }, h('i', { id: 'prog-barra', style: `width:${Math.round((p.feito / p.total) * 100)}%` })),
      p.erro ? h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' },
        h('button', { class: 'btn', type: 'button', text: 'Tentar de novo', onclick: () => publicar() }),
        h('button', { class: 'btn claro', type: 'button', text: 'Voltar e conferir', onclick: () => { S.passo = 'conferir'; renderizar(); } })) : h('p', { class: 'sub', text: 'Não feche esta página até terminar.' }));
  }

  /* ======================================================================
     ABA PUBLICADOS
     ====================================================================== */
  function agruparSemanas(dias) {
    const m = new Map();
    for (const d of dias) { const k = segundaDe(d.data); (m.get(k) || m.set(k, []).get(k)).push(d); }
    return [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([segunda, ds]) => ({ segunda, dias: ds.sort((a, b) => a.data < b.data ? -1 : 1) }));
  }

  async function carregarPublicados() {
    try { S.publicados = await apiJson('/api/dias'); } catch (e) { S.publicados = { erro: e.message, dias: [] }; }
    if (S.aba === 'publicados') renderizar();
  }

  function telaPublicados() {
    const raiz = h('div', {}, h('h1', { text: 'Cardápios publicados' }), h('p', { class: 'sub', text: 'Aqui estão os dias que já estão no site. Dá para ver e baixar as artes, corrigir ou tirar um dia do ar.' }));
    if (!S.publicados) { raiz.append(h('p', { class: 'carregando', text: 'Carregando…' })); return raiz; }
    if (S.publicados.erro) { raiz.append(h('div', { class: 'aviso erro', text: S.publicados.erro })); return raiz; }
    const dias = S.publicados.dias;
    if (!dias.length) { raiz.append(h('div', { class: 'vazio', text: 'Nenhum cardápio publicado ainda. Vá em "Cardápio" e anexe o documento.' })); return raiz; }
    for (const g of agruparSemanas(dias)) {
      raiz.append(h('div', { class: 'cab-semana' }, h('h3', { text: `Semana de ${curta(g.segunda)}` }),
        h('button', { class: 'btn ouro pequeno', type: 'button', text: '⬇ Baixar todas da semana (ZIP)', onclick: ev => baixarZip(g.dias.map(d => d.data), `marias-semana-${g.segunda}.zip`, ev.currentTarget) })));
      for (const d of g.dias) {
        const hoje = d.data === S.publicados.hoje;
        raiz.append(h('div', { class: 'linha-pub' },
          h('div', { class: 'quando' }, nomeDia(d.data), h('small', { text: curta(d.data) + (hoje ? ' · hoje' : '') + ' · ' + resumoDia(d) })),
          h('span', { class: 'chip ' + (d.artes.buffet ? 'ok' : 'alerta'), text: d.artes.buffet ? 'arte buffet ✓' : 'sem arte buffet' }),
          d.delivery.length ? h('span', { class: 'chip ' + (d.artes.delivery ? 'ok' : 'alerta'), text: d.artes.delivery ? 'arte delivery ✓' : 'sem arte delivery' }) : null,
          h('div', { class: 'acoes' },
            h('button', { class: 'btn claro pequeno', type: 'button', text: 'Ver artes', onclick: () => verArtes(d) }),
            h('button', { class: 'btn claro pequeno', type: 'button', text: 'Corrigir', onclick: () => editarPublicado(d) }),
            h('button', { class: 'btn perigo pequeno', type: 'button', text: 'Tirar do ar', onclick: () => tirarDoAr(d) }))));
      }
    }
    return raiz;
  }

  function modal(conteudo, estreito) {
    const fundo = h('div', { class: 'fundo', role: 'dialog', 'aria-modal': 'true', onclick: e => { if (e.target === fundo) fundo.remove(); } }, h('div', { class: 'modal' + (estreito ? ' estreito' : '') }, conteudo));
    document.body.append(fundo);
    fundo.addEventListener('keydown', e => { if (e.key === 'Escape') fundo.remove(); });
    fundo.querySelector('button, a')?.focus(); return fundo;
  }

  function verArtes(d) {
    const url = t => `/api/arte?data=${d.data}&tipo=${t}`;
    const fig = (t, rot) => h('figure', {}, h('img', { src: url(t) + '&v=' + Date.now(), alt: `Arte ${rot} de ${nomeDia(d.data)}`, style: 'border-radius:12px;width:100%' }),
      h('figcaption', {}, rot, h('a', { class: 'btn ouro pequeno', href: url(t) + '&baixar=1', text: '⬇ Baixar' })));
    const f = modal([h('h2', { text: `${nomeDia(d.data)}, ${curta(d.data)}` }),
      h('div', { class: 'duas' }, d.artes.buffet ? fig('buffet', 'Buffet') : null, d.artes.delivery ? fig('delivery', 'Delivery') : null),
      !d.artes.buffet && !d.artes.delivery ? h('p', { class: 'sub', text: 'As artes desse dia ainda não foram geradas. Use "Corrigir" e publique de novo.' }) : null,
      h('div', { class: 'acoes' }, h('button', { class: 'btn', type: 'button', text: 'Fechar', onclick: () => f.remove() }))]);
  }

  function editarPublicado(d) {
    const { artes, publicadoEm, ...resto } = d;
    S.rascunho = { dias: [{ ...resto, semana: null, incluir: true, deliverySugerido: false }] };
    S.aberto = d.data; S.passo = 'conferir'; S.aba = 'cardapio'; guardarRascunho(); renderizar(); window.scrollTo(0, 0);
  }

  function tirarDoAr(d) {
    const f = modal([h('h2', { text: 'Tirar este dia do ar?' }),
      h('p', { class: 'sub', text: `${nomeDia(d.data)}, ${curta(d.data)}: o site deixa de mostrar o cardápio e as artes guardadas são apagadas. Você pode publicar de novo depois.` }),
      h('div', { class: 'acoes' },
        h('button', { class: 'btn claro', type: 'button', text: 'Cancelar', onclick: () => f.remove() }),
        h('button', { class: 'btn perigo', type: 'button', text: 'Tirar do ar', onclick: async ev => {
          ev.currentTarget.disabled = true;
          try { await api('/api/publicar?data=' + d.data, { metodo: 'DELETE' }); f.remove(); S.publicados = null; renderizar(); aviso('Dia retirado do site.'); } catch (e) { f.remove(); aviso(e.message, 5000); }
        } }))], true);
  }

  /* ---------- ZIP (sem compressão, feito aqui no navegador) ---------- */
  const TABELA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = TABELA[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function montarZip(arquivos) {
    const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
    const agora = new Date(), dosT = (agora.getHours() << 11) | (agora.getMinutes() << 5) | (agora.getSeconds() >> 1), dosD = ((agora.getFullYear() - 1980) << 9) | ((agora.getMonth() + 1) << 5) | agora.getDate();
    for (const { nome, dados } of arquivos) {
      const n = enc.encode(nome), crc = crc32(dados);
      const loc = new DataView(new ArrayBuffer(30)); loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true); loc.setUint16(8, 0, true); loc.setUint16(10, dosT, true); loc.setUint16(12, dosD, true); loc.setUint32(14, crc, true); loc.setUint32(18, dados.length, true); loc.setUint32(22, dados.length, true); loc.setUint16(26, n.length, true); loc.setUint16(28, 0, true);
      partes.push(new Uint8Array(loc.buffer), n, dados);
      const cen = new DataView(new ArrayBuffer(46)); cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true); cen.setUint16(12, dosT, true); cen.setUint16(14, dosD, true); cen.setUint32(16, crc, true); cen.setUint32(20, dados.length, true); cen.setUint32(24, dados.length, true); cen.setUint16(28, n.length, true); cen.setUint32(42, pos, true);
      central.push(new Uint8Array(cen.buffer), n);
      pos += 30 + n.length + dados.length;
    }
    const tamCentral = central.reduce((a, b) => a + b.length, 0);
    const fim = new DataView(new ArrayBuffer(22)); fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arquivos.length, true); fim.setUint16(10, arquivos.length, true); fim.setUint32(12, tamCentral, true); fim.setUint32(16, pos, true);
    return new Blob([...partes, ...central, new Uint8Array(fim.buffer)], { type: 'application/zip' });
  }

  async function baixarZip(datas, nomeZip, botao) {
    const rotulo = botao && botao.textContent; if (botao) { botao.disabled = true; botao.textContent = 'Preparando…'; }
    try {
      const arqs = [];
      for (const data of datas) for (const tipo of ['buffet', 'delivery']) {
        const r = await fetch(`/api/arte?data=${data}&tipo=${tipo}`, { credentials: 'same-origin' });
        if (!r.ok) continue;
        arqs.push({ nome: `${data}_${sem(nomeDia(data))}_${tipo}.png`, dados: new Uint8Array(await r.arrayBuffer()) });
      }
      if (!arqs.length) throw new Error('Não achei artes prontas para essa semana.');
      const url = URL.createObjectURL(montarZip(arqs)); const a = h('a', { href: url, download: nomeZip }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
      aviso(`${arqs.length} artes baixadas.`);
    } catch (e) { aviso(e.message, 5000); }
    if (botao) { botao.disabled = false; botao.textContent = rotulo; }
  }

  /* ======================================================================
     ABA ITENS FIXOS
     ====================================================================== */
  async function carregarFixos(redesenhar = true) {
    if (S.fixos || S.carregandoFixos) return; S.carregandoFixos = true;
    try { S.fixos = await apiJson('/api/fixos'); } catch (e) { aviso(e.message, 4000); }
    S.carregandoFixos = false; if (redesenhar && S.aba === 'fixos') renderizar();
  }

  function telaFixos() {
    const raiz = h('div', {}, h('h1', { text: 'Itens fixos' }), h('p', { class: 'sub', text: 'Saladas e sobremesas que aparecem todos os dias. Mudou alguma coisa? Altere aqui e salve; não precisa mexer no cardápio da semana.' }));
    if (!S.fixos) { raiz.append(h('p', { class: 'carregando', text: 'Carregando…' })); return raiz; }
    const f = S.fixos, sujo = () => { S.fixosSujo = true; };
    const ed = (t, arr, ph) => { const e = editorLista(t, arr, { placeholder: ph }); e.addEventListener('mudou', sujo); e.querySelector('.mais')?.addEventListener('click', sujo); return h('div', { class: 'cartao' }, e); };
    const campo = (id, rot, obj, chave, extra = {}) => h('div', { class: 'campo' }, h('label', { for: id, text: rot }), h('input', { type: 'text', id, value: obj[chave] || '', inputmode: extra.inputmode, placeholder: extra.ph || '', oninput: e => { obj[chave] = e.target.value; sujo(); } }), extra.dica ? h('small', { text: extra.dica }) : null);
    raiz.append(
      h('div', { class: 'fixos-grade' }, ed('Saladas de todo dia', f.saladas, 'Ex.: Vagem'), ed('Sobremesas de todo dia', f.sobremesas, 'Ex.: Pudim')),
      h('div', { class: 'cartao' }, h('h2', { text: 'Ajustes' }),
        campo('zap', 'WhatsApp de pedidos (com DDD)', f, 'whatsapp', { inputmode: 'tel', ph: '5551999999999', dica: 'Aparece nas artes e no botão do site.' }),
        h('div', { class: 'precos' },
          campo('p1', 'Buffet livre', f.precos, 'livre', { ph: 'R$ 37' }), campo('p2', 'Com grelhados', f.precos, 'grelhados', { ph: 'R$ 39' }), campo('p3', 'Marmita (delivery)', f.precos, 'marmita', { ph: 'R$ 00', dica: 'Deixe vazio para não mostrar.' }))),
      h('button', { class: 'btn grande', type: 'button', text: 'Salvar', onclick: async ev => {
        ev.currentTarget.disabled = true;
        try {
          S.fixos = await apiJson('/api/fixos', { metodo: 'PUT', corpo: f }); S.fixosSujo = false;
          renderizar(); ofereceAtualizarArtes();
        } catch (e) { ev.currentTarget.disabled = false; aviso(e.message, 5000); }
      } }));
    return raiz;
  }

  async function ofereceAtualizarArtes() {
    let pub; try { pub = await apiJson('/api/dias'); } catch { aviso('Salvo!'); return; }
    const hoje = pub.hoje, datas = pub.dias.filter(d => d.data >= hoje).map(d => d.data);
    if (!datas.length) { aviso('Salvo!'); return; }
    const f = modal([h('h2', { text: 'Salvo!' }),
      h('p', { class: 'sub', text: `O site já usa os novos itens. As artes dos ${datas.length} dia(s) já publicados ainda estão com os itens antigos. Quer atualizar agora?` }),
      h('div', { class: 'acoes' },
        h('button', { class: 'btn claro', type: 'button', text: 'Depois', onclick: () => f.remove() }),
        h('button', { class: 'btn ouro', type: 'button', text: 'Atualizar as artes', onclick: async ev => {
          ev.currentTarget.disabled = true; const p = { etapa: '', feito: 0, total: datas.length };
          const barra = h('div', { class: 'barra' }, h('i', { id: 'prog-barra' })); const txt = h('p', { class: 'sub', id: 'prog-texto' }); f.firstChild.append(barra, txt);
          try { await gerarArtes(datas, p); f.remove(); S.publicados = null; aviso('Artes atualizadas!'); } catch (e) { txt.textContent = e.message; }
        } }))], true);
  }

  /* ---------- começo ---------- */
  window.addEventListener('beforeunload', e => { if (S.fixosSujo || (S.progresso && !S.progresso.erro)) { e.preventDefault(); e.returnValue = ''; } });
  (async function iniciar() {
    try { S.boot = await apiJson('/api/login'); S.logada = !!S.boot.logada; } catch { S.boot = { configurada: true }; }
    if (S.logada) iniciarSessao(); else renderizar();
  })();
})();
