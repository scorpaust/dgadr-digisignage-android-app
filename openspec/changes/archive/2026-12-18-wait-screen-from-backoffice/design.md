# Design

## Context

Como funciona hoje (verificado no código):

- **Quando aparece e como sai**: `IdleProvider` ([utils/idle.tsx](../../../utils/idle.tsx)) arranca em espera e volta a ela após 60 s sem interação. `WaitScreen` é um `Modal` a ecrã inteiro; o toque (ou o BACK) chama `wake()`.
- **Leitor**: `Video` do `expo-av` 13.4.1 (ExoPlayer, desenhado numa `TextureView`). Há um único leitor, que troca de `source`. É criado um novo só após erro ou 20 s sem progresso.
- **Firebase**: SDK JS 12.9.0, configurado em [config.ts](../../../config.ts). A app já usa `onValue` e `getDownloadURL`.
- **Outros módulos instalados**: `expo-file-system` 15.4.5, AsyncStorage 1.24, NetInfo.
- **Testes**: não há framework. `node:test` com o `ts-node` já instalado corre TypeScript sem dependências novas (confirmado).

Dados reais lidos em 2026-12-17: leitura pública confirmada na base de dados e no Storage, três registos completos, e o tamanho de cada ficheiro igual ao `sizeBytes`. Um ficheiro inexistente devolve 404.

Duas limitações condicionam a solução:

- O SDK JS do Firebase **não guarda dados em disco** no React Native. Sem rede após reiniciar, o `onValue` simplesmente não dispara.
- Ao trocar a `source`, o `expo-av` liberta o leitor antes de carregar o seguinte, o que deixa o ecrã preto durante o carregamento.

## Goals / Non-Goals

**Goals:**

- Trocar a origem dos vídeos, sem mexer no fecho por toque. A deteção de inatividade só muda para dar prioridade às mensagens de trabalhadores (D14).
- Isolar as decisões (elegibilidade, ordem, dia, próximo vídeo, limpeza) em funções puras testáveis.
- Funcionar dias seguidos sem rede e sem intervenção.

**Non-Goals:**

- Alterar o backoffice ou as regras do Firebase.
- Enviar erros ou estado do totem para o Firebase: o totem só lê. Os erros ficam no `logcat`.
- Corrigir um relógio errado no equipamento.

## Decisions

### D1. Quatro peças com responsabilidades separadas

| Ficheiro | Responsabilidade |
|---|---|
| `utils/waitScreen/schedule.ts` | Funções puras, sem imports de React Native nem de Firebase |
| `services/WaitScreenService.ts` | Firebase, última lista guardada, descarregamentos, limpeza, mudança de dia |
| `components/wait-screen/WaitScreenPlayer.tsx` | Reprodução da lista pronta a usar |
| `components/wait-screen/NeutralScreen.tsx` | Imagem estática |

O serviço arranca com a app e não com o ecrã de espera, para descarregar e receber alterações também enquanto alguém usa o menu. `WaitScreen.tsx` mantém o `Modal`, o toque e as barras de sistema.

### D2. O dia em Lisboa calcula-se com a regra europeia e não com `Intl`
`lisbonDay(instante)` soma uma hora ao UTC entre o último domingo de março e o último domingo de outubro, ambos à 01:00 UTC, e devolve `AAAA-MM-DD`.
- **Porquê**: é exato para as regras em vigor, não depende do fuso nem da base de dados de fusos do equipamento (o emulador do totem é Android 7.1) e testa-se com datas fixas.
- **Alternativa**: `Intl.DateTimeFormat` com `timeZone: "Europe/Lisbon"`. No Hermes depende do sistema Android, que pode estar desatualizado.
- **Custo**: se a UE acabar com a mudança de hora, esta função tem de ser alterada.

### D3. Validação dos registos
- **Obrigatórios**: `active` booleano; `storagePath` dentro de `wait_screen/` e sem `..`; `startDate` e `endDate` datas reais em `AAAA-MM-DD`, com início ≤ fim; `order` número finito; `sizeBytes` inteiro positivo.
- **Opcionais**: `title`, `durationMs`, `updatedAt` e `createdAt`. Sem `createdAt`, o registo fica depois dos que têm a mesma ordem.

### D4. Deteção da mudança de dia
Uma verificação a cada 30 s compara `lisbonDay(agora)` com o último dia calculado, e também quando a app volta ao primeiro plano.
- **Porquê**: um temporizador único até à meia-noite falharia se o relógio fosse acertado pela rede depois do arranque.

### D5. Última lista em AsyncStorage e origem da lista
O conteúdo bruto de `/wait_screen` é guardado sempre que é recebido. No arranque usa-se essa cópia até chegar a primeira leitura.
- A lista traz a indicação de ter sido recebida nesta execução ou restaurada. **Só uma lista recebida autoriza a limpeza.**
- Uma leitura com sucesso e vazia é válida: não há vídeos.
- Se o Firebase cancelar o `onValue` com erro, a lista mantém-se e a subscrição é refeita com intervalos crescentes.
- Usa-se a função de cancelamento devolvida pelo `onValue`, e não `off(ref)`, que removeria outros ouvintes.

### D6. Ficheiros em `documentDirectory/wait_screen/`
- **Local**: o `cacheDirectory` pode ser esvaziado pelo Android quando falta espaço.
- **Nome**: derivado do `storagePath` por uma conversão sem colisões. Não é preciso um índice à parte: o ficheiro existir com o nome final significa que foi verificado.
- **Descarregamento**: `getDownloadURL` + `downloadAsync` para `<nome>.part`. Exige estado HTTP 200 e tamanho igual a `sizeBytes`; só depois muda o nome com `moveAsync`. O estado tem de ser verificado porque o `downloadAsync` não falha com um 404.
- **Arranque**: apaga os `.part` e confirma o tamanho dos ficheiros existentes.
- **Fila**: um de cada vez, primeiro os de hoje pela ordem de passagem e depois os dos próximos 7 dias.
- **Repetição**: intervalos por ficheiro de 5 s, a duplicar até 10 min. Um ficheiro falhado não bloqueia os outros. Quando a rede volta (NetInfo), tenta de imediato.
- Antes de usar um resultado, confirma que o `storagePath` ainda consta de algum registo.

### D7. Limpeza
Apaga os ficheiros cujo `storagePath` não aparece em **nenhum** registo bruto, mesmo inativo ou inválido. O leitor indica os ficheiros que tem carregados (em reprodução e em preparação). Esses são poupados, e a limpeza repete-se quando são libertados.

### D8. Dois leitores que alternam, para não haver preto
Ficam dois `Video` montados: um reproduz e o outro carrega o seguinte, em pausa. Quando o primeiro acaba, a sua última imagem fica visível até o segundo indicar `onReadyForDisplay`; só então trocam de visibilidade.
- **Memória**: as vistas são reutilizadas. A change anterior mostrou que criar um leitor por vídeo faz crescer a memória. Só se recria um leitor após uma falha.
- **Um só vídeo**: os dois leitores usam o mesmo ficheiro. Como a `source` não muda, o leitor que fica à espera volta ao início com `setStatusAsync({ positionMillis: 0, shouldPlay: false })`.
- **Primeira imagem**: o `expo-av` descarta o `onReadyForDisplay` se chegar antes de o vídeo estar marcado como carregado. Em alternativa, um vídeo que já avançou mais de 300 ms é mostrado.
- **Se o equipamento não suportar dois descodificadores**: uma falha na preparação não conta como falha do vídeo. Esse vídeo é carregado na sua vez, depois de o outro leitor ser libertado com `unloadAsync()`, que mantém a última imagem visível. Após três falhas de preparação seguidas, deixa de preparar e usa um leitor de cada vez até o ecrã de espera voltar a abrir.
- **Alternativa**: manter um leitor. Rejeitada porque o preto entre vídeos é inevitável no `expo-av`.
- O primeiro vídeo aparece por cima do ecrã neutro, que substitui o fundo preto atual.

### D9. Aplicar alterações sem cortar o vídeo
Uma função pura decide o próximo a partir da lista nova e do vídeo em curso:
- **Em curso ainda na lista**: o próximo é o que vem a seguir a ele na nova ordem.
- **Em curso fora da lista**: o próximo é o primeiro que ficaria depois dele na ordenação, ou o primeiro da lista.

O vídeo em curso identifica-se pelo `id` do registo. Se o `id` deixou de ser elegível, a passagem é imediata. Se só mudou o `storagePath`, vai até ao fim. Uma alteração refaz também a preparação do seguinte.

Enquanto o ficheiro substituto não estiver descarregado, o vídeo é saltado. Se for o único do dia, aparece o ecrã neutro durante esse tempo. Não se repete a versão antiga, porque foi substituída de propósito.

### D10. Falhas
Conta-se uma falha por vídeo, reposta quando algum reproduz. Quando todos falham: ecrã neutro e nova tentativa após 60 s ou quando a lista mudar. Cada falha é registada com `console.warn`, o `id` e o `storagePath`. O vigia de 20 s mantém-se, aplicado só ao leitor ativo.
- **Posição pedida e não recebida**: o `expo-av` não envia atualizações quando arranca um vídeo já preparado, o que fazia o vigia dar como parados vídeos que estavam a passar. A posição é pedida uma vez por segundo com `getStatusAsync()`.
- **Fim do vídeo**: o ExoPlayer só o assinala quando o áudio escoa, mesmo sem som. Num equipamento sobrecarregado pode não acontecer, por isso um vídeo parado 1,5 s na última imagem conta como terminado.
- **App suspensa ou relógio acertado**: se passarem mais de 10 s entre verificações, esse tempo não conta como paragem.

### D11. Ecrã neutro com `assets/splash.png`
Já tem o logótipo da DGADR em fundo branco, formato vertical e 1284×2778. O `dgadr-logo.png` só tem 239×67 e ficaria desfocado no totem. Por ser também a imagem de arranque, não há salto visual ao abrir a app.

### D12. Testes com `node:test` e `ts-node`
Script `test:wait-screen` no `package.json`, com as opções do `ts-node` num `tsconfig` próprio, para funcionar igual em Windows.
- **Alternativa**: `jest-expo`. Traz muitas dependências para testar funções sem React Native.

### D13. Barra de navegação escondida antes de abrir o `Modal`
O `Modal` do React Native copia o estado das barras de sistema no momento em que abre. A barra era escondida em paralelo, por isso às vezes ficava visível sobre os vídeos. Agora é escondida primeiro; nesse instante o ecrã neutro tapa o menu.

### D14. Mensagens de trabalhadores com prioridade
- **Regra pura e testável** (`utils/waitScreen/greetings.ts`): `greetingsForDay(employees, dia)` devolve as boas-vindas e as despedidas do dia, com os critérios atuais do `NotificationScheduler` (`startDate` igual a hoje; `endDate` igual a hoje e com `startYear`). O dia passa a ser o de Lisboa (`lisbonDay`), igual ao dos vídeos.
- **Mudança de dia**: hoje as mensagens só são calculadas quando a lista de trabalhadores muda, e nunca são retiradas. Passam a ser recalculadas também na mudança de dia, com a mesma verificação de 30 s.
- **Origem única**: `services/GreetingsService.ts` lê `/employees`, calcula as mensagens de hoje e serve o `NotificationScheduler`, o `IdleProvider` e o aviso de evento.
- **Suspender o ecrã de espera**: o `IdleProvider` recebe `suspended` quando há mensagens hoje. Enquanto houver, o ecrã de espera não é mostrado. A contagem de 60 s continua e, quando termina, só repõe a sessão (`sessionId`), para o visitante seguinte não ver a conversa do anterior.
- **Quando as mensagens acabam**: o ecrã de espera volta de imediato se não houve interação nos últimos 60 s; caso contrário, quando esse tempo passar.
- **Fechar uma mensagem**: mantém-se o comportamento atual, em que volta a abrir 10 s depois.
- **Boas-vindas e despedida no mesmo dia**: alternam de 15 em 15 s. As duas caixas ficavam sobrepostas e, sem o ecrã de espera, só se veria a despedida o dia todo.
- **Cópia mínima no totem**: guarda nome, departamento e data só das mensagens de hoje e dos 7 dias seguintes, e apaga-as depois. Permite mostrá-las após reiniciar sem rede. A lista completa nunca é guardada.
- **Arranque**: se a cópia já tem uma mensagem para hoje, aparece de imediato. Caso contrário, o ecrã neutro fica à vista até a lista chegar, no máximo 5 s, para os vídeos não aparecerem antes de uma mensagem. O toque fecha-o como habitualmente.
- **Aviso do próximo evento**: não abre nesses dias. Taparia a mensagem até alguém o fechar.
- **Descarregamentos**: continuam nesses dias, para os vídeos estarem prontos quando voltarem.

## Risks / Trade-offs

- [Sem rede há mais de 7 dias, ou mensagem registada com o totem sem rede] → o totem não a conhece e passam os vídeos até a rede voltar.
- [A lista demora mais de 5 s no arranque e traz uma mensagem ainda desconhecida] → os vídeos aparecem por instantes e fecham-se quando a lista chega.
- [O totem físico pode não aguentar dois descodificadores 1080p] → D8 recorre a um de cada vez. Confirmar no totem.
- [Memória a crescer com dois leitores] → teste prolongado com medição, como na change anterior.
- [Relógio do totem errado mostra vídeos do dia errado] → fora do âmbito; confirmar a hora automática no totem.
- [Falta de espaço] → o descarregamento falha, é registado e repetido; os vídeos já guardados continuam a passar.
- [Primeiro arranque sem rede] → ecrã neutro até haver ligação.
- [Dias sem nenhum vídeo publicado] → ecrã neutro. Com os dados atuais acontece de 2026-12-31 a 2027-01-05.

## Migration Plan

1. Arquivar `add-idle-wait-screen`, que cria a spec `idle-wait-screen` que esta change modifica.
2. Implementar e verificar no emulador.
3. Gerar o APK e instalá-lo no totem **com rede**, para o primeiro descarregamento.
4. Reversão: reinstalar o APK anterior, que traz os vídeos antigos incluídos. Nada muda no Firebase.
