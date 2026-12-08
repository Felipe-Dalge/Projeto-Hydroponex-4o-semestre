const reportsCategoryLabels = {
    resumo_geral: 'Resumo geral', alteracoes_plantas: 'Alterações nas plantas', plantas_alerta: 'Plantas em alerta',
    monitoramento: 'Medições e monitoramento', consumo_agua: 'Consumo de água', aplicacoes_nutrientes: 'Aplicações de nutrientes',
    infraestrutura: 'Infraestrutura', tarefas: 'Tarefas', registros_operacionais: 'Intervenções e registros operacionais'
};
let reportsUser = null;
let reportsEpoch = 0;
let reportsRevision = 0;
let reportsGardens = [];
let reportsSelected = new Set();
let reportsCategories = null;
let reportsSelectedCategories = new Set();
let reportsLimits = null;
let reportsLoaded = false;
let reportsLoading = false;
let reportsPreviewBusy = false;
let reportsPdfBusy = false;
let reportsPreviewData = null;
let reportsListController = null;
let reportsPreviewController = null;
let reportsPdfController = null;
const reportsUrls = new Set();

function reportsText(tag, text, className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}

function reportsNotice(id, text, error = false) {
    const node = document.getElementById(id);
    node.textContent = text;
    node.classList.toggle('reports-error', error);
    node.setAttribute('role', error ? 'alert' : 'status');
    if (typeof HydroUI !== 'undefined') HydroUI.feedback(node, text, error ? 'error' : undefined);
}
function reportsErrorMessage(error) {
    return error instanceof TypeError ? 'Falha de comunicação. Confira a conexão e tente novamente.'
        : (error.message || 'Não foi possível concluir a operação.');
}

function reportsLocalDate(date) {
    return [String(date.getFullYear()).padStart(4, '0'), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function reportsPresetDates(preset, now = new Date()) {
    const year = now.getFullYear(), month = now.getMonth(), day = now.getDate();
    const end = new Date(year, month, day);
    if (preset === '7' || preset === '30') return [reportsLocalDate(new Date(year, month, day - Number(preset) + 1)), reportsLocalDate(end)];
    if (preset === 'month') return [reportsLocalDate(new Date(year, month, 1)), reportsLocalDate(end)];
    if (preset === 'previous') return [reportsLocalDate(new Date(year, month - 1, 1)), reportsLocalDate(new Date(year, month, 0))];
    return null;
}

function reportsApplyPreset() {
    const dates = reportsPresetDates(document.getElementById('reports-preset').value);
    if (dates) {
        document.getElementById('reports-start').value = dates[0];
        document.getElementById('reports-end').value = dates[1];
    }
    reportsFiltersChanged();
}

function reportsCivilDay(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const timestamp = Date.UTC(year, month - 1, day);
    const date = new Date(timestamp);
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? timestamp / 86400000 : null;
}

function reportsPayload() {
    return {
        data_inicial: document.getElementById('reports-start').value,
        data_final: document.getElementById('reports-end').value,
        hortas: [...reportsSelected].map(Number).sort((a, b) => a - b),
        categorias: [...reportsSelectedCategories]
    };
}

function reportsValidation(pdf = false) {
    if (!reportsLoaded || !reportsLimits) return 'Aguarde o carregamento das hortas autorizadas.';
    const payload = reportsPayload();
    if (!payload.hortas.length) return 'Selecione pelo menos uma horta.';
    if (!payload.categorias.length) return 'Selecione pelo menos uma categoria.';
    if (!payload.data_inicial || !payload.data_final) return 'Informe a data inicial e a data final.';
    const start = reportsCivilDay(payload.data_inicial), end = reportsCivilDay(payload.data_final);
    if (start === null || end === null || payload.data_inicial < reportsLimits.data_min || payload.data_final > reportsLimits.data_max) return 'Informe datas válidas dentro dos limites disponíveis.';
    if (start > end) return 'A data inicial não pode ser posterior à data final.';
    if (end - start + 1 > reportsLimits.dias) return 'O período deve ter no máximo ' + reportsLimits.dias + ' dias.';
    if (payload.hortas.length > reportsLimits.hortas) return 'Selecione no máximo ' + reportsLimits.hortas + ' hortas para a prévia.';
    if (pdf && payload.hortas.length > reportsLimits.hortas_pdf) return 'O PDF aceita no máximo ' + reportsLimits.hortas_pdf + ' hortas por documento. Reduza a seleção; a prévia pode continuar disponível.';
    return '';
}

function reportsUpdateControls() {
    const commonError = reportsValidation();
    const pdfError = reportsValidation(true);
    document.getElementById('reports-filters').disabled = reportsLoading || !reportsLoaded || reportsPdfBusy;
    document.getElementById('reports-preview-button').disabled = !!commonError || reportsLoading || reportsPreviewBusy || reportsPdfBusy;
    document.getElementById('reports-pdf-button').disabled = !!pdfError || reportsLoading || reportsPreviewBusy || reportsPdfBusy;
    document.getElementById('reports-reload').disabled = reportsLoading || reportsPdfBusy;
    document.getElementById('reports-preview-button').textContent = reportsPreviewBusy ? 'Carregando prévia…' : 'Atualizar prévia';
    document.getElementById('reports-pdf-button').textContent = reportsPdfBusy ? 'Gerando PDF…' : 'Gerar relatório PDF';
    if (typeof HydroUI !== 'undefined') {
        HydroUI.loading(document.getElementById('reports-preview-button'), reportsPreviewBusy);
        HydroUI.loading(document.getElementById('reports-pdf-button'), reportsPdfBusy);
    }
    document.getElementById('reports-preview').setAttribute('aria-busy', String(reportsPreviewBusy));
    document.getElementById('reports-form').setAttribute('aria-busy', String(reportsPdfBusy));
    document.getElementById('reports-validation').textContent = reportsLoaded ? (commonError || pdfError) : '';
    document.getElementById('reports-selected-count').textContent = reportsLoaded
        ? reportsSelected.size + ' de ' + reportsGardens.length + ' hortas selecionadas'
        : 'Seleção aguardando validação das hortas.';
}

function reportsClearPreview() {
    reportsPreviewData = null;
    for (const id of ['reports-summary','reports-individual','reports-notes']) document.getElementById(id).replaceChildren();
    document.getElementById('reports-preview-period').textContent = '';
    document.getElementById('reports-preview').dataset.stale = 'false';
    reportsNotice('reports-preview-state','Selecione os filtros e atualize a prévia para consultar os indicadores.');
}

function reportsFiltersChanged() {
    reportsRevision++;
    reportsPreviewController?.abort();
    reportsPreviewController = null;
    reportsPreviewBusy = false;
    if (reportsPreviewData) {
        document.getElementById('reports-preview').dataset.stale = 'true';
        reportsNotice('reports-preview-state', 'Prévia desatualizada: os filtros mudaram. Clique em Atualizar prévia.');
    } else {
        reportsNotice('reports-preview-state', 'Selecione os filtros e atualize a prévia para consultar os indicadores.');
    }
    if (!reportsPdfBusy) reportsNotice('reports-generation-status', '');
    reportsUpdateControls();
}

function suspendReports() {
    reportsEpoch++;
    for (const controller of [reportsListController,reportsPreviewController,reportsPdfController]) controller?.abort();
    reportsListController = reportsPreviewController = reportsPdfController = null;
    reportsLoading = reportsPreviewBusy = reportsPdfBusy = false;
    reportsNotice('reports-generation-status','');
    for (const url of reportsUrls) URL.revokeObjectURL(url);
    reportsUrls.clear();
    reportsClearPreview();
}

function resetReports() {
    suspendReports();
    reportsUser = null; reportsLimits = null; reportsLoaded = false;
    reportsGardens = []; reportsSelected.clear(); reportsCategories = null; reportsSelectedCategories.clear();
    document.getElementById('reports-form').reset();
    document.getElementById('reports-search').value = '';
    for (const id of ['reports-gardens','reports-categories']) document.getElementById(id).replaceChildren();
    for (const id of ['reports-feedback','reports-generation-status','reports-limits']) reportsNotice(id, '');
    reportsNotice('reports-preview-state', 'Selecione os filtros e atualize a prévia para consultar os indicadores.');
    reportsUpdateControls();
}

function reportsContext() { return { user: currentUser?.id, epoch: reportsEpoch }; }
function reportsCurrent(context) {
    return context.user === currentUser?.id && context.user === reportsUser && context.epoch === reportsEpoch
        && administrativeWorkspace() && location.hash === '#relatorios';
}

function reportsChoice(id, text, checked, onChange) {
    const label = document.createElement('label');
    label.className = 'reports-choice';
    label.htmlFor = id;
    const input = document.createElement('input');
    input.type = 'checkbox'; input.id = id; input.checked = checked;
    input.addEventListener('change', () => onChange(input.checked));
    label.append(input, reportsText('span', text));
    return label;
}

function reportsRenderGardens() {
    const query = document.getElementById('reports-search').value.trim().toLocaleLowerCase('pt-BR');
    const visible = reportsGardens.filter(garden => garden.nome.toLocaleLowerCase('pt-BR').includes(query));
    document.getElementById('reports-gardens').replaceChildren(...visible.map(garden => reportsChoice(
        'report-garden-' + garden.id_horta, garden.nome + ' · Horta #' + garden.id_horta, reportsSelected.has(garden.id_horta),
        checked => { checked ? reportsSelected.add(garden.id_horta) : reportsSelected.delete(garden.id_horta); reportsFiltersChanged(); }
    )));
    document.getElementById('reports-no-results').hidden = !reportsLoaded || !reportsGardens.length || !!visible.length;
}

function reportsRenderCategories() {
    document.getElementById('reports-categories').replaceChildren(...reportsCategories.map(category => reportsChoice(
        'report-category-' + category, reportsCategoryLabels[category] || category, reportsSelectedCategories.has(category),
        checked => { checked ? reportsSelectedCategories.add(category) : reportsSelectedCategories.delete(category); reportsFiltersChanged(); }
    )));
}

async function loadReports() {
    if (!currentUser || !administrativeWorkspace()) return;
    if (reportsUser !== currentUser.id) resetReports();
    suspendReports();
    reportsUser = currentUser.id;
    const context = reportsContext();
    const controller = new AbortController();
    reportsListController = controller;
    reportsLoading = true; reportsLoaded = false;
    reportsGardens = [];
    document.getElementById('reports-gardens').replaceChildren();
    reportsNotice('reports-feedback', 'Carregando hortas autorizadas…');
    reportsUpdateControls();
    if (!document.getElementById('reports-start').value) reportsApplyPreset();
    try {
        const result = await backendRequest('php/api/relatorios.php','GET',null,'json',controller.signal);
        if (!reportsCurrent(context)) return;
        if (!Array.isArray(result.data) || !Array.isArray(result.categorias) || !Number.isInteger(result.limites?.dias)
            || !Number.isInteger(result.limites?.hortas) || !Number.isInteger(result.limites?.hortas_pdf)) {
            throw new Error('O servidor não informou o contrato de seleção esperado. Confira a atualização do backend.');
        }
        reportsGardens = result.data;
        reportsSelected = new Set([...reportsSelected].filter(id => reportsGardens.some(garden => garden.id_horta === id)));
        reportsLimits = result.limites;
        const first = reportsCategories === null;
        reportsCategories = result.categorias;
        reportsSelectedCategories = new Set(first ? reportsCategories : [...reportsSelectedCategories].filter(category => reportsCategories.includes(category)));
        reportsLoaded = true;
        for (const id of ['reports-start','reports-end']) {
            document.getElementById(id).min = reportsLimits.data_min;
            document.getElementById(id).max = reportsLimits.data_max;
        }
        document.getElementById('reports-limits').textContent = 'Limites do servidor: até ' + reportsLimits.dias + ' dias; ' + reportsLimits.hortas + ' hortas na prévia e ' + reportsLimits.hortas_pdf + ' por PDF.';
        reportsRenderGardens(); reportsRenderCategories();
        reportsNotice('reports-feedback', reportsGardens.length ? '' : 'Nenhuma horta autorizada para emissão de relatórios. É necessário ser proprietário ou gestor da horta.');
    } catch (error) {
        if (reportsCurrent(context) && error.name !== 'AbortError') reportsNotice('reports-feedback', 'Não foi possível carregar as hortas. ' + reportsErrorMessage(error) + ' Use Atualizar hortas autorizadas para tentar novamente.', true);
    } finally {
        if (reportsCurrent(context)) { reportsLoading = false; reportsUpdateControls(); }
    }
}

function reportsSeries(scope, category, series) { return scope.categorias[category]?.series?.[series]; }
function reportsIndicators(scope) {
    const statuses = {nao_selecionado:'Não selecionado',sem_registros:'Sem registros no período',indisponivel:'Não disponível'};
    return Object.values(scope.indicadores || {}).map(item => [item.rotulo,
        item.status === 'disponivel' ? String(item.valor) : (statuses[item.status] || 'Não disponível')]);
}

function reportsCards(indicators) {
    return indicators.map(([label,value]) => {
        const card = reportsText('div','','op-card');
        card.append(reportsText('h3',label,'text-sm font-medium'),reportsText('p',value,'text-lg font-bold mt-2'));
        return card;
    });
}

function reportsRenderPreview(report) {
    document.getElementById('reports-summary').replaceChildren(...reportsCards([
        ['Hortas incluídas',String(report.consolidado.total_hortas)], ...reportsIndicators(report.consolidado)
    ]));
    document.getElementById('reports-individual').replaceChildren(...report.hortas.map(garden => {
        const article = reportsText('article','','space-y-3');
        article.append(reportsText('h3', garden.nome_atual,'font-bold text-lg'));
        const grid = reportsText('div','','grid sm:grid-cols-2 xl:grid-cols-3 gap-3');
        grid.append(...reportsCards(reportsIndicators(garden))); article.append(grid);
        return article;
    }));
    const notes = [...report.notas];
    const historical = Object.values(report.consolidado.categorias).flatMap(category => Object.values(category.series || {})).filter(series => series.natureza === 'historico_registrado');
    if (historical.length && historical.every(series => series.status === 'sem_registros')) notes.unshift('Nenhum registro histórico foi encontrado no período nas categorias selecionadas. Os indicadores atuais, quando disponíveis, continuam exibidos.');
    for (const [category,section] of Object.entries(report.consolidado.categorias)) {
        if (section.status === 'indisponivel') notes.unshift((reportsCategoryLabels[category] || category) + ': ' + section.motivo);
    }
    document.getElementById('reports-notes').replaceChildren(...notes.map(note => reportsText('li',note)));
    document.getElementById('reports-preview-period').textContent = 'Período: ' + report.filtros.data_inicial + ' a ' + report.filtros.data_final + ' (UTC). Emissão: ' + new Date(report.emitido_em).toLocaleString('pt-BR',{timeZone:'UTC'}) + ' UTC.';
    document.getElementById('reports-preview').dataset.stale = 'false';
    reportsNotice('reports-preview-state','Prévia atualizada para os filtros enviados. O PDF consulta novamente os dados e as permissões na emissão.');
}

async function reportsPreview(event) {
    event?.preventDefault();
    if (reportsPreviewBusy || reportsPdfBusy) return;
    const error = reportsValidation();
    if (error) { reportsNotice('reports-preview-state',error,true); return; }
    const context = reportsContext(), revision = reportsRevision;
    const controller = new AbortController(); reportsPreviewController = controller;
    reportsPreviewBusy = true; reportsUpdateControls();
    reportsNotice('reports-preview-state','Consultando indicadores…');
    try {
        const result = await backendRequest('php/api/relatorios.php','POST',reportsPayload(),'json',controller.signal);
        if (!reportsCurrent(context) || revision !== reportsRevision || controller.signal.aborted) return;
        reportsPreviewData = result.data; reportsRenderPreview(result.data);
    } catch (error) {
        if (!reportsCurrent(context) || revision !== reportsRevision || error.name === 'AbortError') return;
        reportsClearPreview();
        reportsNotice('reports-preview-state','Não foi possível atualizar a prévia. ' + reportsErrorMessage(error),true);
        if ([403,404].includes(error.status)) reportsLoaded = false;
    } finally {
        if (reportsCurrent(context) && reportsPreviewController === controller) { reportsPreviewBusy = false; reportsUpdateControls(); }
    }
}

async function reportsGeneratePdf() {
    if (reportsPdfBusy || reportsPreviewBusy) return;
    const error = reportsValidation(true);
    if (error) { reportsNotice('reports-generation-status',error,true); return; }
    const context = reportsContext(), revision = reportsRevision;
    const controller = new AbortController(); reportsPdfController = controller;
    reportsPdfBusy = true; reportsUpdateControls();
    reportsNotice('reports-generation-status','Gerando PDF… Aguarde, seus filtros serão preservados.');
    try {
        if (!csrfToken) await refreshCsrf();
        if (!reportsCurrent(context) || controller.signal.aborted) return;
        const token = csrfToken;
        const result = await backendRequest('php/api/relatorios_pdf.php','POST',reportsPayload(),'pdf',controller.signal);
        if (!reportsCurrent(context) || controller.signal.aborted || revision !== reportsRevision || csrfToken !== token) return;
        const url = URL.createObjectURL(result.blob); reportsUrls.add(url);
        const anchor = document.createElement('a');
        anchor.href = url; anchor.download = result.filename; document.body.append(anchor);
        anchor.click(); anchor.remove();
        setTimeout(() => { URL.revokeObjectURL(url); reportsUrls.delete(url); },1000);
        reportsNotice('reports-generation-status','Relatório PDF gerado com sucesso. O download foi enviado ao navegador.');
    } catch (error) {
        if (!reportsCurrent(context) || error.name === 'AbortError') return;
        reportsNotice('reports-generation-status','Falha ao gerar o PDF. ' + reportsErrorMessage(error),true);
        if ([403,404].includes(error.status)) {
            reportsLoaded = false; reportsClearPreview();
            reportsNotice('reports-preview-state','Acesso alterado. Atualize as hortas autorizadas antes de continuar.',true);
        }
    } finally {
        if (reportsCurrent(context) && reportsPdfController === controller) { reportsPdfBusy = false; reportsUpdateControls(); }
    }
}

document.getElementById('reports-form').addEventListener('submit',reportsPreview);
document.getElementById('reports-pdf-button').addEventListener('click',reportsGeneratePdf);
document.getElementById('reports-preset').addEventListener('change',reportsApplyPreset);
for (const id of ['reports-start','reports-end']) document.getElementById(id).addEventListener('input',() => {
    document.getElementById('reports-preset').value = 'custom'; reportsFiltersChanged();
});
document.getElementById('reports-search').addEventListener('input',reportsRenderGardens);
document.getElementById('reports-reload').addEventListener('click',loadReports);
document.getElementById('reports-all-gardens').addEventListener('click',() => {
    reportsSelected = new Set(reportsGardens.map(garden => garden.id_horta)); reportsRenderGardens(); reportsFiltersChanged();
});
document.getElementById('reports-no-gardens').addEventListener('click',() => {
    reportsSelected.clear(); reportsRenderGardens(); reportsFiltersChanged();
});
document.getElementById('reports-all-categories').addEventListener('click',() => {
    reportsSelectedCategories = new Set(reportsCategories || []); reportsRenderCategories(); reportsFiltersChanged();
});
document.getElementById('reports-no-categories').addEventListener('click',() => {
    reportsSelectedCategories.clear(); reportsRenderCategories(); reportsFiltersChanged();
});
