import React, { useState, useMemo } from 'react';
import {
  FileText,
  Table2,
  Download,
  Copy,
  Check,
  ArrowLeft,
  Bold,
  Italic,
  Heading1,
  List,
  Plus,
} from 'lucide-react';

interface GoshawkOfficeAppProps {
  initialMode?: 'writer' | 'sheets';
}

const COLS = ['A', 'B', 'C', 'D', 'E', 'F'];
const INITIAL_ROWS = 12;

export const GoshawkOfficeApp: React.FC<GoshawkOfficeAppProps> = ({ initialMode = 'writer' }) => {
  const [mode, setMode] = useState<'writer' | 'sheets'>(initialMode);
  const [docTitle, setDocTitle] = useState('Goshawk OS Notes');
  const [docBody, setDocBody] = useState(
    '# Welcome to Goshawk Office\n\nFast, distraction-free writing and spreadsheets built for Goshawk OS.\n\n- Works cleanly offline with zero cloud lock-in\n- Export your notes to Markdown or CSV anytime\n- Switch seamlessly between Writer and Sheets in the top bar\n'
  );
  const [copied, setCopied] = useState(false);

  const [cells, setCells] = useState<Record<string, string>>({
    A1: 'Item',
    B1: 'Category',
    C1: 'Qty',
    D1: 'Unit Price',
    E1: 'Total',
    A2: 'NVMe SSD 2TB',
    B2: 'Storage',
    C2: '1',
    D2: '149',
    E2: '=C2*D2',
    A3: 'USB 3.2 Drive 32GB',
    B3: 'Installer Media',
    C3: '2',
    D3: '12',
    E3: '=C3*D3',
  });
  const [rowCount, setRowCount] = useState(INITIAL_ROWS);

  const wordCount = useMemo(() => {
    const trimmed = docBody.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [docBody]);

  const evalCell = (raw: string): string => {
    if (!raw || !raw.startsWith('=')) return raw || '';
    const expr = raw.slice(1).trim().toUpperCase();
    const mulMatch = expr.match(/^([A-F])(\d+)\s*\*\s*([A-F])(\d+)$/);
    if (mulMatch) {
      const a = Number(cells[`${mulMatch[1]}${mulMatch[2]}`] || 0);
      const b = Number(cells[`${mulMatch[3]}${mulMatch[4]}`] || 0);
      return Number.isFinite(a * b) ? String(a * b) : 'ERR';
    }
    const sumMatch = expr.match(/^SUM\(([A-F])(\d+):([A-F])(\d+)\)$/);
    if (sumMatch && sumMatch[1] === sumMatch[3]) {
      const col = sumMatch[1];
      const start = Number(sumMatch[2]);
      const end = Number(sumMatch[4]);
      let total = 0;
      for (let r = start; r <= end; r++) {
        const val = Number(evalCell(cells[`${col}${r}`] || '0'));
        if (Number.isFinite(val)) total += val;
      }
      return String(total);
    }
    return raw;
  };

  const insertSnippet = (snippet: string) => {
    setDocBody((prev) => `${prev}${prev.endsWith('\n') || !prev ? '' : '\n'}${snippet}`);
  };

  const handleExport = () => {
    if (mode === 'writer') {
      const blob = new Blob([docBody], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${docTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'document'}.md`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } else {
      const lines: string[] = [];
      for (let r = 1; r <= rowCount; r++) {
        lines.push(
          COLS.map((c) => {
            const v = evalCell(cells[`${c}${r}`] || '');
            return `"${v.replace(/"/g, '""')}"`;
          }).join(',')
        );
      }
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${docTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'sheet'}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
  };

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(docBody);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col">
      <header className="border-b border-white/10 bg-[#0b1220] px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <a
            href="/"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            title="Back to Goshawk OS"
          >
            <ArrowLeft className="w-4 h-4" />
          </a>
          <input
            type="text"
            value={docTitle}
            onChange={(e) => setDocTitle(e.target.value)}
            className="bg-transparent text-sm sm:text-base font-bold text-white focus:outline-none border-b border-transparent focus:border-blue-500 px-1 truncate max-w-[200px] sm:max-w-xs"
          />
        </div>

        <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => setMode('writer')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'writer' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Writer
          </button>
          <button
            type="button"
            onClick={() => setMode('sheets')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              mode === 'sheets' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Sheets
          </button>
        </div>

        <div className="flex items-center gap-2">
          {mode === 'writer' && (
            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 border border-white/10"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              Copy
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export {mode === 'writer' ? '.md' : '.csv'}
          </button>
        </div>
      </header>

      {mode === 'writer' ? (
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0b1220] px-3 py-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => insertSnippet('# Heading')}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                title="Insert Heading"
              >
                <Heading1 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('**bold text**')}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                title="Insert Bold"
              >
                <Bold className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('*italic text*')}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                title="Insert Italic"
              >
                <Italic className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => insertSnippet('- List item')}
                className="p-2 rounded-lg text-slate-300 hover:bg-white/10"
                title="Insert List Item"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-400 px-2">{wordCount} words</div>
          </div>

          <textarea
            value={docBody}
            onChange={(e) => setDocBody(e.target.value)}
            className="flex-1 min-h-[65vh] w-full rounded-2xl border border-white/10 bg-[#0b1220] p-6 sm:p-8 text-sm sm:text-base text-slate-100 font-mono leading-relaxed focus:outline-none focus:border-blue-500/50 resize-none"
          />
        </main>
      ) : (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Supports formulas like =C2*D2 and =SUM(E2:E10)</span>
            <button
              type="button"
              onClick={() => setRowCount((r) => r + 5)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10"
            >
              <Plus className="w-3.5 h-3.5" /> Add 5 Rows
            </button>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0b1220] overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950/80 border-b border-white/10 text-slate-400">
                  <th className="w-10 py-2 px-2 text-center border-r border-white/10">#</th>
                  {COLS.map((c) => (
                    <th key={c} className="py-2 px-3 text-left font-semibold border-r border-white/10">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: rowCount }, (_, i) => i + 1).map((row) => (
                  <tr key={row} className="border-b border-white/5">
                    <td className="py-1.5 px-2 text-center text-slate-500 bg-slate-950/40 border-r border-white/10">
                      {row}
                    </td>
                    {COLS.map((col) => {
                      const key = `${col}${row}`;
                      const raw = cells[key] || '';
                      const display = evalCell(raw);
                      return (
                        <td key={key} className="border-r border-white/10 p-0">
                          <input
                            type="text"
                            value={raw}
                            onChange={(e) =>
                              setCells((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            placeholder={raw.startsWith('=') ? display : ''}
                            title={raw.startsWith('=') ? `Result: ${display}` : undefined}
                            className="w-full bg-transparent px-3 py-2 text-slate-100 focus:outline-none focus:bg-blue-500/10"
                          />
                          {raw.startsWith('=') && (
                            <div className="px-3 pb-1 text-[10px] text-emerald-400 font-mono">
                              = {display}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </main>
      )}
    </div>
  );
};
