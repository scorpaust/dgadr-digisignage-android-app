import React, { useEffect, useRef, useState } from "react";
import { useGreetings } from "../../services/GreetingsService";
import { useIdle } from "../../utils/idle";
import GreetingModal from "../ui/GreetingModal";

/** Depois de fechada, uma mensagem volta a abrir ao fim deste tempo. */
const REOPEN_DELAY_MS = 10_000;
/** Com boas-vindas e despedida no mesmo dia, mostra uma de cada vez. */
const ALTERNATE_INTERVAL_MS = 15_000;

/** Visibilidade de uma mensagem, que reabre sozinha depois de fechada. */
function useReopening(): [boolean, () => void] {
  const [isOpen, setIsOpen] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const close = () => {
    setIsOpen(false);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setIsOpen(true), REOPEN_DELAY_MS);
  };
  return [isOpen, close];
}

/**
 * Mensagens de boas-vindas e de despedida de trabalhadores. Nos dias em que as
 * há, o ecrã de espera fica suspenso (ver `IdleProvider` em App.tsx).
 */
const NotificationScheduler: React.FC = () => {
  const { welcome, farewell } = useGreetings();
  // Nunca por cima do ecrã de espera.
  const { isIdle } = useIdle();
  const [isWelcomeOpen, closeWelcome] = useReopening();
  const [isFarewellOpen, closeFarewell] = useReopening();

  const canWelcome = welcome.length > 0 && isWelcomeOpen && !isIdle;
  const canFarewell = farewell.length > 0 && isFarewellOpen && !isIdle;
  const hasBoth = canWelcome && canFarewell;

  // As duas caixas ficariam sobrepostas e só se veria uma o dia todo.
  const [isWelcomeTurn, setIsWelcomeTurn] = useState(true);
  useEffect(() => {
    if (!hasBoth) return;
    const id = setInterval(
      () => setIsWelcomeTurn((turn) => !turn),
      ALTERNATE_INTERVAL_MS,
    );
    return () => clearInterval(id);
  }, [hasBoth]);
  const showWelcome = canWelcome && (!hasBoth || isWelcomeTurn);
  const showFarewell = canFarewell && (!hasBoth || !isWelcomeTurn);

  return (
    <>
      {showWelcome && (
        <GreetingModal
          title="Bem vindos à DGADR"
          message={`A DGADR dá as boas vindas aos trabalhadores:\n\n\n${welcome.join(
            "\n\n",
          )}`}
          modalVisible
          setModalVisible={closeWelcome}
        />
      )}
      {showFarewell && (
        <GreetingModal
          title="Despedida"
          message={`A Direção-Geral de Agricultura e Desenvolvimento Rural (DGADR) deseja os maiores sucessos e felicidade aos seguintes trabalhadores, agradecendo todo o empenho e contributo:\n\n${farewell.join(
            "\n\n",
          )}`}
          modalVisible
          setModalVisible={closeFarewell}
        />
      )}
    </>
  );
};

export default NotificationScheduler;
