# Spec Delta

## Purpose

Transformar o totem num ecrã de sinalética ativo quando ninguém o está a usar: mostrar vídeos institucionais em ecrã inteiro no arranque e após inatividade, e devolver o menu da aplicação assim que um visitante toca no ecrã.

## ADDED Requirements

### Requirement: Ecrã de espera no arranque
Ao abrir a aplicação, o sistema SHALL mostrar o ecrã de espera antes de qualquer outro conteúdo interativo, já em reprodução, sem exigir qualquer ação do utilizador.

#### Scenario: Arranque a frio
- **WHEN** a aplicação é aberta
- **THEN** o ecrã de espera é mostrado e o primeiro vídeo começa a reproduzir automaticamente

### Requirement: Reprodução alternada e contínua dos vídeos
O ecrã de espera SHALL reproduzir os dois vídeos institucionais em alternância, por ordem fixa, voltando ao primeiro depois do último, indefinidamente enquanto estiver visível.

#### Scenario: Fim do primeiro vídeo
- **WHEN** o vídeo "Boas Festas DGADR" termina
- **THEN** o vídeo "Feliz Natal DGADR" começa a reproduzir de imediato

#### Scenario: Fim do último vídeo
- **WHEN** o vídeo "Feliz Natal DGADR" termina
- **THEN** o vídeo "Boas Festas DGADR" volta a reproduzir desde o início

#### Scenario: Erro a carregar um vídeo
- **GIVEN** um dos vídeos não pode ser carregado ou reproduzido
- **WHEN** o ecrã de espera tenta reproduzi-lo
- **THEN** o ecrã de espera passa para o vídeo seguinte em vez de ficar parado num ecrã vazio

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
Depois de o ecrã de espera ser fechado, o sistema SHALL voltar a mostrá-lo quando passarem 60 segundos sem qualquer interação do utilizador. Qualquer toque ou gesto em qualquer parte da aplicação MUST reiniciar a contagem.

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
Os avisos que a aplicação abre automaticamente no arranque (próximo evento, boas-vindas e despedidas de trabalhadores) SHALL ser mostrados apenas depois de o ecrã de espera ser fechado pela primeira vez, e MUST NOT ficar escondidos por trás dos vídeos nem aparecer por cima deles.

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
