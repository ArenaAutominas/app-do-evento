import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Heart,
  Loader2,
  MapPin,
  Mic,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { formatBRL, simulateFinancing } from '../services/deterministicEngine';
import { runCuratorMatchmakerAgent } from '../services/participantAgents';
import type {
  CatalogItem,
  CuratorFilterResult,
  EventBlueprint,
  GeofenceMode,
} from '../types/participant';

interface ExplorarScreenProps {
  blueprint: EventBlueprint;
  geofenceMode: GeofenceMode;
  favorites: string[];
  liveOverrides: Record<string, boolean>;
  isOffline: boolean;
  onToggleFavorite: (item: CatalogItem) => void;
  onSelectItem: (item: CatalogItem) => void;
  onFocusItemOnMap: (item: CatalogItem) => void;
  onSearchLogged: (query: string, matchCount: number) => void;
}

export const ExplorarScreen: React.FC<ExplorarScreenProps> = ({
  blueprint,
  geofenceMode,
  favorites,
  liveOverrides,
  isOffline,
  onToggleFavorite,
  onSelectItem,
  onFocusItemOnMap,
  onSearchLogged,
}) => {
  const [searchText, setSearchText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [maxPrice, setMaxPrice] = useState(blueprint.maxSliderPrice);
  const [onlyLive, setOnlyLive] = useState(false);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [onlySpecialDeal, setOnlySpecialDeal] = useState(false);
  const [onlySponsorBenefit, setOnlySponsorBenefit] = useState(false);
  const [showSlider, setShowSlider] = useState(false);

  const [aiResult, setAiResult] = useState<CuratorFilterResult | null>(null);
  const [isCurating, setIsCurating] = useState(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);

  // Reinicia filtros ao trocar a vertical
  useEffect(() => {
    setSelectedCategory('Todos');
    setMaxPrice(blueprint.maxSliderPrice);
    setOnlyLive(false);
    setOnlyVerified(false);
    setOnlySpecialDeal(false);
    setOnlySponsorBenefit(false);
    setAiResult(null);
    setSearchText('');
  }, [blueprint.id, blueprint.maxSliderPrice]);

  const masterSponsor = blueprint.sponsors[0];
  const defaultTerm = blueprint.termOptionsMonths[blueprint.termOptionsMonths.length - 1] ?? 48;
  const defaultRate = masterSponsor.defaultRateMonthlyPct ?? 1.29;

  const isItemLive = (item: CatalogItem) =>
    typeof liveOverrides[item.id] === 'boolean' ? liveOverrides[item.id] : item.isLiveOnVenue;

  const handleRunCurator = async (customQuery?: string) => {
    const q = (customQuery ?? searchText).trim();
    if (!q) return;
    setIsCurating(true);
    try {
      const res = await runCuratorMatchmakerAgent(q, blueprint, isOffline);
      setAiResult(res);
      if (res.category && blueprint.categories.includes(res.category)) {
        setSelectedCategory(res.category);
      } else {
        setSelectedCategory('Todos');
      }
      if (res.maxPriceBRL && res.maxPriceBRL > 0) {
        setMaxPrice(Math.min(blueprint.maxSliderPrice, res.maxPriceBRL));
        setShowSlider(true);
      }
      if (typeof res.onlyLive === 'boolean') setOnlyLive(res.onlyLive);
      if (typeof res.onlyVerified === 'boolean') setOnlyVerified(res.onlyVerified);
      if (typeof res.onlySpecialDeal === 'boolean') setOnlySpecialDeal(res.onlySpecialDeal);
      if (typeof res.onlySponsorBenefit === 'boolean') setOnlySponsorBenefit(res.onlySponsorBenefit);
      onSearchLogged(q, res.matchedItemIds.length);
    } finally {
      setIsCurating(false);
    }
  };

  const handleVoiceCurator = () => {
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Rec) {
      // Fallback fluido de demonstração por intenção de voz
      const sample = blueprint.demoAudios[0]?.transcript ?? 'Quero opção verificada disponível hoje';
      setSearchText(sample);
      void handleRunCurator(sample);
      return;
    }

    try {
      setIsListeningVoice(true);
      const recognition = new Rec();
      recognition.lang = 'pt-BR';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setSearchText(transcript);
          void handleRunCurator(transcript);
        }
      };
      recognition.onerror = () => {
        setIsListeningVoice(false);
        const sample = blueprint.demoAudios[0]?.transcript ?? 'Quero opção verificada disponível hoje';
        setSearchText(sample);
        void handleRunCurator(sample);
      };
      recognition.onend = () => setIsListeningVoice(false);
      recognition.start();
    } catch {
      setIsListeningVoice(false);
    }
  };

  const clearAllFilters = () => {
    setSearchText('');
    setSelectedCategory('Todos');
    setMaxPrice(blueprint.maxSliderPrice);
    setOnlyLive(false);
    setOnlyVerified(false);
    setOnlySpecialDeal(false);
    setOnlySponsorBenefit(false);
    setAiResult(null);
  };

  const filteredItems = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const list = blueprint.catalog.filter((item) => {
      if (selectedCategory !== 'Todos' && item.category !== selectedCategory) return false;
      if (item.priceBRL > maxPrice) return false;
      if (onlyLive && !isItemLive(item)) return false;
      if (onlyVerified && !item.verifiedDossier) return false;
      if (onlySpecialDeal && !item.specialDeal) return false;
      if (onlySponsorBenefit && !item.sponsorBenefit) return false;
      if (q && !aiResult) {
        const hay = `${item.title} ${item.subtitle} ${item.category} ${item.locationCode} ${item.exhibitorName} ${item.highlights.join(' ')}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });

    if (aiResult) {
      return [...list].sort((a, b) => {
        const sa = aiResult.matchScores[a.id] ?? 0;
        const sb = aiResult.matchScores[b.id] ?? 0;
        return sb - sa;
      });
    }
    return list;
  }, [
    blueprint.catalog,
    selectedCategory,
    maxPrice,
    onlyLive,
    onlyVerified,
    onlySpecialDeal,
    onlySponsorBenefit,
    searchText,
    aiResult,
    liveOverrides,
  ]);

  const activeFiltersCount =
    (selectedCategory !== 'Todos' ? 1 : 0) +
    (maxPrice < blueprint.maxSliderPrice ? 1 : 0) +
    (onlyLive ? 1 : 0) +
    (onlyVerified ? 1 : 0) +
    (onlySpecialDeal ? 1 : 0) +
    (onlySponsorBenefit ? 1 : 0);

  return (
    <div className="px-3.5 pt-3 pb-24 space-y-3.5">
      {/* Busca + Agente 1 Curador & Matchmaker */}
      <section className="rounded-2xl bg-white/85 dark:bg-slate-900/80 backdrop-blur-xl border border-white/90 dark:border-white/10 shadow-sm p-3 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                if (!e.target.value.trim()) setAiResult(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleRunCurator();
              }}
              placeholder={`Ex.: "${blueprint.demoAudios[0]?.label.toLowerCase()}"`}
              className="w-full min-h-[46px] pl-9 pr-9 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
            />
            {searchText && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label="Limpar busca"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleVoiceCurator}
            title="Descrever por voz para o Agente Curador IA"
            className={`min-h-[46px] min-w-[46px] rounded-xl flex items-center justify-center transition-colors shrink-0 ${
              isListeningVoice
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
            aria-label="Busca por voz"
          >
            <Mic className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => void handleRunCurator()}
            disabled={isCurating || !searchText.trim()}
            className="min-h-[46px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
          >
            {isCurating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>Curador IA</span>
          </button>
        </div>

        {/* Sugestão rápida de 1 toque para testar o Agente Curador */}
        {!aiResult && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                const sample = blueprint.demoAudios[0]?.transcript ?? '';
                setSearchText(sample);
                void handleRunCurator(sample);
              }}
              className="text-left text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors truncate"
            >
              Testar busca inteligente:{' '}
              <span className="underline font-medium text-slate-800 dark:text-slate-200">
                “{blueprint.demoAudios[0]?.label}”
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowSlider((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0 py-1 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Valor</span>
            </button>
          </div>
        )}

        {/* Retorno do Agente Curador */}
        {aiResult && (
          <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/50 px-3 py-2.5 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                Agente Curador & Matchmaker ·{' '}
                {aiResult.engineSource === 'gemini' ? 'Gemini Ao Vivo' : 'Inteligência Local'}
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200 mt-0.5 leading-relaxed">
                {aiResult.querySummary}
              </p>
            </div>
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 underline shrink-0"
            >
              Limpar
            </button>
          </div>
        )}

        {/* Slider de faixa de valor */}
        {showSlider && (
          <div className="pt-1 space-y-1.5 border-t border-slate-100 dark:border-white/10">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-400">Valor máximo</span>
              <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                Até {formatBRL(maxPrice, false)}
                {blueprint.catalog[0]?.priceSuffix ?? ''}
              </span>
            </div>
            <input
              type="range"
              min={Math.round(blueprint.maxSliderPrice * 0.2)}
              max={blueprint.maxSliderPrice}
              step={blueprint.sliderStep}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="w-full accent-emerald-600 h-2 bg-slate-200 dark:bg-slate-700 rounded-lg cursor-pointer"
            />
          </div>
        )}
      </section>

      {/* Categorias dinâmicas da vertical */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {blueprint.categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                  : 'bg-white/80 dark:bg-slate-900/75 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-white/10'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Filtros rápidos funcionais */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setOnlyLive((v) => !v)}
          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
            onlyLive
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white/75 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
          }`}
        >
          No Local Agora
        </button>
        <button
          type="button"
          onClick={() => setOnlyVerified((v) => !v)}
          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
            onlyVerified
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white/75 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
          }`}
        >
          Com Selo Verificado
        </button>
        <button
          type="button"
          onClick={() => setOnlySpecialDeal((v) => !v)}
          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
            onlySpecialDeal
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white/75 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
          }`}
        >
          Condição Especial
        </button>
        <button
          type="button"
          onClick={() => setOnlySponsorBenefit((v) => !v)}
          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
            onlySponsorBenefit
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white/75 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
          }`}
        >
          Com Benefício de Patrocinador
        </button>
      </div>

      {/* Contagem limpa da vitrine */}
      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 px-0.5">
        <span>
          Exibindo <strong className="font-mono tabular-nums text-slate-900 dark:text-white">{filteredItems.length}</strong>{' '}
          {filteredItems.length === 1 ? blueprint.terminology.itemSingular : blueprint.terminology.itemPlural}
          {geofenceMode === 'pre-evento' ? ' · Catálogo Pré-Evento' : ' · Atualizado no local'}
        </span>
        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            Redefinir ({activeFiltersCount})
          </button>
        )}
      </div>

      {/* Lista de Ofertas */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/10 p-6 text-center space-y-2.5">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Nenhuma oferta com essa combinação de filtros.
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Amplie a faixa de valor ou redefina os filtros para ver todo o catálogo do {blueprint.shortName}.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
          >
            Ver todas as ofertas
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredItems.map((item) => {
            const isFav = favorites.includes(item.id);
            const liveNow = isItemLive(item);
            const matchScore = aiResult?.matchScores[item.id];
            const sim = simulateFinancing(
              item.priceBRL,
              item.benchmarkValueBRL,
              blueprint.defaultDownPaymentPct,
              defaultTerm,
              defaultRate
            );

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white/90 dark:bg-slate-900/80 backdrop-blur-xl border border-white/95 dark:border-white/10 shadow-sm overflow-hidden transition-transform active:scale-[0.995]"
              >
                {/* Mídia 4:3 com fallback elegante */}
                <div
                  onClick={() => onSelectItem(item)}
                  className="relative aspect-[16/10] w-full cursor-pointer overflow-hidden bg-slate-100 dark:bg-slate-800"
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${item.visualAccent} flex flex-col justify-between p-4`}
                    >
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {item.category} · {item.maskedCode}
                      </div>
                      <div>
                        <div className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                          {item.title}
                        </div>
                        <div className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                          {item.visualSpecs.join(' · ')}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Scrim inferior legível para localização e status */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent px-3.5 pt-8 pb-2.5 flex items-end justify-between gap-2 text-white">
                    <div className="text-xs font-semibold truncate">
                      {item.locationCode} · {liveNow ? 'Ao vivo no local' : 'Chegada programada'}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-emerald-300 shrink-0">
                      {item.maskedCode}
                    </div>
                  </div>

                  {/* Botão Favoritar (44x44px) */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(item);
                    }}
                    aria-label={isFav ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                    className={`absolute top-2.5 right-2.5 min-w-[44px] min-h-[44px] rounded-xl backdrop-blur-md flex items-center justify-center transition-colors ${
                      isFav
                        ? 'bg-rose-600 text-white shadow-md'
                        : 'bg-white/85 dark:bg-slate-900/80 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>

                {/* Corpo do card com hierarquia limpa (sem pílulas empilhadas) */}
                <div className="p-3.5 space-y-2.5">
                  {matchScore && (
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Recomendado pela IA ·{' '}
                      <span className="font-mono tabular-nums">{matchScore}%</span> compatível
                    </div>
                  )}

                  <div onClick={() => onSelectItem(item)} className="cursor-pointer">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      {item.subtitle}
                    </p>
                  </div>

                  {/* Preço e comparativo de mercado */}
                  <div className="flex items-baseline justify-between gap-2 pt-0.5">
                    <div>
                      <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatBRL(item.priceBRL, false)}
                        {item.priceSuffix && (
                          <span className="text-xs font-sans font-medium text-slate-500">
                            {item.priceSuffix}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {item.benchmarkNote}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Estimativa {defaultTerm}x
                      </div>
                      <div className="text-sm font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {formatBRL(sim.monthlyInstallmentBRL)}/mês
                      </div>
                    </div>
                  </div>

                  {/* Metadados verificados e benefício patrocinador */}
                  <div className="pt-2 border-t border-slate-100 dark:border-white/10 space-y-1 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">
                        {blueprint.terminology.dossierName} · Nota{' '}
                        <strong className="font-mono tabular-nums">{item.dossierScore}/100</strong>
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 truncate">
                      Benefício oficial: {item.sponsorBenefit}
                    </p>
                  </div>

                  {/* Ações de rodapé do card (Thumb-Zone 44px+) */}
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-95 transition-opacity"
                    >
                      Ver detalhes e simular
                    </button>
                    <button
                      type="button"
                      onClick={() => onFocusItemOnMap(item)}
                      className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-200/70 dark:hover:bg-white/15 transition-colors"
                    >
                      <MapPin className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Mapa</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
