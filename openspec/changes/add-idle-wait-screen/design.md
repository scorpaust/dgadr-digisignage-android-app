# Design

## Context

- Stack: Expo SDK 49 (dev client + EAS), React Native 0.72, React Navigation 6 (bottom tabs `TabScreen` com um `StackScreen` aninhado na tab "Menu"), `expo-av ~13.4` já instalado e usado em [components/MediaGallery.tsx](../../../components/MediaGallery.tsx).
- O ecrã-alvo é um totem vertical grande. Os tamanhos da UI são escalados por `windowWidth / 320` (ver `scaleFactor` em [App.tsx](../../../App.tsx) e [utils/scaling.ts](../../../utils/scaling.ts)). O ecrã de espera não tem UI própria, por isso não precisa de escalonamento — só de preencher o ecrã.
- Vídeos: `Boas Festas DGADR (1).mp4` (1080×1920, 20 s, ~18 MB) e `Feliz Natal DGADR.mp4` (1080×1920, 8,4 s, ~6,7 MB), ambos H.264 + AAC. Já estão em formato retrato 9:16, igual à orientação da app (`"orientation": "portrait"`).
- [App.tsx](../../../App.tsx) renderiza `NotificationScheduler` (abre `GreetingModal`), `NavigationContainer > TabScreen`, `EventDetailModal` (pop-up do próximo evento no arranque) e o `NewsTicker` posicionado em absoluto.
- Há vários `Modal` do React Native (`EventDetailModal`, `GreetingModal`, `NewsletterCoverModal`, `OrgNodeModal`, `UsefulLinksComponent`, `InformationRequestScreen`). No Android, um `Modal` abre numa janela nativa à parte: os toques lá dentro **não** passam pelos handlers da `View` raiz da app.
- O ecrã de Pedidos de Informação mantém conversas em estado local; as bottom tabs mantêm os ecrãs montados, por isso esse estado sobrevive a mudanças de tab.
- Não há framework de testes no projeto; a verificação é manual, em emulador/dispositivo.

## Goals / Non-Goals

**Goals:**
- Ecrã de espera a ecrã inteiro que fica por cima de tudo, incluindo modais e barras de sistema.
- Deteção de inatividade fiável em toda a app, incluindo dentro de modais e no chat.
- Reposição completa do estado do visitante sem ter de alterar cada ecrã.
- Implementação isolada num componente e num provider, para ser fácil trocar vídeos ou tempos.

**Non-Goals:**
- Gerir a playlist remotamente (Firebase/Storage). Os vídeos ficam no bundle; trocá-los exige um novo build.
- Modo kiosk/lock-task do Android, manter o ecrã ligado ou impedir a saída da app: já é tratado pela configuração do dispositivo.
- Trazer a app de volta ao primeiro plano se o visitante abrir uma app externa (browser, telefone) e a deixar aberta.
- Testes automáticos: não há infraestrutura de testes no projeto, e criá-la está fora do âmbito desta change.

## Decisions

### D1. O ecrã de espera é um `Modal` RN, não uma `View` absoluta
`<Modal visible animationType="fade" statusBarTranslucent hardwareAccelerated onRequestClose={dismiss}>` com fundo preto.
- **Porquê**: uma `View` absoluta fica por baixo de qualquer `Modal` aberto (janela nativa separada) e não cobre a área da barra de estado. Um `Modal` com `statusBarTranslucent` cobre a janela toda. Como é apresentado depois de outros modais já abertos, fica por cima deles.
- **Alternativa**: um ecrã de navegação próprio (`WaitScreen` como rota). Foi rejeitada porque a tab bar e o ticker vivem fora da navegação e continuariam visíveis, e porque obrigaria a mexer na estrutura do navigator.
- `onRequestClose` (botão "back" do Android) também fecha o ecrã de espera, o que é coerente com "interação = acordar".

### D2. Barras de sistema escondidas durante a espera
- `StatusBar` (do `react-native`) com `hidden` enquanto o ecrã de espera está visível.
- `expo-navigation-bar`: `setVisibilityAsync("hidden")` + `setBehaviorAsync("overlay-swipe")` ao mostrar, e `setVisibilityAsync("visible")` ao fechar. Instalar com `npx expo install expo-navigation-bar` para ficar com a versão compatível com o SDK 49 (as docs atuais preferem `setHidden`, mas no SDK 49 a API é a `*Async`, que se confirma no `.d.ts` instalado).
- **Alternativa**: imersivo permanente via tema Android. Foi rejeitada porque altera o comportamento da app inteira e obriga a mexer em código nativo/config plugin.
- Se o totem já tiver as barras desativadas por política do dispositivo, estas chamadas não fazem nada.

### D3. Leitor: um único `Video` do `expo-av` com alternância por índice
- `const PLAYLIST = [require(".../boas-festas-dgadr.mp4"), require(".../feliz-natal-dgadr.mp4")]`, com estado `index`.
- `<Video source={PLAYLIST[index]} shouldPlay resizeMode={ResizeMode.COVER} useNativeControls={false} isLooping={false} isMuted={WAIT_SCREEN_MUTED} onPlaybackStatusUpdate={s => s.isLoaded && s.didJustFinish && next()} onError={next} style={StyleSheet.absoluteFill} />`.
- `next = () => setIndex(i => (i + 1) % PLAYLIST.length)`. Nas trocas normais **reutiliza-se a mesma vista nativa** e só muda a `source`. O `expo-av` recarrega o leitor e o vídeo novo arranca do zero. A primeira versão usava `key={index}`, mas no teste de 30 min no emulador isso fazia crescer o Ashmem (buffers de vídeo) de forma contínua, com ~110 trocas por hora.
- **Recuperação de falhas**: depois de um `onError`, o leitor nativo reutilizado pode ficar preso; no emulador a imagem ficou congelada. Nesses casos incrementa-se uma `playerKey`, o que cria um leitor novo, e passa-se ao vídeo seguinte. Um **vigia** (verificação a cada 5 s) faz o mesmo se não houver progresso de reprodução durante 20 s sem erro reportado. As falhas são raras, por isso o custo em memória de criar um leitor novo é desprezável.
- `ResizeMode.COVER` cumpre "TODO o ecrã": nos ecrãs 9:16 não corta nada; noutras proporções corta só as margens.
- **Alternativa**: dois `Video` sobrepostos com pré-carregamento, para transições sem frame preto. Foi rejeitada para já porque duplica descodificadores num hardware de sinalética possivelmente modesto. Fica como melhoria se o "piscar" entre vídeos for visível (ver Riscos).
- **Alternativa**: `expo-video`. Não existe no SDK 49.
- Proteção contra erros em ciclo: se os dois vídeos falharem seguidos, o ecrã de espera para de tentar e fica preto até haver um toque, para não entrar num loop de erros.

### D4. Assets renomeados
Os ficheiros passam a `assets/wait_screen/videos/boas-festas-dgadr.mp4` e `feliz-natal-dgadr.mp4`. Nomes com espaços e parênteses funcionam no `require`, mas são frágeis no Metro e no EAS. O Metro já trata `.mp4` como asset e `assetBundlePatterns: ["**/*"]` já os inclui no bundle.

### D5. Inatividade: `IdleProvider` (Context) + captura de toques na raiz
- `utils/idle.tsx` exporta `IdleProvider`, `useIdle()` → `{ isIdle, wake(), reportActivity() }` e o componente `ActivityCapture`.
- Constantes em `config/waitScreen.ts`: `IDLE_TIMEOUT_MS = 60_000`, `WAIT_SCREEN_MUTED = true`.
- Estado inicial: `isIdle = true`, para mostrar o ecrã de espera no arranque.
- Timer: `lastActivityRef = Date.now()` a cada atividade; um único `setTimeout` é reagendado para `lastActivity + IDLE_TIMEOUT_MS`. Não usamos `setInterval` a fazer polling. Com `isIdle = true` o timer fica parado.
- Captura na raiz: a `View` que envolve tudo em `App.tsx` recebe `onStartShouldSetResponderCapture={() => { reportActivity(); return false; }}` e o mesmo para `onMoveShouldSetResponderCapture`. Devolver `false` garante que o toque continua a chegar aos componentes normalmente.
- `ActivityCapture`: uma `View` `flex:1` com os mesmos handlers, para envolver o conteúdo de cada `Modal` existente, já que os modais não passam pela raiz (ver Context). Aplica-se nos 6 componentes com `Modal`.
- O teclado do sistema não gera eventos de toque no RN. O `TextInput` do chat chama `reportActivity()` em `onChangeText`. O `VirtualKeyboard` é RN puro e já é coberto pela captura de toques.
- `AppState`: quando a app volta a `active`, se `Date.now() - lastActivity >= IDLE_TIMEOUT_MS` mostra logo o ecrã de espera; senão reagenda o timer para o tempo que falta. Isto cobre os timers JS congelados em background.
- **Alternativa**: `PanResponder` global. Foi rejeitada porque o capture handler é mais simples e não compete com o responder dos componentes.

### D6. Reposição da sessão através de `key` no `NavigationContainer`
- `IdleProvider` expõe `sessionId` (número), incrementado de cada vez que `isIdle` passa a `true` por inatividade. Não é incrementado no arranque.
- `App.tsx`: `<NavigationContainer key={sessionId}>`. Mudar a `key` desmonta e remonta toda a árvore de navegação: volta à tab inicial "Menu", limpa o estado local (conversas do chat, scrolls, modais internos dos ecrãs).
- A remontagem acontece **por trás** do ecrã de espera, quando este é mostrado, e não no toque de acordar. Assim o custo de recarregar dados fica escondido e o menu aparece já pronto.
- O `EventDetailModal` de arranque e o `NotificationScheduler` ficam fora do `NavigationContainer`. O pop-up de evento é limpo (`setPopupEvent(null)`) ao entrar em espera.
- **Alternativa**: `navigationRef.reset(...)` mais limpeza manual de estado em cada ecrã. Foi rejeitada porque é frágil: cada ecrã novo teria de se lembrar de se limpar.

### D7. Pop-ups de arranque adiados
- `App.tsx`: o `EventDetailModal` só é renderizado quando `popupEvent && !isIdle`. Como `isIdle` começa a `true`, isto implica um primeiro `wake()`. O fetch continua no arranque, para o pop-up estar pronto ao primeiro toque.
- `NotificationScheduler`: os `GreetingModal` só são renderizados com `!isIdle`. Usa-se `!isIdle` e não `hasWokenOnce` porque o `NotificationScheduler` reabre estes modais 10 s depois de fechados, o dia todo. Com `hasWokenOnce`, reabririam **por cima** dos vídeos nos ciclos seguintes.
- O pop-up de evento continua a ser mostrado só uma vez por arranque da app, como hoje. Não volta a aparecer a cada ciclo de inatividade.

### D8. Árvore de componentes resultante
```
SafeAreaProvider
└─ IdleProvider
   ├─ NotificationScheduler        (modais só com !isIdle)
   └─ View (capture handlers)
      ├─ NavigationContainer key={sessionId} → TabScreen
      ├─ EventDetailModal          (se popupEvent && !isIdle)
      ├─ NewsTicker
      └─ WaitScreen                (Modal, visible={isIdle})
```
`components/wait-screen/WaitScreen.tsx` lê `isIdle`/`wake` do contexto. Quando não está visível, desmonta o `Video` para libertar o descodificador.

## Risks / Trade-offs

- [Frame preto de ~100–300 ms entre vídeos com um único `Video`] → aceitável num ecrã de espera. Se ficar mal no totem real, passar para dois `Video` com pré-carregamento (D3, alternativa).
- [APK maior em ~25 MB] → aceitável para um dispositivo dedicado. Comprimir os vídeos (por ex. CRF 23–26) se o tamanho do build for um problema.
- [Captura de toques não cobre uma superfície nova, por ex. um `Modal` criado no futuro sem `ActivityCapture`] → o pior caso é o ecrã de espera aparecer enquanto alguém usa esse modal há mais de 60 s. Mitigação: documentar no README que qualquer `Modal` novo deve envolver o conteúdo em `ActivityCapture`.
- [O `expo-navigation-bar` exige um novo build nativo; o build antigo rebenta ao importar o módulo] → fazer o import com guarda (`try/catch` à volta das chamadas) e distribuir um build novo antes de usar o OTA/JS novo.
- [Remontar a navegação a cada ciclo volta a pedir dados ao Firebase e às APIs] → acontece no máximo uma vez por período de inatividade. Custo desprezável.
- [A pessoa está a ler sem tocar durante mais de 60 s (por ex. o organograma ou uma newsletter longa)] → o ecrã de espera aparece e o estado perde-se. É o comportamento pedido. O tempo fica numa constante única (`IDLE_TIMEOUT_MS`) para afinar depois.
- [Vídeos de Natal são sazonais] → trocar os ficheiros e a lista `PLAYLIST` num único sítio. A gestão remota fica fora do âmbito.

## Migration Plan

1. Fazer o merge e gerar um build novo (`pnpm build:apk` / dev client) por causa do `expo-navigation-bar`.
2. Instalar no totem e validar a checklist manual de `tasks.md`.
3. Rollback: reinstalar o APK anterior. Não há dados persistidos nem migrações.

## Open Questions

- Som dos vídeos: por omissão ficam **sem som** (`WAIT_SCREEN_MUTED = true`), pensando num átrio de entrada com reprodução em ciclo de ~28 s. Basta mudar a constante se a DGADR quiser som. Não altera a spec, a abordagem nem as tarefas.
