# Chrono Notes

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja-JP.md) · [한국어](README.ko-KR.md) · [Deutsch](README.de-DE.md) · [Français](README.fr-FR.md) · [Español](README.es-ES.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru-RU.md) · [Tiếng Việt](README.vi-VN.md) · [العربية](README.ar.md) · [فارسی](README.fa.md) · [עברית](README.he.md) · [አማርኛ](README.am.md) · [हिन्दी](README.hi.md)

O Chrono Notes adiciona ao Obsidian um calendário para notas periódicas, tarefas, feriados regionais, eventos locais e notas sobre intervalos de datas.

> **Guia por versão.** Esta página descreve a **versão do código-fonte 0.11.0**. Se você instalou a **versão publicada 0.10.2**, siga o [guia da versão 0.10.2](https://github.com/ZHYX91/obsidian-chrono-notes/blob/0.10.2/docs/i18n/README.pt-BR.md). Na 0.10.2, configure a primeira nota diária em **Notas periódicas → Notas diárias**; **Criar notas periódicas que faltam ao abrir um link** fica ativado por padrão. O código-fonte da 0.11.0 acrescenta **Configurar notas diárias** abaixo do calendário mensal e move a criação automática por links para **Geral → Ações de clique no Obsidian**. Ela fica desativada por padrão em novos cofres; as atualizações preservam as escolhas salvas.

Este é um **guia resumido** das tarefas comuns. Para configurações e limites em detalhes, consulte as versões completas em [inglês](../../README.md) e [chinês simplificado](README.zh-CN.md).

**Abra sua primeira nota diária** · [Instalação](#instalação)

1. Abra o calendário do Chrono Notes, selecione uma data na visualização mensal e escolha **Configurar notas diárias** abaixo da grade. Use o caminho sugerido `[Daily]/YYYY-MM-DD` ou o padrão das suas notas diárias existentes. Confira a prévia e escolha **Salvar as configurações das notas diárias**.
2. Escolha **Criar nota diária** e confira o caminho de destino, ou escolha **Abrir nota diária** se a nota já existir.

## Recursos

Prévia do calendário em um painel largo e em um estreito.

![Chrono Notes · 840 px](../assets/chrono-notes-calendar-wide-en.png)

![Chrono Notes · 340 px](../assets/chrono-notes-calendar-narrow-en.png)

- Também é possível consultar os calendários lunares do Vietnã e da Coreia, o antigo calendário e as eras do Japão, o calendário republicano francês, o ciclo de 260 dias dos k’iche’ e os tithis ao nascer do sol do almanaque nacional indiano. [Períodos disponíveis](../calendar-boundaries.md#5-calendar-extension-date-support)
- Visões de semana, mês, ano e século com status das notas, tarefas, estatísticas e prévias.
- Notas diárias, semanais, mensais, trimestrais, anuais, por década e por século, com modelos próprios ou Templater.
- Navegação entre notas, progresso de tarefas, mapas de calor e notas de intervalos de datas.
- Calendários lunar chinês, Ganzhi, persa, etíope, hebraico, indiano e islâmico.
- Você pode selecionar até três calendários ou celebrações e, separadamente, escolher até três dos 22 calendários regionais de feriados. [Cobertura por região](../holiday-data.md) Quando faltam dados de feriados, as visualizações de mês e semana indicam o ano e as regiões afetadas. Os feriados já cadastrados continuam visíveis.
- Fontes ICS locais somente para leitura e exibição ajustável de datas sem alterar o YAML.

## Requisitos e compatibilidade

Requer Obsidian 1.12.7 ou posterior, no computador ou celular. Arquivos ICS dentro do Vault funcionam nas plataformas compatíveis; caminhos fora do Vault só funcionam no computador. Alguns calendários, incluindo o das eras japonesas, usam dados fornecidos pelo ambiente de execução do Obsidian.

## Instalação

### Plugins da comunidade

Abra **Configurações → Plugins não oficiais → Procurar**, procure **Chrono Notes**, clique em **Instalar** e depois em **Ativar**.

### Manual

Baixe `chrono-notes-<version>.zip` na [versão mais recente](https://github.com/ZHYX91/obsidian-chrono-notes/releases/latest) e extraia em `Vault/.obsidian/plugins/`. A pasta `chrono-notes/` contém `main.js`, `manifest.json` e `styles.css`. Reinicie o Obsidian e ative o plugin.

### Atualização

Faça backup de `data.json` e preserve o arquivo. Substitua apenas os arquivos do plugin; exclua `data.json` somente para redefinir as preferências.

## Como usar

Em um cofre sem configurações salvas do Chrono Notes, o idioma da interface do Obsidian define as opções iniciais. Em japonês, são ativados o calendário lunissolar tradicional japonês e os feriados do Japão. Em chinês, coreano e vietnamita, é ativado o calendário lunar correspondente. Em persa, hebraico e amárico, é ativado o calendário persa, hebraico ou etíope correspondente, se o ambiente de execução do Obsidian oferecer suporte a ele. Em inglês, as regiões sugeridas para feriados aparecem no início da lista e permanecem desativadas. Você pode ativar manualmente as outras sugestões do idioma, como os feriados do Brasil quando a interface está em português do Brasil. Se você mudar de idioma mais tarde, suas escolhas serão preservadas, inclusive as opções que você desativou.

O calendário principal, os seletores de mês e as janelas de data sempre usam o calendário gregoriano. Mudar o idioma traduz os meses e os dígitos, sem trocar o calendário. Use as extensões para adicionar informações de outros calendários.

Para ir direto a um dia, selecione **Ir para uma data** na paleta de comandos e digite uma data do calendário gregoriano, como `2026-07-19`.

**Antes de adicionar ICS**, lembre-se de que o Chrono Notes exibe eventos avulsos de arquivos locais. Séries recorrentes (`RRULE` e `RDATE`) e suas exceções (`RECURRENCE-ID`) são ignoradas e contadas. Assim, um calendário que depende de recorrências pode parecer incompleto. Caminhos fora do Vault funcionam apenas no desktop.

Em **Extensões e integrações**, ative **Mostrar eventos ICS**. Em **Fontes ICS locais**, informe um caminho de arquivo por linha (por exemplo, `Calendars/team.ics`) e selecione **Atualizar agora**.

Configure os tipos de notas, os caminhos e os modelos; depois abra o calendário pelo ícone lateral ou com **Abrir calendário** na paleta de comandos. **Um clique seleciona a data, mas não cria uma nota.** Clique duas vezes ou pressione Enter para abrir ou criar a nota. O botão direito abre o menu da data; se houver eventos ICS, esse menu permite consultar a lista completa. Ctrl/Cmd+clique ou o botão do meio abre a nota em uma nova aba. Ative as extensões e fontes ICS conforme necessário.

Em uma tela sensível ao toque, mantenha uma data pressionada para abrir o menu e escolha a ação para abrir ou criar a nota diária. Se nenhum menu aparecer, a nota será aberta ou criada quando você soltar o dedo. Um toque prolongado em uma entrada de semana, mês ou outro período abre diretamente a nota correspondente.

Selecione uma data na visão mensal para ver abaixo da grade o estado da nota, detalhes do calendário, feriados e todos os eventos ICS com suas fontes. Se a confirmação de criação estiver ativada, a janela mostra o caminho de destino e as notas de períodos maiores que serão criadas ou mantidas.

### Tarefas no calendário

Adicione uma tarefa com caixa de seleção a uma nota e inclua um marcador de data:

```markdown
- [ ] Enviar o relatório semanal 📅 2026-10-20
- [ ] Preparar os documentos 🛫 2026-10-18 ⏳ 2026-10-19 📅 2026-10-20
- [ ] Revisar o relatório ⏳ 2026-10-20 📅 2026-10-20
```

`🛫` indica a data de início, `⏳` a data programada e `📅` o prazo. Use o formato `YYYY-MM-DD`. A visão semanal mostra as tarefas que tenham uma dessas datas na semana exibida. Cada tarefa aparece em suas diferentes datas; marcadores para o mesmo dia são reunidos em uma única entrada. A última tarefa do exemplo, portanto, aparece apenas uma vez em 20 de outubro. Tarefas sem data continuam contando no progresso da nota.

Na visão semanal, use a lista de prazos para escolher outro dia da mesma semana. No computador, também é possível arrastar uma tarefa com prazo para um dia. Essas ações alteram a data de prazo já existente na nota original.

A caixa de seleção de uma tarefa na visão semanal muda seu estado na nota de origem. Durante a atualização, a caixa, a seleção de prazo e o arraste ficam desativados; erros e avisos de salvamento aparecem ao lado. Se o resultado for incerto, verifique a nota antes de tentar de novo. Listas com mais de 100 entradas têm botões “Tarefas anteriores” e “Próximas tarefas”, mantendo a contagem completa.

### Notas de década e de século

A visualização do século abre no ano selecionado. Use **Este século** para voltar à década atual.

Ative esses tipos de nota nas configurações e escolha Século na barra lateral. Década e século têm células próprias. Um clique apenas seleciona; clique duplo ou Enter abre ou cria a nota. Ctrl/Cmd+clique ou botão do meio abre uma nova aba, e toque prolongado funciona no celular. As células usam indicadores, progresso de tarefas e prévias iguais aos da visão anual. Os caminhos padrão são `[diary]/DEC[s]` (2020s) para décadas e `[diary]/[C]CEN` (C21) para séculos.

Uma década vai de 2020 a 2029, por exemplo, e o século XXI vai de 2001 a 2100. `DEC` e `CEN` usam algarismos fixos, sem depender do idioma. Prefira pastas por século OU década: os anos 2000 cruzam C20/C21, mas a nota da década pertence a C20 por começar em 2000. Notas existentes não são movidas.

Modelos aceitam `{{date:DEC[s]}}`, `{{date:[C]CEN}}` e `{{start:YYYY}}–{{end:YYYY}}`. Todos os modelos periódicos oferecem datas inicial e final e `{{days}}`, que inclui as duas extremidades. Cada página de configurações mostra marcadores, exemplos e equivalentes do Templater. Geral → Configuração dos modelos explica a sintaxe compartilhada.

### Notas de intervalo

As notas de intervalo são salvas em `Calendar/Range Notes` por padrão. Você pode mudar a pasta em **Configurações → Chrono Notes → Notas de intervalo**. No computador, arraste de uma data inicial até outra data final no calendário mensal para criar a nota. No menu de uma data, escolha **Criar nota de intervalo**. Na paleta de comandos, escolha **Abrir lista de notas de intervalo** e clique em **Criar nota de intervalo**. A criação exige pelo menos dois dias do calendário. Se as datas estiverem invertidas, elas serão colocadas na ordem correta.

Para mostrar uma nota existente como um intervalo, adicione estas propriedades no início do arquivo Markdown:

```yaml
---
chrono-notes: interval
start: 2026-10-18
end: 2026-10-20
---
```

Use datas completas no formato `YYYY-MM-DD`, com o início anterior ou igual ao fim. O intervalo exibido inclui os dois dias. Notas existentes também podem usar datas e horas ISO completas, com pelo menos horas e minutos, ou descrever um intervalo dentro do mesmo dia.

Uma nota de intervalo precisa das propriedades `start` e `end` com datas válidas. O Chrono Notes também grava `chrono-notes: interval` nas novas notas de intervalo, permitindo reconhecê-las em todo o Vault.

Quando `chrono-notes` não existe, a nota só é reconhecida no escopo configurado para notas de intervalo sem marcador. Se a propriedade tiver outro valor que não `interval`, a nota não aparece como nota de intervalo. Notas existentes não são alteradas automaticamente.

## Configurações

Em **Geral**, clique em **Ver guia** na linha **Guia de uso**. Para comunicar uma falha, selecione **Relatar um problema**.

Escolha idioma, início da semana, formatos de data, caminhos e modelos. Alterar o idioma dos nomes de arquivos não renomeia notas existentes: confira a prévia do caminho. Há configurações separadas para aparência, tarefas, estatísticas e notas de intervalo.

Em **Chrono Notes → Geral → Ações de clique no Obsidian**, ative **Criar notas periódicas ausentes a partir de links de data**. A opção vem desativada em Vaults novos. Ao atualizar, a configuração anterior é mantida. Abra o link normalmente no modo de leitura ou na visualização ao vivo. Editar o texto do link não cria uma nota. Se o Folder Nodes também tratar links sem destino, o Chrono Notes tem prioridade para as notas periódicas correspondentes. Arquivos existentes abrem normalmente. Se o arquivo não existe, a nota só é criada quando o nome ou os últimos segmentos completos do caminho correspondem a um único padrão ativo. O alias continua visível. Tipos desativados, destinos incompletos ou ambíguos e caminhos explicitamente relativos continuam a cargo do Obsidian.

Com o padrão diário `[Journal]/YYYY-MM-DD/YYYY-MM-DD`, tanto `[[2026-11-19|Hoje]]` quanto `[[2026-11-19/2026-11-19]]` podem criar a nota diária. `[[Meetings/2026-11-19]]` continua sendo um link comum. `[[2026-11-19#Plan]]` e `[[2026-11-19#^todo]]` criam a nota correspondente e passam a referência do título ou do bloco ao Obsidian. `[[#Plan]]` aponta para a nota atual.

## Limitações

- As fontes ICS são locais e somente para leitura; assinaturas remotas não são baixadas. Por padrão, são lidas até 32 fontes por atualização, e as fontes que excederem esse limite são informadas como omitidas. Séries recorrentes (`RRULE` e `RDATE`) e suas exceções (`RECURRENCE-ID`) são ignoradas e contadas.
- Os fusos horários incluídos no arquivo aceitam datas explícitas de mudança de horário e um conjunto limitado de regras anuais (`FREQ=YEARLY`). Se uma definição for inválida, incompatível ou complexa demais, os eventos que dependem dela serão ignorados e informados. Veja as regras e os limites na [documentação de datas e fusos horários](../calendar-boundaries.md), em inglês.
- Feriados ainda não publicados oficialmente não são previstos. Calendários alternativos mudam apenas a exibição: nomes de notas, navegação e datas das tarefas continuam usando o calendário gregoriano. Extensões indisponíveis no ambiente são ocultadas.

## Privacidade e segurança

O plugin lê as notas Markdown pertinentes e os arquivos ICS escolhidos para montar índices e mostrar informações. Nenhum conteúdo é enviado e não é necessária uma conta. O índice derivado fica no IndexedDB local e pode ser recriado. A área de transferência nunca é lida; uma data só é copiada após a ação «Copiar data».

## Desenvolvimento

Use Node.js 24.19.0 e npm 11.17.0, execute `npm ci` e `npm run check`. Consulte a [arquitetura](../architecture.md) e a [estratégia de testes](../testing-strategy.md).

## Suporte

Use as [discussões](https://github.com/ZHYX91/obsidian-chrono-notes/discussions) para perguntas e ideias. Registre erros reproduzíveis em [Issues](https://github.com/ZHYX91/obsidian-chrono-notes/issues/new/choose) e falhas de segurança [em particular](https://github.com/ZHYX91/obsidian-chrono-notes/security/advisories/new). Não publique dados pessoais do Vault.

## Licença

[MIT](../../LICENSE) © ZhengYX

## Agradecimentos

Inspirado em [Calendar](https://github.com/liamcain/obsidian-calendar-plugin) e [Dust Calendar](https://github.com/a-nano-dust/dust-obsidian-calendar).
