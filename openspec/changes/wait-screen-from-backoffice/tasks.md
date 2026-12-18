# Tasks

## 1. Regras puras e testes

- [x] 1.1 Criar o script `test:wait-screen` com `node:test` + `ts-node` e um `tsconfig` próprio (D12); verificar que `pnpm test:wait-screen` corre um teste simples em Windows
- [x] 1.2 Criar `types/wait-screen.ts` e, em `utils/waitScreen/schedule.ts`, `lisbonDay` (D2); testar inverno e verão um minuto antes e depois da meia-noite, os dois domingos de mudança de hora e o mesmo resultado com `TZ` diferentes
- [x] 1.3 Implementar a validação dos registos (D3); testar cada campo obrigatório em falta ou inválido, datas impossíveis, início depois do fim, registo nulo e campos opcionais em falta
- [x] 1.4 Implementar a seleção do dia e a ordenação; testar vídeo de um só dia, último dia às 23:59 em Lisboa, inativos, `order` repetido e com falhas, empate até ao `id` e lista vazia
- [x] 1.5 Implementar a seleção para descarregar (hoje + 7 dias), os caminhos referenciados por qualquer registo e o nome local sem colisões (D6, D7); testar os limites dos 7 dias, que os inativos não são descarregados mas protegem a cópia, e caminhos parecidos
- [x] 1.6 Implementar a escolha do próximo vídeo (D9); testar fim da lista, um só vídeo, reordenação, vídeo em curso removido e lista que fica vazia

## 2. Serviço de dados e ficheiros

- [x] 2.1 Criar `services/WaitScreenService.ts` com a leitura em tempo real, a nova subscrição após erro e a última lista em AsyncStorage (D5); verificar no emulador que os registos reais são recebidos e que, sem rede, a lista é restaurada após reiniciar
- [x] 2.2 Implementar a fila de descarregamentos com ficheiro temporário, verificação de estado e tamanho e repetição com intervalos crescentes (D6); verificar no emulador que os ficheiros finais têm o tamanho do registo e que não ficam `.part` depois de fechar a app a meio
- [x] 2.3 Implementar a limpeza com proteção dos ficheiros em uso (D7); verificar no emulador que um ficheiro não referenciado é apagado com rede e mantido sem rede
- [x] 2.4 Implementar a verificação de mudança de dia (D4); verificar no emulador, mudando a data do sistema, que a lista muda em menos de um minuto sem rede
- [x] 2.5 Arrancar o serviço em `App.tsx` e expor a lista pronta a usar; verificar que os descarregamentos continuam com o menu aberto

## 3. Reprodução

- [x] 3.1 Criar `NeutralScreen.tsx` com `assets/splash.png` (D11); verificar por captura de ecrã que preenche o ecrã do emulador e que o toque abre o menu
- [x] 3.2 Criar `WaitScreenPlayer.tsx` com dois leitores alternados (D8) e ligá-lo em `WaitScreen.tsx`; verificar numa gravação do ecrã que não há fotogramas pretos entre vídeos, com vários vídeos e com um só
- [x] 3.3 Aplicar alterações da lista durante a reprodução e indicar ao serviço os ficheiros em uso (D7, D9); verificar no emulador que reordenar não corta o vídeo e que desativar o vídeo em curso passa logo ao seguinte
- [x] 3.4 Tratar falhas, vigia de 20 s e espera de 60 s quando todos falham (D10); verificar com ficheiros locais corrompidos que o erro é registado, que passa ao seguinte e que aparece o ecrã neutro sem tentativas rápidas

## 4. Remoção dos vídeos incluídos e documentação

- [x] 4.1 Remover `assets/wait_screen/` e `WAIT_SCREEN_PLAYLIST`; verificar que a pesquisa por `boas-festas-dgadr`, `feliz-natal-dgadr` e `WAIT_SCREEN_PLAYLIST` fora de `openspec/` não devolve nada e que o bundle Android é gerado sem `.mp4`
- [x] 4.2 Atualizar a secção "Ecrã de espera" do [README.md](../../../README.md) (origem, datas, funcionamento sem rede, testes); verificar que os caminhos indicados existem
- [x] 4.3 Correr `pnpm test:wait-screen` e `npx tsc --noEmit`; verificar que todos os testes passam e que não há erros além dos 4 já existentes em `genkit/`

## 5. Verificação integrada no emulador

As alterações no backoffice são feitas pelo responsável do backoffice: o totem e as ferramentas de teste não escrevem no Firebase.

- [x] 5.1 Com a app ligada, reordenar, desativar, reativar e substituir um vídeo no backoffice; verificar cada efeito por captura de ecrã e `logcat`, e que o ficheiro antigo é apagado do emulador (reordenar e substituir confirmados só com a base de dados local, com o acordo do responsável)
- [x] 5.2 Reiniciar a app sem rede; verificar que os vídeos de hoje passam e que nenhum ficheiro é apagado
- [x] 5.3 Mudar a data do emulador para um dia sem vídeos; verificar o ecrã neutro e o fecho ao toque
- [x] 5.4 Confirmar que se mantêm o arranque em espera, o regresso após 60 s, o toque que não atravessa e a reposição da sessão
- [x] 5.5 Deixar o ecrã de espera a correr 30 minutos; verificar que os vídeos continuam a avançar, que não há erros e que a memória (`dumpsys meminfo`) não cresce de forma contínua
- [x] 5.6 Registar em `verification.md` o que foi alterado, o que foi testado e o que falta confirmar no totem físico

## 6. Prioridade das mensagens de trabalhadores

- [x] 6.1 Dar prioridade às mensagens de boas-vindas e de despedida sobre o ecrã de espera (D14): regra pura `greetingsForDay`, recálculo na mudança de dia em Lisboa, suspensão do ecrã de espera enquanto houver mensagens, reposição da sessão após 60 s e sem aviso automático de evento nesses dias; verificar com testes automáticos (só boas-vindas, só despedida, ambas, nenhuma, registos incompletos, mudança de dia) e no emulador, com a base de dados local, que num dia com mensagens os vídeos não aparecem no arranque nem após 60 s, que uma mensagem registada durante os vídeos os fecha e que no dia seguinte o ecrã de espera volta sem reiniciar; acrescentar os resultados a `verification.md` e a regra ao [README.md](../../../README.md)

## Workflow follow-up

- Arquivar `add-idle-wait-screen` antes de arquivar esta change.
- Confirmar no totem físico: dois leitores em simultâneo, passagem sem preto, hora automática e arranque sem rede.
