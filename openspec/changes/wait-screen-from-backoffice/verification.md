# Verificação: wait-screen-from-backoffice

**Data:** 2026-12-17
**Ambiente:** emulador `LG_Digital_Signage_API_25` (Android 7.1, x86, 2160×3840 em retrato), build de debug com o JS servido pelo Metro.

**Origem dos dados nos testes:**
- **Real:** base de dados e Storage do projeto, só em leitura.
- **Local:** Firebase Emulator na máquina de desenvolvimento, para alterar registos sem escrever no projeto. Os ficheiros vieram sempre do Storage real. A ligação local foi temporária e não está no código.

## Testes automáticos

`pnpm test:wait-screen`: 27 testes, todos a passar, 5 deles sobre as mensagens de trabalhadores. Cobrem vídeo de um só dia, último dia às 23:59 em Lisboa, mudança de dia no verão e no inverno, domingos de mudança de hora, fusos diferentes, ordem repetida, inativos, registos incompletos e lista vazia. O dia em Lisboa foi comparado com o `Intl`, hora a hora, de 2025 a 2030.

## Verificação no emulador

| Cenário | Dados | Resultado |
|---|---|---|
| Primeiro arranque: ecrã neutro e início automático após o descarregamento | Real | ✅ |
| Só são descarregados os vídeos de hoje e dos 7 dias seguintes | Real e local | ✅ |
| Ficheiros com o tamanho do registo; já guardados não são descarregados outra vez | Real | ✅ |
| Vários vídeos em sequência | Real e local | ✅ 34 vídeos em 7 min, sem falhas |
| Um só vídeo repete-se | Local | ✅ |
| Passagem sem fotogramas pretos (análise da gravação) | Real | ✅ |
| Reordenar não corta o vídeo em curso | Local | ✅ |
| Desativar ou remover o vídeo em curso passa logo ao seguinte | Local | ✅ |
| Substituir um ficheiro: a versão em curso acaba, a antiga é apagada | Local | ✅ |
| Registo incompleto ignorado | Local | ✅ |
| Ficheiro inexistente: repetição aos 5, 10 e 20 s sem bloquear os outros | Local | ✅ |
| Tamanho errado rejeitado e recuperado após correção | Local | ✅ |
| App fechada a meio de um descarregamento | Local | ✅ |
| Um vídeo corrompido é saltado | Local | ✅ |
| Todos corrompidos: ecrã neutro, nova tentativa após 60 s ou se a lista mudar | Local | ✅ |
| Reiniciar sem rede: os vídeos passam e nada é apagado | Local | ✅ |
| Mudança de dia sem rede | Local | ✅ 0,2 s depois da meia-noite |
| A rede volta: lista em ~5 s, ficheiro em falta 2 s depois, limpeza retomada | Local | ✅ |
| Dia sem vídeos: ecrã neutro, e o toque abre o menu | Local | ✅ |
| Descarregar com o menu aberto | Local | ✅ |
| Toque não atravessa, regresso após 60 s e reposição da sessão | Real | ✅ |
| Modo de um só leitor (forçado): sem preto e sem recriar leitores | Local | ✅ |
| Desativar e reativar um vídeo **no backoffice real**, com a app ligada | Real | ✅ Recebido em direto, sem reiniciar |
| Desativar os dois vídeos de hoje **no backoffice real** | Real | ✅ Ecrã neutro; as cópias ficam guardadas |
| Reordenar e substituir um ficheiro | Local | ✅ Não repetido no backoffice real, com o acordo do responsável |

## Prioridade das mensagens de trabalhadores (2026-12-18)

Testado com trabalhadores fictícios na base de dados local. As boas-vindas foram também confirmadas com um registo real inserido no backoffice; a despedida não.

| Cenário | Resultado |
|---|---|
| Arranque num dia com mensagens: a mensagem aparece e os vídeos não | ✅ |
| Boas-vindas e despedida no mesmo dia alternam | ✅ |
| 60 s sem interação: volta ao menu com o chat limpo, a mensagem mantém-se e os vídeos não aparecem | ✅ |
| Mensagem registada durante os vídeos: fecham-se em ~4 s | ✅ |
| Trabalhador removido: o ecrã de espera volta | ✅ |
| Meia-noite, de um dia com mensagem para um sem: o ecrã de espera volta sem reiniciar | ✅ |
| Meia-noite, de um dia sem mensagem para um com: a mensagem aparece | ✅ |
| Reiniciar sem rede num dia com mensagem | ✅ |
| Arranque com mensagem ainda desconhecida: nenhum vídeo chega a ser carregado | ✅ |
| Aviso do próximo evento não abre num dia com mensagem | ✅ |
| Só ficam guardados nome, departamento e data dos próximos 7 dias | ✅ |

## Teste de 31 minutos (dados reais)

Sem erros. Ashmem constante em 43 MB e memória total entre 300 e 305 MB. Em grande parte deste teste o menu do dev client tapava o ecrã; a faixa visível confirmou que os vídeos continuaram a passar.

## Problemas encontrados e corrigidos

- O `expo-av` não envia a posição quando arranca um vídeo já preparado: o vigia dava como parados vídeos que estavam a passar.
- O aviso de primeira imagem pode perder-se: um vídeo tocava sem aparecer.
- O fim do vídeo pode não ser assinalado com o equipamento sobrecarregado.
- A barra de navegação do Android ficava por vezes visível sobre os vídeos. Já acontecia na versão anterior.

## Por confirmar no totem físico, com APK de release

- Dois leitores 1080p em simultâneo. Se não conseguir, o `logcat` mostra "passa a usar um leitor de cada vez".
- Passagem entre vídeos sem preto e tempo de arranque do primeiro vídeo.
- Barras do Android escondidas.
- Data e hora automáticas.
- Reinício sem rede.
- Funcionamento durante vários dias.
