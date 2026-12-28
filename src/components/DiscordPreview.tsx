import React, { useEffect, useMemo, useState } from 'react';
import {
  Infinity as InfinityIcon,
  ListMusic,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  RotateCcw,
  Shuffle,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Volume1,
  Volume2,
} from 'lucide-react';
import {
  AUDIO_FILTERS,
  AUTOPLAY_POOL,
  DemoTrack,
  INITIAL_QUEUE,
  formatSec,
} from '../data/demoTracks';

type RepeatMode = 'off' | 'track' | 'queue';

interface ActionEntry {
  id: number;
  time: string;
  text: string;
}

const REPEAT_LABEL: Record<RepeatMode, string> = {
  off: 'Desactivado',
  track: 'Canción',
  queue: 'Cola',
};

function nowTime() {
  return new Date().toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function DiscordPreview() {
  const [currentTrack, setCurrentTrack] = useState<DemoTrack | null>(INITIAL_QUEUE[0]);
  const [queue, setQueue] = useState<DemoTrack[]>(INITIAL_QUEUE.slice(1));
  const [history, setHistory] = useState<DemoTrack[]>([]);
  const [isPaused, setIsPaused] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const [positionSec, setPositionSec] = useState(74);
  const [volume, setVolume] = useState(80);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [autoplay, setAutoplay] = useState(false);
  const [activeFilter, setActiveFilter] = useState('normal');
  const [showQueuePanel, setShowQueuePanel] = useState(true);
  const [newQuery, setNewQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [logs, setLogs] = useState<ActionEntry[]>([
    { id: 1, time: nowTime(), text: '/play Luces sobre Asfalto · iniciado vía YouTube Music' },
  ]);

  const pushLog = (text: string) => {
    setLogs((prev) => [{ id: Date.now() + Math.random(), time: nowTime(), text }, ...prev].slice(0, 6));
  };

  useEffect(() => {
    if (!currentTrack || isPaused || isStopped) return;
    const timer = window.setInterval(() => {
      setPositionSec((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          return currentTrack.durationSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [currentTrack, isPaused, isStopped]);

  useEffect(() => {
    if (!currentTrack || isPaused || isStopped) return;
    if (positionSec >= currentTrack.durationSec) {
      handleSkip(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [positionSec]);

  const activeFilterLabel = useMemo(
    () => AUDIO_FILTERS.find((f) => f.id === activeFilter)?.label ?? 'Normal (Sin filtros)',
    [activeFilter]
  );

  const progressRatio = currentTrack
    ? Math.min(100, Math.max(0, (positionSec / currentTrack.durationSec) * 100))
    : 0;

  const progressBarAscii = useMemo(() => {
    const size = 16;
    const idx = Math.round((progressRatio / 100) * (size - 1));
    return Array.from({ length: size }, (_, i) => (i === idx ? '●' : '━')).join('');
  }, [progressRatio]);

  const handleTogglePause = () => {
    if (!currentTrack || isStopped) return;
    const next = !isPaused;
    setIsPaused(next);
    setStatusNote(next ? 'Pausado por @mateo' : 'Reanudado por @mateo');
    pushLog(next ? 'Botón Pausar presionado' : 'Botón Reanudar presionado');
  };

  const handleSkip = (fromAutoAdvance = false) => {
    if (!currentTrack) return;

    if (fromAutoAdvance && repeatMode === 'track') {
      setPositionSec(0);
      setStatusNote('Repitiendo la canción actual');
      pushLog(`Bucle de canción: ${currentTrack.title}`);
      return;
    }

    if (queue.length > 0) {
      const [next, ...rest] = queue;
      setHistory((prev) => [currentTrack, ...prev]);
      const updatedQueue = repeatMode === 'queue' ? [...rest, currentTrack] : rest;
      setQueue(updatedQueue);
      setCurrentTrack(next);
      setPositionSec(0);
      setIsPaused(false);
      setIsStopped(false);
      setStatusNote(fromAutoAdvance ? 'Siguiente pista iniciada' : 'Saltada por @mateo');
      pushLog(`Siguiente: ${next.title}`);
      return;
    }

    if (repeatMode === 'queue') {
      setPositionSec(0);
      setStatusNote('Bucle de cola reiniciado');
      pushLog(`Repitiendo cola: ${currentTrack.title}`);
      return;
    }

    if (autoplay) {
      const candidate =
        AUTOPLAY_POOL.find((t) => t.id !== currentTrack.id) ?? AUTOPLAY_POOL[0];
      setHistory((prev) => [currentTrack, ...prev]);
      setCurrentTrack({ ...candidate, id: `${candidate.id}-${Date.now()}` });
      setPositionSec(0);
      setIsPaused(false);
      setIsStopped(false);
      setStatusNote('Autoplay cargó una canción recomendada');
      pushLog(`Autoplay: ${candidate.title} (${candidate.source})`);
      return;
    }

    setIsStopped(true);
    setIsPaused(false);
    setStatusNote('Cola finalizada. Usa /play para añadir más canciones.');
    pushLog('Cola finalizada · botones desactivados');
  };

  const handlePrevious = () => {
    if (history.length === 0) {
      setPositionSec(0);
      setStatusNote('Sin canción anterior: reiniciada al inicio');
      pushLog('Anterior: reinició la pista actual');
      return;
    }
    const [prevTrack, ...restHistory] = history;
    if (currentTrack) {
      setQueue((q) => [currentTrack, ...q]);
    }
    setHistory(restHistory);
    setCurrentTrack(prevTrack);
    setPositionSec(0);
    setIsPaused(false);
    setIsStopped(false);
    setStatusNote('Volviendo a la pista anterior');
    pushLog(`Anterior: ${prevTrack.title}`);
  };

  const handleLoop = () => {
    const order: RepeatMode[] = ['off', 'track', 'queue'];
    const next = order[(order.indexOf(repeatMode) + 1) % order.length];
    setRepeatMode(next);
    setStatusNote(`Bucle: ${REPEAT_LABEL[next]}`);
    pushLog(`Bucle cambiado a ${REPEAT_LABEL[next]}`);
  };

  const handleStop = () => {
    setIsStopped(true);
    setIsPaused(false);
    setQueue([]);
    setStatusNote('Detenido por @mateo. Cola vaciada.');
    pushLog('Stop presionado · player destruido');
  };

  const handleResetDemo = () => {
    setCurrentTrack(INITIAL_QUEUE[0]);
    setQueue(INITIAL_QUEUE.slice(1));
    setHistory([]);
    setIsPaused(false);
    setIsStopped(false);
    setPositionSec(74);
    setVolume(80);
    setRepeatMode('off');
    setAutoplay(false);
    setActiveFilter('normal');
    setStatusNote(null);
    pushLog('Sesión de prueba reiniciada');
  };

  const handleVolumeDelta = (delta: number) => {
    const next = Math.min(100, Math.max(0, volume + delta));
    setVolume(next);
    setStatusNote(`Volumen: ${next}%`);
    pushLog(`Volumen ajustado a ${next}%`);
  };

  const handleShuffle = () => {
    if (queue.length < 2) return;
    const copy = [...queue];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setQueue(copy);
    setStatusNote('Cola mezclada aleatoriamente');
    pushLog('Cola mezclada');
  };

  const handleAutoplayToggle = () => {
    const next = !autoplay;
    setAutoplay(next);
    setStatusNote(next ? 'Autoplay activado' : 'Autoplay desactivado');
    pushLog(`Autoplay ${next ? 'activado' : 'desactivado'}`);
  };

  const handleFilterChange = (filterId: string) => {
    setActiveFilter(filterId);
    const label = AUDIO_FILTERS.find((f) => f.id === filterId)?.label ?? filterId;
    setStatusNote(`Filtro aplicado: ${label}`);
    pushLog(`Filtro de audio: ${label}`);
  };

  const handlePlayFromQueue = (track: DemoTrack) => {
    if (currentTrack && !isStopped) {
      setHistory((prev) => [currentTrack, ...prev]);
    }
    setQueue((prev) => prev.filter((item) => item.id !== track.id));
    setCurrentTrack(track);
    setPositionSec(0);
    setIsPaused(false);
    setIsStopped(false);
    setStatusNote(`Reproduciendo desde cola`);
    pushLog(`Salto directo a ${track.title}`);
  };

  const handleRemoveFromQueue = (id: string) => {
    const target = queue.find((item) => item.id === id);
    setQueue((prev) => prev.filter((item) => item.id !== id));
    if (target) pushLog(`Eliminada de cola: ${target.title}`);
  };

  const handleAddTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newQuery.trim();
    if (!cleaned) return;
    const artworks = [
      INITIAL_QUEUE[0].artworkUrl,
      INITIAL_QUEUE[1].artworkUrl,
      INITIAL_QUEUE[2].artworkUrl,
    ];
    const added: DemoTrack = {
      id: `custom-${Date.now()}`,
      title: cleaned,
      author: 'Búsqueda simulada',
      durationSec: 210,
      source: cleaned.toLowerCase().includes('soundcloud') ? 'SoundCloud' : 'YouTube Music',
      requester: '@mateo',
      artworkUrl: artworks[queue.length % artworks.length],
      url: 'https://music.youtube.com',
    };

    if (isStopped || !currentTrack) {
      setCurrentTrack(added);
      setIsStopped(false);
      setIsPaused(false);
      setPositionSec(0);
      setStatusNote('Iniciando nueva reproducción');
    } else {
      setQueue((prev) => [...prev, added]);
      setStatusNote(`Añadida a la cola: ${cleaned}`);
    }
    pushLog(`/play ${cleaned} · añadida`);
    setNewQuery('');
  };

  const embedAccentClass = isStopped
    ? 'border-[#475569]/60'
    : isPaused
      ? 'border-[#F59E0B]/50'
      : 'border-[#22C55E]/45';

  const embedStateText = isStopped
    ? 'Reproducción finalizada'
    : isPaused
      ? 'En pausa'
      : 'Reproduciendo ahora';

  const embedStateColor = isStopped
    ? 'text-slate-400'
    : isPaused
      ? 'text-amber-400'
      : 'text-emerald-400';

  const controlsDisabled = isStopped || !currentTrack;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Main Discord Channel Preview */}
      <section className="lg:col-span-8 flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#222735] pb-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              Interfaz del bot en Discord
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Prueba en vivo el panel exacto que genera <code className="font-mono text-slate-300">bot/src/ui.js</code> con botones, bucle, cola y filtros.
            </p>
          </div>
          {isStopped && (
            <button
              onClick={handleResetDemo}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#5865F2] hover:bg-[#4752C4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reiniciar demo
            </button>
          )}
        </div>

        {/* Authentic Discord Message Container */}
        <div className="rounded-xl bg-[#181B24] border border-[#222735] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 text-xs text-slate-400 mb-5 pb-3 border-b border-[#222735]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-slate-200 truncate"># música</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">Cadencia</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Lavalink v4.2</span>
            </div>
            <span className="whitespace-nowrap shrink-0">DAVE activo</span>
          </div>

          <div className="flex items-start gap-3.5">
            {/* Bot Avatar */}
            <div className="w-10 h-10 rounded-full bg-[#5865F2] flex items-center justify-center text-white font-semibold text-sm shrink-0">
              C
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-sm mb-2">
                <span className="font-semibold text-white">Cadencia</span>
                <span className="text-[11px] font-medium text-indigo-300">APP</span>
                <span className="text-xs text-slate-500 font-mono tabular-nums">Hoy 14:32</span>
              </div>

              {/* Embed Card */}
              <div className={`rounded-lg bg-[#232734] border ${embedAccentClass} p-4 sm:p-5 max-w-2xl transition-colors`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs font-medium ${embedStateColor} mb-1`}>
                      {embedStateText}
                    </div>
                    <h2 className="text-lg font-semibold text-white truncate">
                      {currentTrack?.title ?? 'Sin pista activa'}
                    </h2>
                    <p className="text-sm text-slate-300 mt-1">
                      Artista: <span className="text-slate-100">{currentTrack?.author ?? '—'}</span>
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Fuente: {currentTrack?.source ?? '—'}
                    </p>
                  </div>

                  {/* Album Cover */}
                  {currentTrack && (
                    <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg overflow-hidden bg-[#161922] border border-[#2F3547] shrink-0">
                      {failedImages[currentTrack.id] ? (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 font-mono">
                          ART
                        </div>
                      ) : (
                        <img
                          src={currentTrack.artworkUrl}
                          alt={`Portada de ${currentTrack.title}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [currentTrack.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="mt-4 pt-3 border-t border-[#2E3345]">
                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-300">
                    <span className="w-10 text-left shrink-0">{formatSec(positionSec)}</span>
                    <div className="flex-1 truncate text-slate-400 tracking-tighter" aria-hidden="true">
                      <span className="text-indigo-400">{progressBarAscii.slice(0, progressBarAscii.indexOf('●') + 1)}</span>
                      <span>{progressBarAscii.slice(progressBarAscii.indexOf('●') + 1)}</span>
                    </div>
                    <span className="w-10 text-right shrink-0">
                      {formatSec(currentTrack?.durationSec ?? 0)}
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Posición de reproducción"
                    min={0}
                    max={currentTrack?.durationSec ?? 1}
                    value={positionSec}
                    disabled={controlsDisabled}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setPositionSec(val);
                      setStatusNote(`Posición movida a ${formatSec(val)}`);
                    }}
                    className="w-full mt-2 accent-[#5865F2] cursor-pointer disabled:opacity-40"
                  />
                  {statusNote && (
                    <p className="text-xs italic text-slate-400 mt-1.5">{statusNote}</p>
                  )}
                </div>

                {/* Embed Metadata Fields */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-3 gap-x-4 mt-4 pt-3 border-t border-[#2E3345] text-xs">
                  <div>
                    <div className="text-slate-400 font-medium">Pedido por</div>
                    <div className="text-slate-100 mt-0.5">{currentTrack?.requester ?? '—'}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Volumen</div>
                    <div className="text-slate-100 mt-0.5 font-mono tabular-nums">{volume}%</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Bucle</div>
                    <div className="text-slate-100 mt-0.5">{REPEAT_LABEL[repeatMode]}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">En cola</div>
                    <div className="text-slate-100 mt-0.5 font-mono tabular-nums">{queue.length}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Filtro</div>
                    <div className="text-slate-100 mt-0.5 truncate">{activeFilterLabel}</div>
                  </div>
                  <div>
                    <div className="text-slate-400 font-medium">Autoplay</div>
                    <div className="text-slate-100 mt-0.5">{autoplay ? 'Activo' : 'Off'}</div>
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-4 pt-3 border-t border-[#2E3345] text-xs text-slate-400 truncate">
                  {queue[0]
                    ? `Siguiente: ${queue[0].title} — ${queue[0].author}`
                    : 'No hay más canciones en cola · Usa /play para añadir'}
                </div>
              </div>

              {/* ActionRow 1: Transport Controls */}
              <div className="flex flex-wrap gap-2 mt-3 max-w-2xl">
                <button
                  onClick={handlePrevious}
                  disabled={controlsDisabled}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#343949] hover:bg-[#404659] text-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                  Anterior
                </button>
                <button
                  onClick={handleTogglePause}
                  disabled={controlsDisabled}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isPaused
                      ? 'bg-[#22A559] hover:bg-[#1E924F]'
                      : 'bg-[#5865F2] hover:bg-[#4752C4]'
                  }`}
                >
                  {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  {isPaused ? 'Reanudar' : 'Pausar'}
                </button>
                <button
                  onClick={() => handleSkip(false)}
                  disabled={controlsDisabled}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#5865F2] hover:bg-[#4752C4] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Siguiente
                </button>
                <button
                  onClick={handleLoop}
                  disabled={controlsDisabled}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    repeatMode !== 'off'
                      ? 'bg-[#22A559] hover:bg-[#1E924F] text-white'
                      : 'bg-[#343949] hover:bg-[#404659] text-slate-100'
                  }`}
                >
                  {repeatMode === 'track' ? (
                    <Repeat1 className="w-3.5 h-3.5" />
                  ) : (
                    <Repeat className="w-3.5 h-3.5" />
                  )}
                  {repeatMode === 'track'
                    ? 'Bucle: 1'
                    : repeatMode === 'queue'
                      ? 'Bucle: Cola'
                      : 'Bucle'}
                </button>
                <button
                  onClick={handleStop}
                  disabled={controlsDisabled}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#DA373C] hover:bg-[#BF2F34] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  Stop
                </button>
              </div>

              {/* ActionRow 2: Audio & Queue */}
              <div className="flex flex-wrap gap-2 mt-2 max-w-2xl">
                <button
                  onClick={() => handleVolumeDelta(-10)}
                  disabled={controlsDisabled || volume <= 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#343949] hover:bg-[#404659] text-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume1 className="w-3.5 h-3.5" />
                  Vol -10%
                </button>
                <button
                  onClick={() => handleVolumeDelta(10)}
                  disabled={controlsDisabled || volume >= 100}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#343949] hover:bg-[#404659] text-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Vol +10%
                </button>
                <button
                  onClick={handleShuffle}
                  disabled={controlsDisabled || queue.length < 2}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#343949] hover:bg-[#404659] text-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Mezclar
                </button>
                <button
                  onClick={() => {
                    setShowQueuePanel((prev) => !prev);
                    pushLog('Botón Cola presionado');
                  }}
                  disabled={controlsDisabled}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-[#343949] hover:bg-[#404659] text-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  Cola ({queue.length})
                </button>
                <button
                  onClick={handleAutoplayToggle}
                  disabled={controlsDisabled}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    autoplay
                      ? 'bg-[#22A559] hover:bg-[#1E924F] text-white'
                      : 'bg-[#343949] hover:bg-[#404659] text-slate-100'
                  }`}
                >
                  <InfinityIcon className="w-3.5 h-3.5" />
                  {autoplay ? 'Autoplay: On' : 'Autoplay'}
                </button>
              </div>

              {/* ActionRow 3: Audio Filter Select Menu */}
              <div className="mt-2 max-w-md">
                <label htmlFor="audio-filter-select" className="sr-only">
                  Filtro de audio
                </label>
                <select
                  id="audio-filter-select"
                  value={activeFilter}
                  disabled={controlsDisabled}
                  onChange={(e) => handleFilterChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium rounded-md bg-[#11141B] border border-[#2C3142] text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#5865F2] disabled:opacity-40 cursor-pointer"
                >
                  {AUDIO_FILTERS.map((f) => (
                    <option key={f.id} value={f.id}>
                      Filtro: {f.label} — {f.description}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Button Actions */}
        <div className="border-t border-[#222735] pt-4">
          <h3 className="text-sm font-semibold text-slate-200 mb-3">
            Últimas acciones en el simulador
          </h3>
          <ul className="divide-y divide-[#1D212D] text-xs">
            {logs.map((entry) => (
              <li key={entry.id} className="py-2 flex items-center justify-between gap-4">
                <span className="text-slate-300 truncate">{entry.text}</span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">{entry.time}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Right Column: Queue & Quick /play Simulator */}
      <aside className="lg:col-span-4 flex flex-col gap-6">
        <div className="rounded-xl bg-[#13161E] border border-[#222735] p-5">
          <h3 className="text-sm font-semibold text-white">Probar comando /play</h3>
          <p className="text-xs text-slate-400 mt-1">
            Añade una canción o enlace para simular cómo entra en la cola.
          </p>
          <form onSubmit={handleAddTrack} className="flex gap-2 mt-4">
            <input
              type="text"
              value={newQuery}
              onChange={(e) => setNewQuery(e.target.value)}
              placeholder="Ej: Daft Punk - Veridis Quo"
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg bg-[#0B0D11] border border-[#282D3C] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#5865F2]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Añadir
            </button>
          </form>
        </div>

        {showQueuePanel && (
          <div className="rounded-xl bg-[#13161E] border border-[#222735] p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#222735]">
              <h3 className="text-sm font-semibold text-white">Cola de reproducción</h3>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {queue.length} en espera
              </span>
            </div>

            {queue.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                La cola está vacía. Usa el campo de arriba para agregar canciones.
              </p>
            ) : (
              <ul className="divide-y divide-[#1E2230] mt-1">
                {queue.map((track, index) => (
                  <li
                    key={track.id}
                    className="py-3 flex items-center justify-between gap-3 group"
                  >
                    <button
                      onClick={() => handlePlayFromQueue(track)}
                      className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                      title="Reproducir ahora"
                    >
                      <span className="text-xs font-mono tabular-nums text-slate-500 w-4 shrink-0">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-100 group-hover:text-indigo-300 transition-colors truncate">
                          {track.title}
                        </div>
                        <div className="text-xs text-slate-400 truncate mt-0.5">
                          {track.author} · {track.source}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-500">
                        {formatSec(track.durationSec)}
                      </span>
                      <button
                        onClick={() => handleRemoveFromQueue(track.id)}
                        aria-label={`Eliminar ${track.title}`}
                        className="p-1.5 rounded-md text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="rounded-xl bg-[#13161E] border border-[#222735] p-5 text-xs text-slate-400 space-y-2.5">
          <h3 className="text-sm font-semibold text-white">Arquitectura anti-bloqueo</h3>
          <p>
            <strong className="text-slate-200">Lavalink v4.2 + youtube-plugin 1.18.2</strong>{' '}
            reemplaza el antiguo parser de YouTube y rota clientes InnerTube automáticamente.
          </p>
          <p>
            Si una pista no carga en YouTube, el bot hace fallback automático a{' '}
            <strong className="text-slate-200">SoundCloud</strong> sin detener la sesión.
          </p>
          <p>
            Al usar Lavalink v4.2 tienes compatibilidad nativa con{' '}
            <strong className="text-slate-200">DAVE</strong>, el cifrado de voz obligatorio de Discord.
          </p>
        </div>
      </aside>
    </div>
  );
}
