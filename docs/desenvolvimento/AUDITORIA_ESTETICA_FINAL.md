# Auditoria final da revisão estética

Execução em 7 de dezembro de 2026. Escopo: Design System, recursos locais, Claro/Escuro/Sistema e refinamento das áreas administrativa, agrícola e técnica. Foram preservadas as alterações anteriores de perfis e visões, necessárias ao frontend atual. Esta auditoria não atualizou a instalação pessoal nem usou contas ou hortas reais.

## Resultado e correções

A inspeção combinou navegador real, captura de telas, medições automatizadas, revisão manual de amostras e regressão HTTP com PHP/MariaDB descartáveis. A apresentação usa os componentes e tokens existentes; não foram acrescentados framework, módulo, API ou migração nesta auditoria.

| Problema comprovado | Impacto | Correção e prevenção |
| --- | --- | --- |
| O componente pedia `trash-2`, mas o sprite declarava `trash2` | Ícone de exclusão ausente nas hortas e outros cards | Identificador do símbolo corrigido. O teste estático agora compara todos os nomes declarados no componente com o sprite; a matriz verifica a geometria dos ícones desenhados na tela. |
| As abas de infraestrutura atualizavam `aria-pressed` sem receber o componente visual correspondente | Culturas, reservatórios, estruturas e nutrientes tinham a mesma aparência selecionados ou não | Aplicada a classe compartilhada `ui-tab`, mantendo os eventos e o atributo existentes. Teste de seleção distinguível para as quatro abas em ambos os temas e cinco resoluções. |
| Falha ao iniciar a conexão era apresentada com o estado informativo padrão | Cor/semântica inadequadas para falha de comunicação | Estado `error` explícito no caminho de inicialização; teste provoca HTTP 503 e recarrega a página para executar o catch real. |
| Grade de consumo escolhia três colunas a partir da largura da janela, desconsiderando o menu lateral | Texto excedia cartões em 768px | Grade com `auto-fit` e largura mínima baseada no espaço útil. Mantidas as mensagens “Sem registro”, “Sem referência” e “Não disponível”. |
| Filtros operacionais com `flex: 1` comprimiam as opções no celular | Opções como “Todas as minhas hortas” ficavam recortadas | Base flexível de 15rem nos rótulos, permitindo quebra de linha. Teste de largura útil em todos os estados da matriz. |
| Quatro regras CSS não tinham consumidores | Código obsoleto dificultava manutenção | Removidas somente `.ui-hero` e as três variantes `.ui-card[data-ui-tone]`. A busca em HTML, JS e documentação não encontrou usos. Os metadados de gráficos `uiTone` permanecem. |

Não foram inventadas imagens, medições ou diagnósticos. Logotipo, favicon, ilustrações genéricas e fallbacks locais das etapas anteriores foram preservados; a correção gráfica adicional foi o identificador do ícone. Nenhuma limpeza global do localStorage foi adicionada.

## Componentes, paleta e temas

Menus, botões, campos, cards, badges, diálogos, tabelas e gráficos compartilham o [Design System](../arquitetura/DESIGN_SYSTEM.md). Cultivo usa verde, água/tecnologia usam azul; estados continuam identificados também por texto e ícone. A seleção da visão não concede permissões.

| Token semântico | Claro | Escuro |
| --- | --- | --- |
| Fundo | `#f8fafc` | `#0f172a` |
| Superfície | `#ffffff` | `#1e293b` |
| Texto principal | `#0f172a` | `#f1f5f9` |
| Primário/cultivo | `#15803d` | `#86efac` |
| Informativo/água | `#0369a1` | `#7dd3fc` |
| Aviso | `#92400e` | `#fde68a` |
| Erro/destrutivo | `#b91c1c` | `#fecaca` |
| Texto auxiliar | `#475569` | `#cbd5e1` |

Fonte do sistema, base 15px, controles 14px, títulos 24–30px; escala de espaçamento e raios centralizada em `tokens.css`. Botões/campos mantêm alvo de 44px e foco visível. Os temas conservam a chave `hydro_theme`, sincronização entre abas, modo Sistema e atualização das cores do Chart.js sem alterar valores, filtros ou acesso. Medir contraste em pares de cores não equivale a certificação WCAG completa.

## Matriz visual executada

Navegador: Edge/Chromium headless via Playwright no Windows. Resoluções: **1920×1080, 1366×768, 1024×768, 768×1024 e 390×844**. Temas: Claro e Escuro. Perfis isolados: administrador, agricultor, técnico e conta com as três funções.

Foram geradas **350 capturas** pela suíte `tests/auditoria_estetica_ui.cjs`, incluindo 12 seções administrativas, quatro modos agrícolas, cinco técnicos, perfil/configurações, alternância multifuncional, diálogos e telas públicas. A suíte faz **1.793 verificações**: transbordamento da raiz e conteúdo, imagens, geometria de ícones no viewport, limites dos diálogos, largura dos filtros e contraste. As abas de infraestrutura e a falha inicial de sessão também são verificadas. Não houve erro JavaScript, HTTP 403/404 de assets ou tentativa de dependência externa nessa matriz.

As capturas representam o viewport efetivamente exibido: conteúdo com rolagem interna não é automaticamente capturado por inteiro pelo `fullPage`. As suítes específicas complementam a matriz com navegação por teclado, menu móvel, último item do menu em notebook, formulários, estados vazios/erro, convites, gráficos e preservação de dados entre temas.

A revisão visual humana foi amostral, incluindo consumo em tablet antes/depois, agricultor móvel, painel técnico escuro, infraestrutura móvel e diálogo de alternância. Não se afirma inspeção manual de cada uma das 350 imagens. As [evidências selecionadas](../assets/auditoria-estetica/) usam somente dados explicitamente de teste. A galeria completa fica em `dist/final-audit/msedge/index.html`, ignorada pelo Git; `resumo.json` junto das evidências versionadas registra as medições e os estados capturados.

## Regressões executadas

Ambiente: PHP **8.2.12**, MariaDB **10.4.32**, Apache do XAMPP em configuração descartável, Node e Edge locais. Cada suíte HTTP usou base de teste e sessão próprias. Foram executadas importação do esquema atual, migrações, fluxos reais HTTP/PDO e E2E de PDF; a matriz visual usa respostas controladas, não é apresentada como teste SQL.

| Suíte/área | Verificações aprovadas |
| --- | --- |
| Visões e convites técnicos / perfis HTTP | 63 / 122 |
| Autenticação / hortas / plantas | 64 / 62 / 72 |
| Monitoramento / infraestrutura | 92 / 83 |
| Colaboração / tarefas / operacional / equipe | 50 / 50 / 46 / 40 |
| Integração A–E, revogação, isolamento e segurança | 43 |
| Integridade / integridade de tarefas | 24 / 9 |
| Configuração / versões | 18 / 8 |
| Atualizador / migração de perfis / instalação de banco | 25 / 20 / 3 |
| Relatórios HTTP / auditoria / E2E real / interface | 93 / 15 / 9 / 49 |
| Perfis unitários / relatórios unitários | 125 / 35 |
| Frontend unitário / visões unitárias / temas unitários / transporte PDF | 9 / 8 / 30 / 10 |
| Visões UI / perfis UI | 29 / 18 |
| Design System / refinamento UI / temas UI | 235 / 76 / 132 |
| Recursos gráficos UI / estáticos | 96 / 407 |
| Estrutura | 118 referências locais e 16 APIs |
| Apache | 96 verificações gráficas e 18 HTTP/MIME/bloqueios |
| Publicação Linux/PHP | 35 arquivos reais, comparados por SHA-256 |
| Runtime Linux/PHP / Bash com fixtures | 39 / 38; duas verificações POSIX não executadas |
| Publicador Windows / router HTTP | 6 / 8 |
| PDF / layout PDF | 19 / 6; carga regenerada com 62 páginas e 100 grupos preservados |

Também passaram as verificações de sintaxe de 73 arquivos PHP, 17 JS e 15 CJS, e `git diff --check`. Os logs locais estão em `dist/audit-tests/` e `dist/final-audit/regression/`.

Os testes de segurança existentes exercitam CSRF, sessão, troca de visão, identificadores inválidos, isolamento, revogação e recursos internos. Os testes de componentes usam texto hostil para verificar escape; os de recursos verificam fallbacks e ausência de downloads essenciais externos. O PDF conserva renderer sem recursos remotos/PHP/JS e controle de temporários. Isso constitui regressão automatizada, não um pentest completo.

Ocorrências de execução: a primeira chamada do teste Windows foi bloqueada pela política de scripts; a execução posterior, com permissão somente no processo de teste, aprovou as seis verificações sem mudar a política permanente. O coletor temporário precisou de saída UTF-8 no Windows. O Python padrão não tinha `pdfplumber`; o teste de layout passou com o Python de ferramentas que possui essa dependência. Esses impedimentos não foram ocultados como aprovações na primeira tentativa.

## Pendência de segurança das dependências

`composer audit --locked --format=json --no-interaction` foi efetivamente executado e retornou **código 1**, com **oito avisos para PHPMailer 7.2.0**. A fonte consultada indica versões anteriores à 7.4.0 e inclui STARTTLS, endereços/cabeçalhos, anexos, DKIM e `html2text`. O JSON completo fica em `dist/final-audit/composer-audit.json`. Não se declara o conjunto livre de vulnerabilidades.

O serviço atual usa SMTP, UTF-8, corpo texto e não recebe prioridade, DKIM, MIME ou anexos do formulário. Isso não elimina o aviso sobre STARTTLS. A dependência e o serviço de e-mail não foram alterados pela revisão estética. Antes de disponibilizar a aplicação em produção, atualizar a dependência em uma revisão de segurança e repetir os testes de SMTP, equipe e colaboração. [Avisos/correções publicados pelo mantenedor](https://github.com/PHPMailer/PHPMailer/releases/tag/v7.4.0).

## Limites e homologação pendente

- Firefox e Chrome não estavam instalados; não foram executados. Edge é baseado em Chromium, mas não substitui homologação nesses produtos.
- Não havia Linux Mint/XAMPP Linux real. Foram testados Bash, proteção HTTP, publicação e componentes PHP; permissões POSIX, serviços, fontes e instalação nativa precisam de validação nesse ambiente. ShellCheck não estava disponível.
- Não foram realizados ensaios com leitor de tela, todos os dispositivos móveis reais ou hardware de baixo desempenho. A matriz usa dados pequenos e identificados de teste.
- SMTP de produção, credenciais do usuário e atualização de instalação pessoal ficaram fora dos testes. Os limites anteriores de recuperação de senha e preferências de notificação permanecem documentados.
- O runtime Tailwind local mantém o aviso upstream sobre uso em produção. Uma compilação CSS pode ser avaliada posteriormente; a auditoria não acrescentou outra cadeia de build.

## Arquivos e preservação

Nesta auditoria foram modificados `public/index.html`, `public/assets/css/style.css`, `public/assets/js/script.js`, `public/assets/images/ui-icons.svg`, `tests/support/design_fixture.cjs` e `tests/recursos_graficos.py`. Criados: `tests/auditoria_estetica_ui.cjs`, este relatório e evidências. README, índice de desenvolvimento e Design System receberam os vínculos e orientações finais.

Comparação com os hashes coletados no início desta auditoria confirmou **137 arquivos de public/database/scripts inalterados** e somente os quatro arquivos públicos citados acima modificados nessa amostra. Configuração, permissões, consultas, esquema, migrações, PDF e instaladores não receberam alteração nesta auditoria. Os arquivos anteriores pendentes desses componentes foram preservados para consolidar a versão integrada no commit, incluindo migrações 009/010 e documentação de perfis/visões. Consulte o inventário completo do commit com `git show --stat` e `git show --name-status`.

Nenhum `.env`, configuração local privada, vendor privado, log, base de teste ou backup deve entrar no commit. A verificação de padrões de segredos não substitui uma auditoria de todo o histórico Git. O nome literal `pós entrega` não é um ref válido no Git; a branch de entrega utiliza **`pós-entrega`**. O envio ao remoto não faz parte desta solicitação.

## Reprodução

Execute a partir da raiz, com Node, Playwright externo e navegador instalado:

```powershell
$env:PLAYWRIGHT_MODULE = 'C:/ferramentas/node_modules/playwright'
$env:HYDROPONEX_TEST_BROWSER = 'msedge'
node tests/auditoria_estetica_ui.cjs
node tests/design_system_ui.cjs
node tests/temas_ui.cjs
node tests/refinamento_ui.cjs
python tests/recursos_graficos.py
python tests/estrutura.py
```

`HYDROPONEX_AUDIT_OUTPUT` escolhe uma pasta de evidências. Para Firefox instalado pelo Playwright, use `HYDROPONEX_AUDIT_ENGINE=firefox`; para Chrome instalado, mantenha `chromium` e use `HYDROPONEX_TEST_BROWSER=chrome`. Essa parametrização não significa execução nestes navegadores nesta auditoria. Em Linux, use `export` e caminhos locais, conforme o [guia de testes](README.md).

Para integração real, utilize exclusivamente banco descartável `_test`/`_tests`, esquema MariaDB atual, `HYDROPONEX_DB_*` e `HYDROPONEX_AUTH_KEY` de teste, seguindo o guia. Publique `public/` integralmente pelo atualizador existente e recarregue com Ctrl+F5. O visual não exige SQL adicional; a consolidação também contém as migrações de perfis/visões anteriores, que o [atualizador de banco](../instalacao/ATUALIZACAO_XAMPP.md) deve aplicar ao atualizar uma instalação antiga, após backup.
