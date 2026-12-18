import React from "react";
import { Image, StyleSheet } from "react-native";

/**
 * Imagem estática para quando não há vídeos para mostrar. É a imagem de
 * arranque da app, por isso não há salto visual ao abrir.
 */
export default function NeutralScreen() {
  return (
    <Image
      source={require("../../assets/splash.png")}
      style={styles.image}
      resizeMode="cover"
      fadeDuration={0}
    />
  );
}

const styles = StyleSheet.create({
  image: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    backgroundColor: "#fff",
  },
});
