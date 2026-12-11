import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Loader2,
  MessageSquareLock,
  Mic,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Store,
  WifiOff,
} from 'lucide-react';
import { formatBRL, formatTime24h } from '../services/deterministicEngine';
import { runExhibitorCopilotAgent } from '../services/participantAgents';
import type {
  AiEngineSource,
  CatalogItem,
  EventBlueprint,
  ExhibitorDeal,
  ExhibitorTab,
} from '../types/participant';

interface ExhibitorModeViewProps {
  blueprint: EventBlueprint;
  activeTab: ExhibitorTab;
  deals: ExhibitorDeal[];
  liveOverrides: Record<string, boolean>;
  isOffline: boolean;
  onAdvanceDealStage: (
    dealId: string,
    stage: ExhibitorDeal['stage'],
    voiceSummary?: string,
    triggerCascade?: boolean
  ) => void;
  onSendQuickMaskedReply: (itemId: string, replyText: string) => void;
  onRegisterScannedVisitor: (visitor: {
    name: string;
    code: string;
    city: string;
    itemId: string;
  }) => void;
  onToggleItemLiveStatus: (item: CatalogItem) => void;
}

const STAGE_LABEL: Record<ExhibitorDeal['stage'], string> = {
  novo_interesse: 'Novo Interesse',
  em_negociacao: 'Em Negociação',
  proposta_fechamento: 'Proposta em Fechamento',
  negocio_fechado: 'Negócio Fechado',
};

export const ExhibitorModeView: React.FC<ExhibitorModeViewProps> = ({
  blueprint,
  activeTab,
  deals,
  liveOverrides,
  isOffline,
  onAdvanceDealStage,
  onSendQuickMaskedReply,
  onRegisterScannedVisitor,
  onToggleItemLiveStatus,
}) => {
  const verticalDeals = deals.filter((d) => d.verticalId === blueprint.id);
  const [processingDealId, setProcessingDealId] = useState<string | null>(null);
  const [draftReplies, setDraftReplies] = useState<
    Record<string, { text: string; source: AiEngineSource; sent?: boolean }>
  >({});

  // Estado da aba Escanear Visitante
  const [selectedScanItemId, setSelectedScanItemId] = useState(blueprint.catalog[0]?.id ?? '');
  const [visitorConsentChecked, setVisitorConsentChecked] = useState(false);
  const [scanSuccessMsg, setScanSuccessMsg] = useState<string | null>(null);

  const handleVoice10sUpdate = async (deal: ExhibitorDeal) => {
    setProcessingDealId(deal.id);
    const simulatedTranscript =
      deal.stage === 'em_negociacao'
        ? `O cliente ${deal.visitorName} gostou muito de ${deal.itemTitle}, quer fechar proposta hoje com financiamento do patrocinador Master e já pediu vistoria.`
        : `Negócio fechado com ${deal.visitorName} em ${deal.itemTitle}! Sinal reservado no Escrow e pode disparar seguro oficial.`;

    try {
      const result = await runExhibitorCopilotAgent({
        voiceTranscript: simulatedTranscript,
        deal,
        blueprint,
        isOffline,
      });

      onAdvanceDealStage(
        deal.id,
        result.suggestedStage,
        result.summaryNote,
        result.triggerSponsorCascade
      );

      setDraftReplies((prev) => ({
        ...prev,
        [deal.id]: {
          text: result.quickReplyForChat,
          source: result.engineSource,
          sent: false,
        },
      }));
    } finally {
      setProcessingDealId(null);
    }
  };

  const handleScanDemoVisitor = (visitor: { name: string; code: string; city: string }) => {
    if (!visitorConsentChecked) return;
    const targetItemId =
      blueprint.catalog.some((c) => c.id === selectedScanItemId)
        ? selectedScanItemId
        : blueprint.catalog[0].id;
    onRegisterScannedVisitor({ ...visitor, itemId: targetItemId });
    setScanSuccessMsg(
      `Visitante ${visitor.name} (${visitor.code}) registrado em Negociações com vínculo comercial protegido.`
    );
    setVisitorConsentChecked(false);
  };

  if (activeTab === 'escanear') {
    const demoVisitors = [
      { name: 'Juliana Costa M.', code: 'PART-9021', city: 'Contagem, MG' },
      { name: 'Roberto Figueiredo', code: 'PART-6348', city: 'Campinas, SP' },
      { name: 'Aline & Lucas P.', code: 'PART-7712', city: 'Belo Horizonte, MG' },
    ];

    return (
      <div className="px-3.5 pt-3 pb-24 space-y-3.5">
        <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Escanear Credencial do Visitante
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Registre o interesse no estande mantendo o telefone protegido e vínculo travado
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Vincular ao item do meu estande
            </label>
            <select
              value={
                blueprint.catalog.some((c) => c.id === selectedScanItemId)
                  ? selectedScanItemId
                  : blueprint.catalog[0]?.id
              }
              onChange={(e) => setSelectedScanItemId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
            >
              {blueprint.catalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} ({item.locationCode})
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={visitorConsentChecked}
              onChange={(e) => setVisitorConsentChecked(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-emerald-600"
            />
            <span className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
              Visitante autorizou leitura da credencial para abrir Chat Mascarado e receber proposta deste estande (LGPD).
            </span>
          </label>

          {scanSuccessMsg && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 p-3 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{scanSuccessMsg}</span>
            </div>
          )}

          <div className="space-y-2 pt-1">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Credenciais de teste na fila do estande
            </div>
            {demoVisitors.map((v) => (
              <button
                key={v.code}
                type="button"
                disabled={!visitorConsentChecked}
                onClick={() => handleScanDemoVisitor(v)}
                className="w-full min-h-[54px] p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 text-left disabled:opacity-45 hover:border-emerald-500/50 transition-colors"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{v.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {v.code} · {v.city}
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Registrar
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (activeTab === 'estande') {
    const liveCount = blueprint.catalog.filter((i) =>
      typeof liveOverrides[i.id] === 'boolean' ? liveOverrides[i.id] : i.isLiveOnVenue
    ).length;

    return (
      <div className="px-3.5 pt-3 pb-24 space-y-3.5">
        {/* Resumo do Estande */}
        <section className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-white/95 dark:border-white/10 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Ao vivo</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {liveCount}/{blueprint.catalog.length}
            </div>
          </div>
          <div className="rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-white/95 dark:border-white/10 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Negociações</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {verticalDeals.length}
            </div>
          </div>
          <div className="rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-white/95 dark:border-white/10 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Via Cascata</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {verticalDeals.filter((d) => d.cascadeTriggered).length}
            </div>
          </div>
        </section>

        {/* Controle de exibição ao vivo (isLiveOnVenue) */}
        <section className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-emerald-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Status de Exibição no Local
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Alterne o que está fisicamente disponível agora na vitrine do Visitante
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {blueprint.catalog.map((item) => {
              const live =
                typeof liveOverrides[item.id] === 'boolean'
                  ? liveOverrides[item.id]
                  : item.isLiveOnVenue;
              return (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {item.locationCode} · {formatBRL(item.priceBRL, false)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleItemLiveStatus(item)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold shrink-0 transition-colors ${
                      live
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {live ? 'No Local' : 'Em Trânsito'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // Aba principal do Modo Expositor: Negociações + Agente 6 Copiloto do Expositor
  return (
    <div className="px-3.5 pt-3 pb-24 space-y-3.5">
      <section className="rounded-2xl bg-slate-900 dark:bg-slate-900/95 text-white p-4 space-y-1.5 border border-white/10">
        <div className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5" />
          <span>Operação Comercial do Estande · Vínculo Protegido</span>
        </div>
        <h2 className="text-base font-bold">Negociações Ativas ({verticalDeals.length})</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          Avance a etapa em 1 toque ou grave um áudio de 10s para o Agente Copiloto do Expositor disparar a Cascata de Patrocinadores mantendo sua venda protegida.
        </p>
      </section>

      <div className="space-y-3">
        {verticalDeals.map((deal) => {
          const isBusy = processingDealId === deal.id;
          const draft = draftReplies[deal.id];

          return (
            <article
              key={deal.id}
              className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Vínculo do expositor protegido · {STAGE_LABEL[deal.stage]}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {deal.visitorName}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {deal.itemTitle} · {deal.visitorCity}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                    Score {deal.leadScore}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">
                    {formatTime24h(deal.updatedAtIso)}
                  </div>
                </div>
              </div>

              {deal.lastVoiceSummary && (
                <div className="rounded-xl bg-slate-50 dark:bg-white/5 p-2.5 text-xs text-slate-700 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white">Resumo IA:</strong>{' '}
                  {deal.lastVoiceSummary}
                </div>
              )}

              {deal.syncStatus === 'offline_pendente' && (
                <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Salvo no aparelho · aguardando rede</span>
                </div>
              )}

              {/* Botões de 1 toque para avançar etapa */}
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['em_negociacao', 'Em Negociação'],
                    ['proposta_fechamento', 'Em Fechamento'],
                    ['negocio_fechado', 'Fechado'],
                  ] as const
                ).map(([stageKey, label]) => {
                  const active = deal.stage === stageKey;
                  return (
                    <button
                      key={stageKey}
                      type="button"
                      onClick={() =>
                        onAdvanceDealStage(
                          deal.id,
                          stageKey,
                          `Etapa atualizada para ${label} pelo expositor.`,
                          stageKey === 'proposta_fechamento' || stageKey === 'negocio_fechado'
                        )
                      }
                      className={`min-h-[40px] px-2 rounded-xl text-[11px] font-semibold transition-colors ${
                        active
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Agente 6: Áudio de 10 segundos */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleVoice10sUpdate(deal)}
                className="w-full min-h-[46px] px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 transition-opacity disabled:opacity-60"
              >
                {isBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Agente Copiloto analisando áudio de 10s...</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                    <span>Atualizar por Áudio de 10s (Aciona Cascata IA)</span>
                  </>
                )}
              </button>

              {/* Resposta rápida gerada para o Chat Mascarado */}
              {draft && (
                <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                    <span className="flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      Sugestão p/ Chat Mascarado ({draft.source === 'gemini' ? 'Gemini Ao Vivo' : 'Inteligência Local'})
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                    “{draft.text}”
                  </p>
                  {draft.sent ? (
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Enviado no Chat Mascarado do visitante</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSendQuickMaskedReply(deal.itemId, draft.text);
                        setDraftReplies((prev) => ({
                          ...prev,
                          [deal.id]: { ...prev[deal.id], sent: true },
                        }));
                      }}
                      className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <MessageSquareLock className="w-3.5 h-3.5" />
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar resposta no Chat Mascarado</span>
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
};
