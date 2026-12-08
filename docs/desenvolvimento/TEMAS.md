# Auditoria e funcionamento dos temas

Revisão de 7 de dezembro de 2026. Esta etapa amplia o Design System existente, preservando banco, APIs, sessões, permissões, instaladores e PDF.

## Estado anterior e falhas encontradas

Já existiam tokens CSS claros/escuros, utilidades `dark:` do Tailwind, preferência `hydro_theme` e atualização parcial de cores Chart.js. Porém:

- O aplicativo iniciava em claro sem preferência, aplicava a escolha somente após carregar o DOM e aceitava valores de armazenamento sem normalização.
- O convite possuía um segundo controle de tema, exclusivamente pelo sistema operacional, ignorando a preferência do aplicativo.
- Faltavam a opção Sistema e a sincronização entre abas.
- Configurações atribuíam classes inteiras aos botões de tema; o destaque representava apenas a cor resolvida, sem distinguir escolha explícita e sistema.
- Textos auxiliares fixos ficavam escuros demais em superfícies escuras ou claros demais em superfícies claras. A medição inicial encontrou 29 ocorrências em 42 estados; a contagem inclui repetições do mesmo componente.
- Gradientes dos cartões de consumo comprometiam o contraste. Por exemplo, branco sobre Water 500 produzia 2,77:1 e texto auxiliar sobre o mesmo extremo 2,42:1.
- Tooltips já abertos conservavam cores de texto e marcadores calculadas no tema anterior, mesmo após mudar suas opções. A falha foi observada visualmente e reproduzida por teste antes da correção.
- A inclusão do seletor completo no cabeçalho público exigiu ajuste responsivo para não recortar controles em telas pequenas.

## Fonte única de estado

`public/assets/js/theme.js` é carregado de forma síncrona no `<head>` das duas páginas HTML, antes dos estilos. Mantém somente:

- **Preferência:** `light`, `dark` ou `system`.
- **Cor resolvida:** `light` ou `dark`, calculada com `prefers-color-scheme` quando a escolha é Sistema.
- **Disponibilidade de persistência:** informa quando o navegador impede gravar a preferência.

A classe `.dark` no elemento raiz permanece compatível com o Tailwind e os tokens existentes. `data-theme` identifica a cor resolvida; `data-theme-preference` identifica a escolha e os ícones. Não existem estado ou preferência paralelos no convite. `setTheme()`, `initTheme()` e `toggleTheme()` permanecem como adaptadores das chamadas antigas, sem manter estado próprio.

O evento `hydroponex:themechange` comunica somente preferência/cor para a apresentação. Não transmite identidade ou credenciais. A troca atualiza classes e estilos, não recarrega a página nem autentica novamente.

## Persistência, sistema e abas

A chave existente **`hydro_theme`** foi preservada. Valores antigos `light` e `dark` continuam funcionando. Na ausência de uma preferência válida, o padrão é Sistema, sem gravar uma escolha implícita. A preferência é específica da origem do site: protocolo, host e porta. `localhost` e `127.0.0.1`, por exemplo, não compartilham armazenamento.

Alterações do sistema operacional são acompanhadas somente em Sistema. Escolhas explícitas ignoram essas alterações. O evento nativo `storage` atualiza as outras abas da mesma origem, sem regravar o evento recebido ou gerar loops. Remover a preferência em outra aba retorna ao sistema. Outras chaves de armazenamento são preservadas.

Leitura/gravação bloqueada não interrompe o aplicativo: a escolha vale em memória na aba e as configurações informam que não foi possível salvá-la. Foi protegido também o acesso legado que removia a identidade demonstrativa do armazenamento, para que esse erro não interrompesse a sessão PHP. Credenciais, CSRF e funções não foram movidos para o armazenamento.

## Seletores e cobertura

Há seletores nativos no cabeçalho autenticado, menu móvel, apresentação, login, cadastro, recuperação e convite. As configurações oferecem três botões: Sol/Claro, Lua/Escuro e Monitor/Sistema, com `aria-pressed` refletindo a preferência. Sistema continua marcado como Sistema quando a cor resolvida é escura. Os seletores têm rótulo e opção selecionada acessíveis; em cabeçalhos estreitos, o ícone permanece visível e o nome continua disponível no controle nativo e título.

As classes e variáveis do Design System cobrem menus, cards, tabelas, formulários, campos de data, estados vazios, avisos, carregamento e componentes inseridos dinamicamente. Foram examinadas as áreas administrativa, agrícola e técnica, hortas, plantas, culturas, reservatórios, estruturas, nutrientes, sensores/monitoramento, equipe/convites, tarefas, registros/intervenções/manutenções, relatórios, perfil e configurações.

Os nove diálogos nativos e o formulário de plantas que usa overlay receberam verificação de apresentação. Não foram criados calendários, notificações ou barras de progresso fictícios para preencher o inventário; os controles nativos usam `color-scheme` e os avisos/carregamentos existentes usam tokens.

## Variáveis e contrastes

`tokens.css` conserva a fonte da paleta, superfícies, texto, bordas, foco, estados, sombras e componentes. Foram acrescentados tokens de tooltip, gradiente de texto e superfície/texto inversos do rodapé institucional. Os cartões de consumo usam superfícies informativa, positiva e neutra suaves, com texto contrastante, em vez de gradientes saturados com branco pouco legível.

A ponte CSS para utilidades antigas de texto auxiliar, primário e destrutivo resolve as ocorrências comprovadas sem substituir o Tailwind ou duplicar sua configuração. O rodapé intencionalmente escuro tem contexto inverso próprio; fotografias e logotipos não recebem inversão de cores.

Referências utilizadas: [WCAG 2.2, contraste de texto](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) e [contraste de elementos não textuais](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Os testes adotam 4,5:1 para texto comum, 3:1 para texto grande e 3:1 para o foco/borda medidos. Controles inativos e conteúdo fora da apresentação não são tratados como texto ativo.

O scanner mede cores computadas, composição de fundos transparentes e extremos de gradientes; não mede antialiasing por pixels. A execução final avaliou **2.819 ocorrências de texto em 66 estados**, sem contraste insuficiente nos pares medidos. Extremos de gradientes não equivalem a uma prova de todos os pontos interpolados, conteúdos arbitrários ou sobreposições possíveis. A verificação não constitui certificação WCAG integral.

## Gráficos

`HydroUI.styleChart()` aplica a paleta ao criar instâncias. `HydroUI.refreshTheme()` atualiza as instâncias existentes após trocar o tema, com `update('none')`, conservando identidade, valores, rótulos, datas, lacunas e distinção de simulações.

São atualizados texto, títulos, legendas, eixos, bordas, grade, séries, pontos, tooltips e marcadores. O tooltip ativo também é atualizado/desenhado para invalidar as cores de itens que o Chart.js conserva em cache. Um teste verifica a cor efetiva de `labelTextColors`, além das opções configuradas. Não se recriam gráficos durante a troca de tema.

Limites dos sensores e seus estados continuam vindo dos dados existentes. Não foram acrescentados novos cálculos, medições ou linhas de limites que o gráfico não possuía.

## Carga inicial, movimento e PDF

O bootstrap externo no head é compatível com a CSP restritiva do convite. A escolha é aplicada antes da primeira folha de estilos ficar disponível, inclusive com atraso de rede simulado. A meta `color-scheme` e os tokens orientam controles nativos. Durante a mudança, transições globais são suspensas por dois frames para evitar animação de centenas de elementos; o CSS continua respeitando movimento reduzido.

Os relatórios PDF continuam usando templates e CSS próprios, sem ler a preferência do navegador. PHP, banco, instaladores, `.htaccess`, imagens originais e arquivos do PDF foram comparados com o início desta etapa: **104 arquivos permaneceram byte a byte iguais**.

## Testes executados

Ambiente: Windows, Edge/Playwright, PHP 8.2.12/XAMPP e MariaDB descartável para E2E. As suítes visuais usam fixtures explicitamente separadas da aplicação publicada.

| Suíte | Resultado real |
| --- | --- |
| `node tests/temas_unit.cjs` | 30 verificações aprovadas: bootstrap, preferências legadas/inválidas, sistema, eventos e armazenamento bloqueado |
| `node tests/temas_ui.cjs` | 132 verificações aprovadas, 66 estados, sem falhas de contraste medidas ou erros JavaScript |
| Persistência na suíte de temas | Reload, duas abas, remoção em outra aba, mudança do sistema e fechamento/reabertura de um perfil real e isolado do navegador |
| Integridade da interface na suíte de temas | Formulário não salvo, identidade/CSRF, ausência de requisições por troca de tema, três visões, diálogos, componentes dinâmicos e larguras 320/375/768/1440px |
| `design_system_ui.cjs` | 235 verificações e 50 capturas aprovadas |
| `visoes_ui.cjs` / `perfis_ui.cjs` / `relatorios_ui.cjs` | 29 / 18 / 49 aprovadas |
| `frontend_integracao.cjs` / `visoes_unit.cjs` / `relatorios_transport.cjs` | 9 / 8 / 10 aprovadas |
| `recursos_apache.py` | 96 verificações gráficas no Apache descartável e 18 HTTP/MIME/bloqueios aprovadas |
| `recursos_graficos.py` / `estrutura.py` | 319 verificações estáticas; 105 referências locais e 16 APIs preservadas |
| `recursos_publicacao.php` | 35 assets reais publicados pelo componente Linux e comparados por SHA-256 |
| `relatorios_pdf.php` / `relatorios_e2e.cjs` | 19 testes PDF e 9 E2E reais aprovados |

Capturas de administração, configurações móveis, tooltips claro/escuro e convite foram inspecionadas visualmente. Resultados JSON e capturas ficam em `dist/theme-audit/`, ignorado pelo Git. As medições iniciais estão em `before/`; `--before` é diagnóstico, não afirmação de conformidade. As falhas intermediárias de tooltip, gradientes e recorte do cabeçalho foram corrigidas e possuem regressões.

## Reprodução

Use Node.js, Playwright e navegador instalados. As bibliotecas do site são locais. Execute na raiz:

```powershell
$env:PLAYWRIGHT_MODULE = 'C:/ferramentas/node_modules/playwright'
node tests/temas_unit.cjs
node tests/temas_ui.cjs
node tests/design_system_ui.cjs
python tests/recursos_graficos.py
python tests/estrutura.py
```

Para outra instalação de navegador, configure `HYDROPONEX_TEST_BROWSER`. Em Linux, use `export PLAYWRIGHT_MODULE=/caminho/node_modules/playwright` e um canal instalado. As instruções Apache/PDF/E2E estão no [relatório gráfico](RECURSOS_GRAFICOS.md) e no [guia de testes](README.md). Bases e credenciais de teste devem ser descartáveis.

Para conferir manualmente: escolha Sistema e mude a aparência do sistema operacional; selecione Claro/Escuro, recarregue e abra outra aba; alterne as três visões autorizadas; abra formulários e um tooltip de gráfico antes de mudar a cor; confirme dados não salvos preservados; gere o PDF e confira sua apresentação de impressão. Não use dados de produção para reproduzir as suítes.

## Arquivos e atualização

Criados: `public/assets/js/theme.js`, `tests/temas_unit.cjs`, `tests/temas_ui.cjs`, `tests/support/theme_contrast.cjs` e este documento.

Modificados nesta etapa: `public/index.html`, `public/convite.html`, `public/assets/js/script.js`, `ui.js`, `monitoramento.js`, `public/assets/css/tokens.css`, `style.css`, `public/assets/images/ui-icons.svg` (ícone Monitor), `tests/design_system_ui.cjs` (seleção explícita de Sistema ao testar convites) e documentação vinculada. O restante do estado local pendente foi preservado.

Publique `public/` completa pelo atualizador existente, incluindo o novo `theme.js`, e recarregue com Ctrl+F5. Não há migração ou alteração de credenciais para esta etapa. Não houve commit ou push.

## Limitações conhecidas

- Homologação nativa no Linux Mint, Firefox/Safari, leitores de tela e toda combinação possível de dados do usuário não foi realizada. Os testes de capitalização/publicação não substituem instalação Linux.
- Persistência depende de permissão do navegador para localStorage e de manter a mesma origem. No bloqueio, funciona em memória e informa a limitação.
- Calendários, seletores e diálogos nativos `alert/confirm` também dependem da versão/aparência do navegador e do sistema. Não foi criada uma substituição geral desses controles para esta etapa.
- Preferências de notificação e recuperação de senha mantêm seus limites funcionais anteriores; este trabalho não adiciona persistência ou serviços de e-mail para elas.
- O PDF possui identidade própria e permanece claro para impressão. O modo de impressão genérico do navegador sobre a interface não é a geração PDF do serviço.
