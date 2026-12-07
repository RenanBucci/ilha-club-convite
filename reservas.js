(() => {
  const url = window.ILHA_CLUB_API_URL;
  const configurado = typeof url === 'string' &&
    /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url);
  const busca = $('look');
  const form = $('form');
  const sel = $('sel');
  const enviar = $('send');
  const buscar = $('lbtn');
  const verQuartos = $('ver-quartos');
  const statusQuartos = $('status-quartos');
  const pagamentos = [
    'Entrada de 50% agora e o restante no check-in, em até 3x no cartão sem juros',
    'Entrada de 50% até 20/12 (vamos combinar) e o restante no check-in, em até 3x no cartão sem juros',
  ];
  const prazo = new Date('2026-12-09T23:59:59-03:00').getTime();
  let consulta = 0;
  let carregando = false;
  let enviando = false;
  let convidado = null;

  function mensagem(id, texto) {
    const p = document.createElement('p');
    p.textContent = texto;
    $(id).replaceChildren(p);
  }

  function atualizar() {
    const restante = prazo - Date.now();
    const encerrado = restante < 0;
    if (encerrado) {
      $('left').textContent = 'O prazo de confirmação foi encerrado. Fale com a organizadora.';
    } else {
      const [d, h, m, s] = parts(restante);
      $('left').textContent = 'Faltam ' + d + 'd ' + h + 'h ' + m + 'min ' + s + 's';
    }
    buscar.disabled = verQuartos.disabled = !configurado || carregando || enviando;
    for (const formulario of [busca, form]) {
      formulario.elements.n.disabled = enviando;
      formulario.elements.s.disabled = enviando;
    }
    for (const input of $('companheiros').querySelectorAll('input')) input.disabled = enviando;
    $('add-companion').disabled = enviando || $('companheiros').querySelectorAll('input').length >= 3;
    for (const campo of ['email', 'zap', 'pag', 'aceite']) {
      form.elements[campo].disabled = !configurado || enviando;
    }
    sel.disabled = !configurado || enviando || !convidado || sel.options.length < 2;
    enviar.disabled = encerrado || sel.disabled;
    enviar.textContent = enviando ? 'Enviando…' : encerrado ? 'Prazo encerrado' : 'Enviar confirmação';
  }

  async function api(dados) {
    const resposta = await fetch(url, {
      method: 'POST',
      // O corpo JSON via text/plain permite uma requisição simples ao Apps Script.
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(dados),
      signal: AbortSignal.timeout(30000),
    });
    if (!resposta.ok) throw new Error('Resposta HTTP ' + resposta.status);
    const dadosResposta = await resposta.json();
    if (!dadosResposta || typeof dadosResposta.ok !== 'boolean') throw new Error('Resposta inválida');
    return dadosResposta;
  }

  function limparQuartos() {
    convidado = null;
    sel.length = 1;
    $('qres').replaceChildren();
    statusQuartos.textContent = configurado ? 'Busque seu nome para ver os quartos disponíveis.' : '';
  }

  function mostrarQuartos(categorias, nome) {
    const blocos = [];
    for (const categoria of categorias) {
      const quarto = ROOMS.find(item => item.id === categoria.id);
      if (!quarto) continue;
      const bloco = document.createElement('div');
      bloco.className = 'opt';
      const titulo = document.createElement('h4');
      titulo.textContent = quarto.name;
      const preco = document.createElement('p');
      preco.textContent = brl(quarto.price) + ' por quarto, sem taxa · ' + brl(quarto.tax) + ' com os 10% opcionais';
      bloco.append(titulo, preco);
      const livres = categoria.units.filter(unidade => unidade.free);
      if (!livres.length) {
        const aviso = document.createElement('p');
        aviso.textContent = 'Sem unidades disponíveis nesta categoria.';
        bloco.append(aviso);
      }
      for (const unidade of livres) {
        sel.add(new Option(unidade.name + ' · ' + brl(quarto.price), unidade.name));
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'btn';
        botao.textContent = unidade.name;
        botao.onclick = () => {
          if (enviando) return;
          sel.value = unidade.name;
          $('result').replaceChildren();
          $('confirmar').scrollIntoView();
        };
        bloco.append(botao);
      }
      blocos.push(bloco);
    }
    $('qres').replaceChildren(...blocos);
    convidado = nome;
    statusQuartos.textContent = sel.options.length > 1
      ? 'Escolha uma das opções disponíveis.'
      : 'Não há quartos disponíveis para este convite.';
  }

  function atualizarNome(origem, destino) {
    destino.elements.n.value = origem.elements.n.value;
    destino.elements.s.value = origem.elements.s.value;
    consulta++;
    carregando = false;
    limparQuartos();
    $('result').replaceChildren();
    atualizar();
  }

  function mensagemConsulta(texto) {
    mensagem('qres', texto);
    statusQuartos.textContent = texto;
  }

  async function consultar(origem) {
    if (!configurado || carregando || enviando) return;
    const { n, s } = origem.elements;
    if (!n.reportValidity() || !s.reportValidity()) return;
    const nome = { n: n.value.trim(), s: s.value.trim() };
    if (!nome.n) {
      mensagemConsulta('Informe seu primeiro nome.');
      return;
    }
    for (const formulario of [busca, form]) {
      formulario.elements.n.value = nome.n;
      formulario.elements.s.value = nome.s;
    }
    const versao = ++consulta;
    limparQuartos();
    $('result').replaceChildren();
    carregando = true;
    atualizar();
    mensagemConsulta('Procurando seu nome…');
    try {
      const resposta = await api({ action: 'lookup', ...nome });
      if (versao !== consulta) return;
      if (resposta.ok) mostrarQuartos(resposta.rooms, nome);
      else mensagemConsulta(resposta.error || 'Não foi possível consultar os quartos.');
    } catch (_) {
      if (versao === consulta) mensagemConsulta('Não consegui consultar os quartos agora. Tente novamente em instantes.');
    } finally {
      if (versao === consulta) {
        carregando = false;
        atualizar();
      }
    }
  }

  busca.oninput = () => atualizarNome(busca, form);
  busca.onsubmit = e => {
    e.preventDefault();
    consultar(busca);
  };
  verQuartos.onclick = () => consultar(form);
  form.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && ['n', 's'].includes(e.target.name)) {
      e.preventDefault();
      consultar(form);
    }
  };

  form.onsubmit = async e => {
    e.preventDefault();
    if (!configurado || !convidado || enviando || Date.now() > prazo) return;
    const campos = new FormData(form);
    const quarto = campos.get('q');
    if (!quarto || campos.get('site')) return;
    const nome = convidado;
    enviando = true;
    $('result').replaceChildren();
    atualizar();
    try {
      const resposta = await api({
        action: 'reserve',
        ...nome,
        quarto,
        email: campos.get('email').trim(),
        whatsapp: campos.get('zap').trim(),
        acompanhantes: campos.getAll('acompanhante').map(nome => nome.trim()).filter(Boolean),
        forma_de_pagamento: campos.get('pag'),
        aceite: form.elements.aceite.checked,
        site: campos.get('site'),
      });
      if (resposta.ok) {
        const registro = resposta.repetido ? 'Sua confirmação já está registrada.' : 'Confirmação registrada! Seu quarto está reservado.';
        mensagem('result', registro + (resposta.mail
          ? ' Os e-mails foram enviados. 🌴'
          : ' Se o e-mail não chegar, fale com a organizadora.'));
        limparQuartos();
        busca.reset();
        form.reset();
      } else {
        if (resposta.motivo === 'ocupado') {
          // Tire a unidade da lista antes de fazer uma nova consulta ao servidor.
          limparQuartos();
          try {
            const atual = await api({ action: 'lookup', ...nome });
            if (atual.ok) mostrarQuartos(atual.rooms, nome);
            else mensagemConsulta(atual.error || 'Busque seu nome de novo para atualizar os quartos.');
          } catch (_) {
            mensagemConsulta('Busque seu nome de novo para atualizar os quartos.');
          }
        }
        mensagem('result', resposta.error || 'Não foi possível registrar a confirmação.');
      }
    } catch (_) {
      mensagem('result', 'Não recebi a resposta do servidor. Tente novamente com o mesmo e-mail e quarto.');
    } finally {
      enviando = false;
      atualizar();
    }
  };

  form.oninput = e => {
    const campo = e.target;
    if (campo.name === 'n' || campo.name === 's') {
      atualizarNome(form, busca);
      return;
    }
    if (campo.name === 'zap') {
      const digitos = campo.value.replace(/[^0-9]/g, '');
      if (digitos !== campo.value) {
        const posicao = campo.value.slice(0, campo.selectionStart).replace(/[^0-9]/g, '').length;
        campo.value = digitos;
        campo.setSelectionRange(posicao, posicao);
      }
    }
    if (!enviando) $('result').replaceChildren();
  };

  $('add-companion').onclick = () => {
    const campos = $('companheiros').querySelectorAll('input');
    if (campos.length >= 3) return;
    const label = document.createElement('label');
    label.className = 'cap';
    label.textContent = 'Nome do acompanhante (opcional)';
    const input = document.createElement('input');
    input.name = 'acompanhante';
    input.maxLength = 141;
    input.autocomplete = 'off';
    label.append(input);
    $('companheiros').append(label);
    input.focus();
    $('add-companion').disabled = campos.length + 1 >= 3;
  };

  for (const pagamento of pagamentos) form.elements.pag.add(new Option(pagamento, pagamento));
  $('how').textContent = configurado
    ? 'Busque seu nome para encontrar os quartos disponíveis. Depois de confirmar, você recebe um e-mail com os detalhes.'
    : 'As confirmações online estão indisponíveis no momento. Fale com a organizadora.';
  limparQuartos();
  atualizar();
  setInterval(atualizar, 1000);
})();
