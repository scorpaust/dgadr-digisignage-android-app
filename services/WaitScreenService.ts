import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import * as FileSystem from "expo-file-system";
import { onValue, ref as databaseRef } from "firebase/database";
import { getDownloadURL, getStorage, ref as storageRef } from "firebase/storage";
import { AppState } from "react-native";
import { db, firebase } from "../config";
import type { ReadyVideo, WaitScreenVideo } from "../types/wait-screen";
import {
  lisbonDay,
  localFileName,
  parseRecords,
  referencedPaths,
  retryDelayMs,
  selectForDay,
  selectForDownload,
} from "../utils/waitScreen/schedule";

const DATABASE_PATH = "wait_screen";
const STORAGE_BUCKET = "gs://dgadr-digisignage-app.appspot.com";
const LAST_LIST_KEY = "waitScreenLastList";
const DAY_CHECK_INTERVAL_MS = 30_000;
const PART_SUFFIX = ".part";

export type WaitScreenState = {
  /** Vídeos de hoje já descarregados, pela ordem de passagem. */
  playlist: ReadyVideo[];
  /** Ids que podem passar hoje, descarregados ou não. */
  eligibleIds: ReadonlySet<string>;
};

const log = (message: string) => console.log(`[wait-screen] ${message}`);
const warn = (message: string, error?: unknown) =>
  console.warn(
    `[wait-screen] ${message}`,
    error instanceof Error ? error.message : error ?? "",
  );

/**
 * Mantém a lista de vídeos do backoffice e as cópias locais dos ficheiros.
 * Só lê do Firebase. Funciona durante toda a vida da app, também com o menu
 * aberto, e sem rede usa a última lista recebida e os ficheiros já guardados.
 */
class WaitScreenService {
  private readonly dir = `${FileSystem.documentDirectory}wait_screen/`;
  private readonly listeners = new Set<() => void>();

  private started = false;
  private state: WaitScreenState = { playlist: [], eligibleIds: new Set() };

  private raw: unknown = null;
  private videos: WaitScreenVideo[] = [];
  private day = lisbonDay(Date.now());
  /** Só uma lista recebida nesta execução autoriza apagar ficheiros. */
  private receivedThisRun = false;
  private subscribeFailures = 0;

  /** Nomes dos ficheiros locais completos e verificados. */
  private readonly files = new Set<string>();
  private inUse: ReadonlySet<string> = new Set();
  private cleaning: Promise<void> = Promise.resolve();

  private online = true;
  private downloading: string | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly retries = new Map<string, { failures: number; at: number }>();

  /** Arranca o serviço. Chamadas repetidas não têm efeito. */
  start = async (): Promise<void> => {
    if (this.started) return;
    this.started = true;

    await this.restoreLastList();
    await this.scanFiles();
    this.refresh();

    setInterval(this.checkDay, DAY_CHECK_INTERVAL_MS);
    AppState.addEventListener("change", (appState) => {
      if (appState === "active") this.checkDay();
    });
    NetInfo.addEventListener(({ isConnected }) => {
      const wasOnline = this.online;
      this.online = isConnected !== false;
      if (this.online && !wasOnline) {
        this.retries.clear();
        this.download();
      }
    });
    this.subscribeToDatabase();
  };

  getState = (): WaitScreenState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** O leitor indica os ficheiros que tem carregados, para não serem apagados. */
  setInUse = (storagePaths: string[]): void => {
    const released = [...this.inUse].some((p) => !storagePaths.includes(p));
    this.inUse = new Set(storagePaths);
    if (released) this.cleanUp();
  };

  // --- Lista ---------------------------------------------------------------

  private async restoreLastList() {
    try {
      const saved = await AsyncStorage.getItem(LAST_LIST_KEY);
      if (saved) this.setRaw(JSON.parse(saved));
    } catch (error) {
      warn("não foi possível ler a última lista guardada", error);
    }
  }

  private subscribeToDatabase() {
    onValue(
      databaseRef(db, DATABASE_PATH),
      (snapshot) => {
        this.subscribeFailures = 0;
        this.receivedThisRun = true;
        this.setRaw(snapshot.val());
        log(`lista recebida: ${this.videos.length} registos válidos`);
        AsyncStorage.setItem(LAST_LIST_KEY, JSON.stringify(this.raw)).catch(
          (error) => warn("não foi possível guardar a lista", error),
        );
        this.refresh();
        this.cleanUp();
      },
      (error) => {
        // O Firebase cancela a subscrição: mantém a lista e volta a subscrever.
        this.subscribeFailures += 1;
        warn("leitura da lista recusada", error);
        setTimeout(
          () => this.subscribeToDatabase(),
          retryDelayMs(this.subscribeFailures),
        );
      },
    );
  }

  private setRaw(raw: unknown) {
    this.raw = raw ?? null;
    this.videos = parseRecords(this.raw);
  }

  private checkDay = () => {
    const today = lisbonDay(Date.now());
    if (today === this.day) return;
    log(`mudança de dia: ${this.day} -> ${today}`);
    this.refresh();
  };

  /** Recalcula a lista de hoje, avisa o leitor e retoma os descarregamentos. */
  private refresh() {
    this.day = lisbonDay(Date.now());
    const today = selectForDay(this.videos, this.day);
    this.state = {
      eligibleIds: new Set(today.map((v) => v.id)),
      playlist: today
        .filter((v) => this.files.has(localFileName(v.storagePath)))
        .map((v) => ({ ...v, uri: this.dir + localFileName(v.storagePath) })),
    };
    this.listeners.forEach((listener) => listener());
    this.download();
  }

  // --- Ficheiros -----------------------------------------------------------

  /** Regista as cópias existentes e apaga descarregamentos interrompidos. */
  private async scanFiles() {
    try {
      await FileSystem.makeDirectoryAsync(this.dir, { intermediates: true });
      const expectedSize = new Map(
        this.videos.map((v) => [localFileName(v.storagePath), v.sizeBytes]),
      );
      for (const name of await FileSystem.readDirectoryAsync(this.dir)) {
        if (name.endsWith(PART_SUFFIX)) {
          await FileSystem.deleteAsync(this.dir + name, { idempotent: true });
          continue;
        }
        const size = expectedSize.get(name);
        if (size === undefined || (await this.sizeOf(name)) === size) {
          this.files.add(name);
        } else {
          warn(`cópia com tamanho errado, será substituída: ${name}`);
        }
      }
    } catch (error) {
      warn("não foi possível ler os ficheiros locais", error);
    }
  }

  private async sizeOf(name: string): Promise<number> {
    const info = await FileSystem.getInfoAsync(this.dir + name);
    return info.exists ? info.size : -1;
  }

  /** Descarrega o que falta, um ficheiro de cada vez. */
  private async download(): Promise<void> {
    if (this.downloading || !this.online) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;

    const pending = selectForDownload(this.videos, this.day).filter(
      (v) => !this.files.has(localFileName(v.storagePath)),
    );
    if (pending.length === 0) return;

    const now = Date.now();
    const waitFor = (video: WaitScreenVideo) => {
      const retry = this.retries.get(video.storagePath);
      // Limitado ao intervalo, para não ficar preso se o relógio recuar.
      return retry
        ? Math.min(retry.at - now, retryDelayMs(retry.failures))
        : 0;
    };
    const video = pending.find((v) => waitFor(v) <= 0);
    if (!video) {
      const delay = Math.min(...pending.map(waitFor));
      this.retryTimer = setTimeout(() => this.download(), delay);
      return;
    }

    const { storagePath } = video;
    this.downloading = storagePath;
    try {
      await this.fetchFile(video);
      this.retries.delete(storagePath);
      log(`descarregado: ${storagePath} (${video.sizeBytes} bytes)`);
    } catch (error) {
      if (referencedPaths(this.raw).has(storagePath)) {
        const failures = (this.retries.get(storagePath)?.failures ?? 0) + 1;
        const delay = retryDelayMs(failures);
        this.retries.set(storagePath, { failures, at: Date.now() + delay });
        warn(`falhou ${storagePath}, nova tentativa em ${delay / 1000}s`, error);
      } else {
        // Substituído ou removido entretanto no backoffice: é normal.
        this.retries.delete(storagePath);
        log(`descarregamento abandonado: ${storagePath}`);
      }
    } finally {
      this.downloading = null;
    }
    this.refresh();
    this.cleanUp();
  }

  private async fetchFile({ storagePath, sizeBytes }: WaitScreenVideo) {
    const name = localFileName(storagePath);
    const part = this.dir + name + PART_SUFFIX;
    try {
      const storage = getStorage(firebase, STORAGE_BUCKET);
      const url = await getDownloadURL(storageRef(storage, storagePath));
      // O downloadAsync não falha com 404: o corpo do erro vai para o ficheiro.
      const { status } = await FileSystem.downloadAsync(url, part);
      if (status !== 200) throw new Error(`HTTP ${status}`);
      const size = await this.sizeOf(name + PART_SUFFIX);
      if (size !== sizeBytes) {
        throw new Error(`tamanho ${size}, esperado ${sizeBytes}`);
      }
      await FileSystem.moveAsync({ from: part, to: this.dir + name });
      this.files.add(name);
    } catch (error) {
      await FileSystem.deleteAsync(part, { idempotent: true }).catch(() => {});
      throw error;
    }
  }

  /** Apaga as cópias que já não constam de nenhum registo nem estão em uso. */
  private cleanUp() {
    // Uma limpeza de cada vez, sempre com a lista mais recente.
    this.cleaning = this.cleaning.then(() => this.deleteUnreferenced());
  }

  private async deleteUnreferenced() {
    if (!this.receivedThisRun) return;
    let names: string[];
    try {
      names = await FileSystem.readDirectoryAsync(this.dir);
    } catch (error) {
      warn("não foi possível ler os ficheiros locais", error);
      return;
    }
    for (const name of names) {
      // Reavaliado para cada ficheiro: a lista pode mudar durante a limpeza.
      const keep = [...referencedPaths(this.raw), ...this.inUse];
      if (
        name.endsWith(PART_SUFFIX) ||
        keep.some((path) => localFileName(path) === name)
      ) {
        continue;
      }
      const wasReady = this.files.delete(name);
      try {
        await FileSystem.deleteAsync(this.dir + name, { idempotent: true });
        log(`apagado do totem: ${name}`);
      } catch (error) {
        if (wasReady) this.files.add(name);
        warn(`não foi possível apagar ${name}`, error);
      }
    }
  }
}

export const waitScreenService = new WaitScreenService();
