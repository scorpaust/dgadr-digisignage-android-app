import React, { useCallback, useEffect, useRef, useState } from "react";
import { Modal, Platform, Pressable, StatusBar, StyleSheet } from "react-native";
import { AVPlaybackStatus, ResizeMode, Video } from "expo-av";
import {
  WAIT_SCREEN_MUTED,
  WAIT_SCREEN_PLAYLIST,
} from "../../config/waitScreen";
import { useIdle } from "../../utils/idle";

// Import protegido: um build nativo antigo (sem o módulo) não deve crashar a
// app só por causa de esconder a barra de navegação.
type NavigationBarModule = typeof import("expo-navigation-bar");
let NavigationBar: NavigationBarModule | null = null;
if (Platform.OS === "android") {
  try {
    NavigationBar = require("expo-navigation-bar") as NavigationBarModule;
  } catch {
    NavigationBar = null;
  }
}

async function setSystemNavigationHidden(hidden: boolean) {
  if (!NavigationBar) return;
  try {
    if (hidden) {
      await NavigationBar.setBehaviorAsync("overlay-swipe");
      await NavigationBar.setVisibilityAsync("hidden");
    } else {
      await NavigationBar.setVisibilityAsync("visible");
    }
  } catch {
    // Dispositivo sem barra de navegação ou política de kiosk: ignorar.
  }
}

/** Sem progresso durante este tempo (e sem erro reportado) = leitor preso. */
const STALL_TIMEOUT_MS = 20_000;
const STALL_CHECK_INTERVAL_MS = 5_000;

/**
 * Reproduz a playlist em alternância e em loop. É montado de novo sempre que
 * o ecrã de espera abre, por isso recomeça sempre no primeiro vídeo.
 *
 * Nas trocas normais reutiliza a mesma vista nativa e só muda a fonte: remontar
 * o <Video> a cada vídeo (~110 vezes/hora) fazia crescer a memória partilhada
 * (Ashmem) num totem ligado 24/7. Depois de um erro ou de a reprodução ficar
 * presa, o leitor nativo pode não recuperar só com a troca de fonte, por isso
 * nesses casos (raros) é criado um leitor novo (`playerKey`).
 */
function WaitScreenPlayer() {
  const [index, setIndex] = useState(0);
  const [playerKey, setPlayerKey] = useState(0);
  const [stopped, setStopped] = useState(false);
  const consecutiveFailuresRef = useRef(0);
  const lastProgressRef = useRef(Date.now());

  const next = useCallback(() => {
    lastProgressRef.current = Date.now();
    setIndex((i) => (i + 1) % WAIT_SCREEN_PLAYLIST.length);
  }, []);

  const recreatePlayerAndAdvance = useCallback(() => {
    setPlayerKey((k) => k + 1);
    next();
  }, [next]);

  const onPlaybackStatusUpdate = useCallback(
    (status: AVPlaybackStatus) => {
      if (!status.isLoaded) return;
      if (status.isPlaying) lastProgressRef.current = Date.now();
      if (status.didJustFinish) {
        next();
      }
    },
    [next],
  );

  const onLoad = useCallback(() => {
    consecutiveFailuresRef.current = 0;
  }, []);

  const onError = useCallback(
    () => {
      consecutiveFailuresRef.current += 1;
      // Se todos os vídeos falharam seguidos, para de tentar (fica o fundo
      // preto até alguém tocar) em vez de entrar num ciclo de erros.
      if (consecutiveFailuresRef.current >= WAIT_SCREEN_PLAYLIST.length) {
        setStopped(true);
        return;
      }
      recreatePlayerAndAdvance();
    },
    [recreatePlayerAndAdvance],
  );

  // Vigia: se a reprodução ficar presa sem reportar erro, avança com um
  // leitor novo em vez de deixar o totem com a imagem congelada.
  useEffect(() => {
    const id = setInterval(() => {
      if (Date.now() - lastProgressRef.current > STALL_TIMEOUT_MS) {
        recreatePlayerAndAdvance();
      }
    }, STALL_CHECK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [recreatePlayerAndAdvance]);

  if (stopped || WAIT_SCREEN_PLAYLIST.length === 0) return null;

  return (
    <Video
      key={playerKey}
      source={WAIT_SCREEN_PLAYLIST[index]}
      style={StyleSheet.absoluteFill}
      resizeMode={ResizeMode.COVER}
      shouldPlay
      isLooping={false}
      isMuted={WAIT_SCREEN_MUTED}
      useNativeControls={false}
      onLoad={onLoad}
      onError={onError}
      onPlaybackStatusUpdate={onPlaybackStatusUpdate}
    />
  );
}

/**
 * Ecrã de espera: vídeos a ecrã inteiro, por cima de tudo (incluindo outros
 * modais e as barras de sistema). Um toque fecha-o.
 */
export default function WaitScreen() {
  const { isIdle, wake } = useIdle();

  useEffect(() => {
    setSystemNavigationHidden(isIdle);
  }, [isIdle]);

  return (
    <Modal
      visible={isIdle}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      hardwareAccelerated
      onRequestClose={wake}
    >
      {isIdle ? <StatusBar hidden /> : null}
      <Pressable
        style={styles.container}
        onPress={wake}
        onLongPress={wake}
        accessibilityRole="button"
        accessibilityLabel="Tocar para começar"
      >
        {isIdle ? <WaitScreenPlayer /> : null}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
});
