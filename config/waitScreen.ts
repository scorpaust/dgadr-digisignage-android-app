import type { AVPlaybackSource } from "expo-av";

/**
 * Configuração do ecrã de espera (vídeos a ecrã inteiro mostrados no arranque
 * e após inatividade). Ver openspec/changes/add-idle-wait-screen.
 */

/** Tempo sem interação até voltar ao ecrã de espera. */
export const IDLE_TIMEOUT_MS = 60_000;

/** `true` = vídeos sem som. Mudar para `false` para reproduzir o áudio. */
export const WAIT_SCREEN_MUTED = true;

/** Vídeos reproduzidos em alternância, por esta ordem, em loop. */
export const WAIT_SCREEN_PLAYLIST: AVPlaybackSource[] = [
  require("../assets/wait_screen/videos/boas-festas-dgadr.mp4"),
  require("../assets/wait_screen/videos/feliz-natal-dgadr.mp4"),
];
