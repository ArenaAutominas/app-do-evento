import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileCheck2, ShieldCheck, Sparkles, X } from 'lucide-react';
import { runClosingGuardianAgent } from '../services/participantAgents';
import type { AiEngineSource, CatalogItem, EventBlueprint } from '../types/participant';

interface VerificationDossierModalProps {
  item: CatalogItem;
  blueprint: EventBlueprint;
  isOffline: boolean;
  onClose: () => void;
}

export const VerificationDossierModal: React.FC<VerificationDossierModalProps> = ({
  item,
  blueprint,
  isOffline,
  onClose,
}) => {
  const [points, setPoints] = useState<string[]>(item.guardianSummaryPoints);
  const [source, setSource] = useState<AiEngineSource>('local');

  useEffect(() => {
    let cancelled = false;
    void runClosingGuardianAgent(item, blueprint, isOffline).then((res) => {
      if (!cancelled) {
        setPoints(res.threePoints);
        setSource(res.engineSource);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [item, blueprint, isOffline]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {blueprint.terminology.dossierName} · {item.dossierCode}
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {item.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center"
            aria-label="Fechar dossiê"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Selo de Aprovação */}
          <div className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-8 h-8 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <div className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                  Certificado Aprovado no Evento
                </div>
                <div className="text-xs text-emerald-800 dark:text-emerald-300">
                  Auditoria independente verificada pelo {blueprint.sponsors[1].name}
                </div>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                {item.dossierScore}
              </div>
              <div className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-400">
                de 100 pts
              </div>
            </div>
          </div>

          {/* Resumo em 3 Pontos — Agente Guardião */}
          <section className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-4 space-y-2.5">
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                Resumo do Agente Guardião (3 pontos)
              </span>
              <span className="text-[10px] font-medium text-slate-500">
                {source === 'gemini' ? 'Gemini Ao Vivo' : 'Inteligência Local'}
              </span>
            </div>
            <ol className="space-y-2">
              {points.map((pt, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Checklist Técnico Detalhado */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              Checklist Técnico Completo
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-white/10 rounded-2xl border border-slate-200/80 dark:border-white/10 overflow-hidden bg-white dark:bg-slate-950/40">
              {item.dossierChecklist.map((row) => (
                <div key={row.label} className="p-3 flex items-start gap-2.5">
                  {row.status === 'aprovado' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {row.label}{' '}
                      <span
                        className={`font-semibold ${
                          row.status === 'aprovado'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        · {row.status === 'aprovado' ? 'Aprovado' : 'Ponto de atenção'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {row.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="p-3.5 border-t border-slate-200/80 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
          >
            Voltar para a oferta
          </button>
        </div>
      </div>
    </div>
  );
};
