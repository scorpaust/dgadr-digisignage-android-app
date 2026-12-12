DGADR DigiSignage – Guia Completo
=================================

Aplicação móvel desenvolvida com React Native/Expo para sinalética digital e atendimento da DGADR. Reúne informação institucional, notícias em tempo real, pedidos de informação via chat com IA e conteúdos multimédia para dispositivos Android dedicados.

Resumo das novidades
--------------------
- **Chat virtual** mais fluido: mensagens memorizadas (React.memo), FlatList ajustada (windowSize, batching, clipping) e teclado virtual com acentuação PT.
- **Serviço de IA** consolidado (AIService): integra RAG local, contactos internos, RealDataService e fallback controlado para OpenAI.
- **Knowledge Base local** (data/knowledge_base.json) validada em cada arranque, carregada via expo-asset/expo-file-system, com 179 excertos prontos para uso offline.
- **NewsTicker** redesenhado com filtros de termos sensíveis, medição dinâmica do texto e animação contínua.
- **Notificações internas** sincronizadas com Firebase Realtime Database (boas‑vindas e despedidas automáticas).
- **Scripts Genkit** simplificados para gerar embeddings (Gemini) e alimentar a base de conhecimento a partir de PDFs.

Arquitetura
-----------
`
expo app
├─ components/          # UI reutilizável (chat, teclado, ticker, notificações…)
├─ screens/             # Menu, Media, Schedule, Complaints, InformationRequest…
├─ services/            # AIService, RAGService, RealDataService, KnowledgeBase…
├─ data/                # knowledge_base.json, menus e outros ficheiros estáticos
├─ genkit/              # Fluxos e scripts RAG (Node/TypeScript)
└─ utils/               # Funções auxiliares (news, slots, storage, scaling…)
`

Pré-requisitos
--------------
- Node.js ≥ 18
- pnpm (recomendado) ou npm
- Expo CLI (
pm install -g expo-cli)
- Conta EAS e projeto Firebase configurados
- Chave Google Generative Language API (GOOGLE_API_KEY)

Configuração rápida
-------------------
1. Copiar .env.example → .env e definir:
   `
   GOOGLE_API_KEY=xxxx
   MEDIASTACK_API_KEY=yyyy
   FIREBASE_API_KEY=...
   `
2. Exportar variáveis antes de iniciar o Metro ($env:GOOGLE_API_KEY="...").
3. Instalar dependências: pnpm install.
4. Iniciar desenvolvimento: pnpm start (ou 
px expo start).

Knowledge Base (RAG)
--------------------
- Armazenada em data/knowledge_base.json (~5.5 MB, 179 excertos, embeddings de 1 536 dimensões).
- Carregada como asset Expo; após qualquer alteração executar expo start -c.
- Atualização automática via pnpm run genkit:ingest (requer Genkit CLI e PDFs na pasta definida).
- RAG só funciona com GOOGLE_API_KEY válido (usa 	ext-embedding-004 + gemini-1.5-flash).

Fluxo do chat e IA
------------------
1. InformationRequestScreen gere múltiplas abas de conversa.
2. AIService.processQuery garante inicialização dos serviços (RAG, Excel, RealData, KnowledgeBase).
3. Tenta RAG primeiro; se confiança ≥ 0.5 devolve resposta contextual e fontes.
4. Caso contrário, recorre a OpenAI (quando configurado) ou a respostas fallback alinhadas com as divisões DGADR.
5. optimizeContactsForSecurity limita contactos apresentados (máx. 2, sem emails externos) e identifica a entidade adequada.

Conteúdos dinâmicos
-------------------
- NewsTicker junta headlines Firebase + MediaStack + defaults, filtra termos sensíveis e garante animação lisa.
- utils/slots.ts agenda atualização apenas às 10h/13h em dias úteis e guarda o último slot no AsyncStorage.
- NotificationScheduler lê /employees no Firebase e mostra modais de entrada/saída.

Ecrã de espera (totem)
----------------------
- Ao abrir a app, e após 1 minuto sem interação, é mostrado um ecrã de espera com os vídeos de assets/wait_screen/videos/ a ecrã inteiro, em alternância e sem controlos. Um toque fecha-o e mostra o menu.
- Quando volta por inatividade, a sessão é reposta: a navegação regressa ao menu e o estado dos ecrãs (por ex. conversas do chat) é limpo.
- Configuração em config/waitScreen.ts:
  - WAIT_SCREEN_PLAYLIST: vídeos e ordem de reprodução. Para trocar os vídeos, substituir os ficheiros (nomes sem espaços, formato vertical 1080x1920) e atualizar os require.
  - IDLE_TIMEOUT_MS: tempo de inatividade (por omissão 60 000 ms).
  - WAIT_SCREEN_MUTED: true = sem som (por omissão).
- Implementação: components/wait-screen/WaitScreen.tsx (vídeos) e utils/idle.tsx (IdleProvider, useIdle, ActivityCapture).
- Regra: qualquer Modal novo deve envolver o seu conteúdo em <ActivityCapture> (de utils/idle). Os toques dentro de um Modal não chegam à View raiz e, sem isso, não contam como atividade.
- Usa o módulo nativo expo-navigation-bar (esconde a barra de navegação Android). Depois de alterar dependências nativas é preciso gerar um novo build (pnpm run build:apk / dev client); uma atualização só de JS não chega.

Build & Deploy
--------------
- Android dev: pnpm run android
- Build APK preview: pnpm run build:apk
- Genkit/Firebase Functions: pnpm run genkit:dev, pnpm run genkit:ingest, pnpm run deploy

Boas práticas
-------------
- Limpar cache do Metro após mexer na knowledge base ou nas variáveis (expo start -c).
- Confirmar o log ✅ RAG: Loaded ... entries para garantir que o ficheiro foi embutido.
- Manter mensagens do chat concisas para evitar avisos do VirtualizedList.
- Rever dados sensíveis (contactos DGADR) antes de distribuir builds públicos.

Contacto
--------
DGADR Digital Signage · dpgi@dgadr.pt · +351 21 844 22 00
