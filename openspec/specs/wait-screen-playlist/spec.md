# wait-screen-playlist Specification

## Purpose

Definir que vídeos publicados no backoffice passam no totem em cada dia, por que ordem, como as alterações lá chegam e como os ficheiros são guardados para o totem funcionar sem rede.

## Requirements

### Requirement: Origem única dos vídeos
O ecrã de espera SHALL mostrar apenas vídeos publicados no backoffice. A aplicação MUST NOT conter vídeos incluídos nem listas fixas de vídeos ou datas.

#### Scenario: Nada publicado
- **WHEN** não existe nenhum vídeo publicado no backoffice
- **THEN** nenhum vídeo é reproduzido

### Requirement: Acesso só de leitura
O totem SHALL apenas ler os dados e os ficheiros do backoffice, e MUST NOT criar, alterar ou apagar nada na origem.

#### Scenario: Limpeza de um vídeo antigo
- **WHEN** o totem apaga um vídeo da sua cópia local
- **THEN** os dados e ficheiros do backoffice ficam inalterados

### Requirement: Vídeos elegíveis
Um vídeo SHALL ser elegível quando está ativo e a data de hoje está entre a data de início e a data de fim, ambas incluídas.

#### Scenario: Vídeo de um só dia
- **GIVEN** um vídeo ativo com início e fim em 2027-01-06
- **WHEN** hoje é 2027-01-06
- **THEN** o vídeo é elegível, e não o é em 2027-01-05 nem em 2027-01-07

#### Scenario: Último dia
- **GIVEN** um vídeo ativo com fim em 2026-12-26
- **WHEN** são 23:59 de 2026-12-26 em Lisboa
- **THEN** o vídeo ainda é elegível, e deixa de o ser às 00:00

#### Scenario: Vídeo inativo
- **GIVEN** um vídeo inativo cujas datas incluem hoje
- **WHEN** a lista do dia é calculada
- **THEN** o vídeo não faz parte dela

### Requirement: Dia de hoje em Lisboa
O dia de hoje SHALL ser o da hora legal de Lisboa, incluindo a hora de verão, seja qual for o fuso horário configurado no equipamento.

#### Scenario: Horário de inverno
- **WHEN** são 00:00 UTC de 2026-12-27
- **THEN** em Lisboa já é 2026-12-27, e um minuto antes ainda era 2026-12-26

#### Scenario: Horário de verão
- **WHEN** são 23:00 UTC de 2026-07-01
- **THEN** em Lisboa já é 2026-07-02, e um minuto antes ainda era 2026-07-01

#### Scenario: Equipamento noutro fuso
- **GIVEN** o equipamento está configurado para outro fuso horário
- **WHEN** a lista do dia é calculada
- **THEN** o resultado é igual ao de um equipamento configurado para Lisboa

### Requirement: Ordem dos vídeos
A lista do dia SHALL ser ordenada por ordem crescente definida no backoffice, depois pela data de criação e depois pelo identificador. Valores em falta na sequência ou repetidos MUST ser aceites.

#### Scenario: Ordem repetida
- **GIVEN** dois vídeos elegíveis com a mesma ordem
- **WHEN** a lista do dia é calculada
- **THEN** passa primeiro o que foi criado há mais tempo

#### Scenario: Ordem e criação iguais
- **GIVEN** dois vídeos elegíveis com a mesma ordem e a mesma data de criação
- **WHEN** a lista do dia é calculada várias vezes
- **THEN** a ordem é sempre a do identificador

### Requirement: Registos inválidos
O sistema SHALL ignorar, sem falhar, os registos sem ficheiro, estado, datas, ordem ou tamanho válidos, e os que têm a data de início depois da data de fim. Os restantes registos MUST continuar a ser considerados.

#### Scenario: Registo incompleto entre registos válidos
- **GIVEN** três registos, um deles sem data de fim
- **WHEN** a lista do dia é calculada
- **THEN** os outros dois são considerados normalmente

#### Scenario: Faltam só dados informativos
- **GIVEN** um registo válido sem título, duração ou data de criação
- **WHEN** a lista do dia é calculada
- **THEN** o registo é considerado e, sem data de criação, fica depois dos que têm a mesma ordem

### Requirement: Alterações em tempo real
Com rede, uma alteração de ordem, datas, estado ou ficheiro no backoffice SHALL chegar ao totem sem reiniciar a aplicação, e MUST aplicar-se quando o vídeo em curso terminar.

#### Scenario: Reordenar durante a reprodução
- **GIVEN** está a ser reproduzido um vídeo
- **WHEN** a ordem é alterada no backoffice
- **THEN** o vídeo em curso vai até ao fim e o seguinte respeita a nova ordem

#### Scenario: Ligação recusada ou perdida
- **WHEN** a leitura em tempo real termina com erro
- **THEN** a última lista recebida continua a ser usada e a leitura volta a ser tentada

### Requirement: Vídeo em curso deixa de ser elegível
Se o vídeo em curso for desativado, removido ou as suas datas deixarem de incluir hoje, o sistema SHALL passar de imediato ao seguinte, ou ao ecrã neutro se não houver outro.

#### Scenario: Desativar o vídeo em curso
- **WHEN** o vídeo em curso é desativado no backoffice
- **THEN** o totem passa logo ao seguinte, sem esperar pelo fim

#### Scenario: Substituir o ficheiro do vídeo em curso
- **WHEN** o ficheiro do vídeo em curso é substituído e o vídeo continua ativo e dentro das datas
- **THEN** a versão em curso vai até ao fim e não volta a passar

### Requirement: Mudança de dia
O sistema SHALL recalcular a lista na mudança de dia em Lisboa, no máximo um minuto depois da meia-noite, mesmo sem rede e sem alterações no backoffice.

#### Scenario: Meia-noite
- **GIVEN** um vídeo termina a 26 e outro começa a 27
- **WHEN** passa a meia-noite de 26 para 27 em Lisboa
- **THEN** o totem deixa de mostrar o primeiro e passa a mostrar o segundo

### Requirement: Reprodução a partir do totem
Os vídeos SHALL ser reproduzidos de uma cópia guardada no totem e não da internet. Um vídeo ainda não descarregado MUST ser saltado até a cópia estar pronta.

#### Scenario: Repetições
- **WHEN** um vídeo já descarregado volta a passar
- **THEN** não é descarregado outra vez

#### Scenario: Vídeo por descarregar
- **GIVEN** dois vídeos para hoje, só um deles já descarregado
- **WHEN** o ecrã de espera está visível
- **THEN** passa o que está pronto, e o outro junta-se à sequência quando ficar disponível

### Requirement: Identificação do ficheiro
O totem SHALL identificar cada cópia pelo caminho do ficheiro na origem: um caminho novo é descarregado e um caminho já guardado é reutilizado, mesmo que outros dados do registo mudem.

#### Scenario: Só mudam as datas
- **WHEN** as datas de um vídeo já descarregado mudam no backoffice
- **THEN** a cópia existente é reutilizada

#### Scenario: Ficheiro substituído
- **WHEN** um registo passa a indicar um caminho novo
- **THEN** o ficheiro novo é descarregado e passa a ser usado

### Requirement: Verificação do ficheiro descarregado
Um ficheiro SHALL ser usado apenas depois de descarregado por completo e com o tamanho indicado no registo. Um descarregamento incompleto MUST NOT ser reproduzido, nem depois de reiniciar.

#### Scenario: Tamanho diferente
- **WHEN** o ficheiro descarregado não tem o tamanho indicado
- **THEN** é rejeitado e volta a ser descarregado mais tarde

#### Scenario: Interrupção a meio
- **WHEN** a aplicação é fechada durante um descarregamento
- **THEN** no arranque seguinte o ficheiro incompleto não é usado

### Requirement: Repetição de descarregamentos falhados
Um descarregamento falhado SHALL ser repetido com intervalos crescentes, sem impedir os restantes. Deixa de ser tentado quando o ficheiro já não constar de nenhum registo.

#### Scenario: Ficheiro antigo já apagado na origem
- **GIVEN** um vídeo foi substituído no backoffice, que apagou o ficheiro antigo
- **WHEN** o totem tenta obter o ficheiro antigo e recebe "não encontrado"
- **THEN** os outros vídeos continuam a ser descarregados e reproduzidos

#### Scenario: A rede volta
- **WHEN** a ligação à rede é restabelecida
- **THEN** os descarregamentos pendentes são tentados de imediato

### Requirement: Descarregamento antecipado
O totem SHALL descarregar também os vídeos ativos que começam nos próximos 7 dias, depois dos que são para hoje.

#### Scenario: Vídeo da próxima semana
- **GIVEN** hoje é 2026-12-30 e há um vídeo ativo com início em 2027-01-06
- **WHEN** o totem tem rede
- **THEN** o vídeo é descarregado, mas só passa a partir de 2027-01-06

### Requirement: Funcionamento sem rede
O totem SHALL guardar a última lista recebida e, sem rede, continuar a selecionar e a reproduzir os vídeos já descarregados, incluindo depois de reiniciar.

#### Scenario: Reiniciar sem rede
- **GIVEN** há vídeos para hoje descarregados
- **WHEN** o totem é reiniciado sem rede
- **THEN** os vídeos de hoje passam normalmente

### Requirement: Limpeza da cópia local
O totem SHALL apagar as cópias que já não constam de nenhum registo, ativo ou não, e MUST NOT apagar a que está a ser reproduzida. Só uma lista recebida com sucesso nesta execução pode originar a limpeza.

#### Scenario: Vídeo removido do backoffice
- **WHEN** um registo é removido e o seu vídeo não está em reprodução
- **THEN** a cópia é apagada do totem

#### Scenario: Remoção do vídeo em curso
- **WHEN** o vídeo em curso é removido do backoffice
- **THEN** a cópia só é apagada depois de deixar de estar em uso

#### Scenario: Sem rede ou com erro de leitura
- **WHEN** a leitura da lista falha ou o totem arranca sem rede
- **THEN** nenhuma cópia é apagada
