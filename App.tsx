import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  AppState,
  Dimensions,
  Image,
  Modal,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import BackButton from "./components/ui/BackButton";
import ComplaintScreen from "./screens/ComplaintScreen";
import MenuScreen from "./screens/MenuScreen";
import ScheduleScreen from "./screens/ScheduleScreen";
import { Ionicons, SimpleLineIcons } from "@expo/vector-icons";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import MediaScreen from "./screens/MediaScreen";
import DateTimeComponent from "./components/DateTimeComponent";
import UsefulLinksScreen from "./screens/UsefulLinksScreen";
import OrganogramScreen from "./screens/OrganogramScreen";
import EventsScreen from "./screens/EventsScreen";
import NotificationScheduler from "./components/notifications/NotificationScheduler";
import { useCallback, useEffect, useMemo, useState } from "react";
import EventDetailModal from "./components/events/EventDetailModal";
import { eventService } from "./utils/eventService";
import { EventRecord } from "./types/event";
import {
  getDownloadURL,
  getStorage,
  ref as storageRef,
} from "firebase/storage";
import ProjectsScreen from "./screens/ProjectsScreen";
import { fetchAgricultureNews } from "./utils/fetchAgricultureNews";
import { registerBackgroundFetch } from "./utils/backgroundFetch";
import { NewsTicker } from "./components/news/NewsTicker";
import { getLastFetchTime, saveLastFetchTime } from "./utils/asyncStorage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { latestSlotBefore, SLOT_KEY } from "./utils/slots";
import { DEFAULT_HEADLINES } from "./utils/defaultHeadlines";
import { db, firebase } from "./config";
import { onValue, ref } from "firebase/database";
import LibFeatScreen from "./screens/LibFeatScreen";
import NewslettersScreen from "./screens/NewslettersScreen";
import InformationRequestScreen from "./screens/InformationRequestScreen";
import WaitScreen from "./components/wait-screen/WaitScreen";
import { IdleProvider, useIdle } from "./utils/idle";
import { greetingsService, useGreetings } from "./services/GreetingsService";
import { waitScreenService } from "./services/WaitScreenService";

type FirebaseHeadlineRecord = {
  title?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
};

const windowWidth = Dimensions.get("window").width;
const scaleFactor = windowWidth / 320;

const windowHeight = Dimensions.get("window").height;
const hScaleFactor = windowHeight / 320;

function padding(
  a: string,
  b: string,
  c: string,
  d: string,
): StyleProp<ViewStyle> {
  return {
    paddingTop: a,
    paddingRight: b !== undefined ? b : a,
    paddingBottom: c !== undefined ? c : a,
    paddingLeft: d !== undefined ? d : b !== undefined ? b : a,
  } as StyleProp<ViewStyle>;
}

const TICKER_HEIGHT = 32 * scaleFactor; // px

const Tab = createBottomTabNavigator();

const Stack = createNativeStackNavigator();

// Define Stack Screens
function StackScreen() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="MenuScreen"
        component={MenuScreen}
        options={{
          headerTitle: () => (
            <View style={{ padding: "5%" }}>
              <Image
                style={{ width: 110 * scaleFactor, height: 30 * scaleFactor }}
                source={require("./assets/dgadr-logo.png")}
              />
            </View>
          ),
          headerBackVisible: false,
          headerRight: () => <DateTimeComponent />,
        }}
      />
      <Tab.Screen
        name="NewslettersScreen"
        component={NewslettersScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="newspaper-outline"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          title: "Newsletters",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
        }}
      />
      <Stack.Screen
        name="ScheduleScreen"
        component={ScheduleScreen}
        options={{
          title: "Horário",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />
      {/*<Stack.Screen name="MissionScreen" component={MissionScreen} options={{
          title: 'DGADR',
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor
          },
          headerBackVisible: false,
        }} />*/}
      <Stack.Screen
        name="MediaScreen"
        component={MediaScreen}
        options={{
          title: "Galeria",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />
      <Stack.Screen
        name="LibFeatScreen"
        component={LibFeatScreen}
        options={{
          title: "Destaques da Biblioteca",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />

      <Stack.Screen
        name="OrganogramScreen"
        component={OrganogramScreen}
        options={{
          title: "Organograma",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />

      <Stack.Screen
        name="ComplaintScreen"
        component={ComplaintScreen}
        options={{
          title: "Livro de Reclamações",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />
      <Stack.Screen
        name="ProjectsScreen"
        component={ProjectsScreen}
        options={{
          title: "Projetos Cofinanciados",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />
      <Stack.Screen
        name="UsefulLinksScreen"
        component={UsefulLinksScreen}
        options={{
          title: "As Nossas Ligações",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />
      <Stack.Screen
        name="InformationRequestScreen"
        component={InformationRequestScreen}
        options={{
          title: "Pedidos de Informação",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />
      <Stack.Screen
        name="EventsScreen"
        component={EventsScreen}
        options={{
          title: "Eventos",
          headerLeft: () => <BackButton />,
          headerTitleStyle: {
            fontSize: 24 * scaleFactor,
          },
          headerBackVisible: false,
        }}
      />
    </Stack.Navigator>
  );
}

function TabScreen() {
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="Menu"
      sceneContainerStyle={{
        flex: 1,
        paddingTop: insets.top,
        // dá espaço para conteúdo não ficar escondido pela tab bar + ticker
        paddingBottom: 60 * scaleFactor + TICKER_HEIGHT + insets.bottom,
      }}
      screenOptions={{
        headerShown: false,
        tabBarIconStyle: { width: "100%" },
        tabBarStyle: {
          flexDirection: "row",
          height: 60 * scaleFactor,
          backgroundColor: "#7eda3b",
          paddingVertical: 10 * scaleFactor,
          // move a tab bar para cima, deixando o ticker no fundo
          position: "absolute",
          bottom: TICKER_HEIGHT + insets.bottom,
        },
        tabBarLabelStyle: { fontSize: 10 * scaleFactor, color: "#fff" },
        tabBarLabelPosition: "below-icon",
      }}
    >
      {/*<Tab.Screen name="Missao" component={MissionScreen} options={{
          tabBarIcon: () => <Ionicons name="business-outline" style={styles.icon} size={20 * scaleFactor} color="black" />,
          tabBarLabel: "DGADR",          
        }} />*/}
      <Tab.Screen
        name="Organograma"
        component={OrganogramScreen}
        options={{
          tabBarIcon: () => (
            <SimpleLineIcons
              name="organization"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="ScheduleScreen"
        component={ScheduleScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="time-outline"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="ComplaintScreen"
        component={ComplaintScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="book-outline"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="ProjectsScreen"
        component={ProjectsScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="documents"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="InformationRequestScreen"
        component={InformationRequestScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="chatbubbles-outline"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="MediaScreen"
        component={MediaScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="images"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="EventsScreen"
        component={EventsScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="calendar-outline"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="NewslettersScreen"
        component={NewslettersScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="newspaper-outline"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
      <Tab.Screen
        name="LibFeatScreen"
        component={LibFeatScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="barcode"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />

      <Tab.Screen
        name="UsefulLinksScreen"
        component={UsefulLinksScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="link"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />

      <Tab.Screen
        name="Menu"
        component={StackScreen}
        options={{
          tabBarIcon: () => (
            <Ionicons
              name="menu-sharp"
              style={styles.icon}
              size={20 * scaleFactor}
              color="black"
            />
          ),
          tabBarLabel: "",
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  // Fora do ecrã de espera, para receber alterações e descarregar vídeos
  // também enquanto alguém usa o menu.
  useEffect(() => {
    greetingsService.start();
    waitScreenService.start();
  }, []);
  // As mensagens de trabalhadores têm prioridade sobre o ecrã de espera.
  const { hasGreetings } = useGreetings();

  return (
    <SafeAreaProvider>
      <IdleProvider suspended={hasGreetings}>
        <AppContent />
      </IdleProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const { isIdle, sessionId, reportActivity } = useIdle();
  const { hasGreetings } = useGreetings();
  const [popupEvent, setPopupEvent] = useState<EventRecord | null>(null);
  const [popupImageUri, setPopupImageUri] = useState<string | undefined>();

  // Ao voltar ao ecrã de espera por inatividade, o pop-up de arranque (se
  // ainda estiver aberto) é fechado: só aparece uma vez por arranque.
  useEffect(() => {
    if (sessionId > 0) setPopupEvent(null);
  }, [sessionId]);

  // Qualquer toque/gesto na app conta como atividade; devolve `false` para
  // não roubar o toque aos componentes.
  const captureActivity = useCallback(() => {
    reportActivity();
    return false;
  }, [reportActivity]);

  // dentro do teu App.tsx
  // ...
  const [firebaseHeadlines, setFirebaseHeadlines] = useState<string[]>([]);
  const [apiHeadlines, setApiHeadlines] = useState<string[]>([]);
  const tickerHeadlines = useMemo(() => {
    const primary = firebaseHeadlines.filter(Boolean);
    const secondary = apiHeadlines.filter(Boolean);
    const defaults = new Set(DEFAULT_HEADLINES);
    const sanitizedPrimary = primary.filter((title) => !defaults.has(title));
    const sanitizedSecondary = secondary.filter(
      (title) => !defaults.has(title),
    );
    return [...sanitizedPrimary, ...sanitizedSecondary, ...DEFAULT_HEADLINES];
  }, [firebaseHeadlines, apiHeadlines]);

  useEffect(() => {
    const parseTimestamp = (input: unknown): number => {
      if (typeof input === "number" && Number.isFinite(input)) {
        return input;
      }
      if (typeof input === "string") {
        const trimmed = input.trim();
        if (!trimmed) return 0;
        const numeric = Number(trimmed);
        if (!Number.isNaN(numeric)) {
          return numeric;
        }
        const parsed = Date.parse(trimmed);
        if (!Number.isNaN(parsed)) {
          return parsed;
        }
      }
      return 0;
    };

    const newsRef = ref(db, "/news");
    const unsubscribe = onValue(
      newsRef,
      (snapshot) => {
        const raw = snapshot.val() as Record<
          string,
          FirebaseHeadlineRecord
        > | null;
        if (!raw) {
          setFirebaseHeadlines([]);
          return;
        }

        const items = Object.values(raw)
          .map((value: FirebaseHeadlineRecord) => {
            const title =
              typeof value?.title === "string" ? value.title.trim() : "";
            if (!title) return null;

            const createdAt = parseTimestamp(value?.createdAt);
            const updatedAt = parseTimestamp(value?.updatedAt);
            const primary = updatedAt || createdAt || 0;

            return {
              title,
              primary,
              secondary: createdAt || 0,
            };
          })
          .filter(Boolean) as {
          title: string;
          primary: number;
          secondary: number;
        }[];

        items.sort((a, b) => {
          if (b.primary === a.primary) {
            return b.secondary - a.secondary;
          }
          return b.primary - a.primary;
        });

        setFirebaseHeadlines(items.map((item) => item.title));
      },
      (error) => {
        // Erro silencioso
      },
    );

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const KEYS = {
      data: "latestHeadlines",
      ts: "latestHeadlinesTS",
      ver: "latestHeadlinesVER",
      src: "latestHeadlinesSRC", // "api"
      lastSlot: "latestHeadlinesSLOT", // ISO do último slot processado
    } as const;

    const CACHE_VERSION = "6"; // sobe se quiseres invalidar caches antigos

    const SLOT_HOURS = [10, 13]; // 10:00 e 13:00 (hora local do device)

    // util: ler/escrever cache só quando vem da API
    const readCache = async () => {
      try {
        const [ver, dataStr, src] = await Promise.all([
          AsyncStorage.getItem(KEYS.ver),
          AsyncStorage.getItem(KEYS.data),
          AsyncStorage.getItem(KEYS.src),
        ]);
        const arr = dataStr ? (JSON.parse(dataStr) as string[]) : [];
        const ok = ver === CACHE_VERSION && src === "api" && arr.length > 0;
        return ok ? arr : [];
      } catch {
        return [];
      }
    };
    const saveApiCache = async (arr: string[]) => {
      if (!arr.length) return; // nunca gravar vazio/defaults
      await Promise.all([
        AsyncStorage.setItem(KEYS.data, JSON.stringify(arr)),
        AsyncStorage.setItem(KEYS.ts, String(Date.now())),
        AsyncStorage.setItem(KEYS.ver, CACHE_VERSION),
        AsyncStorage.setItem(KEYS.src, "api"),
      ]);
    };

    // slots: última ocorrência (<= agora) e próxima (> agora)
    const atHour = (base: Date, hour: number) => {
      const d = new Date(base);
      d.setHours(hour, 0, 0, 0);
      return d;
    };
    const latestSlotBefore = (now: Date) => {
      const today10 = atHour(now, SLOT_HOURS[0]);
      const today13 = atHour(now, SLOT_HOURS[1]);
      if (now >= today13) return today13;
      if (now >= today10) return today10;
      // ontem 13:00
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return atHour(y, SLOT_HOURS[1]);
    };
    const nextSlotAfter = (now: Date) => {
      const today10 = atHour(now, SLOT_HOURS[0]);
      const today13 = atHour(now, SLOT_HOURS[1]);
      if (now < today10) return today10;
      if (now < today13) return today13;
      // amanhã 10:00
      const t = new Date(now);
      t.setDate(t.getDate() + 1);
      return atHour(t, SLOT_HOURS[0]);
    };

    // compara arrays de títulos (ordem importa)
    const sameHeadlines = (a: string[], b: string[]) =>
      a.length === b.length && a.every((v, i) => v === b[i]);

    const scheduleNext = () => {
      const now = new Date();
      const next = nextSlotAfter(now);
      const ms = Math.max(500, next.getTime() - now.getTime());
      if (timer) clearTimeout(timer);
      timer = setTimeout(runIfNewSlot, ms);
    };

    const runIfNewSlot = async () => {
      if (!mounted) return;
      const now = new Date();
      const slot = latestSlotBefore(now).toISOString();
      const lastSlot = await AsyncStorage.getItem(KEYS.lastSlot);

      // já processado este slot? então só agenda o próximo
      if (lastSlot === slot) {
        scheduleNext();
        return;
      }

      // tenta fetch
      const fresh = await fetchAgricultureNews();

      if (fresh.length) {
        const cached = await readCache();
        if (!sameHeadlines(fresh, cached)) {
          await saveApiCache(fresh);
          if (mounted) setApiHeadlines(fresh);
        }
        // marca slot processado (houve resposta da API, com ou sem mudança)
        await AsyncStorage.setItem(KEYS.lastSlot, slot);
      } else {
        // sem dados (falha/erro) → não marca slot; volta a tentar quando app focar
        // (opcional) podes re-tentar passado uns minutos:
        // setTimeout(runIfNewSlot, 5 * 60 * 1000);
      }

      scheduleNext();
    };

    (async () => {
      // mostra já algo: cache válido se existir, senão defaults
      const cached = await readCache();
      if (cached.length) setApiHeadlines(cached);
      else setApiHeadlines([]);

      // dispara lógica do slot imediatamente (caso já estejamos depois das 10/13 e ainda não processado)
      runIfNewSlot();
    })();

    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") runIfNewSlot();
    });

    return () => {
      mounted = false;
      sub.remove();
      if (timer) clearTimeout(timer);
    };
  }, []);
  // ...

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const events = await eventService.getEvents();
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const upcoming = events
          .map((event) => ({ event, date: new Date(event.startDate) }))
          .filter(({ date }) => !Number.isNaN(date.getTime()) && date >= today)
          .sort((a, b) => a.date.getTime() - b.date.getTime());

        const next = upcoming[0]?.event;
        if (!next || !mounted) return;

        setPopupEvent(next);

        if (next.imagePath) {
          try {
            const storage = getStorage(
              firebase,
              "gs://dgadr-digisignage-app.appspot.com",
            );
            const url = await getDownloadURL(
              storageRef(storage, next.imagePath),
            );
            if (mounted) setPopupImageUri(url);
          } catch {
            // Erro silencioso
          }
        }
      } catch {
        // Erro silencioso
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <>
      <NotificationScheduler />
      <View
        style={{ flex: 1 }}
        onStartShouldSetResponderCapture={captureActivity}
        onMoveShouldSetResponderCapture={captureActivity}
      >
        {/* `key` muda a cada regresso ao ecrã de espera por inatividade:
            remonta a navegação e limpa o estado do visitante anterior. */}
        <NavigationContainer key={sessionId}>
          <TabScreen />
        </NavigationContainer>

        {/* Só depois de um toque fechar o ecrã de espera (nunca por cima), e
            nunca a tapar uma mensagem de trabalhadores. */}
        {popupEvent && !isIdle && !hasGreetings ? (
          <EventDetailModal
            visible
            event={popupEvent}
            imageUri={popupImageUri}
            onClose={() => setPopupEvent(null)}
          />
        ) : null}

        {/* Ticker fixo no fundo */}
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 10,
          }}
        >
          <NewsTicker headlines={tickerHeadlines} speedPxPerSec={20} />
        </View>
      </View>

      {/* Ecrã de espera: último, para ficar por cima de tudo. */}
      <WaitScreen />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    color: "#fff",
  },
  titleImg: {
    ...(padding("5%", "5%", "5%", "5%") as ViewStyle),
  },
  tabNav: {
    height: 65 * scaleFactor,
    elevation: 8,
    shadowColor: "black",
    shadowOpacity: 0.8,
    shadowOffset: { width: 0, height: 2 },
  },
});
