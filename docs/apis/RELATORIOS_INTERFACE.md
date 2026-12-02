# Central de Relatórios — interface administrativa

## Acessar e usar

Entre na **Área administrativa** e abra **Central de Relatórios**, no menu desktop ou móvel. A rota é index.html#relatorios. Na área operacional o item é ocultado e a navegação para essa rota retorna ao painel do agricultor. O backend continua exigindo capacidade administrativa e permissão em cada horta.

1. Escolha o período: últimos 7/30 dias, mês atual, mês anterior ou personalizado.
2. Selecione uma ou mais hortas autorizadas. É possível pesquisar, selecionar todas ou desmarcar todas. A pesquisa não remove seleções invisíveis; “todas” inclui também as hortas fora do filtro de nome.
3. Escolha o conteúdo. Inicialmente todas as categorias oferecidas pelo backend ficam marcadas.
4. Clique em **Atualizar prévia**. Os indicadores consolidados e individuais vêm do contrato do serviço, sem recálculo de totais no navegador.
5. Clique em **Gerar relatório PDF**. A geração consulta dados/permissões novamente; não exige uma prévia anterior. Os filtros ficam preservados e bloqueados durante o processamento.

O download não abre outra janela. O navegador recebe o arquivo com o nome definido pelo servidor. A mensagem confirma que o download foi solicitado; a página não pode garantir que o usuário concluiu a gravação em disco.

Quando filtros mudam, a prévia existente permanece identificada como **desatualizada**. Atualize-a antes de interpretá-la. A prévia não é uma garantia de que o banco permaneceu igual até a geração do PDF.

## Dados e limites

GET php/api/relatorios.php agora inclui limites de maneira aditiva:

~~~json
{
  "limites": {
    "dias": 366,
    "hortas": 50,
    "hortas_pdf": 10,
    "data_min": "1900-01-01",
    "data_max": "9998-12-31"
  }
}
~~~

Esses valores derivam das constantes usadas na validação real. O frontend não repete constantes de limite. Seleções maiores que o limite do PDF podem ser consultadas na prévia, desde que respeitem seu próprio limite; a interface explica por que o PDF está bloqueado.

Atalhos usam getFullYear/getMonth/getDate e aritmética de calendário local, sem cortar toISOString ou interpretar a entrada como instante local. A validação de dias civis compara componentes e conta dias via UTC, evitando erros de horário de verão. As datas civis escolhidas continuam delimitando dias **UTC**, conforme a API; isso aparece na tela.

A prévia mostra:

- Hortas incluídas pelo contrato.
- Plantas ativas e plantas em Alerta, identificadas como estado atual. A condição Atenção permanece nas séries detalhadas, separadamente.
- Leituras registradas no período, incluindo simulações, sem misturar valores físicos ou médias.
- Quantidade de tarefas atuais.
- Intervenções da horta por data de registro e de tarefas por data de realização, separadas para não contar o mesmo trabalho duas vezes.
- Avisos sobre históricos indisponíveis, ausência de registros no período e ressalvas retornadas pelo serviço.

Os números são lidos diretamente de series.registros e dos campos já agregados nas linhas. Não se somam contagens locais, grupos de unidades, médias ou fontes de intervenção no JavaScript. Os indicadores de alterações históricas de plantas não são fabricados.

## Integração técnica

| Arquivo desta etapa | Alteração |
|---|---|
| public/assets/js/relatorios.js | Novo módulo dedicado: filtros, seleção, datas locais, carregamento, prévia, download e descarte de respostas antigas. |
| public/index.html | Nova seção e links nos dois menus; inclusão do script dedicado. |
| public/assets/css/style.css | Estilos pontuais escopados à seção, foco, quebra de textos e escolhas acessíveis. |
| public/assets/js/script.js | Rota administrativa, ciclo de saída/logout e extensão retrocompatível de backendRequest para PDF/AbortSignal. |
| public/assets/js/operacional.js | Ocultação do novo item fora do contexto administrativo, reutilizando o mecanismo existente. |
| public/php/services/reports.php | Constantes únicas para os limites já existentes, sem alteração de valores ou consultas. |
| public/php/api/relatorios.php | Metadados de limites junto da lista autorizada/categorias. Não carrega Dompdf nem exige GD para a consulta JSON. |
| tests/relatorios_ui.cjs | Navegador real e frontend completo com APIs simuladas para estados controlados. |
| tests/relatorios_transport.cjs | Unidade do transporte JSON/PDF e proteção da sessão. |
| tests/relatorios_e2e.cjs | Login e fluxo real no PHP/MariaDB/Dompdf, sem mocks de APIs. |
| README e guias de relatórios/desenvolvimento | Acesso, requisitos, contratos e reprodução. |

O controlador JSON inclui a definição do gerador para obter seu limite de hortas PDF; a inclusão apenas declara funções/constantes, sem abrir o renderizador ou carregar o autoloader.

As alterações pendentes das etapas anteriores foram preservadas. Não houve migração, nova dependência de produção, refatoração geral, commit ou push nesta etapa.

## Segurança, comunicação e estados

- A lista vem exclusivamente do endpoint autorizado, não de um catálogo público ou do filtro global de horta.
- O frontend envia cookies same-origin e CSRF pelo helper compartilhado. Identidade/credenciais não entram nos filtros e não são guardadas no localStorage.
- Datas, seleção e categorias são validadas antes do envio; o servidor repete todas as verificações.
- Nome de horta e demais textos são inseridos por textContent, sem HTML interpolado.
- backendRequest mantém o comportamento JSON padrão. No modo PDF verifica sucesso HTTP, Content-Type application/pdf, assinatura %PDF- e marcador final %%EOF.
- Erros JSON/HTML, falhas de rede, sessão, validação e dependências são exibidos; não são salvos como .pdf. O nome de download também passa por uma lista de formato permitido.
- Durante o PDF, botão e filtros ficam desabilitados; a função também recusa uma segunda chamada.
- Requisições usam AbortController. Mudança de filtros invalida a prévia pendente; saída, logout e troca de contexto invalidam resultados antigos. URLs Blob são revogadas.
- Logout limpa seleção, prévias e dados. Respostas antigas não encerram outra sessão, substituem token novo ou iniciam download depois da saída.
- Após 403/404 nas operações, a prévia é limpa e as hortas precisam ser revalidadas. Uma resposta antiga não continua autorizando dados.
- Mensagens com status/alert, rótulos associados, foco visível e controles por teclado foram verificados. A ocultação de menu nunca substitui a autorização no PHP.

## Testes executados em 01/12/2026

| Suíte | Ambiente e resultado |
|---|---|
| tests/relatorios_ui.cjs | Edge, Tailwind/Chart/Lucide reais em cache de testes e APIs simuladas: **48 verificações aprovadas** |
| tests/relatorios_transport.cjs | Transporte em Node: **10 verificações aprovadas** |
| tests/frontend_integracao.cjs | Regressão de sessão/paginação: **9 verificações aprovadas** |
| tests/relatorios_unit.php | Validação do serviço sem banco: **30 verificações aprovadas** |
| tests/relatorios.py --pdf | MariaDB 10.4.32 e PHP 8.2.12 isolados: **60 verificações aprovadas** |
| tests/relatorios_e2e.cjs | Edge + PHP + MariaDB + Dompdf reais, sem mocks de APIs: **9 verificações aprovadas** |

Total desta etapa: **166 verificações automatizadas**, além da análise sintática e revisão visual.

O fluxo real autenticou uma conta fictícia, carregou duas hortas permitidas, consultou a prévia, solicitou o PDF, recebeu um download com assinatura/trailer válidos e preservou os filtros. Também alterou categorias e atualizou a prévia pelo serviço real. Banco, usuário DML, sessões e servidores foram descartáveis e encerrados após a execução.

A suíte controlada cobriu datas locais com relógio UTC em dia diferente do calendário de São Paulo, períodos invertidos/ausentes/longos, seleção/pesquisa, ausência de hortas, prévia sem histórico, nomes hostis, resultados atrasados, duplicatas, falhas JSON/rede, PDF falso, revogação, logout e bloqueio da rota operacional.

Responsividade foi verificada em 320, 375, 768, 1024 e 1440px, sem overflow horizontal. As capturas de desktop e celular foram revisadas. Campos de data nativos podem exigir Tab entre dia/mês/ano antes de mudar ao campo seguinte; o teste respeita esse comportamento.

## Reproduzir

### Transporte e serviço

~~~powershell
node tests/relatorios_transport.cjs
node tests/frontend_integracao.cjs
C:/xampp/php/php.exe tests/relatorios_unit.php
python tests/relatorios.py --executar --pdf --php C:/xampp/php/php.exe
~~~

A suíte Python exige base exclusiva, vazia de usuários, schema 1.7.0, nome _test/_tests e variáveis de conexão/chave conforme o guia de desenvolvimento.

### Interface controlada

Use Node 18+ e Playwright como ferramenta de desenvolvimento fora do frontend. A página não recebe esse pacote. Prepare cópias das três bibliotecas já usadas pelo sistema em pasta de testes:

~~~powershell
New-Item -ItemType Directory -Force dist/reports-ui-assets
Invoke-WebRequest https://cdn.tailwindcss.com/3.4.17 -OutFile dist/reports-ui-assets/tailwind.js
Invoke-WebRequest https://cdn.jsdelivr.net/npm/chart.js -OutFile dist/reports-ui-assets/chart.js
Invoke-WebRequest https://unpkg.com/lucide@latest -OutFile dist/reports-ui-assets/lucide.js
C:/xampp/php/php.exe tests/relatorios_pdf.php dist/pdf-tests
$env:PLAYWRIGHT_MODULE = "C:/Ferramentas/node_modules/playwright"
node tests/relatorios_ui.cjs
~~~

O script usa Edge instalado, servidor próprio em loopback e perfil descartável. Pode-se apontar HYDROPONEX_TEST_ASSETS e HYDROPONEX_TEST_PDF para outras pastas/um PDF de testes real. HYDROPONEX_REPORTS_SCREENSHOT gera capturas opcionais fora de public. Não use documentos privados como fixtures.

### E2E real

Em servidor PHP local com a versão atual, base descartável e Composer/GD preparados, crie uma conta administrativa fictícia com **exatamente duas hortas emitíveis**. Configure no processo HYDROPONEX_E2E_URL, HYDROPONEX_E2E_EMAIL e HYDROPONEX_E2E_PASSWORD; então:

~~~powershell
node tests/relatorios_e2e.cjs
~~~

O teste usa dados de novembro/2026 para o período, não exige registros históricos presentes e não cria ou exclui as hortas. Ele lê o sistema e baixa um relatório do usuário de teste. Utilize os mesmos assets/Playwright da suíte controlada e credenciais somente de fixture.

## Limites da entrega

Após a auditoria, a prévia usa o campo indicadores calculado no backend, também utilizado pelo PDF. O navegador não soma nem classifica registros. Respostas 409/429 mantêm os filtros e apresentam a mensagem do servidor. [Auditoria, correções e resultados atuais](../desenvolvimento/AUDITORIA_RELATORIOS.md).

Não foram testados dispositivos físicos, leitores de tela, todos os navegadores ou carga concorrente. O download enviado ao navegador não comprova gravação em disco na máquina de um usuário final. Sem internet, as bibliotecas CDN existentes continuam dependendo do modo de distribuição do projeto; os testes usaram cópias para tornar sua execução determinística.

No XAMPP publicado, mantenha GD/Composer/autoloader privado configurados como na etapa PDF. A prévia não exige o renderizador; a geração informa indisponibilidade caso as dependências estejam ausentes. Não foi alterado o PHP global nem o banco em uso.
