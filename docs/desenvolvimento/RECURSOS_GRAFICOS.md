# Auditoria dos recursos gráficos

Execução: 7 de dezembro de 2026. Esta revisão complementa a [auditoria visual](AUDITORIA_VISUAL.md) e usa o estado local atual, incluindo as alterações de perfis e visões já pendentes. Não altera banco, autenticação ou permissões.

## Inventário e carregamento

| Recurso | Origem e utilização |
| --- | --- |
| Identidade visual raster | `public/assets/images/ImagemLogoSite.png`: PNG existente, 1078 × 784, 1.181.349 bytes. Agora atende a imagem principal da apresentação e continua no convite e PDF. No navegador usa `contain`; no PDF largura fixa e altura proporcional. |
| Marca vetorial da interface | Ícone Sprout/Lucide nos cabeçalhos, login e navegação, conservando o padrão existente. Não é uma fotografia de uma horta cadastrada. |
| Favicon | Novo `assets/images/favicon.svg`, relativo ao HTML, em ambas as páginas públicas. |
| Avatar | URL HTTPS opcional de `usuario.avatar_url`, exibida somente no navegador, no cabeçalho/perfil. Sem URL válida ou após falha, usa `assets/images/avatar-placeholder.svg`. |
| Ilustrações de fallback | `plant-placeholder.svg`, `garden-placeholder.svg`, `equipment-placeholder.svg`: desenhos geométricos locais, identificados como genéricos. São utilizados por imagens com `data-media-kind` correspondente quando a origem falha. Não acrescentam fotografias ou campos aos cadastros. |
| Ícones de navegação/componentes | `assets/images/ui-icons.svg`: sprite Lucide local já existente, com licença conservada. Referências `use` são relativas ao HTML ou resolvidas a partir do script. |
| Ícones estáticos e dinâmicos legados | `assets/vendor/lucide-1.85.0.min.js`: versão local fixa. `ui.js` converte novos `i[data-lucide]` inseridos no DOM e não reprocessa SVGs já convertidos. |
| Gráficos | Chart.js 4.6.2 local em `assets/vendor/`. Quatro canvas: consumo diário, estado das plantas, comparativo mensal e histórico de sensor. Os valores continuam provenientes das APIs existentes. |
| Estilos/utilidades | Runtime Tailwind 3.4.17 local em `assets/vendor/`, configuração existente e tokens do Design System. Não exige CDN durante a execução. |
| Imagens de fundo/fotos de cadastros | Não há campos/arquivos atuais de fotografia de planta, cultura, horta ou equipamento. Fundos da interface são cores/gradientes CSS. Não foram inventadas fotos para representar esses registros. |
| Fontes web | Fontes do sistema pela cadeia `--ui-font`, sem Google Fonts ou download externo. A aparência exata pode variar entre Windows e Linux. |
| Recursos PDF | PNG fixo acima embutido como data URI, CSS fixo e DejaVu Sans do Dompdf instalado pelo Composer. Os gráficos web não são executados dentro do PDF; o documento usa o contrato/tabelas do serviço existente. |

Não se identificaram outros recursos de imagem externos fixos ativos depois das correções. As URLs HTTPS dos avatares continuam sendo dados opcionais dos usuários, não uma dependência essencial. O inventário não lê nem divulga as URLs privadas armazenadas em contas reais.

## Problemas comprovados e correções

| Problema | Evidência e correção |
| --- | --- |
| Imagem principal quebrada | `https://ibb.co/FkNnjqC8/Imagem-Logo-Site.png` respondeu HTTP 404 na verificação HEAD. Foi substituída pelo PNG já pertencente ao projeto, sem baixar fotos de serviços externos. Removido também o atributo literal `...` inválido do HTML. |
| Dependência de internet para ícones, gráficos e layout | O HTML carregava Tailwind/Chart.js sem versão e `lucide@latest` por CDN. Agora referencia exclusivamente os três bundles locais fixos, incluindo licenças e manifesto SHA-256. |
| Avatar quebrado ou URL inválida | As atribuições diretas a `src` não tinham tratamento. `media.js` valida protocolo/credenciais, usa fallback local em 404, erro de rede ou imagem não decodificável, e evita repetir a mesma URL que já falhou. |
| Fallback também indisponível | Uma segunda falha oculta a imagem e apresenta texto acessível; não há recursão ou ícone de imagem quebrada. Outra URL válida consegue recuperar a apresentação. |
| Prévia de avatar mantinha imagem anterior com entrada inválida | Entradas inválidas agora retornam ao ícone local, em vez de manter silenciosamente a imagem anterior. A validação do backend continua intacta. |
| Imagens essenciais e proporções | A imagem principal tem dimensões intrínsecas, descrição de identidade visual e `contain`. Avatar tem proporção quadrada e `cover`; marca do convite usa `contain`. O PDF usa `height: auto` em vez de impor duas dimensões. |
| Ícones inseridos depois da carga | A inicialização anterior dependia de chamadas pontuais. O observador visual existente agora converte os novos elementos Lucide, com nomes decorativos/acessibilidade e espessura comum, sem loop de substituição. |
| Gráficos vazios sem explicação | Canvas sem consumo/leituras recebem mensagem local de ausência. Zero registrado continua sendo zero; `null` continua lacuna. Uma distribuição sem plantas apresenta estado vazio. Erros de comunicação recebem mensagem distinta de ausência de registros. |
| Mapas de código ausentes | Os bundles Chart/Lucide apontavam para mapas não distribuídos. Removidas somente as diretivas finais `sourceMappingURL`, conservando o código e os avisos de licença. |
| SVG em servidores de teste | Alguns servidores HTTP das suítes não serviam SVG ou usavam tipo genérico. Foram ajustados para `image/svg+xml`; não foi necessário enfraquecer regras do Apache. |

Não foram encontrados caminhos locais quebrados ou divergências de capitalização nas referências atuais após a correção. O nome legado `ImagemLogoSite.png` foi conservado, com capitalização exata em todos os usos; não houve uma renomeação desnecessária.

## Dependências locais e licenças

`assets/vendor/manifest.json` registra arquivo, versão identificada no bundle, origem, tamanho, processamento e SHA-256. As cópias são aquelas previamente utilizadas nas suítes da aplicação; o download direto de uma URL CDN fixa foi recusado com 403, portanto não se atribuiu a essas cópias uma procedência diferente da efetivamente disponível.

As licenças completas foram obtidas dos projetos nas respectivas versões: [Tailwind 3.4.17, MIT](https://raw.githubusercontent.com/tailwindlabs/tailwindcss/v3.4.17/LICENSE), [Chart.js 4.6.2, MIT](https://raw.githubusercontent.com/chartjs/Chart.js/v4.6.2/LICENSE.md) e [Lucide 1.85.0, ISC e avisos Feather/MIT](https://raw.githubusercontent.com/lucide-icons/lucide/1.85.0/LICENSE). Estão junto dos bundles; os avisos internos também foram preservados. Não foi realizada auditoria de vulnerabilidades dessas bibliotecas nesta etapa.

O PNG original já estava no repositório e não foi refeito, recortado ou baixado novamente. Sua resolução e qualidade foram preservadas como fonte usada pelo PDF. O ícone de perfil leve substitui o uso desse PNG de 1,18 MB como avatar padrão. Não há um novo mecanismo de upload, proxy ou download de imagens de usuários. A licença geral da identidade visual permanece uma definição dos responsáveis pelo projeto.

## Estratégia e segurança

- Recursos essenciais são relativos à aplicação, funcionando em `/hydroponex/` e `/instalacoes/hydroponex/`. Não há caminho absoluto para `C:/xampp` dentro do frontend.
- Avatares aceitam somente URL HTTPS sem usuário/senha. Esquemas HTTP, `data:`, `file:` e `javascript:` não geram requisição na prévia. O backend mantém sua validação própria.
- As imagens externas usam `referrerpolicy="no-referrer"`; a renderização não depende de ler pixels externos via canvas, portanto não exige liberar CORS.
- `data-media-kind="avatar|plant|garden|equipment"` define o fallback local. Ilustrações não são apresentadas como fotos reais. URLs externas não são obtidas pelo servidor PHP.
- A imagem principal, visível logo na apresentação, recebe prioridade alta e dimensões reservadas. Não foi aplicada carga preguiçosa a logotipos ou avatar inicialmente visíveis; atualmente não existe galeria que justifique lazy loading adicional.
- A CSP do convite, `.htaccess`, regras privadas e configuração do Dompdf permanecem restritivas. O PDF continua sem rede, PHP/JavaScript e protocolos de arquivos locais; utiliza somente a imagem fixa autorizada como data URI.
- O publicador Linux aceita `assets/vendor/`, pois o bloqueio do diretório privado Composer `vendor/` refere-se à raiz. Instalação Windows e atualização copiam a árvore pública. Não foi necessário mudar seus filtros ou permissões.

## Testes executados

Ambiente Windows, Apache 2.4 do XAMPP em instância temporária, PHP 8.2.12, Edge/Playwright, MariaDB 10.4.32 temporário para E2E. Não foi alterada a configuração global do Apache nem a instalação pessoal. As APIs dos testes visuais usam fixtures identificadas; os valores sintéticos não entram na aplicação publicada.

| Teste | Resultado real |
| --- | --- |
| `recursos_graficos.py` | 249 verificações: caminhos/capitalização, PNG/CRC/descompressão, SVG, símbolos, licenças e hashes dos bundles |
| `recursos_graficos_ui.cjs` | 96 verificações no servidor HTTP que exige capitalização exata, sem acesso externo para recursos essenciais |
| Mesmo teste com Apache XAMPP | 96 verificações em cópias descartáveis, duas subpastas, temas claro/escuro e larguras 320/768/1440px |
| `recursos_apache.py` | Outras 18 verificações HTTP: recursos/MIME corretos e arquivos privados bloqueados |
| `recursos_publicacao.php` | 34 arquivos reais de assets copiados pelo publicador Linux e comparados por SHA-256 |
| `linux_runtime.php` / `publicacao.ps1` | 39 / 6 aprovadas; duas verificações POSIX não executadas em Windows |
| `design_system_ui.cjs` | 235 verificações e 50 capturas, agora usando as bibliotecas locais |
| `visoes_ui.cjs` / `perfis_ui.cjs` / `relatorios_ui.cjs` | 29 / 18 / 49 aprovadas; critérios funcionais preservados |
| `frontend_integracao.cjs` / `visoes_unit.cjs` / `relatorios_transport.cjs` | 9 / 8 / 10 aprovadas |
| `relatorios_pdf.php` | 19 aprovadas, incluindo bloqueio real de recursos remotos/locais e limpeza dos temporários |
| `relatorios_e2e.cjs` | 9 aprovadas com sessão/API/PDO/MariaDB reais e download PDF |
| `estrutura.py` | 81 referências locais e 16 APIs preservadas, sem módulo descontinuado |

Foram verificados imagem principal e SVGs realmente decodificados/renderizados, falhas 404 e HTTP 200 com HTML em lugar da imagem, ausência do próprio fallback, recuperação posterior, URL insegura recusada, ausência de Referer e atraso de 180ms no PNG. Gráficos preservaram `[0, null, 1.25]` ao trocar tema, leitura de pH e traço de simulação, dimensões após resize e ausência de acúmulo de instâncias nas três visões/logout. O PNG do logotipo também foi conferido no PDF renderizado com Poppler.

Os arquivos de console registram avisos esperados: o runtime Tailwind conserva seu aviso sobre compilação para produção; 401 corresponde ao visitante sem sessão e 404 aos testes deliberados de imagens ausentes. Não houve erro JavaScript ou 404/403 inesperado de recurso essencial. O aviso contém o endereço do CDN por ser texto do bundle, não uma requisição externa. Compilar CSS previamente é uma melhoria futura, não requisito de rede desta versão.

Capturas, resultados JSON e logs ficam em `dist/graphic-audit/` (ignorado pelo Git). O teste Apache primeiro encontrou interferência do `.htaccess` do diretório do repositório; sua configuração descartável foi isolada dos diretórios ancestrais, sem mudar a proteção real do projeto. O teste de fallback usa contexto novo para não confundir o cache de imagens já decodificadas com a falha simulada.

## Reprodução

Use Node.js com Playwright externo e navegador instalado. As suítes agora carregam `public/assets/vendor/`; não exigem preparar `dist/reports-ui-assets` ou acessar CDN. Para a suíte antiga de relatórios, gere o PDF de fixture com o comando PHP abaixo. Nunca use contas, banco ou documentos reais nos testes E2E.

```powershell
python tests/recursos_graficos.py
$env:PLAYWRIGHT_MODULE = 'C:/ferramentas/node_modules/playwright'
node tests/recursos_graficos_ui.cjs
python tests/recursos_apache.py --httpd C:/xampp/apache/bin/httpd.exe --server-root C:/xampp/apache
& C:/xampp/php/php.exe tests/recursos_publicacao.php
& C:/xampp/php/php.exe -d extension=gd tests/relatorios_pdf.php dist/pdf-tests
node tests/design_system_ui.cjs
node tests/visoes_ui.cjs
node tests/perfis_ui.cjs
node tests/relatorios_ui.cjs
```

Para repetir o teste Apache no Mint, configure `PLAYWRIGHT_MODULE` e `HYDROPONEX_TEST_BROWSER` para ferramentas instaladas e informe `--httpd /opt/lampp/bin/httpd --server-root /opt/lampp --module-dir /opt/lampp/modules` (ou o diretório real dos módulos). Execute com uma conta que possa iniciar essa instância descartável em porta alta. Isso é um procedimento fornecido, **não uma execução Linux já realizada**.

## Arquivos alterados nesta etapa

Criados: `public/assets/js/media.js`; cinco SVGs de placeholder/favicon em `public/assets/images/`; `public/assets/vendor/` com três bibliotecas, três licenças e manifesto; quatro testes `recursos_graficos.py`, `recursos_graficos_ui.cjs`, `recursos_apache.py`, `recursos_publicacao.php`; este relatório.

Modificados: `public/index.html`, `public/convite.html`, `public/assets/js/script.js`, `monitoramento.js`, `ui.js`, `public/assets/css/style.css`, `public/php/templates/reports/report.css`; configuração de recursos dos testes `design_system_ui.cjs`, `perfis_ui.cjs`, `visoes_ui.cjs`, `relatorios_ui.cjs`, `relatorios_e2e.cjs`; README e documentação vinculada. O restante do estado sujo do Git já existia no início e foi preservado.

## Atualização e limites

Publique a árvore `public/` completa usando o atualizador normal e recarregue com Ctrl+F5. Inclua **assets/vendor**, **media.js**, SVGs e licenças; copiar somente `index.html` ou JavaScript deixa a publicação incompleta. Não é necessária migração de banco adicional. [Windows](../instalacao/ATUALIZACAO_XAMPP.md) · [Linux](../instalacao/INSTALACAO_XAMPP_LINUX.md).

Pendente homologação nativa Linux Mint/XAMPP Linux, incluindo permissões POSIX, instalação completa e diferenças de fontes/navegador. A verificação estrita de capitalização e a cópia pelo publicador não substituem essa homologação. Não foram testados Safari/Firefox, todo provedor externo de avatar ou todos os tipos de falha de rede; indisponibilidade de terceiros usa fallback. A execução offline significa ausência de internet com acesso ao servidor local; o sistema ainda precisa do Apache/PHP/banco funcionando.

Nenhuma vulnerabilidade de dependência foi declarada ausente. Não foram alterados o banco, serviços PHP, regras de autenticação/autorização, configurações globais ou histórico Git. Não houve commit/push.

Revisão posterior: a [auditoria de temas](TEMAS.md) unificou a preferência do aplicativo e convite, acrescentou Sistema e cobertura dos tooltips. Seus resultados distinguem os testes desta revisão dos testes gráficos registrados acima.
