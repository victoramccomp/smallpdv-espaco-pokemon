// Tela: Relatório de Venda por Produto (somente admin)
(function () {
  const filtros = document.querySelectorAll('.filtros button');
  const campoVendedor = document.getElementById('vendedor');
  const campoFornecedor = document.getElementById('fornecedor');
  const campoDe = document.getElementById('data-de');
  const campoAte = document.getElementById('data-ate');
  const corpo = document.getElementById('corpo-tabela');
  const totalItens = document.getElementById('total-itens');
  const totalValor = document.getElementById('total-valor');
  let periodoAtual = 'tudo';
  let ultimoCarregamento = 0;

  // "2026-12-10" (campo de data) → meia-noite desse dia no horário local; vazio → null.
  function lerData(texto) {
    if (!texto) return null;
    const [ano, mes, dia] = texto.split('-').map(Number);
    return new Date(ano, mes - 1, dia);
  }

  // Início e fim (exclusivo) do período, no horário local do aparelho; null = sem limite.
  function intervaloDoPeriodo() {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    if (periodoAtual === 'hoje') return { inicio: hoje, fim: null };
    if (periodoAtual === '7dias') return { inicio: new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 6), fim: null };
    if (periodoAtual === 'mes') return { inicio: new Date(hoje.getFullYear(), hoje.getMonth(), 1), fim: null };
    if (periodoAtual === 'personalizado') {
      const ate = lerData(campoAte.value);
      // "Até" inclui o dia inteiro: o fim é a meia-noite do dia seguinte.
      return { inicio: lerData(campoDe.value), fim: ate && new Date(ate.getFullYear(), ate.getMonth(), ate.getDate() + 1) };
    }
    return { inicio: null, fim: null };
  }

  async function carregarFiltros() {
    try {
      const [vendedores, fornecedores] = await Promise.all([Api.listarVendedores(), Api.listarFornecedores()]);
      for (const v of vendedores) campoVendedor.add(new Option(v.nome, v.id));
      for (const f of fornecedores) campoFornecedor.add(new Option(f.nome, f.id));
    } catch (erro) {
      avisar(erro.message, 'erro');
    }
  }

  async function carregar() {
    filtros.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.periodo === periodoAtual)));
    const esteCarregamento = ++ultimoCarregamento;
    const { inicio, fim } = intervaloDoPeriodo();
    if (inicio && fim && inicio >= fim) {
      corpo.innerHTML = '<tr><td colspan="3" class="vazio">A data "De" precisa ser anterior ou igual à data "Até".</td></tr>';
      totalItens.textContent = '–';
      totalValor.textContent = '–';
      return;
    }
    corpo.innerHTML = '<tr><td colspan="3" class="vazio">Carregando…</td></tr>';

    let linhas;
    try {
      linhas = await Api.relatorioVendas(inicio, fim, campoVendedor.value, campoFornecedor.value);
      if (esteCarregamento !== ultimoCarregamento) return; // outro filtro foi tocado depois
    } catch (erro) {
      if (esteCarregamento !== ultimoCarregamento) return;
      corpo.innerHTML = '<tr><td colspan="3" class="vazio">Não foi possível carregar o relatório.</td></tr>';
      totalItens.textContent = '–';
      totalValor.textContent = '–';
      avisar(erro.message, 'erro');
      return;
    }

    const somaItens = linhas.reduce((s, l) => s + Number(l.quantidade_vendida), 0);
    const somaValor = linhas.reduce((s, l) => s + Number(l.valor_total), 0);
    totalItens.textContent = somaItens.toLocaleString('pt-BR');
    totalValor.textContent = formatarDinheiro(somaValor);

    if (!linhas.length) {
      corpo.innerHTML = '<tr><td colspan="3" class="vazio">Nenhuma venda neste período.</td></tr>';
      return;
    }
    corpo.innerHTML = linhas.map((l) =>
      '<tr><td>' + escaparHtml(l.nome) + '</td>' +
      '<td class="num">' + Number(l.quantidade_vendida).toLocaleString('pt-BR') + '</td>' +
      '<td class="num">' + formatarDinheiro(l.valor_total) + '</td></tr>'
    ).join('');
  }

  filtros.forEach((b) => b.addEventListener('click', () => {
    periodoAtual = b.dataset.periodo;
    campoDe.value = campoDe.max = '';
    campoAte.value = campoAte.min = '';
    carregar();
  }));

  // Escolher uma data liga o período personalizado; apagar as duas volta para "Tudo".
  function mudouData() {
    periodoAtual = campoDe.value || campoAte.value ? 'personalizado' : 'tudo';
    campoAte.min = campoDe.value;
    campoDe.max = campoAte.value;
    carregar();
  }
  campoDe.addEventListener('change', mudouData);
  campoAte.addEventListener('change', mudouData);
  campoVendedor.addEventListener('change', carregar);
  campoFornecedor.addEventListener('change', carregar);

  iniciarPagina({ somenteAdmin: true }).then(() => {
    carregarFiltros();
    carregar();
  });
})();
