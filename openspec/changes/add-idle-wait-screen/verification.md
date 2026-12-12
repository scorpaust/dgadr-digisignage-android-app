# Verificação: add-idle-wait-screen

**Data:** 2026-12-05
**Ambiente:** emulador Android `LG_Digital_Signage_API_25` (Android 7.1, x86, 2160×3840 em retrato), build de debug local (`expo prebuild` + `gradlew assembleDebug`) com o JS servido pelo Metro.

## Checklist da spec `idle-wait-screen`

| Requisito / cenário | Resultado | Evidência |
|---|---|---|
| Ecrã de espera no arranque | ✅ | Os vídeos aparecem logo e começam no Boas Festas. Log: `sessionId 0, isIdle true` |
| Alternância contínua | ✅ | Índices 0 → 1 → 0 com `finish 20000/20000` e `8384/8384`. 67 transições em 20 min |
| Erro a carregar um vídeo | ✅ | Com um vídeo inexistente (404) na playlist: é criado um leitor novo e passa ao seguinte. Um erro real de carregamento pelo Metro (`byteCount < 0`) também foi ultrapassado |
| Ecrã inteiro e sem controlos | ✅ | Sem barra de estado nem de navegação (modo imersivo) e sem controlos visíveis |
| Proporção diferente de 9:16 | ✅ | Com `wm size 2000x3840` o vídeo preenche a área (cover), sem se deformar |
| Áudio desligado por omissão | ✅ (por configuração) | `WAIT_SCREEN_MUTED = true` → `isMuted`. Não foi possível ouvir no emulador |
| Fecho por toque e o toque não atravessa | ✅ | Um toque sobre o botão "Horário" fecha os vídeos e o botão não abre |
| Inatividade de 60 s | ✅ | Toque às 14:33:18.06 e vídeos às 14:34:18.9 (60,9 s) |
| Interação reinicia a contagem | ✅ | Toques registados a cada interação |
| Interação dentro de um modal | ✅ | 108 s a tocar dentro do `OrgNodeModal` sem regressar aos vídeos |
| Teclado (escrita no chat) | ✅ | 118 s só a escrever (`adb input text`) sem regressar aos vídeos |
| Reposição: chat do visitante anterior | ✅ | Duas conversas abertas e um rascunho → depois da inatividade, uma só conversa e campo vazio |
| Reposição: modal deixado aberto | ✅ | Modal do organograma aberto → depois da inatividade e do toque, aparece o menu sem o modal |
| Pop-ups só depois do ecrã de espera | ✅ | Com dados falsos temporários (só em dev): o evento e as boas-vindas não aparecem sobre os vídeos e surgem depois do toque. A reabertura automática do `GreetingModal` (10 s) durante os vídeos não aparece por cima deles. O evento não volta a aparecer nos ciclos seguintes |
| Retoma após segundo plano | ✅ | 72 s em segundo plano (HOME): o timer JS ficou congelado; ao voltar, os vídeos aparecem de imediato pelo `AppState` |

## Teste prolongado (tarefa 6.2)

- **Primeira versão (`key={index}`)**: em 30 min o Ashmem subiu de forma contínua, de ~67 MB aos 9 min para ~210 MB aos 31 min. O PSS total chegou aos ~465 MB.
- **Segunda versão (sem `key`)**: a memória estabilizou, mas depois de um erro de carregamento o leitor reutilizado **ficou com a imagem congelada**.
- **Versão final (vista reutilizada + leitor novo em caso de erro ou bloqueio + vigia de 20 s)**: em 20 min, 67 transições, 0 erros, 0 bloqueios e imagem a mexer no fim. O Ashmem oscilou entre 3 e 22 MB sem tendência; o PSS total ficou entre 240 e 277 MB.

## Observações para o totem real

- **Aviso "Viewing full screen" do Android**: aparece na primeira vez que a app entra em ecrã inteiro e consome o primeiro toque. Na instalação no totem, alguém deve tocar uma vez em "GOT IT" (ou desativar o aviso por política de kiosk).
- **Arranque do vídeo depois de uma reposição**: no emulador em modo dev há até ~8 s de ecrã preto antes de o vídeo arrancar (remontagem da navegação + descodificador x86). Confirmar no build de release do totem.
- **Erros de carregamento**: os observados vieram do download dos vídeos pelo Metro em modo dev. Em release os vídeos vêm dentro do APK.
- **Repetir no totem com um build de release** (`pnpm build:apk`), incluindo o teste prolongado e a confirmação do som.
