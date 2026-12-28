import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { AUDIO_FILTERS, getFilterLabel } from "./filters.js";

export const COLORS = {
  primary: 0x5865f2,
  playing: 0x22c55e,
  paused: 0xf59e0b,
  stopped: 0x475569,
  error: 0xef4444,
};

export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "0:00";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n) => String(n).padStart(2, "0");
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  return `${minutes}:${pad(seconds)}`;
}

export function buildProgressBar(position = 0, duration = 0, isStream = false, size = 14) {
  if (isStream || !duration || duration <= 0) {
    return "EN VIVO · ━━━━━━━━━━━━━━";
  }

  const ratio = Math.min(1, Math.max(0, position / duration));
  const pointerIndex = Math.round(ratio * (size - 1));
  const bar = Array.from({ length: size }, (_, i) => (i === pointerIndex ? "🔘" : "▬")).join("");
  return `${formatDuration(position)}  ${bar}  ${formatDuration(duration)}`;
}

export function formatRepeatMode(mode) {
  switch (mode) {
    case "track":
      return "Canción";
    case "queue":
      return "Cola";
    default:
      return "Desactivado";
  }
}

export function truncate(text, max = 64) {
  if (!text) return "Desconocido";
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function buildNowPlayingPayload(player, track, options = {}) {
  const { disabled = false, statusNote = null } = options;
  const info = track?.info || {};
  const paused = Boolean(player?.paused);
  const repeatMode = player?.repeatMode || "off";
  const autoplay = Boolean(player?.get("autoplay"));
  const activeFilter = player?.get("activeFilter") || "normal";
  const volume = player?.volume ?? 80;
  const position = player?.position ?? 0;
  const duration = info.duration ?? 0;
  const queueTracks = player?.queue?.tracks || [];
  const nextTrack = queueTracks[0];
  const requesterTag = track?.requester?.id
    ? `<@${track.requester.id}>`
    : track?.requester?.username || "Usuario";

  const embed = new EmbedBuilder()
    .setColor(disabled ? COLORS.stopped : paused ? COLORS.paused : COLORS.playing)
    .setAuthor({
      name: disabled
        ? "Reproducción finalizada"
        : paused
          ? "En pausa"
          : "Reproduciendo ahora",
    })
    .setTitle(truncate(info.title || "Pista sin título", 90))
    .setURL(info.uri || null)
    .setDescription(
      [
        `**Artista:** ${truncate(info.author || "Desconocido", 60)}`,
        `**Progreso:** ${buildProgressBar(position, duration, info.isStream)}`,
        statusNote ? `\n*${statusNote}*` : null,
      ]
        .filter(Boolean)
        .join("\n")
    )
    .addFields(
      { name: "Pedido por", value: requesterTag, inline: true },
      { name: "Volumen", value: `${volume}%`, inline: true },
      { name: "Bucle", value: formatRepeatMode(repeatMode), inline: true },
      { name: "En cola", value: `${queueTracks.length}`, inline: true },
      { name: "Filtro", value: getFilterLabel(activeFilter), inline: true },
      { name: "Autoplay", value: autoplay ? "Activo" : "Off", inline: true }
    )
    .setFooter({
      text: nextTrack
        ? `Siguiente: ${truncate(nextTrack.info?.title, 65)}`
        : "No hay más canciones en cola · Usa /play para añadir",
    })
    .setTimestamp();

  if (info.artworkUrl) {
    embed.setThumbnail(info.artworkUrl);
  }

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("music_prev")
      .setLabel("Anterior")
      .setEmoji("⏮️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("music_toggle")
      .setLabel(paused ? "Reanudar" : "Pausar")
      .setEmoji(paused ? "▶️" : "⏸️")
      .setStyle(paused ? ButtonStyle.Success : ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("music_skip")
      .setLabel("Siguiente")
      .setEmoji("⏭️")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("music_loop")
      .setLabel(
        repeatMode === "track"
          ? "Bucle: 1"
          : repeatMode === "queue"
            ? "Bucle: Cola"
            : "Bucle"
      )
      .setEmoji("🔁")
      .setStyle(repeatMode !== "off" ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("music_stop")
      .setLabel("Stop")
      .setEmoji("⏹️")
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled)
  );

  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("music_voldown")
      .setLabel("Vol -10%")
      .setEmoji("🔉")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || volume <= 0),
    new ButtonBuilder()
      .setCustomId("music_volup")
      .setLabel("Vol +10%")
      .setEmoji("🔊")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || volume >= 100),
    new ButtonBuilder()
      .setCustomId("music_shuffle")
      .setLabel("Mezclar")
      .setEmoji("🔀")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled || queueTracks.length < 2),
    new ButtonBuilder()
      .setCustomId("music_queue")
      .setLabel(`Cola (${queueTracks.length})`)
      .setEmoji("📜")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("music_autoplay")
      .setLabel(autoplay ? "Autoplay: On" : "Autoplay")
      .setEmoji("♾️")
      .setStyle(autoplay ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setDisabled(disabled)
  );

  const filterSelect = new StringSelectMenuBuilder()
    .setCustomId("music_filter")
    .setPlaceholder(`Filtro de audio: ${getFilterLabel(activeFilter)}`)
    .setDisabled(disabled)
    .addOptions(
      AUDIO_FILTERS.map((f) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(f.label)
          .setDescription(f.description)
          .setValue(f.id)
          .setDefault(f.id === activeFilter)
      )
    );

  const row3 = new ActionRowBuilder().addComponents(filterSelect);

  return { embeds: [embed], components: [row1, row2, row3] };
}

export function buildQueuePayload(player, page = 0) {
  const perPage = 8;
  const current = player.queue.current;
  const tracks = player.queue.tracks || [];
  const totalPages = Math.max(1, Math.ceil(tracks.length / perPage));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);

  const start = safePage * perPage;
  const slice = tracks.slice(start, start + perPage);

  const lines = [];
  if (current) {
    lines.push(
      `**Reproduciendo ahora**\n[${truncate(current.info?.title, 60)}](${current.info?.uri || "https://discord.com"}) · \`${current.info?.isStream ? "EN VIVO" : formatDuration(current.info?.duration)}\``
    );
  }

  if (slice.length > 0) {
    lines.push(
      `\n**Siguientes en cola**\n` +
        slice
          .map(
            (t, idx) =>
              `\`${start + idx + 1}.\` [${truncate(t.info?.title, 52)}](${t.info?.uri || "https://discord.com"}) · \`${t.info?.isStream ? "EN VIVO" : formatDuration(t.info?.duration)}\``
          )
          .join("\n")
    );
  } else {
    lines.push("\n*No hay canciones esperando en la cola.*");
  }

  const totalMs =
    (current?.info?.isStream ? 0 : current?.info?.duration || 0) +
    tracks.reduce((acc, t) => acc + (t.info?.isStream ? 0 : t.info?.duration || 0), 0);

  const embed = new EmbedBuilder()
    .setColor(COLORS.primary)
    .setTitle("Cola de reproducción")
    .setDescription(lines.join("\n"))
    .setFooter({
      text: `Página ${safePage + 1}/${totalPages} · ${tracks.length} en espera · Duración aprox. ${formatDuration(totalMs)}`,
    });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`music_qprev:${safePage}`)
      .setLabel("Anterior")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage === 0),
    new ButtonBuilder()
      .setCustomId(`music_qrefresh:${safePage}`)
      .setLabel("Actualizar")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`music_qnext:${safePage}`)
      .setLabel("Siguiente")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage >= totalPages - 1)
  );

  return { embeds: [embed], components: [row] };
}

export function buildInfoEmbed(title, description, color = COLORS.primary) {
  return new EmbedBuilder().setColor(color).setTitle(title).setDescription(description);
}

export function buildErrorEmbed(description) {
  return new EmbedBuilder()
    .setColor(COLORS.error)
    .setTitle("No se pudo completar la acción")
    .setDescription(description);
}
