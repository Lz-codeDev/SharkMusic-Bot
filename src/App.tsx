import React, { useState } from 'react';
import JSZip from 'jszip';
import { Download } from 'lucide-react';
import { DiscordPreview } from './components/DiscordPreview';
import { FileExplorer } from './components/FileExplorer';
import { RailwayGuide } from './components/RailwayGuide';
import { PROJECT_FILES } from './data/projectFiles';

type Tab = 'preview' | 'files' | 'railway';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('preview');
  const [downloadingZip, setDownloadingZip] = useState(false);

  const handleDownloadZip = async () => {
    setDownloadingZip(true);
    try {
      const zip = new JSZip();
      for (const file of PROJECT_FILES) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'cadencia-discord-music-bot-railway.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingZip(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#E6E9EF] flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 bg-[#0B0D11]/95 backdrop-blur border-b border-[#1E2230]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            onClick={() => setActiveTab('preview')}
            className="text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cadencia
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="flex items-center gap-6 text-sm font-medium overflow-x-auto">
            <button
              onClick={() => setActiveTab('preview')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                activeTab === 'preview'
                  ? 'text-white border-[#5865F2]'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Vista del bot
            </button>
            <button
              onClick={() => setActiveTab('files')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                activeTab === 'files'
                  ? 'text-white border-[#5865F2]'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Archivos
            </button>
            <button
              onClick={() => setActiveTab('railway')}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                activeTab === 'railway'
                  ? 'text-white border-[#5865F2]'
                  : 'text-slate-400 border-transparent hover:text-white'
              }`}
            >
              Deploy Railway
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            onClick={handleDownloadZip}
            disabled={downloadingZip}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#5865F2] hover:bg-[#4752C4] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloadingZip ? 'Empaquetando...' : 'Descargar ZIP'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {activeTab === 'preview' && <DiscordPreview />}
        {activeTab === 'files' && <FileExplorer />}
        {activeTab === 'railway' && <RailwayGuide />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#1E2230]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Cadencia · Node.js 20 · discord.js v14 · lavalink-client v2.11</span>
          <span>Lavalink v4.2 con soporte DAVE y youtube-plugin 1.18.2</span>
        </div>
      </footer>
    </div>
  );
}
