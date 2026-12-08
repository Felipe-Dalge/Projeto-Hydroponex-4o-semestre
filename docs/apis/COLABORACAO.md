# Perfis, papéis e colaboração

> Contrato 1.9: [modalidades, visões e convites técnicos](VISOES.md).


> Atualização 1.8.0: funções combináveis e visão técnica; [contrato atual, compatibilidade e permissões](PERFIS_MULTIFUNCIONAIS.md). As migrações antigas descritas abaixo permanecem como histórico.


A conta possui uma ou mais funções normalizadas em usuario_perfil. A função administrador permite criar hortas próprias; agricultor e técnico recebem acesso compartilhado por vínculo autorizado. perfil_entrada guarda apenas a função inicial para compatibilidade com clientes anteriores. usuario.tipo permanece informativo. As áreas e a matriz por horta são independentes dessas funções.

## Área e autorização

O servidor oferece a área administrativa às contas que podem criar hortas ou têm vínculo de proprietário ou gestor em uma horta ativa. A área do agricultor está disponível ao perfil agricultor e a contas com pelo menos um vínculo ativo. Na área operacional, a interface prioriza o trabalho na horta e as tarefas próprias.

A área é gravada na sessão e pode ser alterada sem novo login quando as áreas estão disponíveis. O backend usa o papel vigente em `usuario_horta` e o escopo da horta para cada ação. Ao perder o último vínculo administrativo, uma conta que entrou como agricultor volta à área operacional na próxima consulta ao perfil.

A visão técnica pode ser disponibilizada pela função técnico ou pelo vínculo técnico, sem acesso irrestrito aos recursos. A base de navegação não inclui ainda um dashboard técnico completo.

## Matriz de permissões por horta

| Ação | Proprietário | Gestor | Agricultor | Leitor |
| --- | --- | --- | --- | --- |
| Consultar horta, plantas, culturas, infraestrutura, leituras, alertas e registros | Sim | Sim | Sim | Sim |
| Editar horta e gerenciar plantas, vínculos de culturas, equipamentos e sensores | Sim | Sim | — | — |
| Registrar leituras, vincular nutrientes a sensores e registrar aplicações | Sim | Sim | — | — |
| Excluir horta quando os vínculos permitirem | Sim | — | — | — |
| Emitir e revogar convites, alterar papéis e revogar acessos | Sim | — | — | — |
| Atribuir tarefas e atualizar tarefas da horta | Sim | Sim | — | — |
| Emitir relatórios da horta | Sim | Sim | — | — |
| Consultar e atualizar tarefas atribuídas à própria conta | Sim | Sim | Sim | — |
| Registrar observações e intervenções | Sim | Sim | Sim | — |
| Aprovar tarefa em verificação, corrigir, reabrir ou cancelar com justificativa | Sim | Sim | — | — |

O papel técnico consulta o contexto da horta, sensores, medições e registros; inspeções/manutenções/calibrações são permitidas. Mudanças de limites/estado exigem concessões separadas do proprietário. As operações agrícolas/administrativas da matriz abaixo não são concedidas ao técnico. [Matriz técnica completa](PERFIS_MULTIFUNCIONAIS.md#papel-técnico-e-concessões).

Na tarefa, iniciar e registrar trabalho exige ser o responsável atual. Proprietários e gestores consultam as tarefas da horta e administram sua atribuição, mas precisam atribuir a si mesmos para executá-las. A área escolhida no navegador mantém as permissões do vínculo. [Regras detalhadas](TAREFAS.md)

O proprietário pode gerenciar os papéis gestor, agricultor, leitor e técnico. A propriedade fica protegida nas operações de convite e gestão de membros. A transferência de plantas exige autorização administrativa nas duas hortas. Catálogos pessoais sem horta no endereço exigem acesso à área administrativa e preservam as regras de autoria. Com horta indicada, operações de escrita exigem permissão administrativa nessa horta.

## Fluxo na interface

1. No cadastro, selecione uma ou mais funções. No login, escolha a área ou mantenha a opção que usa a área disponível da conta.
2. Como proprietário, abra **Equipe** na área administrativa, informe o e-mail e selecione as hortas. O sistema envia o convite por SMTP. [Fluxo e rotas da Equipe](EQUIPE.md)
3. Na conta convidada, abra o link do e-mail e confira as hortas antes de aceitar. Quem recebeu um código manual em versão anterior pode aceitá-lo em **Trabalho na horta** enquanto estiver válido.
4. Proprietários e gestores podem atribuir tarefas a membros operacionais, inclusive a si mesmos. O responsável inicia o trabalho e solicita verificação. A gestão pode aprovar, pedir correções ou cancelar com justificativa. Agricultores veem apenas as tarefas que receberam. [Gestão de tarefas](TAREFAS.md)
5. Use **Observações e intervenções** para registrar o trabalho realizado. Esses registros ficam no histórico da horta e mantêm a autoria. A exclusão de uma conta continua preservando o histórico por meio do registro anonimizado do autor.

## APIs JSON

As rotas abaixo são relativas a `php/api/`. Escritas usam sessão e `X-CSRF-Token`, conforme o [contrato de autenticação](AUTENTICACAO.md). Cadastro e login também validam CSRF.

| Rota e método | Corpo ou escopo |
| --- | --- |
| `POST auth/cadastro.php` | Campos existentes e `perfis` (lista não vazia das três funções); `perfil_entrada` singular permanece para clientes anteriores, sem enviar os dois contratos juntos. |
| `POST auth/login.php` | E-mail, senha e `area` opcional com `administrativa`, `agricultor` ou `tecnica`. Uma área indisponível recebe `403`. |
| `GET auth/me.php` | Inclui `perfis`, `perfil_entrada`, `area`, `areas`, `pode_criar_horta` e vínculos vigentes. |
| `PATCH auth/area.php` | `area`. Atualiza a área da sessão após verificar a disponibilidade. |
| `GET convites.php?horta=ID` | Lista códigos legados para o proprietário. |
| `PATCH convites.php` | `codigo` legado. A horta e o papel vêm do convite validado. |
| `DELETE convites.php?horta=ID` | `id_convite` para revogar um código legado. |
| `GET membros.php?horta=ID` | Lista membros para o proprietário. |
| `PATCH membros.php?horta=ID` | `id_usuario`, `papel` e `permissoes_tecnicas` opcionais, autorizados pelo proprietário. |
| `DELETE membros.php?horta=ID` | `id_usuario` do membro cujo acesso será revogado. |
| `GET tarefas.php?horta=ID` | Lista tarefas conforme o papel. Proprietários e gestores também recebem a lista de responsáveis elegíveis. |
| `POST tarefas.php?horta=ID` | `titulo` obrigatório. Responsável, planta, descrição, prioridade, prazo e origem do problema conforme o contrato de tarefas. |
| `PATCH tarefas.php?horta=ID` | `id_tarefa`, `versao`, `acao` e justificativa quando exigida. Ações e transições conforme o contrato de tarefas. |
| `GET registros.php?horta=ID` | Lista o histórico de observações e intervenções na horta. |
| `POST registros.php?horta=ID` | `tipo` com observação/intervenção ou inspeção/manutenção/calibração conforme o papel; `descricao`, planta/sensor opcionais da mesma horta. Autoria da sessão. |

As rotas de horta retornam `404` para quem não tem vínculo e `403` para quem tem vínculo, mas não possui a permissão solicitada. A atualização de tarefas de agricultor usa a horta, o identificador da tarefa e a conta responsável no filtro da consulta. Convites inválidos, expirados, revogados, consumidos ou destinados a outra conta recebem `404`.

## Atualizar uma instalação

A atualização exige o schema 1.8.0. Em uma base 1.6.0, aplique 008 e 009; em 1.7.0, somente 009, com backup e manutenção antes da publicação. [Guia de migração](../banco-de-dados/MIGRACAO_MARIADB.md)

Para verificar os fluxos em uma base descartável, execute `python tests/colaboracao.py --executar --php C:/xampp/php/php.exe`. [Configuração dos testes](../desenvolvimento/README.md)

A emissão de relatórios exige relatorios.emitir em cada horta selecionada e capacidade administrativa no backend. Perfil administrador não substitui o vínculo individual. [Contrato e interpretação dos dados](RELATORIOS.md)
