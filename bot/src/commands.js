import { SlashCommandBuilder } from "discord.js";
import { AUDIO_FILTERS } from "./filters.js";

export const slashCommands = [
  new SlashCommandBuilder()
    .setName("play")
    .setDescription("Reproduce una canción o playlist por nombre o URL")
    .addStringOption((opt) =>
      opt
        .setName("busqueda")
        .setDescription("Nombre de la canción, artista o enlace (YouTube / SoundCloud)")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("pause")
    .setDescription("Pausa la canción actual"),

  new SlashCommandBuilder()
    .setName("resume")
    .setDescription("Reanuda la reproducción"),

  new SlashCommandBuilder()
    .setName("skip")
    .setDescription("Salta a la siguiente canción"),

  new SlashCommandBuilder()
    .setName("previous")
    .setDescription("Vuelve a la canción anterior"),

  new SlashCommandBuilder()
    .setName("stop")
    .setDescription("Detiene la música, limpia la cola y desconecta el bot"),

  new SlashCommandBuilder()
    .setName("loop")
    .setDescription("Configura el modo de bucle")
    .addStringOption((opt) =>
      opt
        .setName("modo")
        .setDescription("Tipo de repetición")
        .setRequired(true)
        .addChoices(
          { name: "Desactivado", value: "off" },
          { name: "Canción actual", value: "track" },
          { name: "Toda la cola", value: "queue" }
        )
    ),

  new SlashCommandBuilder()
    .setName("volume")
    .setDescription("Ajusta el volumen del bot (0 - 100)")
    .addIntegerOption((opt) =>
      opt
        .setName("nivel")
        .setDescription("Nivel de volumen")
        .setMinValue(0)
        .setMaxValue(100)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("shuffle")
    .setDescription("Mezcla aleatoriamente las canciones de la cola"),

  new SlashCommandBuilder()
    .setName("queue")
    .setDescription("Muestra la cola de reproducción actual"),

  new SlashCommandBuilder()
    .setName("nowplaying")
    .setDescription("Envía el panel interactivo de la canción actual"),

  new SlashCommandBuilder()
    .setName("autoplay")
    .setDescription("Activa o desactiva la reproducción automática"),

  new SlashCommandBuilder()
    .setName("filter")
    .setDescription("Aplica un filtro de audio en tiempo real")
    .addStringOption((opt) =>
      opt
        .setName("tipo")
        .setDescription("Filtro a aplicar")
        .setRequired(true)
        .addChoices(
          ...AUDIO_FILTERS.map((f) => ({ name: f.label, value: f.id }))
        )
    ),

  new SlashCommandBuilder()
    .setName("seek")
    .setDescription("Adelanta o retrocede a un segundo específico")
    .addIntegerOption((opt) =>
      opt
        .setName("segundos")
        .setDescription("Posición en segundos")
        .setMinValue(0)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Elimina una canción específica de la cola")
    .addIntegerOption((opt) =>
      opt
        .setName("posicion")
        .setDescription("Número de la canción en la cola")
        .setMinValue(1)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Vacía todas las canciones en espera sin cortar la actual"),
].map((cmd) => cmd.toJSON());
