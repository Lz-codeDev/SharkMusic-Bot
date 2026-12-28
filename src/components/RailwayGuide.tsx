import React, { useEffect, useMemo, useState } from 'react';
import { Check, CheckSquare, Copy, ExternalLink, Square } from 'lucide-react';

interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
}

const CHECKLIST: ChecklistItem[] = [
  {
    id: 'gh',
    title: '1. Subir este proyecto a tu cuenta de GitHub',
    detail: 'Usa el botón de GitHub en el chat o descarga el ZIP y súbelo a un repositorio nuevo (privado o público).',
  },
  {
    id: 'lavalink',
    title: '2. Crear el servicio Lavalink en Railway',
    detail: 'Deploy from GitHub repo -> Settings -> Root Directory: /lavalink. Añade PORT=2333 y LAVALINK_PASSWORD.',
  },
  {
    id: 'bot',
    title: '3. Crear el servicio Bot en el mismo proyecto',
    detail: '+ New -> GitHub Repo (mismo repo) -> Settings -> Root Directory: /bot. Configura las variables generadas abajo.',
  },
  {
    id: 'discord',
    title: '4. Invitar el bot a tu servidor de Discord',
    detail: 'Asegúrate de incluir los scopes bot + applications.commands y permisos de Conectar, Hablar y Enviar mensajes.',
  },
  {
    id: 'verify',
    title: '5. Verificar logs de conexión',
    detail: 'Cuando veas "[Lavalink] Conectado al nodo" en los logs del bot, ya puedes ejecutar /play en un canal de voz.',
  },
];

const STORAGE_KEY = 'cadencia_railway_checklist_v1';

export function RailwayGuide() {
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [clientId, setClientId] = useState('');
  const [guildId, setGuildId] = useState('');
  const [lavalinkHost, setLavalinkHost] = useState('lavalink.railway.internal');
  const [lavalinkPort, setLavalinkPort] = useState('2333');
  const [lavalinkPassword, setLavalinkPassword] = useState('clave_segura_cambiame_2026');
  const [copiedKey, setCopiedKey] = useState<'bot' | 'lavalink' | 'invite' | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore storage errors
    }
  }, [checked]);

  const completedCount = CHECKLIST.filter((item) => checked[item.id]).length;

  const lavalinkEnvBlock = useMemo(
    () => `PORT=${lavalinkPort || '2333'}\nLAVALINK_PASSWORD=${lavalinkPassword || 'cambia_esta_clave'}`,
    [lavalinkPort, lavalinkPassword]
  );

  const botEnvBlock = useMemo(
    () =>
      [
        'DISCORD_TOKEN=PEGA_TU_TOKEN_EN_RAILWAY',
        `CLIENT_ID=${clientId.trim() || 'TU_CLIENT_ID'}`,
        `GUILD_ID=${guildId.trim()}`,
        `LAVALINK_HOST=${lavalinkHost.trim() || 'lavalink.railway.internal'}`,
        `LAVALINK_PORT=${lavalinkPort.trim() || '2333'}`,
        `LAVALINK_PASSWORD=${lavalinkPassword || 'cambia_esta_clave'}`,
        'LAVALINK_SECURE=false',
        'DEFAULT_SEARCH_PLATFORM=ytmsearch',
        'DEFAULT_VOLUME=80',
        'IDLE_DISCONNECT_MS=180000',
      ].join('\n'),
    [clientId, guildId, lavalinkHost, lavalinkPort, lavalinkPassword]
  );

  // Permisos recomendados: ViewChannel, SendMessages, EmbedLinks, Connect, Speak, ReadMessageHistory
  const inviteUrl = useMemo(() => {
    const cleanId = clientId.trim().replace(/\D/g, '');
    if (!cleanId) return '';
    return `https://discord.com/oauth2/authorize?client_id=${cleanId}&permissions=3214336&integration_type=0&scope=bot+applications.commands`;
  }, [clientId]);

  const copyText = async (text: string, key: 'bot' | 'lavalink' | 'invite') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Checklist */}
      <section className="lg:col-span-6 space-y-6">
        <div className="border-b border-[#222735] pb-4">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
            Deploy en Railway sin errores
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Dos servicios separados dentro del mismo proyecto para evitar bloqueos y caídas. Progreso:{' '}
            <span className="font-mono tabular-nums text-slate-200">
              {completedCount}/{CHECKLIST.length}
            </span>
          </p>
        </div>

        <ul className="divide-y divide-[#1E2230] rounded-xl bg-[#13161E] border border-[#222735] px-5">
          {CHECKLIST.map((item) => {
            const done = Boolean(checked[item.id]);
            return (
              <li key={item.id} className="py-4">
                <button
                  onClick={() =>
                    setChecked((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className="w-full flex items-start gap-3 text-left cursor-pointer"
                >
                  {done ? (
                    <CheckSquare className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div
                      className={`text-sm font-medium ${
                        done ? 'text-slate-400 line-through' : 'text-white'
                      }`}
                    >
                      {item.title}
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="rounded-xl bg-[#13161E] border border-[#222735] p-5 space-y-3 text-sm text-slate-300">
          <h2 className="text-base font-semibold text-white">
            Por qué esta configuración evita errores
          </h2>
          <p className="text-xs leading-relaxed text-slate-400">
            <strong className="text-slate-200">Sin dependencias nativas:</strong> el bot no compila{' '}
            <code className="font-mono text-slate-300">ffmpeg</code>, <code className="font-mono text-slate-300">opus</code> ni{' '}
            <code className="font-mono text-slate-300">yt-dlp</code> dentro de Node.js, por lo que Railway construye el contenedor en segundos.
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            <strong className="text-slate-200">Sin npm ci fallido:</strong> ambos{' '}
            <code className="font-mono text-slate-300">Dockerfile</code> usan{' '}
            <code className="font-mono text-slate-300">npm install --omit=dev</code> y Lavalink usa la imagen oficial{' '}
            <code className="font-mono text-slate-300">4.2-alpine</code> con soporte nativo para DAVE.
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            <strong className="text-slate-200">Si YouTube bloquea la IP de Railway:</strong> descomenta el bloque{' '}
            <code className="font-mono text-slate-300">oauth</code> (cuenta secundaria) o{' '}
            <code className="font-mono text-slate-300">poToken</code> dentro de{' '}
            <code className="font-mono text-slate-300">lavalink/application.yml</code>. Mientras tanto, el bot cae automáticamente en SoundCloud.
          </p>
        </div>
      </section>

      {/* Variables Builder */}
      <section className="lg:col-span-6 space-y-6">
        <div className="rounded-xl bg-[#13161E] border border-[#222735] p-5 space-y-4">
          <h2 className="text-base font-semibold text-white">
            Generador de variables para Railway
          </h2>
          <p className="text-xs text-slate-400">
            Nunca pegues tu <code className="font-mono text-slate-300">DISCORD_TOKEN</code> aquí; escríbelo directamente en el panel Variables de Railway.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-xs">
              <span className="text-slate-300 font-medium">CLIENT_ID de Discord</span>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="123456789012345678"
                className="mt-1.5 w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-[#282D3C] text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]"
              />
            </label>
            <label className="block text-xs">
              <span className="text-slate-300 font-medium">GUILD_ID (opcional)</span>
              <input
                type="text"
                value={guildId}
                onChange={(e) => setGuildId(e.target.value)}
                placeholder="Para registro instantáneo"
                className="mt-1.5 w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-[#282D3C] text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]"
              />
            </label>
            <label className="block text-xs">
              <span className="text-slate-300 font-medium">LAVALINK_HOST</span>
              <input
                type="text"
                value={lavalinkHost}
                onChange={(e) => setLavalinkHost(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-[#282D3C] text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]"
              />
            </label>
            <label className="block text-xs">
              <span className="text-slate-300 font-medium">LAVALINK_PORT</span>
              <input
                type="text"
                value={lavalinkPort}
                onChange={(e) => setLavalinkPort(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-[#282D3C] text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]"
              />
            </label>
            <label className="block text-xs sm:col-span-2">
              <span className="text-slate-300 font-medium">LAVALINK_PASSWORD (compartida entre ambos servicios)</span>
              <input
                type="text"
                value={lavalinkPassword}
                onChange={(e) => setLavalinkPassword(e.target.value)}
                className="mt-1.5 w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-[#282D3C] text-slate-100 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#5865F2]"
              />
            </label>
          </div>
        </div>

        {/* Lavalink Variables Output */}
        <div className="rounded-xl bg-[#13161E] border border-[#222735] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-[#222735]">
            <span className="text-xs font-semibold text-white">Servicio 1 · /lavalink</span>
            <button
              onClick={() => copyText(lavalinkEnvBlock, 'lavalink')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F2432] hover:bg-[#2A3042] text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'lavalink' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'lavalink' ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 bg-[#0B0D11] overflow-x-auto leading-relaxed">
            {lavalinkEnvBlock}
          </pre>
        </div>

        {/* Bot Variables Output */}
        <div className="rounded-xl bg-[#13161E] border border-[#222735] overflow-hidden">
          <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-[#222735]">
            <span className="text-xs font-semibold text-white">Servicio 2 · /bot</span>
            <button
              onClick={() => copyText(botEnvBlock, 'bot')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F2432] hover:bg-[#2A3042] text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'bot' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'bot' ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 bg-[#0B0D11] overflow-x-auto leading-relaxed">
            {botEnvBlock}
          </pre>
        </div>

        {/* Invite Link Builder */}
        {inviteUrl && (
          <div className="rounded-xl bg-[#13161E] border border-[#222735] p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-white">Enlace de invitación generado</span>
              <button
                onClick={() => copyText(inviteUrl, 'invite')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#5865F2] hover:bg-[#4752C4] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedKey === 'invite' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'invite' ? 'Copiado' : 'Copiar enlace'}
              </button>
            </div>
            <p className="text-xs font-mono text-slate-400 break-all">{inviteUrl}</p>
            <a
              href={inviteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300"
            >
              Abrir en Discord Developer Portal
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
