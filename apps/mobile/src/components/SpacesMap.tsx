import React, { useEffect, useMemo, useRef } from "react";
import { StyleSheet } from "react-native";
import { WebView } from "react-native-webview";

import { RECENTER_SCRIPT, selectionFromMessage, spacesMapHtml, type SpacesMapData } from "./spacesMapHtml";

export interface SpacesMapProps extends SpacesMapData {
  // O id do espaço cujo marcador foi tocado, ou null ao tocar no mapa.
  onSelect: (spaceId: string | null) => void;
  // Muda de valor a cada toque no botão de localização: o mapa volta a centrar-se na pessoa.
  recenterSignal?: number;
}

/**
 * Mapa do OpenStreetMap com um marcador por espaço, numa WebView como o SpaceMap: não
 * exige um módulo de mapas nativo, e trocar por um é substituir só este ficheiro.
 */
export function SpacesMap({ spaces, position, radiusKm, focus, dark, tint, onSelect, recenterSignal = 0 }: SpacesMapProps) {
  const html = useMemo(() => spacesMapHtml({ spaces, position, radiusKm, focus, dark, tint }), [spaces, position, radiusKm, focus, dark, tint]);
  const view = useRef<React.ComponentRef<typeof WebView>>(null);

  useEffect(() => {
    if (recenterSignal > 0) view.current?.injectJavaScript(RECENTER_SCRIPT);
  }, [recenterSignal]);

  return (
    <WebView
      ref={view}
      source={{ html }}
      originWhitelist={["*"]}
      // O servidor de mapas do OpenStreetMap pede que a aplicação se identifique.
      applicationNameForUserAgent="AgendaPlus/1.0"
      onMessage={(event) => {
        const selection = selectionFromMessage(event.nativeEvent.data);
        if (selection !== undefined) onSelect(selection);
      }}
      bounces={false}
      overScrollMode="never"
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      setSupportMultipleWindows={false}
      style={[StyleSheet.absoluteFill, { backgroundColor: "transparent" }]}
    />
  );
}
