import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  KeyRound,
  Loader2,
  MapPin,
  Mic,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Ticket,
  Volume2,
} from 'lucide-react';
import {
  getStoredGeminiApiKey,
  hasCustomGeminiApiKey,
  setStoredGeminiApiKey,
} from '../services/aiEngineConfig';
import { formatBRL, formatTime24h } from '../services/deterministicEngine';
import {
  resetCloudAiCircuitBreakers,
  runMultimodalCopilotAgent,
} from '../services/participantAgents';
import type {
  CatalogItem,
  CopilotActionCard,
  CopilotMessage,
  EventBlueprint,
  QuickDemoAudio,
} from '../types/participant';

interface CopilotoIaScreenProps {
  blueprint: EventBlueprint;
  messages: CopilotMessage[];
  favorites: string[];
  isOffline: boolean;
  onAppendMessages: (newMessages: CopilotMessage[]) => void;
  onResetConversation: () => void;
  onMarkActionCompleted: (messageId: string, actionId: string) => void;
  onOpenItem: (item: CatalogItem) => void;
  onOpenRouteOnMap: () => void;
  onRunQuickPreApproval: (sponsorId: string, amountBRL: number, itemId?: string) => void;
  onReserveServiceTicket: (sponsorId: string, serviceName: string) => void;
  onSendQualifiedLeadWithLgpd: (sponsorId: string, notes: string) => void;
}

export const CopilotoIaScreen: React.FC<CopilotoIaScreenProps> = ({
  blueprint,
  messages,
  favorites,
  isOffline,
  onAppendMessages,
  onResetConversation,
  onMarkActionCompleted,
  onOpenItem,
  onOpenRouteOnMap,
  onRunQuickPreApproval,
  onReserveServiceTicket,
  onSendQualifiedLeadWithLgpd,
}) => {
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [lgpdBoxesByAction, setLgpdBoxesByAction] = useState<Record<string, boolean>>({});
  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(() => getStoredGeminiApiKey());
  const [hasKey, setHasKey] = useState(() => hasCustomGeminiApiKey());
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const transcriptBufferRef = useRef<string>('');

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      recognitionRef.current?.stop();
    };
  }, []);

  const dispatchMessage = async (
    text: string,
    options?: { isVoiceNote?: boolean; voiceDurationSec?: number }
  ) => {
    const clean = text.trim();
    if (!clean || isSending) return;

    const userMsg: CopilotMessage = {
      id: `u-${Date.now()}`,
      sender: 'usuario',
      text: clean,
      timestampIso: new Date().toISOString(),
      isVoiceNote: options?.isVoiceNote,
      voiceDurationSec: options?.voiceDurationSec,
    };

    onAppendMessages([userMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const response = await runMultimodalCopilotAgent({
        userMessage: clean,
        blueprint,
        favoriteIds: favorites,
        isOffline,
        history: messages,
      });

      const botMsg: CopilotMessage = {
        id: `b-${Date.now() + 1}`,
        sender: 'copiloto',
        text: response.replyText,
        timestampIso: new Date().toISOString(),
        engineSource: response.engineSource,
        actions: response.actions,
      };
      onAppendMessages([botMsg]);
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleVoiceRecord = () => {
    if (isRecording) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      recognitionRef.current?.stop();
      setIsRecording(false);
      const duration = Math.max(2, recordingSec);
      const spoken =
        transcriptBufferRef.current.trim() ||
        blueprint.demoAudios[0]?.transcript ||
        'Quero ver as melhores ofertas disponíveis hoje no evento.';
      transcriptBufferRef.current = '';
      setRecordingSec(0);
      void dispatchMessage(spoken, { isVoiceNote: true, voiceDurationSec: duration });
      return;
    }

    setIsRecording(true);
    setRecordingSec(0);
    transcriptBufferRef.current = '';
    timerRef.current = window.setInterval(() => {
      setRecordingSec((s) => s + 1);
    }, 1000);

    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      start: () => void;
      stop: () => void;
    };
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (Rec) {
      try {
        const rec = new Rec();
        rec.lang = 'pt-BR';
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            combined += `${event.results[i][0]?.transcript ?? ''} `;
          }
          transcriptBufferRef.current = combined.trim();
        };
        rec.onerror = () => {
          // Mantém gravação simulada suave
        };
        rec.start();
        recognitionRef.current = rec;
      } catch {
        // Fallback suave
      }
    }
  };

  const handleDemoAudioClick = (audio: QuickDemoAudio) => {
    void dispatchMessage(audio.transcript, {
      isVoiceNote: true,
      voiceDurationSec: audio.durationSec,
    });
  };

  const handleActionClick = (messageId: string, action: CopilotActionCard) => {
    if (action.type === 'item' && action.itemId) {
      const found = blueprint.catalog.find((c) => c.id === action.itemId);
      if (found) onOpenItem(found);
      return;
    }

    if (action.type === 'rota_mapa') {
      onOpenRouteOnMap();
      onMarkActionCompleted(messageId, action.id);
      return;
    }

    if (action.type === 'pre_aprovacao' && action.sponsorId) {
      onRunQuickPreApproval(
        action.sponsorId,
        action.estimatedAmountBRL ?? blueprint.catalog[0].priceBRL,
        action.itemId
      );
      onMarkActionCompleted(messageId, action.id);
      return;
    }

    if (action.type === 'fila_digital' && action.sponsorId) {
      onReserveServiceTicket(action.sponsorId, action.serviceName ?? action.title);
      onMarkActionCompleted(messageId, action.id);
      return;
    }

    if (action.type === 'qualificacao_lgpd' && action.sponsorId) {
      if (!lgpdBoxesByAction[action.id]) return;
      onSendQualifiedLeadWithLgpd(
        action.sponsorId,
        `Qualificação rápida de 20s concluída no Copiloto IA (${blueprint.shortName}).`
      );
      onMarkActionCompleted(messageId, action.id);
    }
  };

  const handleSaveApiKey = () => {
    setStoredGeminiApiKey(apiKeyDraft);
    resetCloudAiCircuitBreakers();
    setHasKey(hasCustomGeminiApiKey());
    setShowKeyConfig(false);
  };

  return (
    <div className="px-3.5 pt-3 pb-24 flex flex-col gap-3">
      {/* Barra de Status Conversacional & Configuração Gemini */}
      <section className="rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                isOffline
                  ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                  : hasKey
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {isOffline
                ? 'Modo Offline · IA Local'
                : hasKey
                  ? 'Gemini 2.5 Flash Ativo'
                  : 'IA Conversacional (Firebase + Local)'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowKeyConfig((v) => !v)}
              className="min-h-[32px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              title="Configurar chave da API Gemini"
            >
              <KeyRound className="w-3 h-3" />
              <span>{hasKey ? 'Chave' : 'Gemini Key'}</span>
            </button>

            <button
              type="button"
              onClick={onResetConversation}
              disabled={isSending || messages.length <= 1}
              className="min-h-[32px] px-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-45 text-slate-700 dark:text-slate-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              title="Reiniciar conversa"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Nova</span>
            </button>
          </div>
        </div>

        {showKeyConfig && (
          <div className="pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-2">
            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
              O app tenta automaticamente <strong>Firebase AI Logic</strong> e o servidor local. Para ativar o <strong>Gemini 2.5 Flash</strong> direto no navegador agora, cole sua chave da API Gemini (salva apenas neste dispositivo):
            </p>
            <div className="flex items-center gap-1.5">
              <input
                type="password"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="AIza..."
                className="flex-1 min-h-[38px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/15 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleSaveApiKey}
                className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
              >
                Salvar
              </button>
              {hasKey && (
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyDraft('');
                    setStoredGeminiApiKey('');
                    setHasKey(false);
                    setShowKeyConfig(false);
                  }}
                  className="min-h-[38px] px-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-xs font-semibold shrink-0"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Áudios de Demonstração (1 toque)</span>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Copiloto Multimodal
          </span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {blueprint.demoAudios.map((audio) => (
            <button
              key={audio.id}
              type="button"
              disabled={isSending}
              onClick={() => handleDemoAudioClick(audio)}
              className="min-h-[40px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Mic className="w-3.5 h-3.5 shrink-0" />
              <span>{audio.label}</span>
              <span className="font-mono text-[10px] opacity-75">0:0{audio.durationSec}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Histórico de Conversa Nativa */}
      <div className="space-y-3 min-h-[280px]">
        {messages.map((msg) => {
          const isUser = msg.sender === 'usuario';
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                  isUser
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white rounded-br-md'
                    : 'bg-white/95 dark:bg-slate-900/90 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-white/10 rounded-bl-md'
                }`}
              >
                {msg.isVoiceNote && (
                  <div className="mb-1.5 pb-1.5 border-b border-white/15 flex items-center gap-2 text-xs">
                    <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                      <Mic className="w-3.5 h-3.5" />
                    </span>
                    <div className="flex-1 flex items-center gap-0.5 h-4">
                      {[6, 12, 9, 15, 11, 7, 14, 10, 6, 13, 8, 5].map((h, i) => (
                        <span
                          key={i}
                          className="w-1 rounded-full bg-white/80"
                          style={{ height: `${h}px` }}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[11px] tabular-nums">
                      0:{String(msg.voiceDurationSec ?? 5).padStart(2, '0')}
                    </span>
                  </div>
                )}

                <p className="text-[13.5px]">{msg.text}</p>

                <div
                  className={`mt-1.5 flex items-center justify-between gap-3 text-[10px] ${
                    isUser ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="font-mono tabular-nums">{formatTime24h(msg.timestampIso)}</span>
                  {!isUser && msg.engineSource && (
                    <span>
                      {msg.engineSource === 'gemini' ? 'Gemini Ao Vivo' : 'Inteligência Local'}
                    </span>
                  )}
                </div>
              </div>

              {/* Cartões Interativos Acionáveis (Action Dispatch) */}
              {!isUser && msg.actions && msg.actions.length > 0 && (
                <div className="mt-2 w-full max-w-[95%] space-y-2">
                  {msg.actions.map((action) => (
                    <div
                      key={action.id}
                      className="rounded-2xl bg-white/95 dark:bg-slate-900/90 border border-slate-200/90 dark:border-white/15 p-3 shadow-xs space-y-2"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                          {action.type === 'rota_mapa' ? (
                            <MapPin className="w-4 h-4" />
                          ) : action.type === 'pre_aprovacao' ? (
                            <CreditCard className="w-4 h-4" />
                          ) : action.type === 'fila_digital' ? (
                            <Ticket className="w-4 h-4" />
                          ) : action.type === 'qualificacao_lgpd' ? (
                            <ShieldCheck className="w-4 h-4" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                            {action.title}
                          </h4>
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                            {action.subtitle}
                          </p>
                          {action.estimatedAmountBRL && (
                            <p className="text-[11px] font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                              Limite sugerido: {formatBRL(action.estimatedAmountBRL, false)}
                            </p>
                          )}
                        </div>
                      </div>

                      {action.type === 'qualificacao_lgpd' && !action.completed && (
                        <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(lgpdBoxesByAction[action.id])}
                            onChange={(e) =>
                              setLgpdBoxesByAction((prev) => ({
                                ...prev,
                                [action.id]: e.target.checked,
                              }))
                            }
                            className="mt-0.5 w-4 h-4 accent-emerald-600"
                          />
                          <span className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                            Autorizo compartilhar minha intenção de compra com o patrocinador oficial (LGPD).
                          </span>
                        </label>
                      )}

                      {action.completed ? (
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 pt-0.5">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Ação executada com sucesso</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            action.type === 'qualificacao_lgpd' && !lgpdBoxesByAction[action.id]
                          }
                          onClick={() => handleActionClick(msg.id, action)}
                          className="w-full min-h-[42px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white text-xs font-semibold transition-colors"
                        >
                          {action.ctaLabel}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {isSending && (
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 px-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Copiloto IA analisando opções e ações disponíveis...</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* 4 Chips de Sugestão Rápida adaptados à vertical */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
        {blueprint.copilotChips.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={isSending}
            onClick={() => void dispatchMessage(chip)}
            className="min-h-[38px] px-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 hover:border-emerald-500/50 transition-colors"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Barra de Entrada Multimodal (Thumb-Zone) */}
      <div className="rounded-2xl bg-white/95 dark:bg-slate-900/90 backdrop-blur-xl border border-slate-200/90 dark:border-white/15 p-2 flex items-center gap-2 shadow-sm">
        <button
          type="button"
          onClick={handleToggleVoiceRecord}
          className={`min-h-[46px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors shrink-0 ${
            isRecording
              ? 'bg-rose-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
          }`}
          aria-label={isRecording ? 'Parar gravação e enviar áudio' : 'Gravar nota de voz'}
        >
          {isRecording ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span className="font-mono tabular-nums">0:{String(recordingSec).padStart(2, '0')}</span>
            </>
          ) : (
            <Mic className="w-5 h-5" />
          )}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void dispatchMessage(inputText);
          }}
          placeholder={
            isRecording
              ? 'Gravando áudio... toque no quadrado para enviar'
              : 'Pergunte ou peça uma ação ao Copiloto IA...'
          }
          className="flex-1 min-h-[46px] px-2 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none"
        />

        <button
          type="button"
          disabled={isSending || !inputText.trim()}
          onClick={() => void dispatchMessage(inputText)}
          className="min-h-[46px] min-w-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors"
          aria-label="Enviar mensagem"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
