# Design System do Hydroponex

Revisão visual de 7 de dezembro de 2026. Aplica-se à interface web administrativa, agrícola, técnica e pública. Os templates de PDF possuem sua própria apresentação e não foram alterados.

## Direção visual e organização

A base é a identidade existente: verde para cultivo e ações principais, azul para água e informações, superfícies claras e ardósia no tema escuro. A tipografia usa fontes do sistema, sem carregar uma fonte externa. Os dados continuam vindo das mesmas APIs.

| Arquivo | Responsabilidade |
| --- | --- |
| `public/assets/css/tokens.css` | Paletas Hydro/Water, cores semânticas, tipografia, espaçamento, raios, sombras, movimento e cores dos gráficos |
| `public/assets/js/tailwind.config.js` | Lê as paletas CSS para as utilidades existentes, inclusive modificadores de opacidade |
| `public/assets/css/style.css` | Componentes compartilhados; Tailwind continua organizando os layouts |
| `public/assets/js/theme.js` | Fonte única de preferência/cor, bootstrap no head e sincronização de controles/abas |
| `public/assets/js/ui.js` | Helpers de apresentação, decoração de componentes dinâmicos, acessibilidade do menu e atualização visual dos gráficos |
| `public/assets/js/media.js` | Validação visual de avatares HTTPS e fallback local sem proxy/download no servidor |
| `public/assets/vendor/` | Tailwind 3.4.17, Chart.js 4.6.2 e Lucide 1.85.0 locais com licenças/manifesto |
| `public/assets/css/convite.css` | Somente o layout da página independente de convites |
| `public/assets/images/ui-icons.svg` | Subconjunto local de ícones Lucide 1.85.0; licença em `LUCIDE-LICENSE.txt` |

Carregue `tokens.css` antes da configuração do Tailwind, `style.css` depois e `ui.js` antes dos scripts dos módulos. A página de convites usa somente recursos locais, conservando sua política CSP. Nenhum endpoint, framework ou armazenamento de sessão foi acrescentado pelo Design System.

## Tokens e hierarquia

Use `--ui-primary`/`--ui-on-primary` e os equivalentes informativo, destrutivo, texto, superfície e borda. Evite escolher outra cor diretamente em cada módulo. O primário claro é Hydro 700; o escuro combina verde claro com texto verde profundo. A troca do tema redefine os tokens sem mudar seu significado.

| Elemento | Padrão |
| --- | --- |
| Texto | Base de 15px; auxiliar 12px; controles 14px; fonte do sistema |
| Títulos | Página entre 24 e 30px, seção 18px; peso e entrelinha compartilhados |
| Números | 28px, peso 700, algarismos tabulares |
| Espaçamento | Escala de 4, 8, 12, 16, 24, 32 e 48px |
| Raios | Controle 12px, card 16px, diálogo 20px |
| Interação | Altura mínima de 44px para botões e campos; foco de 3px nos botões |
| Movimento | 140ms para interação; respeita `prefers-reduced-motion` |

As caixas de seleção mantêm controle nativo de 18px dentro de rótulos clicáveis. Não aumente ou suprima campos de negócio para ajustar uma composição visual.

## Componentes

### Botões

Use `ui-button` e `data-variant`: `primary`, `secondary`, `tertiary`, `info`, `danger` ou `danger-solid`. A ação principal usa verde; remoções usam a variante destrutiva. `data-ui-icon-only="true"` exige um nome acessível com `aria-label`. O estado `disabled` continua controlado pelo módulo; `HydroUI.loading(botao, true)` apresenta progresso via `aria-busy`, sem liberar ou bloquear ações por conta própria.

`HydroUI.button(elemento, variante)` aplica o componente em factories JavaScript. Para elementos legados, a decoração identifica a intenção pelo tipo, classes e texto existentes. Em componentes novos, prefira indicar a variante explicitamente. Não use um botão primário para todas as ações de uma linha.

### Menus e visão

Cada item tem ícone Lucide decorativo, texto, alvo mínimo de 44px, hover, foco e `aria-current="page"`. `data-ui-nav` identifica página, modo operacional ou modo técnico, evitando confundir entradas que reutilizam a mesma seção. Nomes e ícones equivalentes são os mesmos no desktop e no celular.

O seletor de visão e o contexto da horta conservam suas posições e mecanismos existentes. A decoração não concede acesso nem substitui a ocultação por permissões. O menu móvel controla foco, Tab, Shift+Tab e Escape; o conteúdo de fundo fica inerte enquanto ele está aberto e o foco retorna ao acionador ao fechar.

### Formulários

Os campos recebem `ui-input`, rótulos associados e indicação decorativa de obrigatoriedade. Mantêm `type`, valores, limites, autocomplete e validação nativa. Os eventos de validação atualizam `aria-invalid`; a apresentação não acrescenta outra regra de negócio. Textos auxiliares devem informar unidade, limite ou consequência da ação.

Use um `label` envolvendo o controle ou um par `for`/`id`. Placeholder não substitui rótulo. Campos desabilitados permanecem visivelmente distintos. Ícones internos não se sobrepõem ao texto.

### Cards, indicadores e tabelas

Use `ui-card` com `data-ui-card="panel"`, `"context"` ou `"resource"`; `op-card` continua aceito pelos módulos existentes. Cards têm superfície, borda discreta e sombra compartilhadas; contexto usa 16px de preenchimento, painéis 24px e celular 16px.

Use `ui-metric-value` para números e `HydroUI.metrics(elemento, pares)` quando for conveniente. Esse helper recebe valores já calculados pelo módulo: não calcula indicadores. Zero e informação indisponível conservam o significado recebido.

Tabelas recebem `ui-table`, caption acessível, cabeçalhos, separadores e hover consistentes. Mantenha tabelas largas dentro de contêiner com rolagem horizontal, preservando colunas e ações.

### Mensagens, status e diálogos

`HydroUI.feedback(elemento, texto, estado)` recebe `info`, `loading`, `empty`, `success`, `warning` ou `error`. `setFeedback(id, texto, estado)` encaminha os módulos existentes ao mesmo componente. Erros usam `role="alert"`; progresso e resultados usam região de status. Ícone e texto acompanham a cor. As mensagens são inseridas como texto, sem interpretar HTML.

Informe explicitamente `error` nos caminhos de falha e `success` após confirmação da API. A detecção de mensagens legadas reconhece apenas progresso/ausência; não deduz estado de cultivo nem transforma uma falha de rede em diagnóstico agronômico.

`HydroUI.badge(elemento, estado)` ou `data-ui-status` padronizam indicadores com ícone e texto. Diálogos mantêm `<dialog>` nativo, backdrop comum, limites de altura e rolagem própria. Não substitua confirmações e validações existentes por um simples efeito visual.

## Gráficos e dados

`HydroUI.color('chart-blue')` e `HydroUI.palette(...)` leem as cores centrais. Metadados de apresentação `uiTone`/`uiTones` permitem atualizar instâncias Chart.js ao trocar o tema. Valores, rótulos, unidades, origem e lacunas permanecem os mesmos; simulações conservam o traço diferenciado. Não preencha lacunas com zero e não misture unidades para melhorar a aparência.

## Compatibilidade e validação

Não há alteração de esquema, migração, API, sessão, autorização, PDF ou instaladores nesta revisão visual. O atualizador existente publica os novos arquivos estáticos junto de `public/`; atualize a pasta completa e recarregue o navegador com Ctrl+F5 para descartar caches antigos.

As classes de componentes não substituem `hidden`, atributos `hidden` ou variantes responsivas do Tailwind. O observador trata somente elementos adicionados/mensagens; não observa todos os atributos da aplicação nem dispara requisições. Aplicativo e convite compartilham `HydroTheme` e a chave `hydro_theme`, com Claro/Escuro/Sistema; sem preferência válida, acompanham o sistema. O bootstrap antecede os estilos e o evento de tema atualiza as instâncias Chart.js sem recriação.

[Auditoria, arquivos alterados, execução dos testes e limitações](../desenvolvimento/AUDITORIA_VISUAL.md).

## Recursos gráficos locais

A imagem principal, favicon, avatares padrão, ilustrações e bibliotecas usam arquivos públicos relativos. `data-media-kind` identifica o fallback; marcas usam contain e avatares cover. Gráficos sem registros exibem estado vazio sem preencher lacunas. [Inventário e política de carregamento](../desenvolvimento/RECURSOS_GRAFICOS.md).

## Temas e contraste

A preferência é distinta da cor resolvida: Sistema pode resolver para escuro sem selecionar a opção Escuro. Atributos `data-theme-preference`/`data-theme` e `.dark` pertencem ao controlador único. Use `HydroTheme.setPreference()` para escolher e o evento `hydroponex:themechange` para reagir; não crie outra chave de preferência ou listener de sistema por módulo. `HydroUI.styleChart()` e `refreshTheme()` centralizam cores de gráficos, inclusive tooltips abertos. [Estratégia, contraste, testes e limites](../desenvolvimento/TEMAS.md).

## Personalidade visual e visões

Cultivo usa `--ui-cultivation-*`; água/infraestrutura usam `--ui-water-*`. `--ui-workspace-*` orienta navegação e contexto: a área técnica recebe azul, a agrícola mantém verde e a administração combina esses acentos nos indicadores. Atributos `data-workspace` e `data-accent` são apresentação, sem permissão ou visibilidade de módulos.

`HydroUI.symbol()` cria pequenos fundos de ícones; `metric()`/`metrics()` apresentam valores já calculados; cards anotados com `data-resource-icon` recebem cabeçalhos locais. Mantenha estados desconhecidos em neutro e falhas em vermelho, mesmo em uma área azul. Não use uma categoria visual de cultivo como prova de que uma planta está saudável.

[Paleta definitiva, alterações por módulo, responsividade, arquivos e testes do refinamento](../desenvolvimento/REFINAMENTO_VISUAL.md).

## Regras confirmadas na auditoria final

Use `ui-tab` com `aria-pressed` nas abas de conteúdo; não mantenha seleção apenas em estado interno. Declare `error` no feedback de falhas. Todo nome de ícone dinâmico precisa existir no sprite: `python tests/recursos_graficos.py` verifica a correspondência, inclusive `trash-2`.

Grades devem considerar o espaço útil descontado o menu lateral. Cartões de impacto usam `ui-impact-grid`, com mínimo de 15rem; filtros operacionais quebram linha antes de comprimir as opções. Não corrija transbordamento escondendo texto de negócio. Ao remover CSS, confirme a ausência de consumidores estáticos e dinâmicos.

Para novas interfaces, preserve IDs/eventos, teste Claro/Escuro e as visões autorizadas, registre capturas nas cinco resoluções da matriz e execute a regressão pertinente. A apresentação não valida permissões nem calcula valores históricos. [Auditoria final, evidências e pendências de segurança](../desenvolvimento/AUDITORIA_ESTETICA_FINAL.md).
