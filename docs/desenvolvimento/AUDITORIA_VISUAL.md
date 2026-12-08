# Auditoria visual e padronização do Hydroponex

Execução em 7 de dezembro de 2026. O ponto inicial já continha alterações locais de perfis multifuncionais e visões 1.8/1.9; elas foram preservadas. Esta entrega trata da apresentação e não constitui uma nova versão do banco.

## Diagnóstico antes das alterações

Foram inspecionados README, arquitetura, APIs, scripts de interface, HTML/CSS, navegação e os contratos atuais. A base predominante era verde/azul com Tailwind, Lucide, Chart.js e tema escuro em ardósia. Uma auditoria em Edge com APIs controladas registrou 44 capturas antes da edição dos componentes.

Problemas observados:

- Navegação móvel com emojis e texto sem ícones, divergindo do desktop; modos técnicos compartilhavam seção sem destaque próprio.
- Botões equivalentes com alturas, raios e contraste diferentes. Branco sobre verde claro exigia uma combinação mais legível.
- Formulários técnicos sem apresentação equivalente aos administrativos e campos de login, perfil e configurações sem nome acessível associado.
- Indicadores técnicos em uma frase única, sem hierarquia de cards; estados dependiam de cores ou estilos específicos por módulo.
- Cores de gráficos repetidas no JavaScript; a troca de tema não contemplava o histórico de monitoramento e sobrescrevia a cor de uma série do comparativo.
- Página independente de convites com uma paleta paralela; foco por teclado e menu móvel precisavam de tratamento comum.

Nas capturas iniciais houve **78 ocorrências de itens de navegação sem ícone e 149 de botões menores que 36px**. São ocorrências somadas entre telas/temas, não componentes únicos. Não foi observado transbordamento horizontal da página inicial auditada.

## Correções e decisões

O [Design System](../arquitetura/DESIGN_SYSTEM.md) centraliza tokens CSS, configura o Tailwind a partir deles e compartilha componentes com os módulos dinâmicos. Foram uniformizados botões, formulários, cards, tabelas, métricas, badges, avisos, diálogos, estados de carregamento e gráficos. Menus usam o mesmo subconjunto Lucide local, texto e estado ativo por modo. A página de convites continua sob CSP restritiva e usa arquivos locais.

O helper visual recebe dados já calculados, mantém mensagens em português e usa texto seguro. Não calcula status de cultivo, não cria leituras, não grava dados de negócio e não concede permissões. Nenhum dado de teste foi inserido na aplicação publicada.

## Arquivos desta revisão

Criados:

- `public/assets/css/tokens.css`.
- `public/assets/js/ui.js`.
- `public/assets/images/ui-icons.svg` e `LUCIDE-LICENSE.txt`.
- `tests/design_system_ui.cjs` e `tests/support/design_fixture.cjs`.
- `docs/arquitetura/DESIGN_SYSTEM.md` e este relatório.

Modificados pela revisão visual:

- `public/index.html` e `public/convite.html`.
- `public/assets/css/style.css` e `convite.css`.
- `public/assets/js/tailwind.config.js`, `script.js`, `hortas.js`, `plantas.js`, `infraestrutura.js`, `monitoramento.js`, `colaboracao.js`, `equipe.js`, `operacional.js`, `tarefas.js`, `tecnica.js`, `visoes.js`, `convite.js` e `relatorios.js`.
- `README.md`, `docs/arquitetura/README.md` e `docs/desenvolvimento/README.md`.

O `git status` contém também arquivos pendentes de etapas anteriores. Não devem ser confundidos com alterações de banco/backend desta revisão. Uma comparação SHA-256 de **107 arquivos protegidos** confirmou que PHP, SQL, migrações, instaladores, Composer, versão e servidor não mudaram durante o trabalho visual. A comparação do HTML confirmou preservação de IDs existentes, campos, limites e eventos de formulário; a recuperação recebeu um ID somente para associar seu rótulo.

## Testes efetivamente executados

Ambiente: Windows, PHP 8.2.12/XAMPP, MariaDB 10.4.32 em instância temporária com porta/diretório/bases próprios, Node.js e Edge headless via Playwright. As suítes HTTP usam cópias descartáveis da aplicação e conta de banco restrita. A instalação pessoal não foi atualizada nem usada como base de teste.

| Suíte | Resultado |
| --- | --- |
| `design_system_ui.cjs` | 235 verificações, 50 capturas, sem erros JavaScript; temas claro/escuro, páginas administrativas, agrícola/técnica, login/cadastro/recuperação, modais, convites, erros/vazios, larguras 320/375/768px |
| Contraste, foco e menu na suíte visual | Todas as seis variantes de botão com contraste de texto ≥ 4,5:1 nos dois temas; 44px nos botões visíveis; rótulos associados; Tab/Shift+Tab/Escape, retorno de foco e fundo inerte; gráfico mantém valores ao trocar tema |
| `visoes_ui.cjs` / `perfis_ui.cjs` / `relatorios_ui.cjs` | 29 / 18 / 49 verificações aprovadas |
| `frontend_integracao.cjs` / `visoes_unit.cjs` / `relatorios_transport.cjs` | 9 / 8 / 10 aprovadas |
| `visoes.py` / `perfis.py` / `autenticacao.py` | 63 / 122 / 64 aprovadas |
| `hortas.py` / `plantas.py` / `infraestrutura.py` / `monitoramento.py` | 62 / 72 / 83 / 92 aprovadas |
| `colaboracao.py` / `tarefas.py` / `operacional.py` / `equipe.py` / `integracao.py` | 50 / 50 / 46 / 40 / 43 aprovadas |
| `relatorios.py --pdf` / `relatorios_auditoria.php --executar` | 93 / 15 aprovadas |
| `relatorios_e2e.cjs` | 9 aprovadas com sessão, APIs, MariaDB e download PDF reais |
| `integridade.php` / `integridade_tarefas.php` | 24 / 9 aprovadas; transações revertidas |
| `configuracao.php` / `compatibilidade.php` / `instalacao_local.php` | 18 / 8 / 4 aprovadas |
| `atualizador.py` | 25 aprovadas na reexecução original; ver ocorrência abaixo |
| `perfis_migracao.py` | 20 aprovadas, preservando dados legados |
| Componente real `install-database.php` em instância descartável | 3 verificações: instalação limpa/demo explícita, credenciais/chave e dados preservados na repetição |
| `linux_runtime.php` | 39 aprovadas; 2 verificações POSIX não executadas em Windows |
| `estrutura.py` | 73 referências locais e 16 APIs verificadas; nenhum módulo descontinuado ou limpeza global do armazenamento |
| Sintaxe e whitespace | `node --check` nos 15 scripts da aplicação e `git diff --check` sem falhas |

Ocorrência de regressão: na primeira execução ampliada, `atualizador.py` falhou na asserção “todas as migrações previstas executadas”, referente à cadeia 1.3 → 1.9. Uma execução diagnóstica descartável e uma nova execução do teste original passaram, sem modificar migrador, migrações ou o teste existente. A causa da intermitência não foi comprovada; permanece indicada para investigação. Não foi ocultada por uma alteração nos critérios de teste.

As 50 capturas posteriores apresentaram zero ocorrências de navegação sem ícone e zero botões abaixo de 36px; o teste exige 44px. Imagens de temas claro/escuro, painel técnico, login, diálogo de sensor e menu/tabela móvel foram também inspecionadas visualmente. Isso não equivale a homologar manualmente todas as combinações possíveis de registros/permissões.

## Reprodução dos testes de interface

Use Node.js e Playwright com Edge instalado (ou defina `HYDROPONEX_TEST_BROWSER` para outro canal instalado). A dependência de teste não é carregada pelo site. Instale o Playwright em um diretório de ferramentas externo ou informe `PLAYWRIGHT_MODULE` com seu caminho já existente, sem criar outro gerenciador de frontend na aplicação.

Na execução original eram utilizadas cópias CDN de teste. A revisão posterior de recursos gráficos passou as bibliotecas para `public/assets/vendor/`; as suítes atuais servem esses arquivos diretamente, sem preparar um cache externo. [Revisão posterior e resultados](RECURSOS_GRAFICOS.md).

```powershell
$env:PLAYWRIGHT_MODULE = 'C:/ferramentas/node_modules/playwright'
node tests/design_system_ui.cjs
node tests/visoes_ui.cjs
node tests/perfis_ui.cjs
node tests/relatorios_ui.cjs
node tests/frontend_integracao.cjs
node tests/visoes_unit.cjs
node tests/relatorios_transport.cjs
python tests/estrutura.py
```

Em Linux, use `export PLAYWRIGHT_MODULE=/caminho/node_modules/playwright` e um navegador compatível instalado. A nova suíte inicia servidor somente em loopback, intercepta as APIs com fixtures exclusivas de teste e grava capturas/medidas em `dist/design-system/after/`. `--before` serve para registrar uma referência antes de uma futura alteração; não deve ser interpretado como validação de conformidade. O comando não acessa banco real. As suítes de banco/PDF seguem os procedimentos do [guia de testes](README.md) e da [interface de relatórios](../apis/RELATORIOS_INTERFACE.md).

## Funcionalidades preservadas e limites

Preservados autenticação/CSRF, funções e vínculos individuais por horta, contextos e sincronização de visão, hortas/plantas/culturas, infraestrutura, nutrientes, sensores/monitoramentos, consumo, equipes/convites, tarefas/intervenções/registros, perfil, relatórios e PDF. Os controles de ocultação continuam definidos pelos módulos e as autorizações continuam no servidor.

Não foram executados instalação completa Windows ou Linux, Apache Linux, MySQL 8, dispositivos físicos, provedor SMTP externo ou navegadores Firefox/Safari. Duas regras de permissões POSIX do teste Linux permanecem sem execução neste Windows. A dependência de CDN existente nesta etapa foi resolvida na [revisão posterior de recursos gráficos](RECURSOS_GRAFICOS.md); o relatório vinculado distingue os testes locais da homologação Linux ainda pendente. O subconjunto local de ícones conserva a licença Lucide fornecida.

A tela de recuperação de senha e preferências de notificação conservam os limites funcionais previamente existentes; a padronização visual não acrescenta entrega de e-mails nem persistência dessas preferências. A validação de contraste cobriu as variantes compartilhadas de botão, e não constitui certificação WCAG integral de todo conteúdo ou teste com leitor de tela.

Para conferir na instalação, publique o conteúdo completo de `public/` pelo procedimento normal de atualização, recarregue com Ctrl+F5 e teste: trocar tema e visão, abrir o menu móvel, navegar com teclado, cadastrar/editar um registro autorizado, provocar validação em campo obrigatório e baixar o PDF. Não é necessária migração adicional por esta revisão visual.
