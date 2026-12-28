export const AUDIO_FILTERS = [
  {
    id: "normal",
    label: "Normal (Sin filtros)",
    description: "Audio original limpio y balanceado",
  },
  {
    id: "bassboost",
    label: "Bassboost",
    description: "Refuerzo de graves profundos",
  },
  {
    id: "nightcore",
    label: "Nightcore",
    description: "Velocidad y tono acelerados",
  },
  {
    id: "vaporwave",
    label: "Vaporwave",
    description: "Ritmo más lento y atmósfera grave",
  },
  {
    id: "karaoke",
    label: "Karaoke",
    description: "Reduce la voz principal",
  },
  {
    id: "8d",
    label: "Audio 8D",
    description: "Efecto envolvente de rotación estéreo",
  },
];

export async function applyAudioFilter(player, filterId) {
  await player.filterManager.resetFilters();

  switch (filterId) {
    case "bassboost":
      await player.filterManager.setEQ([
        { band: 0, gain: 0.25 },
        { band: 1, gain: 0.2 },
        { band: 2, gain: 0.12 },
        { band: 3, gain: 0.05 },
        { band: 4, gain: 0.0 },
      ]);
      break;

    case "nightcore":
      await player.filterManager.setTimescale({
        speed: 1.2,
        pitch: 1.18,
        rate: 1.0,
      });
      break;

    case "vaporwave":
      await player.filterManager.setTimescale({
        speed: 0.85,
        pitch: 0.85,
        rate: 1.0,
      });
      break;

    case "karaoke":
      await player.filterManager.setKaraoke({
        level: 1.0,
        monoLevel: 1.0,
        filterBand: 220.0,
        filterWidth: 100.0,
      });
      break;

    case "8d":
      await player.filterManager.setRotation({
        rotationHz: 0.18,
      });
      break;

    case "normal":
    default:
      break;
  }

  player.set("activeFilter", filterId || "normal");
  return AUDIO_FILTERS.find((f) => f.id === filterId) || AUDIO_FILTERS[0];
}

export function getFilterLabel(filterId) {
  const found = AUDIO_FILTERS.find((f) => f.id === filterId);
  return found ? found.label : AUDIO_FILTERS[0].label;
}
