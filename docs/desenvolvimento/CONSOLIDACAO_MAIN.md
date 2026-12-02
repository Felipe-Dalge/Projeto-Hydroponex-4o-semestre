# Consolidação do Hydroponex e descontinuação do Diário de Campo

Manutenção de 02/12/2026. Este é um registro histórico de remoção: **o Diário de Campo não é uma funcionalidade disponível nesta versão**. O inventário atual está no README principal. Os commits anteriores permanecem no histórico Git.

## Diagnóstico e classificação

Estado inicial: main e origin/main em 8cecb4c; branch atividade/sif072-diario-campo em 515de38, um commit à frente de sua referência remota b98b485. A main não tinha commits exclusivos após consultar o GitHub. Quatro commits exclusivos de desenvolvimento foram preservados: a48d287, 03f5af0, b98b485 e 515de38. Não havia AGENTS.md aplicável.

Havia 19 arquivos rastreados modificados e 23 arquivos novos relevantes ainda sem commit. Todos os 42 foram preservados em **dcc3d1f — feat: integrate reporting center and security audit**, incluindo a Central de Relatórios, PDF, auditoria de segurança, interfaces, documentação, Composer e requisitos de instalação. Nenhum arquivo de configuração privada foi incluído.

| Categoria | Tratamento |
|---|---|
| Exclusiva do módulo removido | Cinco arquivos em public/pi_diario_campo e tests/diario_campo.cjs removidos. A documentação acadêmica exclusiva estava nessa pasta. Não havia imagens exclusivas ativas: a captura e o roteiro antigos já haviam sido retirados em 515de38, mas continuam recuperáveis pelo histórico. |
| Independente | Autenticação, usuários, hortas, plantas/culturas, infraestrutura, reservatórios, água/nutrientes, sensores/monitoramento, dashboards, colaboração/equipe/convites, permissões, painel operacional, tarefas/intervenções/registros, relatórios/PDF, segurança e funcionalidades parciais preservados. |
| Compartilhada | Retirados somente três links do index principal, mantendo o restante da interface. A variável de escolha do navegador do teste de relatórios foi generalizada para HYDROPONEX_TEST_BROWSER. A comparação de publicação do atualizador passou a detectar arquivos obsoletos no destino. |

## Arquivos da remoção

Excluídos:

- public/pi_diario_campo/index.html
- public/pi_diario_campo/js/script.js
- public/pi_diario_campo/css/styles.css
- public/pi_diario_campo/README.md
- public/pi_diario_campo/docs/ai-usage-log.md
- tests/diario_campo.cjs

Integrações retiradas: links do menu desktop, menu móvel e barra do painel operacional. Não foram removidos registros operacionais, observações, inspeções existentes no modelo, tarefas ou intervenções.

Modificados: public/index.html; scripts/update-hydroponex.ps1; tests/relatorios_ui.cjs; README.md; docs/arquitetura/README.md; docs/desenvolvimento/README.md e ATUALIZADOR.md; docs/instalacao/ATUALIZACAO_XAMPP.md e INSTALACAO_XAMPP.md.

Criados: tests/estrutura.py, tests/publicacao.ps1 e este registro. A busca no código public/scripts/database não encontrou referências ativas ao módulo. As menções neste documento e no teste de estrutura representam rastreabilidade e prevenção de reintrodução, não links ou funcionalidades disponíveis.

## Preservação e recuperação

Antes da remoção foi criado backup privado **fora do repositório**, com ACL restrita ao usuário, SYSTEM e administradores:

- historico.bundle: todas as referências Git existentes; verificado com git bundle verify e clone bare independente;
- arquivos-locais-privados.zip: 731 arquivos, inclusive não rastreados e ignorados, exceto .git;
- alteracoes-locais.patch e estado-inicial.json: mudanças rastreadas e inventário de branches/arquivos;
- manifesto-sha256.json: hashes de todos os arquivos do ZIP, verificados após a gravação;
- RECUPERACAO.txt: instruções locais. O caminho completo é informado no relatório de entrega, sem publicar arquivos privados.

O backup pode conter configurações locais e não deve ser enviado ao GitHub nem colocado em htdocs. Para recuperar, clone o bundle em outra pasta e consulte o ZIP/patch e o inventário; não sobrescreva a instalação em uso. O bundle posterior de consolidação preserva também os commits preparados antes do merge.

Não foram usados reset --hard, clean -fd, force push, rebase da main ou exclusão forçada de branch. A estratégia é commit de preservação, commit de remoção e merge --no-ff, mantendo os commits originais como ancestrais. A exclusão segura da branch depende de verificar que a main local e a main remota incorporam o commit de remoção e todos os commits anteriores.

## Banco, armazenamento e instalação

O módulo descontinuado usava exclusivamente a chave localStorage **hydroponex.diarioCampo.v1**. Não havia integração SQL, endpoints PHP ou dependências Composer exclusivas. Não foi criada migração, não foram alteradas migrações históricas nem o esquema 1.7.0. O diff de database, public/php e composer.json/lock em relação ao commit de preservação ficou vazio.

Nenhum armazenamento do navegador foi apagado. A chave antiga permanece inerte em navegadores que a possuem; seus dados não são registros operacionais do servidor. Se desejar removê-la, preserve antes o conteúdo pelas ferramentas do navegador e remova somente essa chave. Nunca utilize localStorage.clear().

Para instalações existentes, use **ATUALIZAR_HYDROPONEX.bat** com a versão publicada na main, conforme o [guia de atualização](../instalacao/ATUALIZACAO_XAMPP.md). O fluxo de backup e troca da árvore pública retira arquivos antigos sem apagar o banco. A comparação agora detecta arquivos extras mesmo quando o index já foi atualizado manualmente. A detecção não remove arquivos: eles são preservados pelo backup do atualizador antes da publicação. Recarregue com Ctrl+F5. A reinstalação por cópia sobreposta não substitui esse procedimento de atualização.

## Validação executada antes do merge

Ambiente Windows, PHP 8.2.12, MariaDB 10.4.32 e Edge. Os serviços e bancos de integração foram criados em diretórios/portas descartáveis. A instalação real do XAMPP, suas credenciais, o banco e o navegador pessoal não foram alterados. GD foi habilitado somente nos processos de teste quando necessário.

| Teste | Resultado executado |
|---|---|
| Autenticação | 64 verificações aprovadas |
| Hortas | 62 aprovadas |
| Plantas e migração JSON | 72 aprovadas |
| Monitoramento | 92 aprovadas |
| Infraestrutura | 83 aprovadas |
| Colaboração | 50 aprovadas |
| Tarefas | 50 aprovadas |
| Painel operacional | 46 aprovadas |
| Equipe | 40 aprovadas |
| Integração A–E | 43 aprovadas |
| Integridade SQL / integridade de tarefas | 24 / 9 aprovadas |
| Configuração / compatibilidade / configuração privada | 18 / 8 / 4 aprovadas |
| Relatórios HTTP com PDF / controles / unitários | 93 / 15 / 35 aprovadas |
| Relatórios UI / E2E real / transporte | 49 / 9 / 10 aprovadas |
| Renderizador PDF com carga / layout | 20 / 6 aprovadas; todos os grupos presentes no PDF de 62 páginas |
| Integração JavaScript anterior | 9 aprovadas |
| SMTP STARTTLS e TLS implícito | 5 aprovadas |
| Atualizador com esquema legado 1.3.0, extraído de 155517d | 25 aprovadas; migrações e preservação de registros/hash verificadas |
| Instalador CLI de banco em instância exclusiva | Esquema novo, credenciais/chave e dados preservados em reinstalação: três verificações aprovadas |
| Comparação real de publicação no Windows PowerShell 5.1 | Seis verificações aprovadas, incluindo index idêntico com módulo obsoleto |
| Estrutura | 19 referências locais e 16 APIs verificadas, sem referências ativas ou limpeza global de armazenamento |
| Sintaxe | 69 arquivos PHP, 12 JavaScript e scripts PowerShell aprovados |
| Diff de dados/dependências e whitespace | Banco/backend/Composer preservados; git diff --check sem erros, com avisos de normalização LF/CRLF |

O SMTP falhou na primeira tentativa porque o caminho temporário do ambiente continha # e o parâmetro INI do teste não o delimitava. A execução foi repetida com TEMP/TMP privados sem esse caractere e passou; o teste e o código SMTP existentes não foram alterados.

Reprodução: [guia de testes](README.md), [auditoria de relatórios](AUDITORIA_RELATORIOS.md) e [atualizador](ATUALIZADOR.md). Novas verificações sem banco:

```powershell
python tests/estrutura.py
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tests/publicacao.ps1
```

## Limitações

Não foi reexecutado o assistente gráfico interativo completo contra o Apache global. Foram executados o instalador de banco, a cadeia do migrador, a comparação real de publicação, a análise sintática PowerShell e os fluxos HTTP no router isolado. Não foi realizada atualização de uma instalação pessoal, envio SMTP para destinatários reais, execução em MySQL 8 ou teste de carga massiva concorrente.

Os resultados anteriores de Apache presentes em ATUALIZADOR.md são históricos; não foram contabilizados como execução desta manutenção. O relatório local de entrega registra os hashes finais, a confirmação no GitHub, os testes repetidos na main e o estado final das branches.
