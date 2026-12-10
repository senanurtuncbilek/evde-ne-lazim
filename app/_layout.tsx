import { Baloo2_700Bold, Baloo2_800ExtraBold } from "@expo-google-fonts/baloo-2";
import {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/nunito";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { ErrorView } from "@/components/ErrorView";
import { colors } from "@/constants/theme";
import { useSessionStore } from "@/store/sessionStore";

// Fontlar ve oturum hazır olana kadar açılış ekranı açık kalır.
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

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
      <ErrorView
        message="Sunucuya ulaşılamadı. İnternet bağlantını kontrol et."
        onRetry={load}
      />
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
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
