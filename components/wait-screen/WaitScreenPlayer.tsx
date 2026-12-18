import { AVPlaybackStatus, ResizeMode, Video } from "expo-av";
import React, { useEffect, useReducer, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WAIT_SCREEN_MUTED } from "../../config/waitScreen";
import {
  WaitScreenState,
  waitScreenService,
} from "../../services/WaitScreenService";
import type { ReadyVideo } from "../../types/wait-screen";
import { nextVideo } from "../../utils/waitScreen/schedule";
import NeutralScreen from "./NeutralScreen";

/** Sem progresso durante este tempo (e sem erro reportado) = leitor preso. */
const STALL_TIMEOUT_MS = 20_000;
const CHECK_INTERVAL_MS = 1_000;
/** Intervalo maior entre verificações = app suspensa ou relógio acertado. */
const MAX_CHECK_GAP_MS = 10_000;
/** A avançar há este tempo = já há imagem, mesmo sem aviso do leitor. */
const VISIBLE_AFTER_MS = 300;
/** Parado na última imagem durante este tempo = terminou (ver `onStatus`). */
const END_GRACE_MS = 1_500;
/** Falhas de preparação seguidas até desistir de usar dois leitores. */
const MAX_PREPARE_FAILURES = 3;
/** Espera antes de voltar a tentar quando todos os vídeos falharam. */
const ALL_FAILED_RETRY_MS = 60_000;

type SlotIndex = 0 | 1;

type Slot = {
  video: ReadyVideo | null;
  /** Muda para criar um leitor nativo novo, só depois de uma falha. */
  playerKey: number;
  /** A primeira imagem já está desenhada. */
  ready: boolean;
  failed: boolean;
  /** Ficheiro descarregado do leitor, que mantém a última imagem à vista. */
  released: boolean;
  /** Já reproduziu o ficheiro carregado: tem de voltar ao início. */
  played: boolean;
};

const newSlot = (): Slot => ({
  video: null,
  playerKey: 0,
  ready: false,
  failed: false,
  released: false,
  played: false,
});

const fileKey = (video: ReadyVideo) => `${video.id}|${video.storagePath}`;
const playlistKey = (state: WaitScreenState) =>
  state.playlist.map(fileKey).join(",");

/**
 * Sequência de reprodução com dois leitores: um mostra o vídeo em curso e o
 * outro prepara o seguinte por trás. O leitor visível só muda quando o outro
 * já tem a primeira imagem, por isso nunca se vê preto entre vídeos.
 *
 * Os leitores nativos são reutilizados; criar um por vídeo fazia crescer a
 * memória num totem ligado 24/7.
 */
class PlaybackController {
  readonly slots: [Slot, Slot] = [newSlot(), newSlot()];
  /** Leitor à vista; `null` = ecrã neutro. */
  visible: SlotIndex | null = null;
  /** Leitor cuja vez é de reproduzir; pode ainda estar a carregar. */
  turn: SlotIndex | null = null;

  /** Componentes nativos, para poder libertar um leitor sem o desmontar. */
  readonly players: [Video | null, Video | null] = [null, null];

  private readonly failedFiles = new Set<string>();
  /** Fica `false` se o equipamento só conseguir usar um leitor de cada vez. */
  private canPrepare = true;
  private prepareFailures = 0;
  private lastProgressAt = Date.now();
  private lastPosition = -1;
  private lastCheckAt = Date.now();
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private checkTimer: ReturnType<typeof setInterval> | null = null;
  private unsubscribe: (() => void) | null = null;
  private lastPlaylistKey = "";

  constructor(private readonly render: () => void) {}

  mount() {
    this.unsubscribe = waitScreenService.subscribe(this.onListChange);
    this.checkTimer = setInterval(this.check, CHECK_INTERVAL_MS);
    this.onListChange();
  }

  unmount() {
    this.unsubscribe?.();
    if (this.checkTimer) clearInterval(this.checkTimer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    waitScreenService.setInUse([]);
  }

  // --- Eventos dos leitores --------------------------------------------------

  onReady(index: SlotIndex) {
    const slot = this.slots[index];
    slot.ready = true;
    if (this.turn !== index) this.prepareFailures = 0;
    else if (this.visible !== index) this.show(index);
  }

  onStatus(index: SlotIndex, status: AVPlaybackStatus) {
    if (index !== this.turn || !status.isLoaded) return;
    if (status.positionMillis !== this.lastPosition) {
      this.lastPosition = status.positionMillis;
      this.lastProgressAt = Date.now();
    }
    // O expo-av descarta o aviso de primeira imagem se chegar cedo demais.
    if (this.visible !== index && status.positionMillis > VISIBLE_AFTER_MS) {
      this.onReady(index);
    }
    // O leitor só dá o vídeo por terminado quando o áudio escoa, o que num
    // equipamento sobrecarregado pode nunca acontecer, mesmo sem som.
    const isHeldAtEnd =
      status.positionMillis > 0 &&
      status.positionMillis >= (status.durationMillis ?? Infinity) &&
      Date.now() - this.lastProgressAt > END_GRACE_MS;
    if (status.didJustFinish || isHeldAtEnd) {
      this.failedFiles.clear();
      this.advance();
    }
  }

  onError(index: SlotIndex, error: string) {
    if (index === this.turn) {
      this.fail(error);
      return;
    }
    // Falhar a preparar não conta: volta a ser tentado quando for a sua vez
    // (por ex. se o equipamento só suportar um descodificador).
    const slot = this.slots[index];
    slot.failed = true;
    slot.ready = false;
    this.prepareFailures += 1;
    this.canPrepare = this.prepareFailures < MAX_PREPARE_FAILURES;
    console.warn(
      `[wait-screen] falha a preparar ${slot.video?.storagePath}: ${error}` +
        (this.canPrepare ? "" : " (passa a usar um leitor de cada vez)"),
    );
  }

  // --- Sequência -------------------------------------------------------------

  private onListChange = () => {
    const state = waitScreenService.getState();
    const key = playlistKey(state);
    const changed = key !== this.lastPlaylistKey;
    this.lastPlaylistKey = key;

    const current = this.turn === null ? null : this.slots[this.turn].video;
    if (!current) {
      // Parado no ecrã neutro: só recomeça se houver algo diferente a passar.
      if (changed) this.restart();
    } else if (!state.eligibleIds.has(current.id)) {
      this.advance();
    } else {
      this.prepareNext();
      this.commit();
    }
  };

  private restart = () => {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.failedFiles.clear();
    this.play(nextVideo(waitScreenService.getState().playlist, null));
  };

  private advance() {
    const current = this.turn === null ? null : this.slots[this.turn].video;
    this.play(nextVideo(waitScreenService.getState().playlist, current));
  }

  private play(video: ReadyVideo | null) {
    if (!video) {
      this.showNeutral();
      return;
    }
    if (!this.canPrepare && this.replay(video)) return;
    // Carrega sempre no leitor que não está à vista.
    const index: SlotIndex = this.visible === 0 ? 1 : 0;
    const slot = this.slots[index];
    if ((slot.failed || !this.canPrepare) && this.visible !== null) {
      this.release(this.visible);
    }
    this.load(index, video);
    slot.played = true;
    this.turn = index;
    this.lastPosition = -1;
    this.lastProgressAt = Date.now();
    if (slot.ready) this.show(index);
    else this.commit();
  }

  /** Com um só leitor, repete o mesmo ficheiro sem o recarregar. */
  private replay(video: ReadyVideo): boolean {
    if (this.visible === null || this.visible !== this.turn) return false;
    const slot = this.slots[this.visible];
    if (slot.failed || slot.video?.uri !== video.uri) return false;
    this.lastPosition = -1;
    this.lastProgressAt = Date.now();
    this.players[this.visible]
      ?.setStatusAsync({ shouldPlay: true, positionMillis: 0 })
      .catch(() => {});
    return true;
  }

  /** Liberta o descodificador; o leitor continua a mostrar a última imagem. */
  private release(index: SlotIndex) {
    this.slots[index].released = true;
    this.slots[index].ready = false;
    this.players[index]?.unloadAsync().catch(() => {});
  }

  private load(index: SlotIndex, video: ReadyVideo) {
    const slot = this.slots[index];
    const isReleased = slot.released;
    slot.released = false;
    if (slot.failed) {
      slot.playerKey += 1;
      slot.ready = false;
      slot.failed = false;
    } else if (isReleased && slot.video?.uri === video.uri) {
      // A fonte não muda, por isso o leitor libertado não recarrega sozinho.
      slot.ready = false;
      this.players[index]
        ?.loadAsync(
          { uri: video.uri },
          { shouldPlay: true, isMuted: WAIT_SCREEN_MUTED },
          false,
        )
        .catch(() => {});
    } else if (slot.video?.uri !== video.uri) {
      slot.ready = false;
    } else if (slot.played) {
      // O mesmo ficheiro outra vez (por ex. um só vídeo): volta ao início.
      this.players[index]
        ?.setStatusAsync({ shouldPlay: false, positionMillis: 0 })
        .catch(() => {});
    }
    slot.played = false;
    slot.video = video;
  }

  private show(index: SlotIndex) {
    this.visible = index;
    this.prepareNext();
    this.commit();
  }

  /** Deixa o vídeo seguinte carregado, em pausa, no leitor que não está à vista. */
  private prepareNext() {
    if (!this.canPrepare) return;
    if (this.turn === null || this.turn !== this.visible) return;
    const next = nextVideo(
      waitScreenService.getState().playlist,
      this.slots[this.turn].video,
    );
    const index: SlotIndex = this.turn === 0 ? 1 : 0;
    const slot = this.slots[index];
    if (!next || (slot.failed && slot.video?.uri === next.uri)) return;
    this.load(index, next);
  }

  private showNeutral() {
    this.turn = null;
    this.visible = null;
    for (const slot of this.slots) {
      slot.video = null;
      slot.ready = false;
      slot.failed = false;
      slot.released = false;
      slot.played = false;
    }
    this.commit();
  }

  private fail(error: string) {
    if (this.turn === null) return;
    const slot = this.slots[this.turn];
    const video = slot.video;
    slot.failed = true;
    slot.ready = false;
    if (!video) return;
    console.warn(
      `[wait-screen] falha a reproduzir ${video.id} (${video.storagePath}): ${error}`,
    );
    this.failedFiles.add(fileKey(video));
    // Também falhou sozinho: o problema é do ficheiro e não de ter dois leitores.
    this.prepareFailures = 0;

    const { playlist } = waitScreenService.getState();
    if (playlist.every((v) => this.failedFiles.has(fileKey(v)))) {
      this.showNeutral();
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = setTimeout(this.restart, ALL_FAILED_RETRY_MS);
      return;
    }
    this.advance();
  }

  private check = () => {
    const now = Date.now();
    const sinceLastCheck = now - this.lastCheckAt;
    this.lastCheckAt = now;
    if (sinceLastCheck < 0 || sinceLastCheck > MAX_CHECK_GAP_MS) {
      // Esse tempo não conta como reprodução parada.
      this.lastProgressAt = now;
      return;
    }
    if (this.turn !== null && now - this.lastProgressAt > STALL_TIMEOUT_MS) {
      this.fail("reprodução parada");
      return;
    }
    // O expo-av não envia a posição quando arranca um vídeo já preparado, por
    // isso é preciso pedi-la. A resposta chega por `onStatus`.
    if (this.turn !== null) {
      this.players[this.turn]?.getStatusAsync().catch(() => {});
    }
  };

  private commit() {
    waitScreenService.setInUse(
      this.slots.flatMap((s) => (s.video ? [s.video.storagePath] : [])),
    );
    this.render();
  }
}

/**
 * Reproduz os vídeos de hoje em sequência. É montado de novo sempre que o ecrã
 * de espera abre, por isso começa sempre no primeiro vídeo.
 */
export default function WaitScreenPlayer() {
  const [, render] = useReducer((n: number) => n + 1, 0);
  const controllerRef = useRef<PlaybackController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new PlaybackController(render);
  }
  const controller = controllerRef.current;

  useEffect(() => {
    controller.mount();
    return () => controller.unmount();
  }, [controller]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, styles.neutral]}>
        <NeutralScreen />
      </View>
      {([0, 1] as const).map((index) => {
        const { video, playerKey } = controller.slots[index];
        const isVisible = controller.visible === index;
        if (!video) return null;
        return (
          <Video
            key={`${index}-${playerKey}`}
            ref={(player) => {
              controller.players[index] = player;
            }}
            source={{ uri: video.uri }}
            // Por trás e não transparente: um leitor transparente pode nunca
            // chegar a desenhar a primeira imagem.
            style={[
              StyleSheet.absoluteFill,
              isVisible ? styles.visible : styles.hidden,
            ]}
            resizeMode={ResizeMode.COVER}
            shouldPlay={controller.turn === index}
            isLooping={false}
            isMuted={WAIT_SCREEN_MUTED}
            useNativeControls={false}
            onReadyForDisplay={() => controller.onReady(index)}
            onError={(error) => controller.onError(index, error)}
            onPlaybackStatusUpdate={(status) =>
              controller.onStatus(index, status)
            }
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { zIndex: 0 },
  neutral: { zIndex: 1 },
  visible: { zIndex: 2 },
});
