/**
 * Configuração do ecrã de espera (vídeos a ecrã inteiro mostrados no arranque
 * e após inatividade). Os vídeos, as datas e a ordem vêm do backoffice: ver
 * services/WaitScreenService.ts.
 */

/** Tempo sem interação até voltar ao ecrã de espera. */
export const IDLE_TIMEOUT_MS = 60_000;

/** `true` = vídeos sem som. Mudar para `false` para reproduzir o áudio. */
export const WAIT_SCREEN_MUTED = true;
