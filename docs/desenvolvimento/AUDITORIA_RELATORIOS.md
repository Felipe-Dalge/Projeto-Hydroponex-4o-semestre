# Auditoria técnica e de segurança — Central de Relatórios

Execução em **01/12/2026**. Escopo: coleta, autorização, contrato JSON, prévia administrativa, PDF, processamento e regressões relacionadas. A implementação existente foi preservada; não houve migração de esquema nem alteração no banco da instalação. Os resultados abaixo substituem as contagens das etapas anteriores para esta revisão.

## Problemas comprovados e correções

| Gravidade | Problema e impacto | Correção |
|---|---|---|
| Alta — disponibilidade | A prevenção de chamadas duplicadas estava no navegador; sessões diferentes podiam iniciar várias gerações da mesma conta. Não havia cota própria do módulo. | Travas GET_LOCK por banco/conta/tipo, liberadas em finally; contadores persistentes no auth_limite existente, com HMAC e Retry-After. PDF mantém sua trava durante coleta, renderização e checagem final. |
| Média — disponibilidade | fetchAll não tinha orçamento de grupos; a limitação do PDF ocorria depois de coletar os agregados. Consultas não tinham tempo máximo específico. | LIMIT com sentinela e orçamento total para consolidado/individuais; excesso retorna 413 integralmente. Timeout por consulta usando a implementação de cada servidor. Nenhuma paginação/truncagem silenciosa. |
| Média — precisão | Com muitos grupos, o resumo do PDF excedia a altura de uma página numa única célula. A reprodução anterior apresentou 756 caracteres fora da área vertical verificada. Um PDF válido podia conter informação invisível. | Valores extensos são divididos em linhas com indicação de continuação, preservando todo o texto, no resumo e no comparativo. Teste de coordenadas e presença dos grupos no PDF final. |
| Média — autorização temporal | Uma revogação durante a coleta/renderização podia deixar a resposta baseada apenas na autorização inicial do snapshot. | Releitura de sessão e vínculos depois do commit da coleta e novamente depois da renderização. Qualquer horta recusada descarta todo o resultado. |
| Média — interpretação | Prévia somava Atenção e Alerta; PDF apresentava somente Alerta. Inventário vazio também tinha apresentação diferente. Zero alertas podia aparecer mesmo sem limites de leitura registrados. | Indicadores compartilhados no backend; Alerta separado de Atenção; inventário vazio = zero, histórico ausente = null; leituras sem limites recebem aviso de indisponibilidade no resumo PDF. |
| Baixa — desempenho | A autorização executava uma consulta adicional para cada horta, apesar da lista de vínculos já disponível. | Mesma política de autorização por papel aplicada à lista atual de vínculos, sem N+1. Checagens finais também usam lista única. |
| Baixa — robustez | A limpeza de temporários dependia apenas de finally, insuficiente para certos encerramentos fatais do PHP. | Limpeza idempotente também registrada no shutdown. Teste em subprocesso com falha fatal; PDF continua exclusivamente em memória. |

Não foi demonstrado bypass de autorização, SQL Injection, XSS ou leitura externa/local pelo renderizador nos cenários executados. Isso descreve a cobertura observada e não representa garantia de ausência de outras vulnerabilidades.

## Decisões de arquitetura e dados

- Mantidos PDO nativo, sessão, CSRF, auth_api, account_areas, horta_allows e a permissão relatorios.emitir. Nenhuma autorização baseada em identificador de usuário recebido do navegador.
- Perfil de entrada administrador não concede acesso global. Cada horta exige proprietário/gestor. Conforme a política já existente, uma conta de entrada agricultor promovida a gestor pode usar a área administrativa dessa horta; um agricultor exclusivamente operacional continua bloqueado.
- Snapshot REPEATABLE READ/READ ONLY para as informações; autorização revalidada fora dele antes da entrega. Solicitações mistas são rejeitadas integralmente.
- Trinta agregações para as quinze séries disponíveis quando todas as categorias são pedidas: uma por horta e uma global por série. Média global e contagens distintas são calculadas sobre registros-base, sem média de médias ou multiplicação entre entidades.
- Contrato v1 ampliado com indicadores normalizados. Prévia e PDF usam esse mesmo resultado. O PDF consulta novamente a base: mudanças confirmadas entre prévia e emissão podem produzir valores diferentes, explicitados na interface.
- Medições, tarefas e intervenções usam suas datas reais disponíveis; medições utilizam limites gravados na coleta. Origens e unidades são preservadas. Água zero registrada difere de ausência. Quantidades de nutrientes em g e mL não são somadas.
- Inventário atual não é tratado como histórico. Não foram inventados eventos de edição, remoção ou transferência de plantas. Os registros históricos usam o id_horta persistido; não são reatribuídos pela horta atual da planta. Transferências permitidas e transferências bloqueadas por vínculos foram exercitadas.
- Nenhum índice foi adicionado sem comprovação de necessidade. EXPLAIN da contagem de plantas utilizou ix_planta_horta_status, range e Using index. Tabelas históricas de grande volume ainda precisam de medição com a distribuição real antes de eventual migração de índices.

## Limites e comportamento operacional

Configurações e intervalos estão em [Controles de processamento](../apis/RELATORIOS.md#controles-de-processamento) e .env.example. Padrões: 60 coletas e 10 PDFs por conta a cada cinco minutos; uma coleta e um PDF simultâneos; 1.000 grupos na coleta; 200 no PDF; cinco segundos por consulta agregada. Um PDF também consome uma coleta. São controles administrativos, não campos da requisição.

Permanecem os limites de 8.192 bytes de entrada, 50 hortas na coleta, dez por PDF, 366 dias, 3 MiB de HTML, 8 MiB de saída PDF e 60 segundos configurados na geração. O teto de 200 grupos PDF pode ser reduzido por configuração, sem ampliação além do valor validado. Limite excedido gera erro completo e orienta reduzir o escopo.

GET_LOCK foi validado com duas conexões PDO independentes e usuário de banco somente DML. As cotas são gravadas antes da transação somente leitura. Conflitos/erros liberam travas e desfazem transações. A chave AUTH_KEY deve permanecer estável, como já exigido pela autenticação.

## Cenários de segurança e precisão executados

| Grupo | Cobertura efetiva |
|---|---|
| Autenticação/autorização | Visitante; agricultor operacional; administrador sem vínculo; vínculo leitor; seleção mista; IDs manipulados; mesma conta com permissões diferentes; revogação após carregar a lista; sessão expirada; acesso direto a JSON/PDF. A função de checagem final também foi exercitada após remover o vínculo. |
| CSRF | Ausente e inválido, nos dois POSTs. |
| Entrada | Calendário inexistente, formato e datas ausentes, ordem invertida, período excessivo, IDs zero/negativos/booleanos/acima do limite/duplicados/inexistentes, arrays não sequenciais, listas vazias, categorias desconhecidas/duplicadas, campos extras e corpo acima de 8 KiB. Expressões de SQL Injection em identificadores e categorias. |
| PDF | Escape de HTML/PHP em nomes; rede/PHP/JavaScript desativados; protocolos somente data; tentativas reais de URLs HTTP e arquivo local rejeitadas; limites de grupos; arquivo válido, cabeçalhos attachment/no-store, MIME/assinatura no cliente; limpeza normal e em falha fatal; paginação de grupos extensos. |
| Precisão | Uma/múltiplas hortas, vazia, arquivada, plantas ativas/arquivadas/transferidas, Atenção separado de Alerta, limites inicial/final com microssegundos, médias ponderadas, simulações, água zero/ausente, nutrientes em unidades diferentes, níveis desconhecidos, todos os estados de tarefas, aprovações repetidas sem duplicar tarefas distintas, intervenções pela data de realização e registros pela data de criação. |
| Privacidade | Resposta sem hashes, e-mails, autores ou descrições pessoais desnecessárias. Arquivos de serviços/configuração/templates/.env/vendor/banco bloqueados no servidor de desenvolvimento. |
| Interface | Validação, estados vazios/erros, filtro desatualizado, chamadas duplicadas, respostas atrasadas, logout/sessão expirada, revogação, download real, conteúdo falso com MIME PDF, rótulos/teclado e larguras de 320 a 1.440 px. |

Os testes não simulam uma revogação concorrente exatamente no intervalo entre a última checagem e a transmissão dos bytes. Não há como recolher documentos já entregues. A proteção adicionada reduz a janela da autorização inicial e foi exercitada nas verificações indicadas.

## Resultados reais

Ambiente: Windows, PHP 8.2.12, MariaDB 10.4.32 e esquema 1.7.0 importado em instância própria de loopback, porta livre e diretórios descartáveis. Cada suíte de integração usou banco exclusivo vazio e credenciais aleatórias DML. A instância existente do XAMPP não foi alterada. Servidores e fixtures foram encerrados/removidos.

Uma tentativa inicial de importação do banco de testes usou a codificação padrão do Windows, causando falhas em CHECKs com Atenção. A causa foi identificada no ambiente de testes; a importação foi corrigida para UTF-8 e todas as suítes relacionadas foram repetidas. Os testes anteriores não tiveram suas expectativas alteradas para contornar a falha.

| Suíte executada | Verificações aprovadas |
|---|---:|
| relatorios_unit.php | 35 |
| relatorios.py --pdf | 93 |
| relatorios_auditoria.php --executar | 15 |
| relatorios_pdf.php --carga | 20 |
| relatorios_layout.py | 6 |
| relatorios_ui.cjs, frontend completo com API controlada | 49 |
| relatorios_e2e.cjs, sessão/API/MariaDB/Dompdf reais | 9 |
| relatorios_transport.cjs | 10 |
| frontend_integracao.cjs | 9 |
| autenticacao.py | 64 |
| hortas.py | 62 |
| plantas.py | 72 |
| monitoramento.py | 92 |
| infraestrutura.py | 83 |
| colaboracao.py | 50 |
| tarefas.py | 50 |
| operacional.py | 46 |
| equipe.py | 40 |
| integracao.py, fluxos A–E | 43 |
| integridade.php | 24 |
| integridade_tarefas.php | 9 |
| configuracao.php | 18 |
| compatibilidade.php | 8 |

Total: **907 verificações aprovadas**, contando cada suíte somente uma vez, pela execução final; as repetições de investigação não foram somadas. Todos os testes novos listados foram executados. Não ficaram testes novos apenas implementados sem execução.

Além disso: sintaxe de 57 arquivos PHP e 12 scripts JavaScript verificada; git diff --check sem erros de whitespace (avisos preexistentes de conversão LF/CRLF). Os PDFs fictícios de uma/múltiplas hortas, vazio, nomes extensos e carga foram analisados. O teste de carga verifica presença dos cem grupos no consolidado, comparativo e detalhes, além dos limites de coordenadas nas 62 páginas.

### Medições locais de desempenho

| Medição | Resultado observado |
|---|---|
| Todas as categorias, uma versus dez hortas | 48 instruções SQL em ambos os casos, incluindo controles e autorização; sem crescimento por horta |
| Dez hortas, 10.000 plantas atuais, coleta completa | 0,028 s; pico PHP de 2 MiB |
| PDF de resumo no teste com banco | 0,736 s; 1.209.529 bytes; pico PHP de 30 MiB |
| PDF com 200 grupos (100 consolidados e 100 individuais em três hortas) | 3,372 s; 1.363.329 bytes; pico PHP de 104 MiB, sob memory_limit=256M; 62 páginas |
| Consulta controlada com SLEEP(2), timeout=1 | MariaDB interrompeu a consulta com código 1969 |

Tempos variam por máquina. Isso não equivale a teste de milhões de eventos históricos, carga distribuída ou capacidade do Apache em produção.

### Dependências

Composer **2.11.3** obtido pelo canal oficial com SHA-256 verificado. Executado: composer audit --locked --no-dev --format=json, com conexão à base de avisos. Saída: advisories=[], abandoned=[], filter=[], cooldown=[]; código de saída 0. Nenhum aviso foi retornado para o lock consultado nesta data. Isso não certifica ausência de vulnerabilidades futuras ou não catalogadas.

composer validate --no-check-publish: válido, com aviso de licença não definida. composer check-platform-reqs --no-dev: requisitos satisfeitos no processo com GD habilitado. Não foi inventada uma licença para eliminar o aviso. GD foi habilitado apenas nos processos de teste; o PHP global permanece com sua configuração original.

## Reprodução

Prepare uma base **exclusiva**, vazia de usuários, terminada em _test ou _tests; importe database/mariadb/hydroponex_mariadb.sql como UTF-8. Configure HYDROPONEX_DB_* e HYDROPONEX_AUTH_KEY no processo conforme o guia de testes, sem marcador de instalação privada. Não aponte esses comandos para uma instalação real. Use credenciais DML para os testes e Composer instalado fora de public.

```powershell
$phpTeste = 'C:/xampp/php/php.exe'
& $phpTeste tests/relatorios_unit.php
python tests/relatorios.py --executar --pdf --php $phpTeste
& $phpTeste -d extension=gd tests/relatorios_auditoria.php --executar
& $phpTeste -d extension=gd tests/relatorios_pdf.php dist/pdf-tests
& $phpTeste -d extension=gd -d memory_limit=256M -d max_execution_time=60 tests/relatorios_pdf.php --carga dist/pdf-tests
python tests/relatorios_layout.py dist/pdf-tests
node tests/relatorios_transport.cjs
node tests/frontend_integracao.cjs
composer audit --locked --no-dev --format=json
```

Se GD já estiver habilitado no PHP utilizado, retire -d extension=gd para evitar carregamento duplicado. A verificação de layout requer pdfplumber somente no ambiente de testes (python -m pip install pdfplumber); não é dependência do Hydroponex. A inspeção visual usou Poppler. Os arquivos em dist são fictícios, ignorados pelo Git e não são publicados.

Para relatorios_ui.cjs e relatorios_e2e.cjs, siga os pré-requisitos de Edge/Playwright/assets e a conta de duas hortas da [documentação da interface](../apis/RELATORIOS_INTERFACE.md). O teste E2E não usa mocks das APIs; as cópias das bibliotecas CDN servem apenas para tornar os recursos estáticos determinísticos. As regressões relacionadas usam os comandos do [guia de desenvolvimento](README.md), sequencialmente em bases exclusivas. Se o diretório temporário não for gravável, configure session.save_path, sys_temp_dir e upload_tmp_dir apenas no processo de teste, fora de public/htdocs. Preserve UTF-8 ao importar o SQL via subprocessos no Windows.

## Arquivos desta revisão

Criados:

- public/php/services/report_controls.php
- public/php/services/report_indicators.php
- tests/relatorios_auditoria.php
- tests/relatorios_layout.py
- docs/desenvolvimento/AUDITORIA_RELATORIOS.md

Modificados sobre a implementação das etapas anteriores:

- public/php/services/reports.php e report_pdf.php
- public/php/templates/reports/report.php
- public/assets/js/relatorios.js
- tests/relatorios.py, relatorios_unit.php, relatorios_pdf.php e relatorios_ui.cjs
- .env.example e README.md
- docs/apis/RELATORIOS.md, RELATORIOS_PDF.md e RELATORIOS_INTERFACE.md
- docs/desenvolvimento/RELATORIOS.md e README.md

Os demais arquivos que já estavam alterados antes da auditoria foram preservados. Não foram executados commit ou push.

## Limitações, pendências e riscos remanescentes

1. Apache global e instalação Windows publicada não foram executados nesta revisão. Os bloqueios HTTP foram testados no router; regras Apache foram inspecionadas. A validação final nessa forma de publicação depende dos testes locais com a configuração efetivamente instalada, inclusive GD/Composer e permissões de temporários.
2. A execução real foi MariaDB 10.4.32. O caminho MySQL 8 do timeout foi implementado e inspecionado, mas não foi executado; o teste de compatibilidade de versões não substitui essa integração.
3. Não há auditoria completa de alterações/transferências de plantas nem de infraestrutura no modelo atual. Alterações diretas no banco, transferências administrativas fora das APIs ou eliminação de eventos podem tornar o histórico incompleto. Uma evolução futura exige eventos/snapshots transacionais; não recupera o passado não registrado.
4. A igualdade entre prévia e PDF pressupõe a mesma base de dados e filtros; cada emissão consulta um novo snapshot autorizado. A interface avisa que os dados podem mudar. Não foi criado armazenamento de relatórios ou congelamento de snapshots.
5. A trava concorrente foi testada entre conexões independentes e o download no Edge. Não foi realizado ensaio de centenas de sessões simultâneas/Apache, nem de grande volume em todas as tabelas históricas. Cotas por conta não substituem limites globais de trabalhadores, conexões, memória e espaço do servidor.
6. Limpeza em falha fatal PHP foi executada. Não foi simulado encerramento forçado pelo sistema operacional; esse caso pode deixar cache temporário de fontes. Os documentos de produção não são persistidos em disco. Proteja o diretório temporário por permissões do sistema operacional.
7. As bibliotecas CDN preexistentes e leitores de tela/dispositivos físicos não receberam auditoria de dependências ou validação exaustiva. Composer cobriu as dependências PHP fixadas no lock, na data indicada. Repetir a auditoria periodicamente e antes de atualizar dependências.
8. Instalação limpa e integridade foram exercitadas em bases descartáveis. A cadeia completa do instalador/atualizador e restauração de backups de uma máquina antiga não foram reexecutadas: esta revisão não altera esquema nem exige migração. Publicar o conjunto coerente de arquivos do módulo e manter a configuração privada existente.
