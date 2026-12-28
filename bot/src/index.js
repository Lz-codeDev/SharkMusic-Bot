import http from "node:http";
import { Client, GatewayIntentBits, MessageFlags } from "discord.js";
import { LavalinkManager } from "lavalink-client";
import { config, validateConfig } from "./config.js";
import { clearGuildCommands, registerSlashCommands } from "./deploy-commands.js";
import { applyAudioFilter } from "./filters.js";
import {
  COLORS,
  buildErrorEmbed,
  buildInfoEmbed,
  buildNowPlayingPayload,
  buildQueuePayload,
  formatDuration,
  formatRepeatMode,
  truncate,
} from "./ui.js";

validateConfig();

// === 1. Servidor HTTP ligero para healthcheck en Railway ===
const healthServer = http.createServer((req, res) => {
  if (req.url === "/" || req.url === "/health") {
    const nodeStatuses = client?.lavalink?.nodeManager?.nodes
      ? Array.from(client.lavalink.nodeManager.nodes.values()).map((n) => ({
          id: n.id,
          connected: n.connected,
        }))
      : [];

    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(
      JSON.stringify({
        ok: true,
        botReady: Boolean(client?.isReady()),
        uptimeSec: Math.floor(process.uptime()),
        lavalinkNodes: nodeStatuses,
      })
    );
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

healthServer.listen(config.port, "0.0.0.0", () => {
  console.log(`[Health] Servidor HTTP activo en puerto ${config.port}`);
});

// === 2. Cliente Discord.js ===
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
});

// Mapas por servidor para controlar el mensaje interactivo y su temporizador
const panelMessages = new Map();
const progressTimers = new Map();

function stopProgressTimer(guildId) {
  const timer = progressTimers.get(guildId);
  if (timer) {
    clearInterval(timer);
    progressTimers.delete(guildId);
  }
}

async function disableCurrentPanel(guildId, note = "Reproducción finalizada") {
  stopProgressTimer(guildId);
  const entry = panelMessages.get(guildId);
  if (!entry) return;
  panelMessages.delete(guildId);

  try {
    const channel = await client.channels.fetch(entry.channelId).catch(() => null);
    if (!channel?.isTextBased()) return;
    const message = await channel.messages.fetch(entry.messageId).catch(() => null);
    if (!message) return;

    const payload = buildNowPlayingPayload(entry.lastPlayerSnapshot, entry.track, {
      disabled: true,
      statusNote: note,
    });
    await message.edit(payload).catch(() => null);
  } catch {
    // El mensaje pudo haber sido eliminado manualmente
  }
}

function createPlayerSnapshot(player) {
  return {
    paused: player.paused,
    repeatMode: player.repeatMode,
    volume: player.volume,
    position: player.position,
    queue: { tracks: [...player.queue.tracks] },
    get: (key) => player.get(key),
  };
}

function startProgressTimer(player, track) {
  const guildId = player.guildId;
  stopProgressTimer(guildId);

  const timer = setInterval(async () => {
    const activePlayer = client.lavalink.getPlayer(guildId);
    const entry = panelMessages.get(guildId);
    if (!activePlayer || !entry || activePlayer.paused || !activePlayer.queue.current) {
      return;
    }

    entry.lastPlayerSnapshot = createPlayerSnapshot(activePlayer);

    try {
      const channel = client.channels.cache.get(entry.channelId);
      if (!channel?.isTextBased()) return;
      const message = await channel.messages.fetch(entry.messageId).catch(() => null);
      if (!message) {
        stopProgressTimer(guildId);
        return;
      }

      const payload = buildNowPlayingPayload(activePlayer, track);
      await message.edit(payload).catch((err) => {
        if (err?.code === 10008) stopProgressTimer(guildId);
      });
    } catch {
      stopProgressTimer(guildId);
    }
  }, 15_000);

  progressTimers.set(guildId, timer);
}

async function sendNowPlayingPanel(player, track, channelId = player.textChannelId) {
  if (!track) return;
  await disableCurrentPanel(player.guildId, "Reemplazado por nueva canción");

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) return;

  const payload = buildNowPlayingPayload(player, track);
  const sent = await channel.send(payload).catch(() => null);
  if (!sent) return;

  panelMessages.set(player.guildId, {
    channelId: sent.channelId,
    messageId: sent.id,
    track,
    lastPlayerSnapshot: createPlayerSnapshot(player),
  });

  startProgressTimer(player, track);
}

async function refreshActivePanel(player, note = null) {
  const entry = panelMessages.get(player.guildId);
  const current = player.queue.current;
  if (!entry || !current) return;

  entry.track = current;
  entry.lastPlayerSnapshot = createPlayerSnapshot(player);

  try {
    const channel = client.channels.cache.get(entry.channelId);
    if (!channel?.isTextBased()) return;
    const message = await channel.messages.fetch(entry.messageId).catch(() => null);
    if (!message) return;

    await message.edit(buildNowPlayingPayload(player, current, { statusNote: note })).catch(() => null);
  } catch {
    // Ignorar errores transitorios al refrescar UI
  }
}

// === 3. LavalinkManager (Lavalink v4.2 + DAVE + YouTube Plugin) ===
client.lavalink = new LavalinkManager({
  nodes: [
    {
      id: config.lavalink.id,
      host: config.lavalink.host,
      port: config.lavalink.port,
      authorization: config.lavalink.authorization,
      secure: config.lavalink.secure,
      retryAmount: 10,
      retryDelay: 5_000,
    },
  ],
  sendToShard: (guildId, payload) => {
    const guild = client.guilds.cache.get(guildId);
    if (guild) guild.shard.send(payload);
  },
  autoSkip: true,
  client: {
    id: config.clientId,
    username: "Cadencia",
  },
  playerOptions: {
    defaultSearchPlatform: config.defaultSearchPlatform,
    volumeDecrementer: 1,
    onDisconnect: {
      autoReconnect: true,
      destroyPlayer: false,
    },
    onEmptyQueue: {
      destroyAfterMs: config.idleDisconnectMs,
      autoPlayFunction: async (player, lastPlayedTrack) => {
        if (!player.get("autoplay") || !lastPlayedTrack?.info?.title) return;
        const query = `${lastPlayedTrack.info.author || ""} ${lastPlayedTrack.info.title}`.trim();
        const fallbackPlatforms = ["ytmsearch", "scsearch"];

        for (const source of fallbackPlatforms) {
          try {
            const res = await player.search(
              { query, source },
              lastPlayedTrack.requester || client.user
            );
            const candidate = res.tracks.find(
              (t) =>
                t.info.identifier !== lastPlayedTrack.info.identifier &&
                t.info.title.toLowerCase() !== lastPlayedTrack.info.title.toLowerCase()
            );
            if (candidate) {
              await player.queue.add(candidate);
              return;
            }
          } catch {
            // Probar siguiente plataforma
          }
        }
      },
    },
  },
});

// Reenviar paquetes de voz de Discord a Lavalink (necesario para conexión y DAVE)
client.on("raw", (packet) => {
  client.lavalink.sendRawData(packet);
});

// Eventos del nodo Lavalink
client.lavalink.nodeManager.on("connect", (node) => {
  console.log(`[Lavalink] Conectado al nodo "${node.id}" (${node.options.host}:${node.options.port})`);
});

client.lavalink.nodeManager.on("reconnecting", (node) => {
  console.warn(`[Lavalink] Reconectando al nodo "${node.id}"...`);
});

client.lavalink.nodeManager.on("disconnect", (node, reason) => {
  console.warn(`[Lavalink] Desconectado del nodo "${node.id}":`, reason?.reason || reason);
});

client.lavalink.nodeManager.on("error", (node, error) => {
  console.error(`[Lavalink] Error en el nodo "${node.id}":`, error?.message || error);
});

// Eventos del reproductor
client.lavalink.on("trackStart", async (player, track) => {
  await sendNowPlayingPanel(player, track);
});

client.lavalink.on("trackError", async (player, track, payload) => {
  console.error(`[Audio] Error reproduciendo "${track?.info?.title}":`, payload?.exception || payload);
  const channel = client.channels.cache.get(player.textChannelId);
  if (channel?.isTextBased()) {
    await channel
      .send({
        embeds: [
          buildErrorEmbed(
            `No pude reproducir **${truncate(track?.info?.title, 60)}** (posible bloqueo temporal de la fuente). Saltando a la siguiente canción…`
          ),
        ],
      })
      .catch(() => null);
  }
});

client.lavalink.on("trackStuck", async (player, track) => {
  console.warn(`[Audio] Pista atascada: "${track?.info?.title}"`);
  if (player.queue.tracks.length > 0) {
    await player.skip().catch(() => null);
  }
});

client.lavalink.on("queueEnd", async (player) => {
  await disableCurrentPanel(player.guildId, "La cola ha finalizado. Usa /play para añadir más canciones.");
});

client.lavalink.on("playerDestroy", async (player) => {
  await disableCurrentPanel(player.guildId, "Bot desconectado del canal de voz.");
});

// === 4. Búsqueda con fallback automático anti-bloqueo ===
async function smartSearch(player, rawQuery, requester) {
  const isUrl = /^https?:\/\//i.test(rawQuery.trim());

  if (isUrl) {
    const result = await player.search({ query: rawQuery.trim() }, requester);
    if (result?.tracks?.length) return { result, sourceUsed: "url" };
    return { result: { tracks: [], loadType: "empty" }, sourceUsed: "url" };
  }

  const platforms = [
    config.defaultSearchPlatform,
    "ytsearch",
    "scsearch",
  ].filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx);

  for (const source of platforms) {
    try {
      const result = await player.search({ query: rawQuery.trim(), source }, requester);
      if (result?.tracks?.length && result.loadType !== "error" && result.loadType !== "empty") {
        return { result, sourceUsed: source };
      }
    } catch (err) {
      console.warn(`[Búsqueda] Falló ${source} para "${rawQuery}":`, err?.message || err);
    }
  }

  return { result: { tracks: [], loadType: "empty" }, sourceUsed: null };
}

function getMemberVoiceChannel(interaction) {
  const member = interaction.member;
  if (!member || !("voice" in member)) return null;
  return member.voice?.channel || null;
}

function ensureSameVoiceChannel(interaction, player) {
  const voiceChannel = getMemberVoiceChannel(interaction);
  if (!voiceChannel) {
    return "Debes unirte primero a un canal de voz.";
  }
  if (player && player.voiceChannelId && voiceChannel.id !== player.voiceChannelId) {
    return `Debes estar en <#${player.voiceChannelId}> para controlar la música.`;
  }
  return null;
}

// === 5. Manejo de Comandos Slash ===
async function handleSlashCommand(interaction) {
  const { commandName, guildId } = interaction;
  if (!guildId) {
    return interaction.reply({
      embeds: [buildErrorEmbed("Este bot solo funciona dentro de servidores.")],
      flags: MessageFlags.Ephemeral,
    });
  }

  const existingPlayer = client.lavalink.getPlayer(guildId);

  if (commandName === "play") {
    const voiceChannel = getMemberVoiceChannel(interaction);
    if (!voiceChannel) {
      return interaction.reply({
        embeds: [buildErrorEmbed("Únete a un canal de voz antes de usar `/play`.")],
        flags: MessageFlags.Ephemeral,
      });
    }

    if (existingPlayer?.voiceChannelId && existingPlayer.voiceChannelId !== voiceChannel.id) {
      return interaction.reply({
        embeds: [buildErrorEmbed(`Ya estoy reproduciendo música en <#${existingPlayer.voiceChannelId}>.`)],
        flags: MessageFlags.Ephemeral,
      });
    }

    const connectedNode = client.lavalink.nodeManager.leastUsedNodes("memory")[0];
    if (!connectedNode) {
      return interaction.reply({
        embeds: [
          buildErrorEmbed(
            "El servidor de audio Lavalink aún se está conectando. Intenta de nuevo en unos segundos."
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
    }

    // "cancion" es el nombre que usaba la versión anterior de /play y que
    // Discord puede seguir enviando desde comandos antiguos.
    const query =
      interaction.options.getString("busqueda") ?? interaction.options.getString("cancion");
    if (!query) {
      return interaction.reply({
        embeds: [buildErrorEmbed("Escribe el nombre o enlace de la canción en `/play`.")],
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply();

    try {
      const player =
        existingPlayer ||
        client.lavalink.createPlayer({
          guildId,
          voiceChannelId: voiceChannel.id,
          textChannelId: interaction.channelId,
          selfDeaf: true,
          selfMute: false,
          volume: config.defaultVolume,
        });

      player.textChannelId = interaction.channelId;

      if (!player.connected) {
        await player.connect();
      }

      const { result, sourceUsed } = await smartSearch(player, query, interaction.user);

      if (!result?.tracks?.length) {
        return interaction.editReply({
          embeds: [
            buildErrorEmbed(
              `No encontré resultados para **${truncate(query, 60)}**. Prueba con otro nombre o un enlace de SoundCloud/YouTube.`
            ),
          ],
        });
      }

      if (result.loadType === "playlist") {
        await player.queue.add(result.tracks);
        if (!player.playing && !player.paused) {
          await player.play();
        }
        return interaction.editReply({
          embeds: [
            buildInfoEmbed(
              "Playlist añadida a la cola",
              `**${truncate(result.playlist?.name || "Playlist", 70)}**\nSe añadieron **${result.tracks.length}** canciones.`,
              COLORS.playing
            ),
          ],
        });
      }

      const track = result.tracks[0];
      await player.queue.add(track);

      const wasIdle = !player.playing && !player.paused;
      if (wasIdle) {
        await player.play();
      } else {
        await refreshActivePanel(player);
      }

      const sourceNote =
        sourceUsed === "scsearch" ? " *(encontrado vía SoundCloud como respaldo)*" : "";

      return interaction.editReply({
        embeds: [
          buildInfoEmbed(
            wasIdle ? "Iniciando reproducción" : "Añadida a la cola",
            `**[${truncate(track.info.title, 75)}](${track.info.uri})**\n${truncate(track.info.author, 45)} · \`${track.info.isStream ? "EN VIVO" : formatDuration(track.info.duration)}\`${sourceNote}`,
            COLORS.playing
          ),
        ],
      });
    } catch (err) {
      console.error("[/play] Error:", err);
      return interaction.editReply({
        embeds: [
          buildErrorEmbed(
            "Ocurrió un error al cargar la canción. Verifica que Lavalink esté conectado y vuelve a intentar."
          ),
        ],
      });
    }
  }

  // El resto de comandos requieren reproductor activo
  if (!existingPlayer || !existingPlayer.queue.current) {
    return interaction.reply({
      embeds: [buildErrorEmbed("No hay ninguna canción reproduciéndose ahora mismo.")],
      flags: MessageFlags.Ephemeral,
    });
  }

  const voiceError = ensureSameVoiceChannel(interaction, existingPlayer);
  if (voiceError) {
    return interaction.reply({
      embeds: [buildErrorEmbed(voiceError)],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "nowplaying") {
    await sendNowPlayingPanel(existingPlayer, existingPlayer.queue.current, interaction.channelId);
    return interaction.reply({
      content: "Panel de control actualizado.",
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "queue") {
    return interaction.reply({
      ...buildQueuePayload(existingPlayer, 0),
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "pause") {
    if (existingPlayer.paused) {
      return interaction.reply({
        content: "La música ya está en pausa.",
        flags: MessageFlags.Ephemeral,
      });
    }
    await existingPlayer.pause();
    await refreshActivePanel(existingPlayer, "Pausado por " + interaction.user.username);
    return interaction.reply({ content: "Reproducción en pausa.", flags: MessageFlags.Ephemeral });
  }

  if (commandName === "resume") {
    if (!existingPlayer.paused) {
      return interaction.reply({
        content: "La música ya se está reproduciendo.",
        flags: MessageFlags.Ephemeral,
      });
    }
    await existingPlayer.resume();
    await refreshActivePanel(existingPlayer, "Reanudado por " + interaction.user.username);
    return interaction.reply({ content: "Reproducción reanudada.", flags: MessageFlags.Ephemeral });
  }

  if (commandName === "skip") {
    if (existingPlayer.queue.tracks.length === 0 && !existingPlayer.get("autoplay")) {
      await existingPlayer.stopPlaying();
      return interaction.reply({
        content: "No había más canciones en cola. Reproducción detenida.",
        flags: MessageFlags.Ephemeral,
      });
    }
    await existingPlayer.skip();
    return interaction.reply({
      content: "Saltando a la siguiente canción…",
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "previous") {
    const prev = await existingPlayer.queue.shiftPrevious();
    if (!prev) {
      return interaction.reply({
        embeds: [buildErrorEmbed("No hay canción anterior en el historial.")],
        flags: MessageFlags.Ephemeral,
      });
    }
    await existingPlayer.queue.add(existingPlayer.queue.current, 0);
    await existingPlayer.play({ clientTrack: prev });
    return interaction.reply({
      content: `Volviendo a **${truncate(prev.info.title, 60)}**`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "stop") {
    await disableCurrentPanel(guildId, `Detenido por ${interaction.user.username}.`);
    await existingPlayer.destroy();
    return interaction.reply({
      content: "Música detenida, cola vaciada y bot desconectado.",
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "loop") {
    const mode = interaction.options.getString("modo", true);
    await existingPlayer.setRepeatMode(mode);
    await refreshActivePanel(existingPlayer, `Bucle: ${formatRepeatMode(mode)}`);
    return interaction.reply({
      content: `Modo bucle actualizado a **${formatRepeatMode(mode)}**.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "volume") {
    const level = interaction.options.getInteger("nivel", true);
    await existingPlayer.setVolume(level);
    await refreshActivePanel(existingPlayer, `Volumen ajustado a ${level}%`);
    return interaction.reply({
      content: `Volumen ajustado a **${level}%**.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "shuffle") {
    if (existingPlayer.queue.tracks.length < 2) {
      return interaction.reply({
        embeds: [buildErrorEmbed("Necesitas al menos 2 canciones en cola para mezclar.")],
        flags: MessageFlags.Ephemeral,
      });
    }
    await existingPlayer.queue.shuffle();
    await refreshActivePanel(existingPlayer, "Cola mezclada aleatoriamente");
    return interaction.reply({
      content: "Cola mezclada correctamente.",
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "autoplay") {
    const next = !existingPlayer.get("autoplay");
    existingPlayer.set("autoplay", next);
    await refreshActivePanel(existingPlayer, next ? "Autoplay activado" : "Autoplay desactivado");
    return interaction.reply({
      content: next ? "Autoplay **activado**." : "Autoplay **desactivado**.",
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "filter") {
    const filterId = interaction.options.getString("tipo", true);
    const preset = await applyAudioFilter(existingPlayer, filterId);
    await refreshActivePanel(existingPlayer, `Filtro aplicado: ${preset.label}`);
    return interaction.reply({
      content: `Filtro cambiado a **${preset.label}**.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "seek") {
    const seconds = interaction.options.getInteger("segundos", true);
    const current = existingPlayer.queue.current;
    if (current.info.isStream) {
      return interaction.reply({
        embeds: [buildErrorEmbed("No se puede adelantar en transmisiones en vivo.")],
        flags: MessageFlags.Ephemeral,
      });
    }
    const targetMs = Math.min(seconds * 1000, Math.max(0, current.info.duration - 1000));
    await existingPlayer.seek(targetMs);
    await refreshActivePanel(existingPlayer);
    return interaction.reply({
      content: `Posición movida a **${formatDuration(targetMs)}**.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "remove") {
    const pos = interaction.options.getInteger("posicion", true);
    const idx = pos - 1;
    if (idx >= existingPlayer.queue.tracks.length) {
      return interaction.reply({
        embeds: [buildErrorEmbed(`La posición #${pos} no existe en la cola.`)],
        flags: MessageFlags.Ephemeral,
      });
    }
    const [removed] = existingPlayer.queue.tracks.splice(idx, 1);
    await refreshActivePanel(existingPlayer);
    return interaction.reply({
      content: `Eliminada de la cola: **${truncate(removed?.info?.title, 60)}**`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (commandName === "clear") {
    const count = existingPlayer.queue.tracks.length;
    existingPlayer.queue.tracks.splice(0, count);
    await refreshActivePanel(existingPlayer, "Cola limpiada");
    return interaction.reply({
      content: `Se eliminaron **${count}** canciones en espera.`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

// === 6. Manejo de Botones y Menú de Filtros ===
async function handleComponentInteraction(interaction) {
  const guildId = interaction.guildId;
  const player = client.lavalink.getPlayer(guildId);
  const customId = interaction.customId;

  if (!player || !player.queue.current) {
    return interaction.reply({
      embeds: [buildErrorEmbed("Esta sesión de música ya terminó. Usa `/play` para iniciar una nueva.")],
      flags: MessageFlags.Ephemeral,
    });
  }

  // Paginación de la cola (cualquier miembro puede consultar la cola)
  if (
    customId.startsWith("music_qprev:") ||
    customId.startsWith("music_qnext:") ||
    customId.startsWith("music_qrefresh:")
  ) {
    const [action, pageStr] = customId.split(":");
    let page = Number(pageStr) || 0;
    if (action === "music_qprev") page -= 1;
    if (action === "music_qnext") page += 1;
    return interaction.update(buildQueuePayload(player, page));
  }

  if (customId === "music_queue") {
    return interaction.reply({
      ...buildQueuePayload(player, 0),
      flags: MessageFlags.Ephemeral,
    });
  }

  // El resto de controles requieren estar en el mismo canal de voz
  const voiceError = ensureSameVoiceChannel(interaction, player);
  if (voiceError) {
    return interaction.reply({
      embeds: [buildErrorEmbed(voiceError)],
      flags: MessageFlags.Ephemeral,
    });
  }

  if (interaction.isStringSelectMenu() && customId === "music_filter") {
    const filterId = interaction.values[0];
    const preset = await applyAudioFilter(player, filterId);
    return interaction.update(
      buildNowPlayingPayload(player, player.queue.current, {
        statusNote: `Filtro aplicado: ${preset.label} (${interaction.user.username})`,
      })
    );
  }

  switch (customId) {
    case "music_toggle": {
      if (player.paused) {
        await player.resume();
      } else {
        await player.pause();
      }
      return interaction.update(
        buildNowPlayingPayload(player, player.queue.current, {
          statusNote: player.paused
            ? `Pausado por ${interaction.user.username}`
            : `Reanudado por ${interaction.user.username}`,
        })
      );
    }

    case "music_skip": {
      if (player.queue.tracks.length === 0 && !player.get("autoplay")) {
        await interaction.update(
          buildNowPlayingPayload(player, player.queue.current, {
            disabled: true,
            statusNote: `Cola terminada (${interaction.user.username})`,
          })
        );
        stopProgressTimer(guildId);
        panelMessages.delete(guildId);
        await player.stopPlaying();
        return;
      }
      await interaction.deferUpdate();
      await player.skip();
      return;
    }

    case "music_prev": {
      const prev = await player.queue.shiftPrevious();
      if (!prev) {
        return interaction.reply({
          embeds: [buildErrorEmbed("Aún no hay canción anterior en el historial.")],
          flags: MessageFlags.Ephemeral,
        });
      }
      await interaction.deferUpdate();
      await player.queue.add(player.queue.current, 0);
      await player.play({ clientTrack: prev });
      return;
    }

    case "music_loop": {
      const order = ["off", "track", "queue"];
      const nextMode = order[(order.indexOf(player.repeatMode) + 1) % order.length];
      await player.setRepeatMode(nextMode);
      return interaction.update(
        buildNowPlayingPayload(player, player.queue.current, {
          statusNote: `Bucle: ${formatRepeatMode(nextMode)}`,
        })
      );
    }

    case "music_stop": {
      await interaction.update(
        buildNowPlayingPayload(player, player.queue.current, {
          disabled: true,
          statusNote: `Detenido por ${interaction.user.username}`,
        })
      );
      stopProgressTimer(guildId);
      panelMessages.delete(guildId);
      await player.destroy();
      return;
    }

    case "music_voldown": {
      const vol = Math.max(0, player.volume - 10);
      await player.setVolume(vol);
      return interaction.update(
        buildNowPlayingPayload(player, player.queue.current, {
          statusNote: `Volumen: ${vol}%`,
        })
      );
    }

    case "music_volup": {
      const vol = Math.min(100, player.volume + 10);
      await player.setVolume(vol);
      return interaction.update(
        buildNowPlayingPayload(player, player.queue.current, {
          statusNote: `Volumen: ${vol}%`,
        })
      );
    }

    case "music_shuffle": {
      if (player.queue.tracks.length < 2) {
        return interaction.reply({
          embeds: [buildErrorEmbed("Necesitas al menos 2 canciones en cola para mezclar.")],
          flags: MessageFlags.Ephemeral,
        });
      }
      await player.queue.shuffle();
      return interaction.update(
        buildNowPlayingPayload(player, player.queue.current, {
          statusNote: `Cola mezclada por ${interaction.user.username}`,
        })
      );
    }

    case "music_autoplay": {
      const next = !player.get("autoplay");
      player.set("autoplay", next);
      return interaction.update(
        buildNowPlayingPayload(player, player.queue.current, {
          statusNote: next ? "Autoplay activado" : "Autoplay desactivado",
        })
      );
    }

    default:
      return;
  }
}

client.on("interactionCreate", async (interaction) => {
  try {
    if (interaction.isChatInputCommand()) {
      await handleSlashCommand(interaction);
    } else if (interaction.isButton() || interaction.isStringSelectMenu()) {
      await handleComponentInteraction(interaction);
    }
  } catch (err) {
    console.error("[Interacción] Error inesperado:", err);
    const payload = {
      embeds: [buildErrorEmbed("Ocurrió un error inesperado al procesar tu acción.")],
      flags: MessageFlags.Ephemeral,
    };
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(payload).catch(() => null);
    } else {
      await interaction.reply(payload).catch(() => null);
    }
  }
});

// === 7. Inicio del bot ===
client.once("clientReady", async () => {
  console.log(`[Bot] Sesión iniciada como ${client.user.tag}`);
  await client.lavalink.init({ ...client.user });
  await registerSlashCommands().catch((err) => {
    console.error("[Comandos] No se pudieron sincronizar comandos al iniciar:", err?.message || err);
  });
  await clearGuildCommands([...client.guilds.cache.keys()]);
});

// Protección contra cierres inesperados
process.on("unhandledRejection", (err) => {
  console.error("[Proceso] Promesa rechazada no controlada:", err);
});

process.on("uncaughtException", (err) => {
  console.error("[Proceso] Excepción no capturada:", err);
});

async function shutdown() {
  console.log("[Bot] Cerrando conexiones de forma segura…");
  for (const guildId of progressTimers.keys()) {
    stopProgressTimer(guildId);
  }
  healthServer.close();
  await client.destroy().catch(() => null);
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

client.login(config.discordToken).catch((err) => {
  console.error("[Bot] Error al iniciar sesión en Discord:", err);
  process.exit(1);
});
