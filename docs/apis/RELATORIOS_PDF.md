# Central de Relatórios — PDF no backend

Endpoint **POST php/api/relatorios_pdf.php**, consumido pela [interface administrativa](RELATORIOS_INTERFACE.md). Usa exclusivamente reports_generate como fonte: não contém SQL, acesso a entidades ou regras de autorização paralelas.

## Biblioteca e instalação

Foi escolhido **Dompdf 3.1.6**, instalado pelo Composer e fixado no lock. A plataforma do projeto continua PHP >=8.1, e a execução foi validada no PHP 8.2.12 do XAMPP.

Requisitos: dom, mbstring e **gd**, além dos requisitos PDO/sessão existentes. Neste computador dom e mbstring já estavam ativos; gd estava desativado, mas php_gd.dll estava disponível. Os testes habilitaram GD somente nos processos próprios. O php.ini global não foi alterado.

1. No XAMPP Control Panel, abra Apache > Config > PHP (php.ini).
2. Habilite **extension=gd** removendo o ponto e vírgula inicial, se necessário. Confirme dom e mbstring na saída de php -m. Não adicione duas linhas GD nem misture DLLs de outra versão de PHP.
3. Reinicie Apache pelo painel. CLI e Apache devem usar o PHP esperado; confira o arquivo de configuração utilizado.
4. Na raiz do projeto, execute:

~~~powershell
composer install --no-dev --prefer-dist --no-interaction --no-scripts
composer check-platform-reqs --no-dev
~~~

Se o comando composer não estiver disponível, instale o Composer para Windows pelo [site oficial](https://getcomposer.org/download/) e selecione o PHP do XAMPP. Reabra o terminal e confirme composer --version antes de executar os comandos.

Não utilize --ignore-platform-reqs para esconder extensões ausentes. O Composer adicionou dompdf/dompdf, php-font-lib, php-svg-lib, masterminds/html5 e sabberworm/php-css-parser. PHPMailer foi preservado. Os requisitos diretos ext-dom/ext-mbstring/ext-gd estão no composer.json; os pacotes e versões estão em composer.lock.

O instalador e o atualizador verificam as extensões antes de prosseguir. Se o atualizador copiar vendor já existente, atualize esse vendor pelo lock antes de distribuí-lo. No caminho em que ele instala dependências, o lock completo é utilizado.

### Autoloader fora da pasta pública

Na execução pelo clone, o padrão é vendor/autoload.php da raiz. Quando apenas public é copiado para htdocs, configure um autoloader Composer fora de htdocs, por exemplo:

~~~apache
SetEnv HYDROPONEX_PDF_AUTOLOAD "C:/Projetos/Hydroponex/vendor/autoload.php"
~~~

Coloque a diretiva em configuração privada do Apache e reinicie-o. Alternativamente, acrescente HYDROPONEX_PDF_AUTOLOAD ao JSON privado criado pelo instalador, mantendo as credenciais e a chave originais. Não inclua configurações locais no Git.

Ordem: variável PDF da configuração privada; variável PDF do processo/Apache; autoloader privado legado do atualizador (HYDROPONEX_MAIL_AUTOLOAD); variável de ambiente desse autoloader; vendor na raiz. Assim, a publicação feita pelo atualizador reutiliza seu vendor privado completo.

Não copie vendor para public. A variável é configuração administrativa do servidor, nunca parâmetro da requisição. Se faltarem extensões ou Dompdf, o endpoint devolve erro JSON 503 genérico, sem caminho local ou stack trace.

Referências: [Dompdf oficial](https://github.com/dompdf/dompdf), [pacote e requisitos](https://packagist.org/packages/dompdf/dompdf).

## Requisição e resposta

Obtenha o token pela sessão existente, faça login e envie cookies e X-CSRF-Token, conforme o padrão da API. Não há token em localStorage nem nova autenticação.

~~~json
{
  "data_inicial": "2026-11-01",
  "data_final": "2026-11-30",
  "hortas": [1, 2],
  "categorias": ["resumo_geral", "plantas_alerta", "monitoramento", "consumo_agua", "tarefas"]
}
~~~

Usa os mesmos nomes, datas UTC e categorias do [contrato JSON](RELATORIOS.md). Não aceita parâmetros de URL, dados de usuário, caminhos, templates ou HTML do cliente. As permissões de todas as hortas são novamente verificadas por reports_generate; não aceita um relatório pré-calculado enviado pelo navegador.

Sucesso: Content-Type application/pdf e Content-Disposition attachment, com nome:

~~~text
hydroponex_relatorio_2026-11-01_2026-11-30.pdf
~~~

O PDF é montado em memória e enviado somente após terminar e revalidar sessão/vínculos. Falhas continuam em JSON, pelo auth_api: 401 sem sessão, 403 para CSRF/papel, 404 para horta sem acesso, 422 para filtros inválidos, 413 para volume excedente, 409 para emissão simultânea, 429 para cota excedida e 503 para dependências/temporários/tempo de consulta indisponíveis.

## Organização e interpretação

- A4 retrato, margens de impressão, verde Hydroponex, imagem existente ImagemLogoSite.png, DejaVu Sans para português.
- Identificação com título, nome do administrador, emissão UTC, período e nomes atuais das hortas.
- Resumo executivo com disponibilidade por categoria e identificação temporal de cada indicador.
- Comparativo quando há várias hortas, em blocos de até três colunas de hortas para manter a legibilidade.
- Seção individual de cada horta, iniciada em nova página, somente com categorias solicitadas.
- Tabelas de grupos/indicadores, cabeçalhos repetidos, linhas que não se partem entre páginas, avisos de ausência e limites.
- Rodapé Hydroponex, data/hora UTC e Página N de M.

Não foi desenhado gráfico de tendência: o contrato atual fornece agregados, sem uma série temporal completa. As tabelas preservam unidades e origens com mais clareza, sem inventar pontos ou executar Chart.js/JavaScript.

Estado atual não é filtrado como histórico. Plantas cadastradas/removidas/transferidas no período permanecem **indisponíveis** quando a categoria correspondente foi solicitada; a ausência de auditoria não é preenchida com criado_em/atualizado_em.

Para tarefas, o serviço foi ampliado de forma aditiva: cada grupo de eventos contém tarefas_distintas=COUNT(DISTINCT id_tarefa). O PDF mostra tarefas distintas com evento aprovacao no período, explicitando que uma tarefa pode ter sido reaberta depois. Não confunde quantidade de aprovações com quantidade de tarefas nem afirma que todas ainda estão concluídas na emissão. Pendentes são estado atual.

Intervenções de horta e de tarefas permanecem separadas, pois podem representar anotações duplicadas de um trabalho. Medições e consumo não somam origens reais/simuladas. Categorias não selecionadas aparecem como não selecionadas no resumo, sem consultas adicionais.

O contrato também recebeu responsavel.nome, obtido pelo serviço dentro do snapshot autorizado. Não retorna e-mail, hash ou identificador do administrador para essa finalidade.

## Segurança e limites

- Todos os dados dinâmicos passam por htmlspecialchars; valores muito longos recebem espaços de apresentação em palavras extensas para quebra, sem alterar o contrato original.
- Template e CSS são arquivos fixos. A imagem é lida de um único caminho fixo e embutida por data URI.
- isRemoteEnabled=false, isPhpEnabled=false, isJavascriptEnabled=false; protocolo permitido somente data://; chroot restrito ao diretório temporário privado.
- O callback de rodapé é a API nativa da biblioteca, com texto fixo, sem eval de script vindo de template.
- Nova pasta templates bloqueada por .htaccess e pelo router, inclusive pelo caminho resolvido.
- Cache-Control private/no-store/no-cache, Pragma no-cache, attachment, nosniff e CSP sandbox.
- Nenhum PDF é gravado pelo endpoint. Somente recursos auxiliares de renderização usam pasta aleatória em temporários privados, removida em finally. Temporários dentro da pasta pública/htdocs são recusados.
- Até 10 hortas por PDF, respeitando o limite de 366 dias do serviço; até 200 linhas agregadas somando consolidado e individuais; HTML de até 3 MiB e PDF de até 8 MiB; tempo de geração limitado a 60 segundos.

Os indicadores comuns são normalizados uma única vez em report_indicators.php. Inventário atual vazio apresenta 0; ausência de histórico permanece indisponível/sem registros. Leituras sem limites registrados não aparecem como zero alertas no resumo. As travas/cotas persistentes e os limites configuráveis da coleta estão no [contrato](RELATORIOS.md#controles-de-processamento). O teto PDF de 200 grupos pode ser reduzido por configuração, sem ultrapassar o valor validado.

A pasta temporária privada é limpa por finally e por uma função de encerramento PHP. O PDF não é gravado nela. Encerramento forçado pelo sistema operacional pode deixar cache de fontes; o administrador deve manter as permissões e a limpeza dos temporários do servidor. [Auditoria e resultados atuais](../desenvolvimento/AUDITORIA_RELATORIOS.md).
- Limites não substituem quotas externas, monitoramento de memória ou controle de concorrência em produção. Falta de memória fatal não é recuperável como exceção PHP comum; reduzir escopo e dimensionar o servidor continuam necessários.

## Arquivos desta etapa

Criados: services/report_pdf.php, api/relatorios_pdf.php, templates/reports/report.php, templates/reports/report.css, templates/.htaccess e tests/relatorios_pdf.php.

Atualizados: serviço reports.php (nome e contagem distinta), testes HTTP relatorios.py (--pdf), composer.json/lock, .env.example, proteções public/.htaccess/router, verificações de instalação/atualização e guias.

Os arquivos da Etapa 1 ainda estavam pendentes no repositório e foram preservados. Não houve commit ou push nesta etapa.

## Testar

~~~powershell
C:/xampp/php/php.exe tests/relatorios_unit.php
C:/xampp/php/php.exe tests/relatorios_pdf.php
python tests/relatorios.py --executar --pdf --php C:/xampp/php/php.exe
~~~

O teste PHP de PDF é independente de banco; exige as extensões/Composer e usa um contrato fictício explícito para validar a apresentação. Um argumento de diretório gera os exemplos de QA fora de public. Não representa dados reais nem substitui o teste dos agregados do serviço.

O teste HTTP --pdf usa banco descartável vazio, schema 1.7.0, nome _test/_tests e variáveis de conexão/chave. Cria sessões próprias, valida PDFs para uma/múltiplas/nenhuma ocorrência e verifica negativas de autorização/CSRF, categorias, limite e bloqueio do template. Não use uma base de usuários reais.

### Resultados executados em 01/12/2026

| Verificação | Resultado |
|---|---|
| Relatórios HTTP com --pdf | 60 verificações aprovadas |
| Renderização, escape, volume e temporários | 10 verificações aprovadas |
| Relatórios unitários | 30 verificações aprovadas |
| Regressão de tarefas | 50 verificações aprovadas |
| Configuração | 18 verificações aprovadas |
| Compatibilidade de versões | 8 verificações aprovadas |
| Integração JavaScript preexistente | 9 verificações aprovadas |
| Composer validate / check-platform-reqs, com GD no processo | Válidos; validate aponta somente licença ainda não definida pelo projeto |
| Auditoria Composer durante a instalação | Nenhum aviso de vulnerabilidade encontrado |

Total: **185 verificações automatizadas**, além de inspeção sintática e visual. MariaDB e PHP de integração foram iniciados em instância/diretório temporários e encerrados, sem alterar o banco instalado.

Os exemplos de uma horta, múltiplas hortas, vazia e nomes longos foram abertos com parser PDF, renderizados por Poppler e inspecionados. O exemplo longo também teve as coordenadas de texto verificadas automaticamente, sem caracteres fora da área de impressão. Foi corrigida uma quebra de palavras que U+200B não resolvia nos títulos do Dompdf.

GD continua desabilitado no php.ini global: deve ser habilitado pelo responsável conforme o procedimento acima. Não foi testado o download através do Apache global, nem carga concorrente ou todos os módulos do sistema. Os testes HTTP utilizaram o router existente com sessões reais. A interface administrativa foi adicionada na etapa seguinte; seus testes estão documentados separadamente.
