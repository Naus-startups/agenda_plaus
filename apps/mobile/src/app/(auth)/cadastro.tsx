import React from "react";

import { AuthScreen } from "@/components/AuthScreen";

// O mesmo ecrã do login (ver AuthScreen), aberto já na página de criar conta.
export default function CadastroScreen() {
  return <AuthScreen initialMode="register" />;
}
