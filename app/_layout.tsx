import "@/lib/i18n"; // dil ilk ekrandan önce hazır olsun

import { Baloo2_700Bold, Baloo2_800ExtraBold } from "@expo-google-fonts/baloo-2";
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/nunito";
import NetInfo from "@react-native-community/netinfo";
import { focusManager, onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";

import { ErrorView } from "@/components/ErrorView";
import { useColors } from "@/hooks/useColors";
import { useSessionStore } from "@/store/sessionStore";

// Fontlar ve oturum hazır olana kadar açılış ekranı açık kalır.
SplashScreen.preventAutoHideAsync();

// Bağlantı yokken yenileme ~7 sn dönmesin: varsayılan 3 tekrar (1+2+4 sn) yerine 1 tekrar.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

// react-query interneti kendisi göremez, NetInfo söyler: internet yokken istek bekler,
// bağlantı gelince liste kendiliğinden yenilenir (TanStack Query'nin React Native önerisi).
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(!!state.isConnected)),
);

// Arka plandayken canlı bağlantı kapanabilir; uygulama öne gelince liste yeniden çekilir.
AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Baloo2_700Bold,
    Baloo2_800ExtraBold,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  // Font yüklenemezse uygulama boş kalmasın; yazılar sistem fontuyla görünür.
  const fontsReady = fontsLoaded || fontError !== null;

  const status = useSessionStore((s) => s.status);
  const member = useSessionStore((s) => s.member);
  const load = useSessionStore((s) => s.load);
  const { t } = useTranslation();
  const colors = useColors();

  useEffect(() => {
    load();
  }, [load]);

  const ready = fontsReady && status !== "loading";

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  if (status === "error") {
    return (
      <>
        <StatusBar style={colors.statusBar} />
        <ErrorView message={t("error.server")} onRetry={load} />
      </>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style={colors.statusBar} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.door },
        }}
      >
        {/* Aileye üye olan liste ve aile ekranlarını, olmayan sadece Hoş geldin'i görür. */}
        <Stack.Protected guard={member !== null}>
          <Stack.Screen name="index" />
          <Stack.Screen name="family" />
        </Stack.Protected>
        <Stack.Protected guard={member === null}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
      </Stack>
    </QueryClientProvider>
  );
}
