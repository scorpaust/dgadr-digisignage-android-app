# Proposal

## Why

A aplicação corre num totem vertical de grandes dimensões à entrada do edifício da DGADR. Quando ninguém interage, o ecrã fica parado no menu (ou no último ecrã usado por um visitante anterior), o que não atrai atenção nem comunica nada. Uma "wait screen" com os vídeos institucionais em loop, a ecrã inteiro, torna o totem num ecrã de sinalética ativo e convida à interação — e o regresso automático após inatividade garante que cada visitante começa sempre a partir do menu.

## What Changes

- Novo ecrã de espera (wait screen) que, ao arrancar a aplicação, reproduz em alternância os vídeos de `assets/wait_screen/videos/` (`Boas Festas DGADR (1).mp4` → `Feliz Natal DGADR.mp4` → …) em loop contínuo.
- Os vídeos ocupam **todo** o ecrã (por cima da tab bar, do ticker de notícias, do cabeçalho e das barras de sistema Android), sem controlos de reprodução visíveis.
- Um toque em qualquer ponto do ecrã de espera fecha-o e mostra o menu principal da aplicação; esse toque não é encaminhado para os elementos por baixo.
- Após o ecrã de espera ser fechado, **60 segundos** sem qualquer interação (toque/gesto em qualquer ecrã, incluindo modais e teclado virtual do chat) voltam a mostrar o ecrã de espera.
- Ao voltar ao ecrã de espera, a sessão do visitante é reposta: a navegação regressa ao menu e o estado dos ecrãs (por ex. conversas do chat de Pedidos de Informação) é limpo, para que o visitante seguinte não veja dados do anterior.
- Os pop-ups automáticos de arranque (próximo evento, boas-vindas/despedidas de trabalhadores) passam a surgir só depois de o ecrã de espera ser fechado, em vez de ficarem escondidos por trás dos vídeos.
- Os ficheiros de vídeo passam a ter nomes sem espaços/parênteses para serem referenciados como assets estáticos do bundle.
- Nova dependência: `expo-navigation-bar` (esconder a barra de navegação Android durante os vídeos). Requer novo build nativo (EAS / dev client).

## Capabilities

### New Capabilities
- `idle-wait-screen`: ecrã de espera em ecrã inteiro com vídeos institucionais em alternância, mostrado no arranque e após um período de inatividade, e fechado por toque do utilizador; inclui a deteção de inatividade e a reposição da sessão do visitante.

### Modified Capabilities
<!-- Nenhuma: não existem specs em openspec/specs/. -->

## Impact

- **Código**: [App.tsx](../../../App.tsx) (montagem do ecrã de espera, deteção de atividade na raiz, reposição da navegação, adiamento do pop-up de evento); [components/notifications/NotificationScheduler.tsx](../../../components/notifications/NotificationScheduler.tsx) (adiar modais de boas-vindas/despedida); novos ficheiros em `components/wait-screen/` e `utils/`; componentes que usam `Modal` (`EventDetailModal`, `GreetingModal`, `NewsletterCoverModal`, `OrgNodeModal`, `ChatComponent`, `UsefulLinksComponent`, `InformationRequestScreen`) para reportarem atividade.
- **Assets**: `assets/wait_screen/videos/` (~24,8 MB) entram no bundle/APK (já coberto por `assetBundlePatterns: ["**/*"]`).
- **Dependências**: `expo-navigation-bar` (versão compatível com Expo SDK 49); `expo-av` já existe.
- **Build**: exige novo build Android (`pnpm build:apk` / dev client) por causa do módulo nativo novo.
- **Firebase**: ao repor a sessão, os ecrãs remontam e voltam a ler dados (leituras adicionais, pouco frequentes — no máximo uma vez por ciclo de inatividade).
