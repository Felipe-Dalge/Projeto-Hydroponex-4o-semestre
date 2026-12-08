# Refinamento estético do Hydroponex

Execução: 7 de dezembro de 2026. Continuação do [Design System](../arquitetura/DESIGN_SYSTEM.md), da [auditoria gráfica](RECURSOS_GRAFICOS.md) e do [sistema de temas](TEMAS.md). O trabalho utiliza a implementação atual e preserva os arquivos pendentes das etapas anteriores.

## Direção e paleta definitiva

A interface associa cultivo a verde e água/infraestrutura a azul. A cor aparece em pequenos fundos de ícones, bordas, navegação e marcadores; as superfícies de trabalho continuam neutras. Âmbar identifica avisos, vermelho identifica falhas/remoções e cinza identifica ausência ou conteúdo secundário. Não foram acrescentados percentuais, tendências ou medições.

As cores propostas foram adaptadas aos tokens existentes e ao contraste já validado. Verde e azul claros no tema escuro mantêm contraste com as superfícies de ardósia. A paleta completa continua em `public/assets/css/tokens.css`:

| Uso semântico | Claro | Escuro |
| --- | --- | --- |
| Ação principal/cultivo | `#15803D` | `#86EFAC` |
| Texto sobre ação principal | `#FFFFFF` | `#052E16` |
| Verde secundário da paleta | `#22C55E` | `#16A34A` |
| Fundo suave de cultivo/positivo | `#F0FDF4` | `#103925` |
| Ação informativa/água | `#0369A1` | `#7DD3FC` |
| Texto informativo/água | `#075985` | `#BAE6FD` |
| Fundo suave de água/informação | `#F0F9FF` | `#102D42` |
| Fundo principal | `#F8FAFC` | `#0F172A` |
| Superfície | `#FFFFFF` | `#1E293B` |
| Texto principal | `#0F172A` | `#F1F5F9` |
| Texto auxiliar | `#475569` | `#CBD5E1` |
| Borda de painel | `#E2E8F0` | `#475569` |
| Aviso | `#92400E` | `#FDE68A` |
| Erro/destrutivo | `#B91C1C` | `#FECACA` |

Os componentes usam aliases semânticos `--ui-cultivation-*`, `--ui-water-*` e `--ui-workspace-*`, não cópias dessas cores em cada módulo. O verde secundário não foi adotado como texto pequeno sobre branco. Tokens de foco, campos, tooltips e estados permanecem os do sistema de temas.

## Mudanças por módulo

| Área | Refinamento |
| --- | --- |
| Dashboard administrativo | Boas-vindas com gradiente suave verde/azul, origem dos dados identificada, seis indicadores com ícone contextualizado, números destacados e notas de origem. Grid de duas, três ou seis colunas conforme a largura disponível. |
| Estado geral | Mantém as condições, precedência e mensagens existentes. Sua apresentação distingue alerta vermelho, dados antigos em âmbar, ausência/limites pendentes em neutro e leitura dentro dos limites em verde. A mudança não calcula um novo estado agronômico. |
| Navegação | Identificação textual e ícone da visão, destaque suave, marcador de 3px no item ativo e separação do grupo Perfil/Configurações. Menu do notebook tem rolagem própria, sem cobrir itens com o rodapé. |
| Área agrícola | Acentos verdes, métricas com ícones e cores conforme a categoria, hortas/plantas identificadas por símbolos locais. Os indicadores e o texto dos registros existentes foram conservados. |
| Área técnica | Acentos azuis no contexto e navegação. Ícones próprios para sensores, manutenção e inatividade, mantendo avisos em âmbar e informação desconhecida em neutro. Formulário técnico reutiliza o painel do Design System. |
| Hortas | Ícone de cultivo junto ao nome, identificação e campos preservados, metadados organizados em duas colunas no desktop e uma no celular. Ações continuam com os mesmos handlers e permissões. |
| Plantas | Tabela preservada e tipografia compartilhada; cards operacionais recebem ícone de planta e mantêm seus badges de condição, dados manuais e avisos sobre leituras ausentes. |
| Culturas e nutrientes | Ícones locais e acentos de cultivo, cabeçalhos de recursos e separação de ações padronizados. Escopo global/pessoal e regras de uso não mudaram. |
| Reservatórios, estruturas e sensores | Identificação por ícones de água/infraestrutura e acentos azuis. Exclusões continuam destrutivas; azul não substitui avisos ou falhas. |
| Login, cadastro e recuperação | Marca vetorial local de broto/água, fundo suave, painel delimitado e seleção de modalidade/funções em cards acessíveis. Os campos, limites e regras de conta individual/multifuncional foram preservados. |
| Equipe, tarefas, intervenções, relatórios, perfil e configurações | Recebem os mesmos marcadores de seção, contexto de visão, tipografia, botões, tabelas, mensagens e foco compartilhados. Fluxos anteriores e contratos das APIs permanecem os mesmos. |
| Estados vazios | Pequena composição SVG local de cultivo/água ou sensor/água, com a mensagem existente. Não representa uma planta/equipamento real nem ocupa um painel inteiro. |

Não existem fotos de plantas, culturas ou equipamentos nos cadastros atuais. O refinamento não inventa essas imagens: reutiliza ícones SVG locais. O PNG da identidade visual, suas proporções, fontes do sistema, imagens alternativas e recursos do PDF permanecem preservados.

## Componentes reutilizados

`HydroUI` foi ampliado com helpers exclusivamente de apresentação:

- `symbol()` cria um ícone sobre fundo semântico pequeno.
- `metric()`/`metrics()` recebem rótulos e valores já calculados; não consultam APIs nem somam indicadores.
- `workspace()` recebe a visão já autorizada pelo fluxo existente e identifica sua apresentação.
- O decorador interno `resource()` aplica o cabeçalho contextual a cards explicitamente anotados com `data-resource-icon`.

`data-accent` escolhe cultivo, água, positivo, aviso, erro ou neutro. `data-workspace` altera somente orientação visual. Nenhuma regra de autorização ou visibilidade de módulos foi transferida para esses atributos. Todos os botões primários mantêm a mesma apresentação nas três visões; as cores de contexto não criam três Design Systems diferentes.

Os valores numéricos e textos como “Sem registro” têm tamanhos apropriados ao conteúdo, sem converter ausência em zero. Durante a carga inicial, os contadores usam um traço até a resposta da API. O estado geral desconhecido deixou de receber a aparência positiva fixa; os mesmos critérios que já produziam suas mensagens agora também determinam o badge.

Foram mantidos alvos de interação de 44px, foco, estados desabilitados/carregamento e mensagens acessíveis. Hover é discreto e restrito a dispositivos compatíveis. Não foram introduzidas animações contínuas, atrasos artificiais ou inversão de imagens; `prefers-reduced-motion` continua sendo respeitado.

## Responsividade e desempenho

Foram verificadas larguras 320, 375, 768, 1366 e 1920px na suíte específica. O menu mantém o acesso aos últimos itens e ao logout em notebooks. A modalidade de conta é empilhada em telas muito estreitas e usa duas opções lado a lado quando há espaço. Textos longos podem quebrar linha; nomes e ações não são recortados para acomodar a decoração.

Não foram acrescentadas bibliotecas, fontes externas, imagens raster ou endpoints. O sprite existente atende aos novos usos dos ícones. O CSS de componentes aumentou 9.298 bytes e os tokens 689 bytes em relação ao início desta etapa; os arquivos continuam locais. Isso é medida de tamanho, não um benchmark de CPU, memória ou tempo de resposta em hardware acadêmico.

## Preservação

Comparação com o início desta etapa confirmou **111 arquivos de backend, banco, instaladores, PDF, imagens e bibliotecas inalterados por SHA-256**. A comparação do HTML confirmou os mesmos IDs existentes, campos, limites e eventos de formulário, sem duplicação de IDs. Os serviços e consultas SQL não foram modificados.

As expressões que escolhem a mensagem de estado geral foram conservadas, incluindo a precedência de alertas e leituras antigas. A adaptação agrupa mensagem e cor para apresentá-las de forma coerente. Nenhum dado de teste foi colocado no código publicado; as APIs controladas são utilizadas somente pelas suítes.

## Testes executados

Ambiente Windows, Edge/Playwright, Apache/PHP do XAMPP em processos temporários e MariaDB descartável para o E2E. Não foi atualizada a instalação pessoal do usuário.

| Suíte | Resultado |
| --- | --- |
| `refinamento_ui.cjs` | 76 verificações: contagens/ausência, cinco estados gerais, três visões, ações preservadas, recursos, cadastro multifuncional, larguras e navegação de notebook |
| `design_system_ui.cjs` | 235 verificações e 50 capturas posteriores; 44 capturas anteriores registradas separadamente |
| `temas_ui.cjs` / `temas_unit.cjs` | 132 / 30 aprovadas; 66 estados medidos sem contraste insuficiente nos pares avaliados |
| `visoes_ui.cjs` / `perfis_ui.cjs` / `relatorios_ui.cjs` | 29 / 18 / 49 aprovadas |
| `frontend_integracao.cjs` / `visoes_unit.cjs` / `relatorios_transport.cjs` | 9 / 8 / 10 aprovadas |
| `recursos_graficos.py` / `estrutura.py` | 358 verificações gráficas estáticas; 118 referências locais e 16 APIs preservadas |
| `recursos_apache.py` | 96 verificações gráficas em Apache descartável e 18 HTTP/MIME/bloqueios aprovadas |
| `recursos_publicacao.php` | 35 assets reais copiados pelo componente Linux e verificados por SHA-256 |
| `relatorios_pdf.php` / `relatorios_e2e.cjs` | 19 testes PDF e 9 E2E reais aprovados |

As capturas foram inspecionadas, incluindo dashboard claro, painel técnico escuro, cadastro móvel, menu e estados de recursos. Duas inconsistências intermediárias de layout — espaço no menu e modalidade de conta — foram corrigidas. Os testes específicos incluem a situação de rolagem do notebook para evitar que um rodapé cubra o último item de navegação.

O contraste medido não equivale a certificação WCAG integral. Não foram repetidas todas as suítes HTTP de CRUD nesta etapa puramente visual; os testes de navegador e PDF listados foram efetivamente executados. A homologação nativa Linux Mint, Firefox/Safari, leitores de tela e desempenho em máquinas de baixo desempenho continuam pendentes.

## Reprodução e artefatos

Use Node.js, Playwright externo e navegador instalado, seguindo o [guia de temas](TEMAS.md). Os assets do site são servidos localmente.

```powershell
$env:PLAYWRIGHT_MODULE = 'C:/ferramentas/node_modules/playwright'
node tests/refinamento_ui.cjs
$env:HYDROPONEX_DESIGN_OUTPUT = 'dist/refinement/after'
node tests/design_system_ui.cjs
node tests/temas_ui.cjs
python tests/recursos_graficos.py
python tests/estrutura.py
```

Em Linux, utilize `export` para essas variáveis e um canal de navegador instalado. `HYDROPONEX_DESIGN_OUTPUT` permite guardar capturas em uma pasta própria; `--before` apenas registra diagnóstico e não atesta conformidade. As imagens e resultados JSON desta execução ficam em `dist/refinement/`, ignorado pelo Git. As capturas utilizam dados identificados de teste.

## Arquivos desta etapa e atualização

Criados: `tests/refinamento_ui.cjs` e este relatório.

Modificados: `public/index.html`, `public/assets/css/tokens.css`, `style.css`, `public/assets/js/ui.js`, `colaboracao.js`, `hortas.js`, `infraestrutura.js`, `monitoramento.js`, `operacional.js`, `tecnica.js`, `tests/design_system_ui.cjs` e documentação vinculada. Os demais arquivos já pendentes no Git foram preservados.

Publique a árvore `public/` completa pelo atualizador existente e use Ctrl+F5. Não há migração de banco, credencial nova ou biblioteca a instalar por este refinamento. Os limites funcionais anteriores, como recuperação de senha e preferências de notificação, não foram alterados. Não houve commit ou push.
