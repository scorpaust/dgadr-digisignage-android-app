import React, { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
} from "react-native";
import { useGreetings } from "../../services/GreetingsService";
import { useIdle } from "../../utils/idle";
import NeutralScreen from "./NeutralScreen";
import WaitScreenPlayer from "./WaitScreenPlayer";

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

/**
 * Ecrã de espera: vídeos do backoffice a ecrã inteiro (ou o ecrã neutro), por
 * cima de tudo, incluindo outros modais e as barras de sistema. Um toque
 * fecha-o.
 */
export default function WaitScreen() {
  const { isIdle, wake } = useIdle();
  const { isReady } = useGreetings();

  // O Modal copia o estado das barras de sistema no momento em que abre, por
  // isso só abre depois de a barra de navegação estar escondida.
  const [barsHidden, setBarsHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!isIdle) setBarsHidden(false);
    setSystemNavigationHidden(isIdle).then(() => {
      if (isIdle && !cancelled) setBarsHidden(true);
    });
    return () => {
      cancelled = true;
    };
  }, [isIdle]);

  if (isIdle && (!barsHidden || !isReady)) {
    // Tapa o menu nesse instante e, no arranque, até se saber se há mensagens
    // de trabalhadores, para os vídeos não aparecerem antes delas.
    return (
      <Pressable style={styles.cover} onPress={wake}>
        <NeutralScreen />
      </Pressable>
    );
  }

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
    backgroundColor: "#fff",
  },
  cover: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    elevation: 100,
  },
});
