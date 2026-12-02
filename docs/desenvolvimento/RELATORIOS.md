# Validação da Central de Relatórios — Etapa 1

Este documento registra a execução histórica da primeira etapa. A validação atual, com interface/PDF, correções de segurança e regressões ampliadas, está na [Auditoria da Central de Relatórios](AUDITORIA_RELATORIOS.md).

Entrega em 01/12/2026. Backend de consulta/agregação, sem UI, PDF, alteração do esquema ou dependência adicional. Não houve commit, merge ou push nesta etapa.

## Implementação

- public/php/services/reports.php: entradas autenticadas reports_gardens/reports_generate, validação de seleção/período, autorização por horta, catálogo fechado de consultas, snapshot e contrato versionado.
- public/php/api/relatorios.php: GET das hortas emitíveis e categorias; POST com sessão/CSRF para obter o contrato.
- public/php/config/permissions.php: ação relatorios.emitir somente para proprietário/gestor.
- tests/relatorios_unit.php e tests/relatorios.py: validações sem banco e integração HTTP/MariaDB.
- README.md, docs/arquitetura/README.md, docs/apis/COLABORACAO.md e docs/desenvolvimento/README.md: descoberta, arquitetura, permissão e comandos.
- docs/apis/RELATORIOS.md: fontes, consultas, semântica temporal, contrato e limitações; este arquivo: execução e resultados.

O serviço usa a definição administrativa existente em account_areas e garden_access em cada horta, inclusive para um perfil de entrada administrador. Não aceita a identidade do cliente. Não duplica o cadastro de roles ou a autenticação.

O consolidado é recalculado diretamente das fontes com o mesmo escopo: médias são ponderadas pelas leituras originais, unidades/origens ficam separadas e joins não multiplicam entidades independentes. As leituras individuais e globais ocorrem numa transação REPEATABLE READ, READ ONLY.

## Execução real

Ambiente Windows com PHP 8.2.12, MariaDB 10.4.32 e schema 1.7.0. Foi inicializada uma instância MariaDB descartável em diretório temporário, porta livre e acesso somente loopback. A conta utilizada pelas suítes tinha somente SELECT/INSERT/UPDATE/DELETE no banco exclusivo. As contas HTTP passaram por cadastro/login reais; seus perfis/vínculos foram verificados no backend. Servidores foram encerrados após a execução.

| Teste | Resultado obtido |
|---|---|
| tests/relatorios_unit.php | 30 verificações aprovadas |
| tests/relatorios.py | 45 verificações aprovadas |
| tests/colaboracao.py | 50 verificações aprovadas |
| tests/tarefas.py | 50 verificações aprovadas |
| tests/operacional.py | 46 verificações aprovadas |
| tests/configuracao.php | 18 verificações aprovadas |
| tests/compatibilidade.php | 8 verificações aprovadas |
| tests/frontend_integracao.cjs | 9 verificações aprovadas |
| Sintaxe PHP dos novos arquivos e compilação Python | Sem erros |
| git diff --check | Sem erros |

Total: **256 verificações automatizadas aprovadas**, além das verificações de sintaxe/whitespace.

## Casos da etapa

- Datas reais, ano bissexto, ordem, máximo de 366 dias e fim inclusivo até 23:59:59.999999. O dia seguinte é excluído.
- Hortas vazias/múltiplas, normalização de IDs, booleanos, duplicatas, categorias desconhecidas e tentativa de SQL injection.
- Visitante, CSRF ausente, métodos/parâmetros indevidos, administrador sem vínculo, administrador leitor, seleção mista sem retorno parcial e conta com papéis diferentes por horta.
- Gestor com perfil de entrada agricultor recebe a capacidade administrativa existente; agricultor sem vínculo administrativo não recebe. Revogação e horta arquivada são verificadas novamente em nova emissão.
- Transferência real pela API existente, inventário atual de destino, planta arquivada separada, alerta atual excluindo arquivadas e histórico de plantas declarado indisponível.
- Média global ponderada, snapshots de limites diferentes dos limites atuais, simulação separada e consistência entre contagens individuais/consolidado.
- Zero de água registrado versus ausência; soma decimal exata; g e mL separados; nível desconhecido mantido null.
- Auditoria de tarefas, reabertura como ação, marco de migração separado e situação atual independente do período.
- Intervenção realizada dentro do período e registrada depois; separação entre trabalho de tarefa e registros de horta.
- Resultado sem e-mail, hashes, autores, credenciais ou descrições livres de pessoas.
- Regressões de tarefas, colaboração e operação, além de acesso às APIs preexistentes de horta/planta após emitir.

## Ajustes do ambiente de teste

O ambiente restrito não permitia gravar sessões no C:/xampp/tmp da configuração global. Os testes passaram a utilizar sessão temporária própria. Caminhos temporários continham #, que exige aspas no valor INI passado ao PHP; isso foi corrigido na suíte nova, sem alterar o PHP global.

Na primeira tentativa das regressões, o teste de intervenção grande de tarefas recebeu resposta inválida por causa das pastas temporárias do PHP inacessíveis. A execução foi repetida com session.save_path, sys_temp_dir e upload_tmp_dir direcionados a diretórios temporários graváveis somente no processo de testes. Depois dessa correção ambiental, as três regressões passaram integralmente. Nenhuma regra ou validação de produção foi relaxada.

## Limites e próximos passos

Não existe histórico geral de edições/transferências/estados de plantas nem de infraestrutura. O relatório não preenche essa lacuna com atualizado_em, snapshot de importação ou estado atual. Futuramente será necessário registrar eventos transacionais com valores anteriores/novos; dados antigos não poderão ser recuperados por inferência.

Não foram executados benchmark de carga, avaliação EXPLAIN em base volumosa, teste de entrega PDF, teste de interface ou regressão de todos os módulos existentes. As únicas execuções declaradas estão na tabela. Os limites iniciais de seleção/período e consultas agregadas contêm o escopo, sem comprovar desempenho para qualquer volume.

O histórico pode ser parcial, ter dados legados e receber correções diretas no banco sem auditoria geral. O contrato informa base temporal, estado atual, ausência de registros e indisponibilidade separadamente. Não é uma reconstrução integral e inviolável do passado.

Para reproduzir, siga os comandos e a preparação de base descartável em [contrato de relatórios](../apis/RELATORIOS.md). Em ambientes que exigem temporários customizados, configure-os apenas no processo de teste; não use diretório público para sessões.
