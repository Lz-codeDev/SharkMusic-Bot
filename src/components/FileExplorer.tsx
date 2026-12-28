import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Folder } from 'lucide-react';
import { PROJECT_FILES, ProjectFile } from '../data/projectFiles';

export function FileExplorer() {
  const [selectedPath, setSelectedPath] = useState<string>(PROJECT_FILES[0].path);
  const [copied, setCopied] = useState(false);

  const selectedFile: ProjectFile = useMemo(
    () => PROJECT_FILES.find((f) => f.path === selectedPath) ?? PROJECT_FILES[0],
    [selectedPath]
  );

  const lines = useMemo(() => selectedFile.content.split('\n'), [selectedFile]);

  const groups: { key: ProjectFile['group']; label: string }[] = [
    { key: 'bot', label: 'bot / (Servicio Discord.js)' },
    { key: 'lavalink', label: 'lavalink / (Audio v4.2)' },
    { key: 'docs', label: 'Documentación' },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSingle = () => {
    const filename = selectedFile.path.split('/').pop() ?? 'archivo.txt';
    const blob = new Blob([selectedFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* File Tree */}
      <aside className="lg:col-span-4 rounded-xl bg-[#13161E] border border-[#222735] p-4">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#222735]">
          <h2 className="text-sm font-semibold text-white">Archivos del proyecto</h2>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {PROJECT_FILES.length} archivos
          </span>
        </div>

        <div className="space-y-5">
          {groups.map((group) => {
            const items = PROJECT_FILES.filter((f) => f.group === group.key);
            return (
              <div key={group.key}>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-400 mb-1.5 px-2">
                  <Folder className="w-3.5 h-3.5" />
                  <span>{group.label}</span>
                </div>
                <ul className="space-y-0.5">
                  {items.map((file) => {
                    const active = file.path === selectedFile.path;
                    const displayName =
                      group.key === 'docs'
                        ? file.path
                        : file.path.replace(`${group.key}/`, '');
                    return (
                      <li key={file.path}>
                        <button
                          onClick={() => {
                            setSelectedPath(file.path);
                            setCopied(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#5865F2]/20 text-white font-medium'
                              : 'text-slate-300 hover:bg-[#1B202C] hover:text-white'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0 truncate font-mono">
                            <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                            <span className="truncate">{displayName}</span>
                          </span>
                          <span className="text-[11px] text-slate-500 shrink-0">
                            {file.language}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </aside>

      {/* Code Viewer */}
      <section className="lg:col-span-8 rounded-xl bg-[#13161E] border border-[#222735] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 border-b border-[#222735]">
          <div className="min-w-0">
            <h3 className="text-sm font-mono font-semibold text-white truncate">
              {selectedFile.path}
            </h3>
            <p className="text-xs text-slate-400 mt-1">{selectedFile.summary}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#1F2432] hover:bg-[#2A3042] text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
            <button
              onClick={handleDownloadSingle}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar
            </button>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[640px] bg-[#0B0D11]">
          <pre className="p-4 text-xs leading-6 font-mono text-slate-200 min-w-max">
            <code>
              {lines.map((line, i) => (
                <div key={i} className="flex">
                  <span className="select-none w-10 pr-4 text-right text-slate-600 tabular-nums shrink-0">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre">{line || ' '}</span>
                </div>
              ))}
            </code>
          </pre>
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-2.5 border-t border-[#222735] text-xs text-slate-400">
          <span>
            {selectedFile.language} · <span className="font-mono tabular-nums">{lines.length}</span> líneas
          </span>
          <span>Sincronizado con el repositorio real</span>
        </div>
      </section>
    </div>
  );
}
