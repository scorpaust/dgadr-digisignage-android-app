# Tasks

## 1. Assets, configuração e dependências

- [x] 1.1 Renomear `assets/wait_screen/videos/Boas Festas DGADR (1).mp4` → `boas-festas-dgadr.mp4` e `Feliz Natal DGADR.mp4` → `feliz-natal-dgadr.mp4` (D4); verificar com `ls assets/wait_screen/videos` que só existem os dois nomes novos
- [x] 1.2 Criar `config/waitScreen.ts` com `IDLE_TIMEOUT_MS = 60_000`, `WAIT_SCREEN_MUTED = true` e `WAIT_SCREEN_PLAYLIST` (os dois `require` por esta ordem: Boas Festas, Feliz Natal); verificar com `npx tsc --noEmit` que não surgem erros novos nesse ficheiro
- [x] 1.3 Instalar `expo-navigation-bar` com `npx expo install expo-navigation-bar` (versão do SDK 49) e confirmar no `.d.ts` instalado os nomes de `setVisibilityAsync`/`setBehaviorAsync`; verificar que `package.json` e o lockfile ficam atualizados e que `npx expo-doctor` não reporta incompatibilidades de versão

## 2. Deteção de inatividade (IdleProvider)

- [x] 2.1 Criar `utils/idle.tsx` com `IdleProvider` e `useIdle()` (`isIdle` inicial `true`, `hasWokenOnce`, `sessionId`, `wake()`, `reportActivity()`), com um único `setTimeout` reagendado a partir de `lastActivity` e parado enquanto `isIdle` (D5); verificar com `npx tsc --noEmit`
- [x] 2.2 Incrementar `sessionId` só nas passagens a idle por inatividade (não no arranque) e pôr `hasWokenOnce = true` no primeiro `wake()` (D6/D7); verificar com logs temporários em `__DEV__` que o `sessionId` muda após 60 s e não muda no arranque
- [x] 2.3 Tratar o `AppState`: ao voltar a `active`, se já passaram ≥ `IDLE_TIMEOUT_MS` desde a última atividade, mostrar logo o ecrã de espera; senão reagendar para o tempo que falta (D5); verificar em emulador: abrir uma ligação externa, esperar mais de 60 s, voltar → ecrã de espera
- [x] 2.4 Exportar o componente `ActivityCapture` (View `flex:1` com `onStartShouldSetResponderCapture`/`onMoveShouldSetResponderCapture` que chamam `reportActivity()` e devolvem `false`); verificar com `npx tsc --noEmit`

## 3. Componente WaitScreen

- [x] 3.1 Criar `components/wait-screen/WaitScreen.tsx`: `Modal` (`animationType="fade"`, `statusBarTranslucent`, `hardwareAccelerated`, `onRequestClose={wake}`) com fundo preto e `Pressable` a ecrã inteiro que chama `wake()` (D1); verificar no emulador que um toque fecha o ecrã e que o botão do menu por baixo não é acionado
- [x] 3.2 Juntar o `Video` do `expo-av` com `ResizeMode.COVER`, `shouldPlay`, sem controlos nativos, `isMuted={WAIT_SCREEN_MUTED}`, a trocar só a `source` sem remontar a vista (ver D3), a avançar para o vídeo seguinte em `didJustFinish` e em `onError`, com proteção contra falhas seguidas (D3); verificar no emulador a ordem Boas Festas → Feliz Natal → Boas Festas, sem controlos visíveis e sem faixas pretas
- [x] 3.3 Reiniciar no primeiro vídeo (`index = 0`) sempre que o ecrã de espera volta a abrir, e desmontar o `Video` quando não está visível; verificar que, depois de fechar a meio do 2.º vídeo e esperar 60 s, o ecrã reabre no 1.º vídeo
- [x] 3.4 Esconder as barras de sistema durante a espera: `StatusBar hidden` e `NavigationBar.setVisibilityAsync("hidden")` + `setBehaviorAsync("overlay-swipe")` ao abrir, `"visible"` ao fechar, tudo protegido com `try/catch` (D2); verificar num dispositivo/emulador Android que nenhuma barra de sistema fica visível sobre os vídeos

## 4. Integração no App.tsx e reposição de sessão

- [x] 4.1 Envolver a árvore de `App.tsx` em `IdleProvider`, pôr os capture handlers na `View` raiz e renderizar `<WaitScreen />` por último (D5/D8); verificar que a app arranca no ecrã de espera e que, depois de fechado, volta a ele ao fim de 60 s sem toques
- [x] 4.2 Pôr `key={sessionId}` no `NavigationContainer` e limpar `popupEvent` ao entrar em espera (D6); verificar: escrever uma pergunta no chat de Pedidos de Informação, navegar para outra tab, esperar 60 s, tocar → aparece o menu principal e o chat está vazio
- [x] 4.3 Adiar o `EventDetailModal` de arranque até o ecrã de espera ser fechado (`!isIdle`, D7); verificar, com um evento futuro no Firebase, que o pop-up não aparece sobre os vídeos e surge logo a seguir ao primeiro toque, e que não volta a aparecer em ciclos seguintes
- [x] 4.4 Esconder os `GreetingModal` do [NotificationScheduler.tsx](../../../components/notifications/NotificationScheduler.tsx) enquanto o ecrã de espera está visível (`!isIdle`, D7; também cobre a reabertura automática de 10 s); verificar com um trabalhador de teste com `startDate` de hoje em `/employees` que o modal só aparece depois do primeiro toque

## 5. Cobertura de atividade em modais e no chat

- [x] 5.1 Envolver o conteúdo dos `Modal` de `EventDetailModal`, `GreetingModal`, `NewsletterCoverModal`, `OrgNodeModal` e `InformationRequestScreen` (o `UsefulLinksComponent` não tem `Modal`) em `ActivityCapture`; verificar com o `grep -rn "<Modal" components screens` que todos os modais (exceto o `WaitScreen`) têm `ActivityCapture`, e no emulador que tocar repetidamente dentro de um modal durante 90 s não abre o ecrã de espera
- [x] 5.2 Chamar `reportActivity()` no `onChangeText` do `TextInput` do [ChatComponent.tsx](../../../components/chat/ChatComponent.tsx) (teclado do sistema); verificar que escrever continuamente durante mais de 60 s sem tocar noutros sítios não abre o ecrã de espera
- [x] 5.3 Documentar no [README.md](../../../README.md) uma secção "Ecrã de espera": onde trocar os vídeos/playlist, as constantes `IDLE_TIMEOUT_MS`/`WAIT_SCREEN_MUTED`, a regra "qualquer `Modal` novo deve envolver o conteúdo em `ActivityCapture`" e a necessidade de novo build nativo; verificar que os caminhos e nomes indicados no README existem no código

## 6. Verificação integrada no build Android

- [x] 6.1 Gerar o build (`pnpm build:apk` ou dev client), instalar num dispositivo/emulador em retrato com resolução próxima da do totem e correr a checklist completa da spec `idle-wait-screen` (arranque, alternância, ecrã inteiro, sem som, toque não atravessa, 60 s, reposição de sessão, pop-ups adiados, retoma do background); registar o resultado no PR (registado em [verification.md](verification.md))
- [x] 6.2 Deixar a app no ecrã de espera pelo menos 30 minutos e confirmar que os vídeos continuam a alternar sem bloquear e sem aumento visível de memória (`adb shell dumpsys meminfo com.scorpaust.dgadrdigisignageandroidapp` no início e no fim)

## Workflow follow-up

- Arquivar a change (`/openspec-archive-change`) depois de validada no totem real.
