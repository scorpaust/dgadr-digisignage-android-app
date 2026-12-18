import AsyncStorage from "@react-native-async-storage/async-storage";
import { onValue, ref } from "firebase/database";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import { db } from "../config";
import {
  Greetings,
  greetingsForDay,
  upcomingGreetings,
} from "../utils/waitScreen/greetings";
import { lisbonDay, retryDelayMs } from "../utils/waitScreen/schedule";

const DATABASE_PATH = "/employees";
const STORAGE_KEY = "upcomingGreetings";
const DAY_CHECK_INTERVAL_MS = 30_000;
/** Espera máxima, no arranque, pela lista do Firebase. */
const FIRST_LIST_TIMEOUT_MS = 5_000;

export type GreetingsState = Greetings & {
  /** Já se sabe se há mensagens hoje (ou passou o tempo de espera). */
  isReady: boolean;
  hasGreetings: boolean;
};

const warn = (message: string, error: unknown) =>
  console.warn(
    `[greetings] ${message}`,
    error instanceof Error ? error.message : error,
  );

/**
 * Mensagens de trabalhadores para o dia de hoje em Lisboa, atualizadas em tempo
 * real e na mudança de dia. Guarda no totem só as dos próximos dias, para
 * aparecerem também depois de reiniciar sem rede.
 */
class GreetingsService {
  private readonly listeners = new Set<() => void>();
  private started = false;
  private raw: unknown = null;
  private day = "";
  private subscribeFailures = 0;
  private state: GreetingsState = {
    welcome: [],
    farewell: [],
    isReady: false,
    hasGreetings: false,
  };

  start = async (): Promise<void> => {
    if (this.started) return;
    this.started = true;
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) this.raw = JSON.parse(saved);
    } catch (error) {
      warn("não foi possível ler as mensagens guardadas", error);
    }
    this.refresh();

    setTimeout(() => this.refresh(true), FIRST_LIST_TIMEOUT_MS);
    setInterval(this.checkDay, DAY_CHECK_INTERVAL_MS);
    AppState.addEventListener("change", (appState) => {
      if (appState === "active") this.checkDay();
    });
    this.subscribeToDatabase();
  };

  getState = (): GreetingsState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private subscribeToDatabase() {
    onValue(
      ref(db, DATABASE_PATH),
      (snapshot) => {
        this.subscribeFailures = 0;
        this.raw = snapshot.val();
        this.refresh(true);
      },
      (error) => {
        // O Firebase cancela a subscrição: mantém a lista e volta a subscrever.
        this.subscribeFailures += 1;
        warn("leitura dos trabalhadores recusada", error);
        setTimeout(
          () => this.subscribeToDatabase(),
          retryDelayMs(this.subscribeFailures),
        );
      },
    );
  }

  private checkDay = () => {
    if (lisbonDay(Date.now()) !== this.day) this.refresh();
  };

  private refresh(isReady = this.state.isReady) {
    this.day = lisbonDay(Date.now());
    const greetings = greetingsForDay(this.raw, this.day);
    const hasGreetings =
      greetings.welcome.length > 0 || greetings.farewell.length > 0;
    this.state = {
      ...greetings,
      hasGreetings,
      // Com uma mensagem conhecida não é preciso esperar pela lista.
      isReady: isReady || hasGreetings,
    };
    this.listeners.forEach((listener) => listener());

    const upcoming = upcomingGreetings(this.raw, this.day);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(upcoming)).catch((error) =>
      warn("não foi possível guardar as mensagens", error),
    );
  }
}

export const greetingsService = new GreetingsService();

export function useGreetings(): GreetingsState {
  return useSyncExternalStore(
    greetingsService.subscribe,
    greetingsService.getState,
  );
}
