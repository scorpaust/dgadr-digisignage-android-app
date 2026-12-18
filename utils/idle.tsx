import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState, StyleSheet, View, ViewProps } from "react-native";
import { IDLE_TIMEOUT_MS } from "../config/waitScreen";

type IdleContextValue = {
  /** `true` enquanto o ecrã de espera deve estar visível. */
  isIdle: boolean;
  /** Passa a `true` no primeiro toque que fecha o ecrã de espera. */
  hasWokenOnce: boolean;
  /**
   * Incrementado de cada vez que a app volta ao ecrã de espera por
   * inatividade (não no arranque). Usado como `key` para repor a sessão.
   */
  sessionId: number;
  /** Fecha o ecrã de espera e inicia a contagem de inatividade. */
  wake: () => void;
  /** Regista uma interação do utilizador (reinicia a contagem). */
  reportActivity: () => void;
};

const IdleContext = createContext<IdleContextValue | null>(null);

type IdleProviderProps = {
  children: React.ReactNode;
  /**
   * `true` = o ecrã de espera não aparece (dias com mensagens de
   * trabalhadores). Ao fim do tempo de inatividade, a sessão é reposta na mesma.
   */
  suspended?: boolean;
};

export function IdleProvider({
  children,
  suspended = false,
}: IdleProviderProps) {
  const [isIdle, setIsIdle] = useState(true);
  const [hasWokenOnce, setHasWokenOnce] = useState(false);
  const [sessionId, setSessionId] = useState(0);

  const isIdleRef = useRef(true);
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;
  const lastActivityRef = useRef(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const goIdle = useCallback(() => {
    clearTimer();
    if (isIdleRef.current) return;
    isIdleRef.current = true;
    // Ordem intencional: primeiro mostra o ecrã de espera, depois remonta a
    // navegação (`sessionId`). Sem batching (renderer antigo), a remontagem,
    // que é pesada, acontece já por trás dos vídeos.
    setIsIdle(true);
    setSessionId((id) => id + 1);
  }, [clearTimer]);

  // Um único timer, apontado para `lastActivity + IDLE_TIMEOUT_MS`. Quando
  // dispara, confirma se houve atividade entretanto e, se houve, reagenda
  // para o tempo que falta. `reportActivity` só atualiza o ref (barato,
  // pode ser chamado em cada evento de toque/scroll).
  const checkIdle = useCallback(
    function check() {
      clearTimer();
      if (isIdleRef.current) return;
      const remaining = lastActivityRef.current + IDLE_TIMEOUT_MS - Date.now();
      if (remaining <= 0) {
        goIdle();
        return;
      }
      timerRef.current = setTimeout(check, remaining);
    },
    [clearTimer, goIdle],
  );

  const wake = useCallback(() => {
    if (!isIdleRef.current) return;
    isIdleRef.current = false;
    lastActivityRef.current = Date.now();
    setIsIdle(false);
    setHasWokenOnce(true);
    checkIdle();
  }, [checkIdle]);

  const reportActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
    // Suspenso, não há ecrã de espera para tocar: qualquer toque recomeça a
    // contagem.
    if (suspendedRef.current) wake();
  }, [wake]);

  // Timers JS podem ficar congelados em segundo plano: ao voltar ao primeiro
  // plano, recalcula com base na última atividade real.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") checkIdle();
    });
    return () => {
      sub.remove();
      clearTimer();
    };
  }, [checkIdle, clearTimer]);

  const value = useMemo<IdleContextValue>(
    () => ({
      isIdle: isIdle && !suspended,
      hasWokenOnce,
      sessionId,
      wake,
      reportActivity,
    }),
    [isIdle, suspended, hasWokenOnce, sessionId, wake, reportActivity],
  );

  return <IdleContext.Provider value={value}>{children}</IdleContext.Provider>;
}

export function useIdle(): IdleContextValue {
  const ctx = useContext(IdleContext);
  if (!ctx) {
    throw new Error("useIdle tem de ser usado dentro de <IdleProvider>");
  }
  return ctx;
}

/**
 * View que regista qualquer toque/gesto no seu interior como atividade, sem
 * interferir com os componentes filhos (os handlers devolvem `false`).
 *
 * Um `Modal` do React Native abre numa janela nativa separada, por isso os
 * toques lá dentro não chegam à View raiz da app: o conteúdo de cada `Modal`
 * (exceto o ecrã de espera) deve ser envolvido em `<ActivityCapture>`.
 */
export function ActivityCapture({ style, children, ...rest }: ViewProps) {
  const { reportActivity } = useIdle();
  const capture = useCallback(() => {
    reportActivity();
    return false;
  }, [reportActivity]);

  return (
    <View
      {...rest}
      style={[styles.fill, style]}
      onStartShouldSetResponderCapture={capture}
      onMoveShouldSetResponderCapture={capture}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
