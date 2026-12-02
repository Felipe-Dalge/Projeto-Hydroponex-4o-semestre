# Central de Relatórios — Etapa 1

Backend de agregação sem interface, PDF ou persistência de relatórios. O esquema continua **1.7.0**; não há migração. O contrato JSON é a entrada prevista para uma futura prévia e um renderizador PDF. Não há dependência de bibliotecas adicionais.

## Análise do modelo existente

Foram consultados README, arquitetura, documentação de autenticação/colaboração, hortas, plantas, infraestrutura, monitoramento e tarefas, esquema MariaDB e migrações 002–008, além dos serviços correspondentes. Não foi localizado AGENTS.md no repositório.

| Origem existente | Temporalidade e limites |
|---|---|
| planta | Estado atual, criado_em, atualizado_em e arquivada_em. Não existe trilha de cada alteração, transferência ou status anterior. A importação também pode ter preenchido criado_em. |
| importacao_json | Payload original de uma importação, não uma auditoria contínua. Não é utilizado para fabricar alterações. |
| monitoramento + monitoramento_sensor | Horário da medição e snapshots de valor, tipo, unidade e limites. registrado_em pode ser NULL no legado. |
| consumo_agua | Data do consumo, litros e origem. Não comprova cobertura diária; referencia_solo_l é estimativa e não entra como consumo real. |
| reservatorio_nutriente | Quantidade, unidade e aplicado_em. Nome do nutriente é catálogo atual; não há origem/sinalização de simulação própria nessa tabela. |
| reservatorio, estrutura e sensor | Configuração/estado atual. atualizado_em do reservatório não é uma série histórica. |
| horta_tarefa | Criação registrada e estado atual; concluida_em pode ser limpa ao reabrir. Não se utiliza a conclusão atual como histórico completo. |
| tarefa_historico | Eventos auditados a partir da migração 008. O evento migracao registra somente o estado conhecido na migração e fica separado das ações. |
| horta_registro | Observação/intervenção com criado_em, data do registro, sem campo separado da realização. |
| tarefa_intervencao | realizada_em e registrado_em distintos; o relatório filtra pela realização. |

O serviço não fornece uma fotografia retrospectiva completa da horta. Plantas transferidas só aparecem no inventário da horta atual. Arquivadas são contadas separadamente e excluídas dos alertas atuais. Não são inferidos eventos de transferência, edição, criação agronômica ou mudança de status.

## Autenticação e autorização

As entradas públicas do serviço, reports_generate e reports_gardens, exigem sessão por require_authenticated_user. Nenhum identificador de usuário é recebido do cliente.

A capacidade administrativa segue account_areas: perfil de entrada administrador OU vínculo proprietário/gestor numa horta ativa. A área escolhida no frontend e usuario.tipo não autorizam a operação.

A ação **relatorios.emitir** usa HORTA_ADMIN_ROLES (proprietario, gestor). Cada horta é validada contra os vínculos atuais retornados por auth_accessible_gardens, com a mesma política de garden_access, inclusive quando a conta possui perfil administrador. A lista é consultada uma vez por verificação de acesso, evitando consultas adicionais por horta. Agricultores e leitores não emitem para a horta em que têm somente esses papéis. Uma conta de entrada agricultor promovida a gestor mantém a capacidade administrativa que o projeto já lhe concede.

Hortas ausentes, arquivadas ou sem vínculo recebem 404 genérico; vínculo sem permissão recebe 403. Toda a seleção é rejeitada caso uma horta seja inválida, sem resultado parcial. Revogação é revalidada em cada emissão.

O relatório usa uma transação própria REPEATABLE READ, READ ONLY: sessão/permissões e consultas são verificadas dentro do mesmo snapshot. Depois do commit, os vínculos e a sessão são relidos fora do snapshot. O PDF também repete a verificação depois de renderizar e antes da resposta. Uma revogação percebida nessas verificações descarta o resultado inteiro. Não existe autorização reutilizável no cliente. A verificação final não constitui bloqueio transacional sobre a transmissão HTTP: revogações posteriores à última verificação não permitem recolher bytes já entregues.

## Rotas

### GET php/api/relatorios.php

Lista somente hortas nas quais a conta pode emitir e os identificadores das categorias:

~~~json
{
  "success": true,
  "data": [{"id_horta": 1, "nome": "Horta A"}],
  "categorias": ["resumo_geral", "alteracoes_plantas", "plantas_alerta", "monitoramento", "consumo_agua", "aplicacoes_nutrientes", "infraestrutura", "tarefas", "registros_operacionais"]
}
~~~

### POST php/api/relatorios.php

Exige Content-Type: application/json e X-CSRF-Token da sessão existente. Embora somente leia o banco, o POST exige CSRF como defesa adicional. Não grava um relatório.

~~~json
{
  "hortas": [1, 2],
  "data_inicial": "2026-11-01",
  "data_final": "2026-11-30",
  "categorias": ["resumo_geral", "monitoramento", "consumo_agua", "tarefas"]
}
~~~

- Datas civis no formato exato AAAA-MM-DD, em UTC, de 1900-01-01 até 9998-12-31.
- Período crescente de 1 a 366 dias. O dia final é inclusivo: SQL usa início às 00:00 e fim exclusivo às 00:00 do dia seguinte, incluindo microssegundos do último dia.
- De 1 a 50 hortas, array sequencial, IDs válidos sem repetição. IDs são normalizados/ordenados; zeros, booleanos e expressões SQL são recusados.
- De 1 a 9 categorias reconhecidas, sem repetição. Todas as categorias devem ser solicitadas explicitamente.
- Campos desconhecidos, inclusive id_usuario, são recusados. Nenhuma das rotas aceita parâmetros na URL.
- Métodos diferentes recebem 405; entrada inválida, 422; sessão ausente/inválida, 401; CSRF/papel insuficiente, 403. Falhas internas seguem auth_api, sem mensagem SQL, credenciais ou stack trace na resposta.

## Contrato hydroponex.relatorios.v1

~~~text
data
  contrato: "hydroponex.relatorios.v1"
  emitido_em: instante UTC ISO 8601
  filtros: hortas, categorias, data_inicial, data_final,
           inicio_utc, fim_exclusivo_utc, dias, fuso
  consolidado:
    total_hortas: inteiro
    indicadores: mapa de rotulo, valor, status e natureza
    categorias:
      categoria_solicitada:
        series:
          nome_da_serie:
            natureza: estado_atual | historico_registrado | marco_migracao
            status: com_registros | sem_registros
            base_temporal: coluna usada no filtro ou null no estado atual
            registros: quantidade de linhas da fonte
            linhas: agregados e suas dimensões
  hortas:
    - id_horta, nome_atual, indicadores, categorias (mesma estrutura do consolidado)
  notas: ressalvas de interpretação
~~~

alteracoes_plantas é a exceção explícita: status=indisponivel, natureza=historico_indisponivel, registros=null e motivo, tanto no consolidado quanto em cada horta. Não há uma lista de alterações vazia que pudesse ser interpretada como “nenhuma alteração ocorreu”.

Uma série sem linhas observadas tem registros=0, status=sem_registros e linhas=[]. Isso significa ausência na base, não quantidade real zero. Um consumo medido de zero tem registros=1 e volume_l="0.000". Valores desconhecidos dentro de uma série existente permanecem null, por exemplo nivel_informado_l quando nenhum nível foi informado.

Contagens são inteiros. DECIMAL, SUM e AVG permanecem strings do PDO/MariaDB para evitar perda de precisão em consumidores. Dimensões preservam os tipos retornados pelo PDO. Nomes de hortas e nutrientes são rótulos atuais, explicitamente informados nas notas; não são nomes históricos.

O campo aditivo `indicadores` é calculado em report_indicators.php e utilizado pela prévia e pelo PDF: plantas_ativas, plantas_alerta (somente status Alerta), medicoes, tarefas, intervencoes_horta e intervencoes_tarefas. Cada item contém rotulo, valor, natureza e status (disponivel, sem_registros, indisponivel ou nao_selecionado). Inventário atual vazio permite contagem zero; histórico ausente tem valor null. Atenção continua presente, separadamente, nas séries detalhadas. O frontend apresenta esses valores sem recalculá-los.

## Consultas e indicadores

O catálogo SQL em reports_sources é fixo. Somente a quantidade de placeholders IN muda, após validar os IDs. Todas as consultas usam prepare/execute e filtros parametrizados, sem interpolar campos, unidades, datas ou expressões do cliente.

Cada série é consultada duas vezes: por horta e no escopo consolidado. São consultas sobre as mesmas linhas-base. Não se calcula média de médias nem se somam contagens DISTINCT locais como se fossem globais. As séries não são ligadas entre si por joins que multiplicariam plantas por tarefas/leituras.

| Categoria / série | Fonte e consulta |
|---|---|
| resumo_geral / hortas | COUNT de hortas, quantidade de áreas conhecidas e SUM das áreas informadas; estado atual. |
| resumo_geral / plantas | COUNT total, COUNT de ativas e arquivadas; estado atual. |
| alteracoes_plantas | Sem consulta histórica inventada; indisponibilidade explícita. |
| plantas_alerta / plantas | Ativas em Atenção/Alerta, agrupadas pelo status atual, sem filtro temporal. |
| monitoramento / leituras | Join por id_monitoramento + id_horta; filtro m.data_hora; dimensões tipo_medicao, unidade e origem; COUNT, coletas/sensores distintos, MIN/MAX/AVG, limites conhecidos e leituras fora dos limites gravados na coleta. |
| consumo_agua / consumos | Filtro data_consumo; dimensões origem; COUNT de registros/dias e SUM volume_l. |
| aplicacoes_nutrientes / aplicacoes | Join por reservatório para o escopo da horta; filtro aplicado_em; dimensões id_nutriente, nome atual e unidade; COUNT e SUM quantidade. |
| infraestrutura / reservatorios | COUNT, SUM de capacidade, níveis conhecidos e soma somente dos níveis informados; estado atual. |
| infraestrutura / estruturas | COUNT e SUM de qnt_unidade; estado atual. |
| infraestrutura / sensores | COUNT por status atual. |
| tarefas / criadas | COUNT pelo criado_em registrado da tarefa. Não usa estado atual para classificar a tarefa no passado. |
| tarefas / eventos | COUNT por evento em tarefa_historico.criado_em, excluindo migracao. |
| tarefas / marcos_migracao | COUNT somente do evento migracao, sem tratá-lo como criação ou trabalho. |
| tarefas / situacao_atual | COUNT por estado atual de todas as tarefas da horta, independentemente do período. |
| registros_operacionais / registros_horta | COUNT por tipo e criado_em de horta_registro. |
| registros_operacionais / trabalho_tarefas | COUNT por tipo e realizada_em de tarefa_intervencao, mesmo que registrado posteriormente. |

Estado atual sempre significa o snapshot da emissão, inclusive ao solicitar um período passado. Alertas de sensores usam os limites gravados na leitura, nunca limites atuais do cadastro. Uma leitura sem limites permanece sem classificação de normalidade; com_limites permite medir essa lacuna.

Simulações são mantidas em grupos separados. Não some origens para rotular um total como real. Leituras importadas não ganham origem sensor por inferência. Aplicações de nutrientes não têm origem/simulação no esquema, portanto não recebem classificação inventada.

Dias de consumo contam dias observados, não cobertura garantida. No consolidado, o mesmo dia em duas hortas conta uma vez em dias_com_registro, enquanto registros conta ambos; não somar os DISTINCT locais. Unidades de nutrientes permanecem separadas (inclusive g/mg e L/mL). Não se somam unidades incompatíveis.

Eventos de tarefas são ações: aprovações/reaberturas não são tarefas distintas e uma mesma tarefa pode ter múltiplas ações. O relatório não tenta reconstruir estado ao final do período a partir de uma auditoria que pode ter começado apenas na migração. Os JSON de detalhes de auditoria não são retornados, evitando expor justificativas pessoais, responsáveis e snapshots que não são necessários aos indicadores.

Registros de horta e trabalho em tarefas ficam em fontes separadas para evitar dupla contagem de um trabalho anotado nos dois lugares. Descrições, nomes/e-mails de pessoas, IDs de autores, hashes, tokens, payloads de importação e credenciais não são selecionados.

## Limitações e evolução

- Não existe auditoria de alterações/transferências de plantas nem histórico de configurações da infraestrutura. Uma evolução futura deve registrar eventos/snapshots transacionais com origem/destino, autor, data e valores anteriores/novos. Isso não recuperará retrospectivamente o que nunca foi registrado.
- Eventos existentes não asseguram que todo o período foi observado. Alterações diretas SQL não têm auditoria universal e os relatórios não são documentos assinados ou invioláveis.
- SUM de áreas, níveis e outras medidas só soma valores conhecidos: áreas_conhecidas/niveis_conhecidos devem acompanhar a interpretação. Null nunca é substituído por zero.
- Os índices de monitoramento e consumo já começam pela horta/data; outras fontes não possuem um índice ideal por horta/data. Não foi criada migração sem medição de necessidade. Se o volume crescer, avaliar EXPLAIN e índices como (id_horta,criado_em)/(id_horta,realizada_em) nas tabelas operacionais/auditoria e (id_reservatorio,aplicado_em) nas aplicações, conforme plano de execução.
- Não há paginação de eventos: são agregados, não extratos. A coleta aplica orçamento de grupos com sentinela e tempo máximo por consulta; excesso rejeita integralmente. Os limites e medições estão na [auditoria](../desenvolvimento/AUDITORIA_RELATORIOS.md).
- Não há UI, PDF, armazenamento de documentos, seleção automática de período/fuso local nem migração nesta etapa.

## Arquivos e testes

Criados: public/php/services/reports.php, public/php/api/relatorios.php, tests/relatorios_unit.php, tests/relatorios.py e este documento.

Modificados: public/php/config/permissions.php (ação por horta), README principal, docs de arquitetura/permissões e guia de testes.

Unitários sem banco:

~~~powershell
C:/xampp/php/php.exe tests/relatorios_unit.php
~~~

Integração: base MariaDB 10.4.32 exclusiva, esquema 1.7.0, vazia de usuários, nome terminado em _test/_tests. Configure as variáveis PDO e HYDROPONEX_AUTH_KEY de 64 hexadecimais no processo, com uma conta de teste DML. Não use dados da instalação.

~~~powershell
python tests/relatorios.py --executar --php C:/xampp/php/php.exe
~~~

A suíte reutiliza o cliente HTTP existente, cria servidor PHP/sessões em pasta temporária, cria as fixtures por APIs e SQL parametrizado e remove somente seus registros ao terminar. A instância usada na validação foi criada e encerrada separadamente, sem tocar no banco XAMPP em uso. [Resultados desta etapa](../desenvolvimento/RELATORIOS.md)

## Download PDF

A etapa seguinte acrescenta POST relatorios_pdf.php, usando este mesmo serviço. O contrato recebe aditivamente responsavel.nome (nome do administrador autenticado) e tarefas_distintas nos grupos de eventos. Os demais autores e dados pessoais não são retornados. [Contrato do PDF, instalação e testes](RELATORIOS_PDF.md).

## Interface administrativa

A página index.html#relatorios consome este contrato e o endpoint PDF. GET retorna também limites derivados das constantes de validação: dias, hortas, hortas_pdf, data_min e data_max. Nenhum cálculo de domínio foi transferido ao navegador. [Uso, arquivos e testes da interface](RELATORIOS_INTERFACE.md).

## Controles de processamento

Os POSTs têm corpo máximo de 8.192 bytes. Além de 50 hortas/366 dias (10 hortas no PDF), há cotas persistentes por conta e travas no MariaDB/MySQL. Uma conta processa no máximo uma coleta e um PDF simultaneamente, inclusive usando sessões diferentes. O PDF mantém sua trava até a revalidação final e também consome uma coleta.

| Configuração privada ou variável de ambiente | Padrão | Intervalo aceito |
|---|---:|---:|
| HYDROPONEX_REPORT_DATA_REQUESTS | 60 por 300 segundos | 1–1.000 |
| HYDROPONEX_REPORT_PDF_REQUESTS | 10 por 300 segundos | 1–1.000 |
| HYDROPONEX_REPORT_MAX_GROUPS | 1.000, somando consolidado e individuais | 1–5.000 |
| HYDROPONEX_REPORT_PDF_ROWS | 200, mesmo critério | 1–200 |
| HYDROPONEX_REPORT_QUERY_SECONDS | 5 por consulta agregada | 1–30 |

Não são parâmetros HTTP. Valores inválidos falham com 503. Instalações com marcador privado devem acrescentar os valores como strings ao JSON privado existente, fora de htdocs, preservando as credenciais e a chave. Sem marcador, usam-se as variáveis de ambiente de .env.example (PHP não carrega .env automaticamente). Não é necessária migração: auth_limite já existe.

409 indica emissão simultânea; 429 inclui Retry-After; 413 indica orçamento excedido, sem dados parciais; 503 também cobre consultas que excederam o tempo. MariaDB usa SET STATEMENT max_statement_time; MySQL usa MAX_EXECUTION_TIME. A implementação MySQL não foi executada nesta auditoria. Os limites não substituem os controles de recursos e conexões do servidor. [Resultados atuais](../desenvolvimento/AUDITORIA_RELATORIOS.md).
