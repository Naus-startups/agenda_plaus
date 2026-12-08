import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { UserDTO } from "@slotix/types";
import {
  ApiRequestError,
  apiFetch,
  getRefreshToken,
  loadStoredAccessToken,
  loadStoredUser,
  onSessionEnded,
  setAccessToken,
  storeUser,
} from "../services/api-client";
import { registerForPush, unregisterFromPush } from "../services/push";
import { startRealtime, stopRealtime } from "../services/realtime";
import { getMe } from "../services/users";
import { useT } from "@/i18n";

interface AuthContextValue {
  user: UserDTO | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

// The access token was already being saved to SecureStore on login (api-client.ts), but
// nothing ever read it back on app launch — every restart silently behaved as logged out
// until the user logged in again, even with a still-valid token sitting in storage.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // isLoading só é verdadeiro no arranque da app. Recarregar a conta mais tarde (depois de
  // entrar, de trocar a foto, de editar os dados) acontece em silêncio: se voltasse a
  // ligar isLoading, o layout de raiz trocaria a navegação inteira por um indicador de
  // carregamento, e qualquer mudança de ecrã pedida nesse instante ficava sem navegador
  // para a tratar (erro "The action 'RESET' ... was not handled by any navigator").
  const refresh = useCallback(async () => {
    try {
      const token = await loadStoredAccessToken();
      if (!token) {
        setUser(null);
        return;
      }

      // Com sessão guardada, a conta guardada no telemóvel abre logo a home; a do servidor
      // chega a seguir e substitui-a.
      const cached = await loadStoredUser<UserDTO>();
      if (cached) {
        setUser((current) => current ?? cached);
        setIsLoading(false);
      }

      const me = await getMeWithRetry(cached ? 1 : 3);
      setUser(me);
      void storeUser(me);
    } catch (error) {
      // Só termina a sessão quando o servidor a recusou mesmo: aí a renovação já apagou o
      // refresh token (api-client). Um 401 com o refresh token ainda guardado quer dizer que
      // a renovação falhou por rede ou por o servidor estar a acordar — fica-se como estava.
      if (error instanceof ApiRequestError && error.statusCode === 401 && !getRefreshToken()) {
        await setAccessToken(null);
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // The API refused the refresh token (session ended elsewhere, password changed, expired
  // after days without use): back to the login screen instead of failing every request.
  useEffect(() => onSessionEnded(() => setUser(null)), []);

  // Com sessão iniciada, o telemóvel fica ligado à conta para os avisos com som, e a app
  // aberta recebe-os na hora (ligação em tempo real).
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId) return;
    void registerForPush();
    startRealtime();
    return () => stopRealtime();
  }, [userId]);

  const logout = useCallback(async () => {
    // Antes de apagar o token de sessão: o pedido para desligar o telemóvel precisa dele.
    await unregisterFromPush();
    stopRealtime();
    // Termina esta sessão também no servidor (só esta: os outros dispositivos continuam).
    // Sem rede, o token é apagado na mesma e expira sozinho.
    await apiFetch("/auth/logout", { method: "POST" }).catch(() => undefined);
    await setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, isLoading, isAuthenticated: user !== null, refresh, logout }),
    [user, isLoading, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// O servidor no Render pode demorar a acordar (ou devolver uma página de erro em vez de
// JSON). Sem conta guardada para mostrar, tenta-se mais umas vezes antes de desistir.
async function getMeWithRetry(attempts: number): Promise<UserDTO> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await getMe();
    } catch (error) {
      if (error instanceof ApiRequestError || attempt >= attempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    }
  }
}

export function useAuth(): AuthContextValue {
  const t = useT();
  const context = useContext(AuthContext);
  if (!context) throw new Error(t("useAuth tem de ser usado dentro de um AuthProvider."));
  return context;
}
