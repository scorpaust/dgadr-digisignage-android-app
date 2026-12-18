/** Registo válido de /wait_screen/{id}, publicado pelo backoffice. */
export type WaitScreenVideo = {
  id: string;
  title: string;
  /** Caminho no Firebase Storage. Identifica a versão do ficheiro. */
  storagePath: string;
  /** AAAA-MM-DD, incluído. */
  startDate: string;
  /** AAAA-MM-DD, incluído. */
  endDate: string;
  order: number;
  active: boolean;
  sizeBytes: number;
  /** `Infinity` quando falta no registo (fica depois dos restantes). */
  createdAt: number;
};

/** Vídeo já descarregado e verificado. */
export type ReadyVideo = WaitScreenVideo & { uri: string };
