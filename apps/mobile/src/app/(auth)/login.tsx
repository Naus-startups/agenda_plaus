import React from "react";

import { AuthScreen } from "@/components/AuthScreen";

// Entrar e Criar conta vivem no mesmo ecrã (ver AuthScreen); este abre na página de entrar.
export default function LoginScreen() {
  return <AuthScreen initialMode="login" />;
}
