# Proposal

## Why

Os vídeos do ecrã de espera estão incluídos na app: trocar um vídeo ou mudar as datas em que passa obriga a gerar e instalar um APK novo. O backoffice já publica vídeos com datas no Firebase, e o totem deve mostrá-los sem intervenção no equipamento.

## What Changes

- O ecrã de espera mostra **apenas** os vídeos publicados em `/wait_screen` (Realtime Database), com os ficheiros no Firebase Storage.
- Só passam os vídeos ativos cujas datas incluem o dia de hoje em Lisboa, pela ordem definida no backoffice.
- Alterações no backoffice e a mudança de dia aplicam-se sem reiniciar a app e sem cortar o vídeo em curso, exceto se esse vídeo deixar de poder passar.
- Os vídeos são descarregados para o totem e reproduzidos a partir daí. O totem continua a funcionar sem rede, mesmo depois de reiniciar.
- Sem vídeos para hoje, ou se todos falharem, aparece um ecrã neutro estático com o logótipo da DGADR, em vez de um ecrã preto.
- A passagem entre vídeos deixa de mostrar preto.
- **BREAKING**: são removidos os dois vídeos incluídos na app e a lista fixa `WAIT_SCREEN_PLAYLIST`.
- Passam a existir testes automáticos para a seleção, a ordenação e o cálculo do dia.

- Nos dias com mensagens de boas-vindas ou de despedida de trabalhadores, essas mensagens têm prioridade e o ecrã de espera não aparece. Volta nos dias sem mensagens.

Mantém-se tudo o resto: aparece no arranque e após 60 s sem interação, sai ao toque, ocupa o ecrã inteiro, sem som, e a sessão do visitante é reposta.

## Capabilities

### New Capabilities

- `wait-screen-playlist`: que vídeos do backoffice passam em cada dia, por que ordem, como as alterações chegam ao totem e como os ficheiros são guardados para funcionar sem rede.

### Modified Capabilities

- `idle-wait-screen`: a reprodução deixa de ser a alternância de dois vídeos fixos e passa a seguir a lista do dia, com ecrã neutro quando não há nada para mostrar.

## Impact

- **Código**: `components/wait-screen/WaitScreen.tsx`, `config/waitScreen.ts`, `App.tsx` (arranque do serviço); ficheiros novos em `utils/waitScreen/`, `services/` e `components/wait-screen/`. Para a prioridade das mensagens mudam também `utils/idle.tsx` e `components/notifications/NotificationScheduler.tsx`.
- **Assets**: sai `assets/wait_screen/` (~25 MB a menos no APK).
- **Firebase**: só leitura, com a configuração existente em `config.ts`. Nada é escrito nem apagado.
- **Dependências**: nenhuma nova. Usa `firebase`, `expo-av`, `expo-file-system`, AsyncStorage e NetInfo, já instalados.
- **Armazenamento do totem**: até 100 MB por vídeo (limite sugerido para o backoffice).
- **OpenSpec**: a change `add-idle-wait-screen`, que cria a capability `idle-wait-screen`, está concluída mas por arquivar. Tem de ser arquivada antes desta.
