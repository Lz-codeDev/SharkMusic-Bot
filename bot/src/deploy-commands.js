import { REST, Routes } from "discord.js";
import { pathToFileURL } from "node:url";
import { config, validateConfig } from "./config.js";
import { slashCommands } from "./commands.js";

export async function registerSlashCommands() {
  validateConfig();
  const rest = new REST({ version: "10" }).setToken(config.discordToken);

  if (config.guildId) {
    await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), {
      body: slashCommands,
    });
    console.log(
      `[Comandos] ${slashCommands.length} comandos slash registrados en el servidor ${config.guildId}.`
    );
  } else {
    await rest.put(Routes.applicationCommands(config.clientId), {
      body: slashCommands,
    });
    console.log(
      `[Comandos] ${slashCommands.length} comandos slash globales registrados (pueden tardar unos minutos en aparecer).`
    );
  }
}

// Con comandos globales, los registrados antes en un servidor concreto no se
// sobrescriben y aparecen duplicados: hay que vaciarlos.
export async function clearGuildCommands(guildIds) {
  if (config.guildId) return;
  const rest = new REST({ version: "10" }).setToken(config.discordToken);

  for (const guildId of guildIds) {
    try {
      await rest.put(Routes.applicationGuildCommands(config.clientId, guildId), { body: [] });
    } catch (err) {
      console.warn(`[Comandos] No se pudieron limpiar en ${guildId}:`, err?.message || err);
    }
  }
  console.log(`[Comandos] Comandos antiguos limpiados en ${guildIds.length} servidor(es).`);
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  registerSlashCommands().catch((err) => {
    console.error("[Comandos] Error al registrar comandos:", err);
    process.exit(1);
  });
}
