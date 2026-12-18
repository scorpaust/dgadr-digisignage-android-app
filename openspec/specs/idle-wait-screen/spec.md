# idle-wait-screen Specification

## Purpose

Transformar o totem num ecrã de sinalética ativo quando ninguém o está a usar: mostrar vídeos institucionais em ecrã inteiro no arranque e após inatividade, e devolver o menu da aplicação assim que um visitante toca no ecrã.

## Requirements

### Requirement: Ecrã de espera no arranque
Ao abrir a aplicação, exceto nos dias com mensagens de trabalhadores, o sistema SHALL mostrar o ecrã de espera antes de qualquer outro conteúdo interativo, sem exigir qualquer ação do utilizador: com os vídeos do dia já em reprodução se estiverem disponíveis no totem, ou com o ecrã neutro caso contrário.

#### Scenario: Arranque a frio
- **GIVEN** existem vídeos para hoje guardados no totem
- **WHEN** a aplicação é aberta
- **THEN** o ecrã de espera é mostrado e o primeiro vídeo do dia começa a reproduzir automaticamente

#### Scenario: Primeiro arranque sem vídeos guardados
- **GIVEN** a aplicação acabou de ser instalada e há vídeos publicados para hoje
- **WHEN** a aplicação é aberta
- **THEN** é mostrado o ecrã neutro e, assim que o primeiro vídeo acaba de ser descarregado, a reprodução começa sem qualquer ação

### Requirement: Ocupação total do ecrã sem controlos
Enquanto visível, o ecrã de espera SHALL cobrir todo o ecrã físico — incluindo cabeçalho, tab bar, ticker de notícias, modais da aplicação e barras de estado e de navegação do Android — e MUST NOT mostrar controlos de reprodução, barras de progresso ou outros elementos de interface.

#### Scenario: Vídeos a ecrã inteiro
- **WHEN** o ecrã de espera está visível
- **THEN** o vídeo preenche toda a área do ecrã sem barras visíveis da aplicação ou do sistema e sem controlos de reprodução

#### Scenario: Proporção diferente do ecrã
- **GIVEN** a proporção do ecrã do totem difere de 9:16
- **WHEN** um vídeo é reproduzido
- **THEN** o vídeo preenche o ecrã mantendo a proporção (cortando as margens em excesso) em vez de mostrar faixas pretas ou de o deformar

### Requirement: Áudio dos vídeos configurável
O sistema SHALL reproduzir os vídeos sem som por omissão, e a ativação do som MUST ser uma única definição de configuração na aplicação.

#### Scenario: Configuração por omissão
- **WHEN** o ecrã de espera reproduz um vídeo com a configuração por omissão
- **THEN** não é emitido som

### Requirement: Fecho por toque
Um toque em qualquer ponto do ecrã de espera SHALL fechá-lo e mostrar o menu principal da aplicação. Esse toque MUST NOT acionar nenhum elemento da aplicação que esteja por baixo.

#### Scenario: Visitante toca no ecrã
- **WHEN** o utilizador toca em qualquer ponto do ecrã de espera
- **THEN** a reprodução para, o ecrã de espera desaparece e o menu principal fica visível

#### Scenario: Toque não atravessa
- **WHEN** o utilizador toca numa zona do ecrã de espera que fica por cima de um botão do menu
- **THEN** apenas o ecrã de espera é fechado e esse botão não é acionado

### Requirement: Regresso ao ecrã de espera por inatividade
Depois de o ecrã de espera ser fechado, o sistema SHALL voltar a mostrá-lo quando passarem 60 segundos sem qualquer interação do utilizador. Qualquer toque ou gesto em qualquer parte da aplicação MUST reiniciar a contagem. Nos dias com mensagens de trabalhadores aplica-se "Prioridade das mensagens de trabalhadores".

#### Scenario: Sem interação durante 60 segundos
- **GIVEN** o ecrã de espera foi fechado
- **WHEN** passam 60 segundos sem nenhum toque no ecrã
- **THEN** o ecrã de espera volta a ser mostrado e os vídeos recomeçam pelo primeiro

#### Scenario: Interação reinicia a contagem
- **GIVEN** o ecrã de espera foi fechado há 50 segundos
- **WHEN** o utilizador toca ou faz scroll em qualquer ecrã
- **THEN** o ecrã de espera só volta a aparecer 60 segundos após esse último toque

#### Scenario: Interação dentro de um modal ou do teclado virtual
- **GIVEN** está aberto um modal da aplicação (por ex. detalhe de evento) ou o teclado virtual do chat
- **WHEN** o utilizador toca dentro desse modal ou teclado
- **THEN** a contagem de inatividade é reiniciada como em qualquer outro ecrã

### Requirement: Reposição da sessão do visitante
Quando o ecrã de espera volta a ser mostrado por inatividade, o sistema SHALL repor a aplicação ao estado inicial: navegação no menu principal, modais fechados e sem dados introduzidos pelo visitante anterior.

#### Scenario: Visitante seguinte não vê a conversa anterior
- **GIVEN** um visitante escreveu perguntas no chat de Pedidos de Informação e saiu
- **WHEN** o ecrã de espera aparece por inatividade e o visitante seguinte toca no ecrã
- **THEN** é mostrado o menu principal e o chat não contém as mensagens do visitante anterior

#### Scenario: Modal deixado aberto
- **GIVEN** um visitante deixou aberto o detalhe de um evento
- **WHEN** o ecrã de espera aparece por inatividade e depois é fechado por toque
- **THEN** o modal já não está aberto e é mostrado o menu principal

### Requirement: Pop-ups automáticos só após o ecrã de espera
O aviso do próximo evento, que a aplicação abre automaticamente no arranque, SHALL ser mostrado apenas depois de o ecrã de espera ser fechado pela primeira vez, e MUST NOT ficar escondido por trás dos vídeos nem aparecer por cima deles. As mensagens de trabalhadores seguem "Prioridade das mensagens de trabalhadores".

#### Scenario: Evento próximo no arranque
- **GIVEN** existe um evento futuro que gera o pop-up de arranque
- **WHEN** a aplicação arranca
- **THEN** os vídeos são mostrados sem o pop-up por cima, e o pop-up do evento aparece quando o utilizador toca no ecrã de espera

### Requirement: Retoma após a aplicação voltar ao primeiro plano
Quando a aplicação regressa ao primeiro plano (por ex. depois de o utilizador abrir uma ligação externa), o sistema SHALL mostrar o ecrã de espera se já tiverem passado 60 segundos desde a última interação, e caso contrário continuar a contagem a partir dessa última interação.

#### Scenario: Regresso depois de muito tempo noutra aplicação
- **GIVEN** o utilizador abriu uma ligação externa e a aplicação ficou em segundo plano durante 5 minutos
- **WHEN** a aplicação volta ao primeiro plano
- **THEN** é mostrado o ecrã de espera

### Requirement: Prioridade das mensagens de trabalhadores
Nos dias em que há mensagens de boas-vindas ou de despedida, o sistema SHALL mostrar essas mensagens e MUST NOT mostrar o ecrã de espera (vídeos ou ecrã neutro), nem no arranque nem por inatividade. Nos restantes dias o ecrã de espera funciona normalmente.

#### Scenario: Dia com boas-vindas
- **GIVEN** um trabalhador começa hoje
- **WHEN** a aplicação está aberta, com ou sem interação
- **THEN** a mensagem de boas-vindas é mostrada sobre o menu e os vídeos não aparecem

#### Scenario: Dia com despedida
- **GIVEN** um trabalhador sai hoje
- **WHEN** passam 60 segundos sem interação
- **THEN** a mensagem de despedida continua a ser mostrada e os vídeos não aparecem

#### Scenario: Dia seguinte sem mensagens
- **GIVEN** ontem houve mensagens e hoje não há
- **WHEN** passa a meia-noite em Lisboa
- **THEN** no máximo um minuto depois as mensagens desaparecem e o ecrã de espera volta, sem reiniciar a aplicação

#### Scenario: Mensagem publicada durante os vídeos
- **GIVEN** o ecrã de espera está visível
- **WHEN** é registado um trabalhador que começa hoje
- **THEN** o ecrã de espera fecha-se e a mensagem é mostrada

#### Scenario: Boas-vindas e despedida no mesmo dia
- **GIVEN** hoje há boas-vindas e despedida
- **WHEN** ninguém interage com o totem
- **THEN** as duas mensagens alternam, cada uma visível por inteiro

#### Scenario: Reiniciar sem rede
- **GIVEN** o totem já tinha recebido, nos últimos 7 dias, a lista com a mensagem de hoje
- **WHEN** é reiniciado sem rede
- **THEN** a mensagem é mostrada e os vídeos não aparecem

#### Scenario: Mensagem removida
- **WHEN** o registo que originava a única mensagem de hoje é removido
- **THEN** a mensagem desaparece e o ecrã de espera volta a funcionar

### Requirement: Dados de trabalhadores guardados no totem
Para funcionar sem rede, o totem SHALL guardar apenas o nome, o departamento e a data das mensagens de hoje e dos 7 dias seguintes, e MUST apagá-los quando o dia da mensagem passar.

#### Scenario: Dados mínimos
- **WHEN** é recebida a lista de trabalhadores
- **THEN** só ficam guardados os dados das mensagens desses dias, sem os restantes trabalhadores nem outros campos

### Requirement: Sessão do visitante nos dias com mensagens
Nos dias com mensagens, após 60 segundos sem interação, o sistema SHALL repor a aplicação ao estado inicial, tal como quando o ecrã de espera aparece, e manter as mensagens visíveis. O aviso automático do próximo evento MUST NOT ser aberto nesses dias.

#### Scenario: Conversa de um visitante anterior
- **GIVEN** há mensagens hoje e um visitante usou o chat e saiu
- **WHEN** passam 60 segundos sem interação
- **THEN** a aplicação volta ao menu com o chat limpo e a mensagem visível

### Requirement: Reprodução em sequência da lista do dia
O ecrã de espera SHALL reproduzir os vídeos da lista do dia em sequência, voltando ao primeiro depois do último, enquanto estiver visível. Sempre que o ecrã de espera volta a abrir, MUST começar pelo primeiro vídeo da lista.

#### Scenario: Vários vídeos
- **GIVEN** a lista do dia tem três vídeos
- **WHEN** o terceiro termina
- **THEN** o primeiro volta a ser reproduzido desde o início

#### Scenario: Um só vídeo
- **GIVEN** a lista do dia tem um único vídeo
- **WHEN** esse vídeo termina
- **THEN** é repetido desde o início

### Requirement: Transição entre vídeos sem ecrã preto
Na passagem de um vídeo para o seguinte, o sistema SHALL manter visível a última imagem do vídeo anterior até o seguinte ter a primeira imagem pronta, e MUST NOT mostrar um ecrã preto.

#### Scenario: Passagem normal
- **WHEN** um vídeo termina e o seguinte começa
- **THEN** não se vê um ecrã preto entre os dois

### Requirement: Falha de um vídeo
Se um vídeo falhar ou ficar parado, o sistema SHALL registar o erro com a identificação do vídeo e passar ao seguinte.

#### Scenario: Um vídeo com erro
- **GIVEN** a lista tem três vídeos e o segundo não pode ser reproduzido
- **WHEN** chega a vez do segundo
- **THEN** o erro é registado e passa o terceiro

#### Scenario: Reprodução parada
- **WHEN** um vídeo fica 20 segundos sem avançar e sem reportar erro
- **THEN** é tratado como uma falha e passa o seguinte

### Requirement: Falha de todos os vídeos
Se todos os vídeos da lista falharem de seguida, o sistema SHALL mostrar o ecrã neutro e MUST esperar pelo menos 60 segundos antes de voltar a tentar, exceto se a lista do dia mudar entretanto.

#### Scenario: Todos falham
- **WHEN** todos os vídeos da lista falham sem nenhum ter sido reproduzido
- **THEN** é mostrado o ecrã neutro e só há nova tentativa 60 segundos depois

#### Scenario: A lista muda durante a espera
- **GIVEN** o ecrã neutro está visível porque todos os vídeos falharam
- **WHEN** fica disponível um vídeo novo para hoje
- **THEN** a reprodução recomeça sem esperar pelos 60 segundos

### Requirement: Ecrã neutro
Quando não há nenhum vídeo para reproduzir, o ecrã de espera SHALL mostrar uma imagem estática, a ecrã inteiro, com a identidade visual da DGADR. O toque MUST fechá-lo tal como fecha os vídeos.

#### Scenario: Sem vídeos para hoje
- **GIVEN** nenhum vídeo publicado inclui a data de hoje
- **WHEN** o ecrã de espera aparece
- **THEN** é mostrado o ecrã neutro e nenhum vídeo

#### Scenario: Toque no ecrã neutro
- **WHEN** o visitante toca no ecrã neutro
- **THEN** é mostrado o menu principal
