import botPackageJson from '../../bot/package.json?raw';
import botDockerfile from '../../bot/Dockerfile?raw';
import botRailwayToml from '../../bot/railway.toml?raw';
import botEnvExample from '../../bot/.env.example?raw';
import botConfigJs from '../../bot/src/config.js?raw';
import botFiltersJs from '../../bot/src/filters.js?raw';
import botUiJs from '../../bot/src/ui.js?raw';
import botCommandsJs from '../../bot/src/commands.js?raw';
import botDeployCommandsJs from '../../bot/src/deploy-commands.js?raw';
import botIndexJs from '../../bot/src/index.js?raw';
import lavalinkDockerfile from '../../lavalink/Dockerfile?raw';
import lavalinkAppYml from '../../lavalink/application.yml?raw';
import lavalinkRailwayToml from '../../lavalink/railway.toml?raw';
import rootReadme from '../../README.md?raw';

export interface ProjectFile {
  path: string;
  group: 'bot' | 'lavalink' | 'docs';
  language: string;
  summary: string;
  content: string;
}

export const PROJECT_FILES: ProjectFile[] = [
  {
    path: 'bot/src/index.js',
    group: 'bot',
    language: 'JavaScript',
    summary: 'Punto de entrada: Discord.js, LavalinkManager, búsqueda con respaldo, botones y healthcheck.',
    content: botIndexJs,
  },
  {
    path: 'bot/src/ui.js',
    group: 'bot',
    language: 'JavaScript',
    summary: 'Embed de reproducción, barra de progreso, botones interactivos, cola paginada y menú de filtros.',
    content: botUiJs,
  },
  {
    path: 'bot/src/commands.js',
    group: 'bot',
    language: 'JavaScript',
    summary: 'Definición de los 16 comandos slash en español (/play, /loop, /skip, /filter, etc.).',
    content: botCommandsJs,
  },
  {
    path: 'bot/src/filters.js',
    group: 'bot',
    language: 'JavaScript',
    summary: 'Presets de audio Lavalink v4 (Normal, Bassboost, Nightcore, Vaporwave, Karaoke, 8D).',
    content: botFiltersJs,
  },
  {
    path: 'bot/src/config.js',
    group: 'bot',
    language: 'JavaScript',
    summary: 'Validación y limpieza de variables de entorno (elimina https:// accidental en el host).',
    content: botConfigJs,
  },
  {
    path: 'bot/src/deploy-commands.js',
    group: 'bot',
    language: 'JavaScript',
    summary: 'Registro automático de comandos slash (por servidor o global).',
    content: botDeployCommandsJs,
  },
  {
    path: 'bot/package.json',
    group: 'bot',
    language: 'JSON',
    summary: 'Dependencias puras en JS sin módulos nativos que rompan el build en Railway.',
    content: botPackageJson,
  },
  {
    path: 'bot/Dockerfile',
    group: 'bot',
    language: 'Dockerfile',
    summary: 'Imagen ligera node:20-alpine usando npm install --omit=dev.',
    content: botDockerfile,
  },
  {
    path: 'bot/railway.toml',
    group: 'bot',
    language: 'TOML',
    summary: 'Configuración de Railway con healthcheck /health y reinicio automático.',
    content: botRailwayToml,
  },
  {
    path: 'bot/.env.example',
    group: 'bot',
    language: 'ENV',
    summary: 'Plantilla de variables de entorno para el servicio del bot.',
    content: botEnvExample,
  },
  {
    path: 'lavalink/application.yml',
    group: 'lavalink',
    language: 'YAML',
    summary: 'Lavalink v4.2 con youtube-plugin 1.18.2, rotación InnerTube, sesión reanudable y variables PORT/PASSWORD.',
    content: lavalinkAppYml,
  },
  {
    path: 'lavalink/Dockerfile',
    group: 'lavalink',
    language: 'Dockerfile',
    summary: 'Imagen oficial ghcr.io/lavalink-devs/lavalink:4.2-alpine con soporte DAVE.',
    content: lavalinkDockerfile,
  },
  {
    path: 'lavalink/railway.toml',
    group: 'lavalink',
    language: 'TOML',
    summary: 'Configuración de despliegue Docker para el servicio Lavalink en Railway.',
    content: lavalinkRailwayToml,
  },
  {
    path: 'README.md',
    group: 'docs',
    language: 'Markdown',
    summary: 'Guía paso a paso de despliegue de ambos servicios en Railway.',
    content: rootReadme,
  },
];
