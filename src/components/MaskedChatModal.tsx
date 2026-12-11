import React, { useEffect, useRef, useState } from 'react';
import { Award, Loader2, MessageSquareLock, Send, ShieldCheck, Sparkles, X } from 'lucide-react';
import { formatTime24h } from '../services/deterministicEngine';
import { runMaskedChatAdvisorAgent } from '../services/participantAgents';
import type { AiEngineSource, CatalogItem, EventBlueprint, MaskedMessage } from '../types/participant';

interface MaskedChatModalProps {
  item: CatalogItem;
  blueprint: EventBlueprint;
  messages: MaskedMessage[];
  isOffline?: boolean;
  onClose: () => void;
  onSendMessage: (item: CatalogItem, text: string) => void;
  onSummonMasterSpecialist: (item: CatalogItem) => void;
}

export const MaskedChatModal: React.FC<MaskedChatModalProps> = ({
  item,
  blueprint,
  messages,
  isOffline = false,
  onClose,
  onSendMessage,
  onSummonMasterSpecialist,
}) => {
  const [text, setText] = useState('');
  const [specialistJoined, setSpecialistJoined] = useState(
    messages.some((m) => m.sender === 'especialista_master')
  );
  const [aiSuggestions, setAiSuggestions] = useState<string[] | null>(null);
  const [aiSource, setAiSource] = useState<AiEngineSource | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const masterSponsor = blueprint.sponsors[0];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const quickReplies = aiSuggestions ?? [
    `Olá! Ainda está disponível em ${item.locationCode}?`,
    'Podemos simular com 20% de entrada pelo patrocinador?',
    'Aceita reserva protegida em Escrow hoje?',
  ];

  const handleSuggestWithAi = async () => {
    if (loadingAi) return;
    setLoadingAi(true);
    try {
      const res = await runMaskedChatAdvisorAgent({
        item,
        messages,
        blueprint,
        isOffline,
      });
      setAiSuggestions(res.suggestions);
      setAiSource(res.engineSource);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleSend = (content?: string) => {
    const clean = (content ?? text).trim();
    if (!clean) return;
    onSendMessage(item, clean);
    setText('');
  };

  const handleSummon = () => {
    onSummonMasterSpecialist(item);
    setSpecialistJoined(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg h-[86vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 shadow-2xl overflow-hidden">
        {/* Cabeçalho com garantia de telefone mascarado */}
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <MessageSquareLock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Telefone protegido · {item.maskedPhoneLabel}</span>
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {item.exhibitorAdvisor} · {item.exhibitorName}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 flex items-center justify-center"
            aria-label="Fechar chat mascarado"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Botão Chamar Especialista do Patrocinador Master */}
        <div className="px-4 py-2.5 bg-amber-50/90 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-800/40 flex items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-amber-950 dark:text-amber-200 min-w-0">
            <strong className="font-bold">{masterSponsor.name}</strong> pode ajudar na aprovação agora.
          </div>
          <button
            type="button"
            disabled={specialistJoined}
            onClick={handleSummon}
            className="min-h-[38px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5" />
            <span>{specialistJoined ? 'Especialista na sala' : 'Chamar Especialista'}</span>
          </button>
        </div>

        {/* Mensagens */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F4F7FB] dark:bg-slate-950">
          {messages.length === 0 && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-white/10 p-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Inicie a conversa com <strong>{item.exhibitorAdvisor}</strong> sobre{' '}
              <strong>{item.title}</strong>. Seu número de telefone nunca é exibido ao expositor.
            </div>
          )}

          {messages.map((m) => {
            const isMe = m.sender === 'participante';
            const isMaster = m.sender === 'especialista_master';
            return (
              <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1 px-1">
                  {m.senderName}
                </span>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isMe
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white rounded-br-md'
                      : isMaster
                        ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-950 dark:text-amber-100 border border-amber-300 dark:border-amber-700 rounded-bl-md'
                        : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 rounded-bl-md'
                  }`}
                >
                  <p>{m.text}</p>
                  <div
                    className={`mt-1 text-[10px] font-mono tabular-nums ${
                      isMe ? 'text-white/70 text-right' : 'text-slate-400'
                    }`}
                  >
                    {formatTime24h(m.timestampIso)}
                  </div>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Sugestões rápidas + Consultor IA + Input */}
        <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-white/10 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleSuggestWithAi()}
              disabled={loadingAi}
              className="min-h-[30px] px-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              {loadingAi ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              <span>{loadingAi ? 'Gerando sugestões...' : 'Sugerir resposta com IA'}</span>
            </button>
            {aiSource && (
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                {aiSource === 'gemini' ? 'Gemini Ao Vivo' : 'IA Local'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {quickReplies.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => handleSend(q)}
                className="min-h-[34px] px-3 rounded-xl bg-slate-100 dark:bg-white/10 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder="Escreva sua mensagem protegida..."
              className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="button"
              onClick={() => handleSend()}
              disabled={!text.trim()}
              className="min-h-[46px] min-w-[46px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white flex items-center justify-center shrink-0"
              aria-label="Enviar mensagem protegida"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
