import type {
  AiEngineSource,
  CatalogItem,
  CopilotActionCard,
  CuratorFilterResult,
  EventBlueprint,
  ExhibitorDeal,
} from '../types/participant';
import {
  computeOptimizedWalkingRoute,
  formatBRL,
  type OptimizedRoutePlan,
} from './deterministicEngine';

interface AgentApiResponse<T> {
  ok: boolean;
  engineSource?: AiEngineSource;
  data?: T;
  fallbackRequired?: boolean;
}

async function callServerAgent<T>(
  agent: string,
  systemInstruction: string,
  prompt: string,
  isOffline: boolean
): Promise<{ data: T; engineSource: AiEngineSource } | null> {
  if (isOffline) return null;

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 9000);
    const resp = await fetch('/api/agents/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent, systemInstruction, prompt }),
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (!resp.ok) return null;
    const json = (await resp.json()) as AgentApiResponse<T>;
    if (json.ok && json.data) {
      return { data: json.data, engineSource: 'gemini' };
    }
    return null;
  } catch {
    return null;
  }
}

function normalizePt(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function extractBudgetFromText(text: string, blueprint: EventBlueprint): number | undefined {
  const norm = normalizePt(text);
  // Ex: "130 mil", "r$ 130.000", "1,5 milhao", "15 mil"
  const milMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*(mil|k)\b/);
  if (milMatch) {
    const num = parseFloat(milMatch[1].replace(',', '.'));
    if (!Number.isNaN(num)) return Math.min(blueprint.maxSliderPrice, Math.round(num * 1000));
  }
  const miMatch = norm.match(/(\d+(?:[.,]\d+)?)\s*(milhao|milhoes|mi)\b/);
  if (miMatch) {
    const num = parseFloat(miMatch[1].replace(',', '.'));
    if (!Number.isNaN(num)) return Math.min(blueprint.maxSliderPrice, Math.round(num * 1000000));
  }
  const rawMatch = norm.match(/r\$\s*([\d.]+)/);
  if (rawMatch) {
    const cleaned = Number(rawMatch[1].replace(/\./g, ''));
    if (!Number.isNaN(cleaned) && cleaned > 500) return Math.min(blueprint.maxSliderPrice, cleaned);
  }
  return undefined;
}

/**
 * AGENTE 1: Curador & Matchmaker (Descoberta Automática no Explorar)
 */
export async function runCuratorMatchmakerAgent(
  query: string,
  blueprint: EventBlueprint,
  isOffline: boolean
): Promise<CuratorFilterResult> {
  const catalogDigest = blueprint.catalog.map((c) => ({
    id: c.id,
    title: c.title,
    category: c.category,
    priceBRL: c.priceBRL,
    isLiveOnVenue: c.isLiveOnVenue,
    verifiedDossier: c.verifiedDossier,
    specialDeal: c.specialDeal,
    highlights: c.highlights,
  }));

  const remote = await callServerAgent<{
    category?: string;
    maxPriceBRL?: number;
    onlyLive?: boolean;
    onlyVerified?: boolean;
    onlySpecialDeal?: boolean;
    onlySponsorBenefit?: boolean;
    querySummary: string;
    matchedItemIds: string[];
    matchScores: Record<string, number>;
  }>(
    'curator',
    `Você é o Agente Curador & Matchmaker do evento "${blueprint.eventName}" em pt-BR. Analise o pedido do participante e retorne JSON com: category (uma das categorias válidas ${JSON.stringify(blueprint.categories)} ou "Todos"), maxPriceBRL (número opcional), onlyLive (boolean), onlyVerified (boolean), onlySpecialDeal (boolean), onlySponsorBenefit (boolean), querySummary (1 frase curta em pt-BR explicando os filtros aplicados), matchedItemIds (array de IDs ordenados por aderência), matchScores (objeto id -> inteiro de 78 a 99). Nunca use inglês.`,
    `Pedido do participante: "${query}"\nCatálogo disponível: ${JSON.stringify(catalogDigest)}`,
    isOffline
  );

  if (remote?.data && Array.isArray(remote.data.matchedItemIds) && remote.data.matchedItemIds.length > 0) {
    return {
      ...remote.data,
      engineSource: 'gemini',
    };
  }

  // Fallback Inteligente Local Realista
  const norm = normalizePt(query);
  const maxPriceBRL = extractBudgetFromText(query, blueprint);
  const onlyLive = /(hoje|agora|local|patio|pista|estande|ao vivo|disponivel)/.test(norm);
  const onlyVerified = /(laudo|verificado|selo|homologad|memorial|aprovado|cautelar)/.test(norm);
  const onlySpecialDeal = /(desconto|fipe|oferta|especial|barato|economico|abaixo)/.test(norm);
  const onlySponsorBenefit = /(patrocinador|banco|credito|master|barter|financiamento|taxa)/.test(norm);

  let detectedCategory = 'Todos';
  for (const cat of blueprint.categories) {
    if (cat === 'Todos') continue;
    const catNorm = normalizePt(cat);
    const tokens = catNorm.split(/\s+|&/).filter((t) => t.length >= 2);
    if (
      tokens.some((tok) => norm.includes(tok.slice(0, Math.max(2, tok.length - 1)))) ||
      (catNorm.includes('suv') && norm.includes('suv')) ||
      (catNorm.includes('caminhonet') && (norm.includes('picape') || norm.includes('4x4') || norm.includes('hilux'))) ||
      (catNorm.includes('moto') && norm.includes('moto')) ||
      (catNorm.includes('2 quartos') && (norm.includes('2 quarto') || norm.includes('dois quarto'))) ||
      (catNorm.includes('drone') && norm.includes('drone')) ||
      (catNorm.includes('trator') && norm.includes('trator'))
    ) {
      detectedCategory = cat;
      break;
    }
  }

  const scored = blueprint.catalog.map((item) => {
    let score = 80;
    const haystack = normalizePt(
      `${item.title} ${item.subtitle} ${item.category} ${item.highlights.join(' ')} ${item.benchmarkNote}`
    );

    if (detectedCategory !== 'Todos' && item.category === detectedCategory) score += 10;
    if (maxPriceBRL && item.priceBRL <= maxPriceBRL) score += 7;
    if (maxPriceBRL && item.priceBRL > maxPriceBRL) score -= 22;
    if (onlyLive && item.isLiveOnVenue) score += 5;
    if (onlyVerified && item.verifiedDossier) score += 4;
    if (onlySpecialDeal && item.specialDeal) score += 4;
    if (norm.includes('economico') && (haystack.includes('km/l') || haystack.includes('economico') || haystack.includes('payback'))) {
      score += 6;
    }

    const words = norm.split(/\s+/).filter((w) => w.length >= 4);
    for (const w of words) {
      if (haystack.includes(w)) score += 3;
    }

    return { item, score: Math.max(72, Math.min(98, score)) };
  });

  scored.sort((a, b) => b.score - a.score);
  const filtered = scored.filter((s) => (!maxPriceBRL || s.item.priceBRL <= maxPriceBRL * 1.05));
  const finalList = filtered.length > 0 ? filtered : scored.slice(0, 3);

  const matchScores: Record<string, number> = {};
  finalList.forEach((entry) => {
    matchScores[entry.item.id] = entry.score;
  });

  const filterParts: string[] = [];
  if (detectedCategory !== 'Todos') filterParts.push(detectedCategory);
  if (maxPriceBRL) filterParts.push(`até ${formatBRL(maxPriceBRL, false)}`);
  if (onlyLive) filterParts.push('ao vivo no local');
  if (onlyVerified) filterParts.push('selo verificado');

  const querySummary =
    filterParts.length > 0
      ? `Filtros ajustados pela IA para ${filterParts.join(' · ')} (${finalList.length} ${blueprint.terminology.itemPlural} ordenados por aderência).`
      : `Vitrine reordenada pela IA com base na sua busca (${finalList.length} opções priorizadas).`;

  return {
    category: detectedCategory,
    maxPriceBRL,
    onlyLive,
    onlyVerified,
    onlySpecialDeal,
    onlySponsorBenefit,
    querySummary,
    matchedItemIds: finalList.map((f) => f.item.id),
    matchScores,
    engineSource: 'local',
  };
}

/**
 * AGENTE 2: Guia Espacial (Roteiro Inteligente no Mapa)
 */
export async function runSpatialGuideAgent(
  blueprint: EventBlueprint,
  favoriteIds: string[],
  isOffline: boolean
): Promise<{
  plan: OptimizedRoutePlan;
  narrativeTip: string;
  engineSource: AiEngineSource;
}> {
  const plan = computeOptimizedWalkingRoute(blueprint, favoriteIds);

  const stopSummary = plan.stops.map(
    (s, idx) => `${idx + 1}. ${s.item.title} (${s.item.locationCode}, +${s.distanceFromPrevMeters}m)`
  );

  const remote = await callServerAgent<{ narrativeTip: string }>(
    'spatial_guide',
    `Você é o Agente Guia Espacial do evento "${blueprint.eventName}". Escreva em Português do Brasil uma orientação objetiva em até 2 frases para o participante percorrer o trajeto otimizado já calculado (não recalcule números), mencionando a parada estratégica no patrocinador com menor fila. Retorne JSON {"narrativeTip": "..."}.`,
    `Paradas: ${stopSummary.join(' | ')}. Distância total: ${plan.totalDistanceMeters}m (${plan.totalWalkMinutes} min). Sugestão de patrocinador: ${plan.suggestedSponsorStop?.recommendationText ?? 'Nenhuma'}.`,
    isOffline
  );

  if (remote?.data?.narrativeTip) {
    return {
      plan,
      narrativeTip: remote.data.narrativeTip,
      engineSource: 'gemini',
    };
  }

  const firstStop = plan.stops[0];
  const fallbackTip = firstStop
    ? `Comece por ${firstStop.item.title} (${firstStop.item.locationCode}, ${firstStop.distanceFromPrevMeters} m daqui). ${plan.suggestedSponsorStop?.recommendationText ?? `Trajeto total de ${plan.totalDistanceMeters} m (~${plan.totalWalkMinutes} min a pé).`}`
    : `Roteiro pronto com ${plan.totalDistanceMeters} m de caminhada leve.`;

  return {
    plan,
    narrativeTip: fallbackTip,
    engineSource: 'local',
  };
}

/**
 * AGENTE 3: Copiloto Nativo Multimodal (Chat com Function Calling / Action Dispatch)
 */
export async function runMultimodalCopilotAgent(params: {
  userMessage: string;
  blueprint: EventBlueprint;
  favoriteIds: string[];
  isOffline: boolean;
}): Promise<{
  replyText: string;
  actions: CopilotActionCard[];
  engineSource: AiEngineSource;
}> {
  const { userMessage, blueprint, favoriteIds, isOffline } = params;
  const masterSponsor = blueprint.sponsors[0];
  const techSponsor = blueprint.sponsors[1];

  const remote = await callServerAgent<{
    replyText: string;
    recommendedItemIds?: string[];
    includeRouteAction?: boolean;
    includePreApprovalAction?: boolean;
    includeQueueAction?: boolean;
    includeQualificationAction?: boolean;
  }>(
    'copilot',
    `Você é o Copiloto IA Nativo do participante no evento "${blueprint.eventName}" (${blueprint.venueName}). Responda em Português do Brasil claro, direto e acolhedor (máximo 3 frases). Retorne JSON com: replyText (string), recommendedItemIds (array com até 2 IDs do catálogo quando relevante), includeRouteAction (boolean), includePreApprovalAction (boolean), includeQueueAction (boolean), includeQualificationAction (boolean quando o usuário demonstrar alta intenção de compra/fechamento).`,
    `Mensagem do participante: "${userMessage}"\nCatálogo: ${JSON.stringify(
      blueprint.catalog.map((i) => ({
        id: i.id,
        title: i.title,
        category: i.category,
        priceBRL: i.priceBRL,
        locationCode: i.locationCode,
        isLiveOnVenue: i.isLiveOnVenue,
      }))
    )}\nPatrocinador Master: ${masterSponsor.name} (${masterSponsor.serviceTitle})\nServiço Técnico: ${techSponsor.serviceTitle}`,
    isOffline
  );

  const actions: CopilotActionCard[] = [];
  const norm = normalizePt(userMessage);

  if (remote?.data?.replyText) {
    const recIds = remote.data.recommendedItemIds ?? [];
    recIds.slice(0, 2).forEach((id) => {
      const found = blueprint.catalog.find((c) => c.id === id);
      if (found) {
        actions.push({
          id: `act-item-${found.id}-${Date.now()}`,
          type: 'item',
          title: found.title,
          subtitle: `${formatBRL(found.priceBRL, false)}${found.priceSuffix ?? ''} · ${found.locationCode} · ${found.benchmarkNote}`,
          ctaLabel: 'Abrir detalhes',
          itemId: found.id,
        });
      }
    });

    if (remote.data.includeRouteAction) {
      actions.push({
        id: `act-route-${Date.now()}`,
        type: 'rota_mapa',
        title: 'Roteiro otimizado no Mapa',
        subtitle: `${Math.max(1, favoriteIds.length)} paradas organizadas pela menor distância a pé`,
        ctaLabel: 'Traçar rota no Mapa',
      });
    }

    if (remote.data.includePreApprovalAction) {
      actions.push({
        id: `act-pre-${Date.now()}`,
        type: 'pre_aprovacao',
        title: `Pré-Aprovação · ${masterSponsor.name}`,
        subtitle: masterSponsor.headlineBenefit,
        ctaLabel: 'Pré-aprovar em 1 toque',
        sponsorId: masterSponsor.id,
        estimatedAmountBRL: Math.min(masterSponsor.maxLimitBRL ?? 150000, blueprint.catalog[0].priceBRL),
      });
    }

    if (remote.data.includeQueueAction) {
      actions.push({
        id: `act-queue-${Date.now()}`,
        type: 'fila_digital',
        title: techSponsor.serviceTitle,
        subtitle: `Fila atual estimada: ${techSponsor.queueWaitMinutes} min · ${techSponsor.name}`,
        ctaLabel: 'Reservar senha agora',
        sponsorId: techSponsor.id,
        serviceName: techSponsor.serviceTitle,
      });
    }

    if (remote.data.includeQualificationAction) {
      actions.push({
        id: `act-qual-${Date.now()}`,
        type: 'qualificacao_lgpd',
        title: 'Qualificação rápida de 20s com o Patrocinador',
        subtitle: 'Compartilhe seu interesse somente se autorizar expressamente abaixo (LGPD)',
        ctaLabel: 'Autorizar e enviar',
        sponsorId: masterSponsor.id,
      });
    }

    return {
      replyText: remote.data.replyText,
      actions,
      engineSource: 'gemini',
    };
  }

  // Fallback Inteligente Local Realista com Action Dispatch real
  const wantsFinance = /(financ|credito|pre-aprov|pre aprov|parcel|master|barter|entrada|simul|carta)/.test(norm);
  const wantsRoute = /(rota|roteiro|mapa|caminho|onde fica|andar|favorit|pista|vaga)/.test(norm);
  const wantsQueue = /(fila|vistoria|senha|diagnostico|escritura|telemetria|laudo|agendar|box)/.test(norm);
  const wantsClose = /(fechar|hoje|comprar|proposta|negociar|especialista|atendimento)/.test(norm);

  const budget = extractBudgetFromText(userMessage, blueprint);
  const matchingItems = blueprint.catalog
    .filter((item) => {
      if (budget && item.priceBRL > budget * 1.05) return false;
      const hay = normalizePt(`${item.title} ${item.category} ${item.subtitle} ${item.highlights.join(' ')}`);
      if (norm.includes('suv') && !hay.includes('suv')) return false;
      if (norm.includes('moto') && !hay.includes('moto')) return false;
      if (norm.includes('drone') && !hay.includes('drone')) return false;
      if (norm.includes('trator') && !hay.includes('trator')) return false;
      if (norm.includes('studio') && !hay.includes('studio')) return false;
      return true;
    })
    .slice(0, 2);

  const pickedItems = matchingItems.length > 0 ? matchingItems : blueprint.catalog.slice(0, 2);
  const parts: string[] = [];

  if (!wantsFinance && !wantsRoute && !wantsQueue) {
    parts.push(
      `Encontrei ${pickedItems.length} opções aderentes no ${blueprint.shortName}${budget ? ` dentro do seu teto de ${formatBRL(budget, false)}` : ''}. Você pode abrir os detalhes ou já simular condição especial abaixo.`
    );
    pickedItems.forEach((item) => {
      actions.push({
        id: `act-item-${item.id}-${Date.now()}`,
        type: 'item',
        title: item.title,
        subtitle: `${formatBRL(item.priceBRL, false)}${item.priceSuffix ?? ''} · ${item.locationCode} · ${item.benchmarkNote}`,
        ctaLabel: 'Ver detalhes',
        itemId: item.id,
      });
    });
  } else {
    if (pickedItems.length > 0 && (budget || /(suv|moto|drone|trator|erp|ia|quarto|studio|economico)/.test(norm))) {
      parts.push(`Separei a melhor opção compatível (${pickedItems[0].title}) para facilitar sua decisão.`);
      actions.push({
        id: `act-item-${pickedItems[0].id}-${Date.now()}`,
        type: 'item',
        title: pickedItems[0].title,
        subtitle: `${formatBRL(pickedItems[0].priceBRL, false)}${pickedItems[0].priceSuffix ?? ''} · ${pickedItems[0].locationCode}`,
        ctaLabel: 'Abrir oferta',
        itemId: pickedItems[0].id,
      });
    }
  }

  if (wantsRoute) {
    const route = computeOptimizedWalkingRoute(blueprint, favoriteIds);
    parts.push(
      `Seu roteiro a pé otimizado tem ${route.totalDistanceMeters} m (~${route.totalWalkMinutes} min). ${route.suggestedSponsorStop?.recommendationText ?? ''}`
    );
    actions.push({
      id: `act-route-${Date.now()}`,
      type: 'rota_mapa',
      title: 'Abrir roteiro otimizado no Mapa',
      subtitle: `${route.stops.length} paradas · ${route.totalDistanceMeters} m (~${route.totalWalkMinutes} min)`,
      ctaLabel: 'Traçar no Mapa',
    });
  }

  if (wantsFinance) {
    parts.push(
      `O ${masterSponsor.name} está com condição exclusiva de evento (${masterSponsor.headlineBenefit}). Você pode emitir a pré-aprovação em 1 toque aqui mesmo.`
    );
    actions.push({
      id: `act-pre-${Date.now()}`,
      type: 'pre_aprovacao',
      title: `Pré-Aprovação · ${masterSponsor.name}`,
      subtitle: `${masterSponsor.serviceTitle} · Taxa a partir de ${masterSponsor.defaultRateMonthlyPct ?? 1.29}% a.m.`,
      ctaLabel: 'Pré-aprovar em 1 toque',
      sponsorId: masterSponsor.id,
      estimatedAmountBRL: Math.min(masterSponsor.maxLimitBRL ?? 150000, pickedItems[0]?.priceBRL ?? 120000),
      itemId: pickedItems[0]?.id,
    });
  }

  if (wantsQueue) {
    parts.push(
      `A fila digital de ${techSponsor.serviceTitle} está em apenas ${techSponsor.queueWaitMinutes} min. Reserve sua senha para ir direto sem espera.`
    );
    actions.push({
      id: `act-queue-${Date.now()}`,
      type: 'fila_digital',
      title: techSponsor.serviceTitle,
      subtitle: `${techSponsor.name} · Espera atual: ${techSponsor.queueWaitMinutes} min`,
      ctaLabel: 'Reservar senha',
      sponsorId: techSponsor.id,
      serviceName: techSponsor.serviceTitle,
      itemId: pickedItems[0]?.id,
    });
  }

  if (wantsClose || wantsFinance) {
    actions.push({
      id: `act-qual-${Date.now()}`,
      type: 'qualificacao_lgpd',
      title: 'Qualificação rápida de 20s (Consentimento LGPD)',
      subtitle: `Atendimento prioritário no ${masterSponsor.name} somente mediante seu aceite`,
      ctaLabel: 'Autorizar envio do perfil',
      sponsorId: masterSponsor.id,
    });
  }

  return {
    replyText: parts.join(' '),
    actions,
    engineSource: 'local',
  };
}

/**
 * AGENTE 4: Guardião de Fechamento (Resumo de Dossiê + Cartão Limpo p/ Cônjuge ou Sócio)
 */
export async function runClosingGuardianAgent(
  item: CatalogItem,
  blueprint: EventBlueprint,
  isOffline: boolean
): Promise<{
  threePoints: string[];
  shareCardText: string;
  engineSource: AiEngineSource;
}> {
  const remote = await callServerAgent<{ threePoints: string[]; shareCardText: string }>(
    'guardian',
    `Você é o Agente Guardião de Fechamento do "${blueprint.eventName}". Resuma o dossiê técnico em exatamente 3 pontos simples e objetivos em pt-BR (sem jargão) e gere um texto limpo de resumo para compartilhar com cônjuge ou sócio. Retorne JSON {"threePoints": [string, string, string], "shareCardText": string}.`,
    `Item: ${item.title} (${formatBRL(item.priceBRL, false)}${item.priceSuffix ?? ''}, ${item.benchmarkNote}). Checklist: ${JSON.stringify(item.dossierChecklist)}. Benefício patrocinador: ${item.sponsorBenefit}.`,
    isOffline
  );

  if (remote?.data?.threePoints?.length === 3 && remote.data.shareCardText) {
    return {
      threePoints: remote.data.threePoints,
      shareCardText: remote.data.shareCardText,
      engineSource: 'gemini',
    };
  }

  const shareCardText = [
    `Resumo para decisão — ${blueprint.eventName}`,
    `${item.title} (${item.locationCode})`,
    `Valor: ${formatBRL(item.priceBRL, false)}${item.priceSuffix ?? ''} · ${item.benchmarkNote}`,
    `Dossiê ${item.dossierCode}: Nota ${item.dossierScore}/100`,
    `Benefício oficial: ${item.sponsorBenefit}`,
    `Pontos-chave: ${item.guardianSummaryPoints.join(' ')}`,
  ].join('\n');

  return {
    threePoints: item.guardianSummaryPoints,
    shareCardText,
    engineSource: 'local',
  };
}

/**
 * AGENTE 5: Concierge de Privacidade & Soft Handoff (LGPD)
 */
export async function runPrivacyConciergeAgent(params: {
  globalOptOut: boolean;
  allowedSponsorsCount: number;
  totalSponsorsCount: number;
  blueprint: EventBlueprint;
  isOffline: boolean;
}): Promise<{ statusAdvice: string; engineSource: AiEngineSource }> {
  const { globalOptOut, allowedSponsorsCount, totalSponsorsCount, blueprint, isOffline } = params;

  const remote = await callServerAgent<{ statusAdvice: string }>(
    'privacy_concierge',
    `Você é o Agente Concierge de Privacidade LGPD do evento "${blueprint.eventName}". Escreva 1 frase tranquilizadora e objetiva em pt-BR resumindo o status atual de privacidade do participante. Retorne JSON {"statusAdvice": "..."}.`,
    `Opt-Out Global: ${globalOptOut}. Patrocinadores autorizados: ${allowedSponsorsCount} de ${totalSponsorsCount}.`,
    isOffline
  );

  if (remote?.data?.statusAdvice) {
    return { statusAdvice: remote.data.statusAdvice, engineSource: 'gemini' };
  }

  const statusAdvice = globalOptOut
    ? 'Opt-Out Global ativo: todos os patrocinadores e notificações promocionais estão bloqueados em tempo real.'
    : `Seu telefone permanece mascarado nos chats. Você autorizou ${allowedSponsorsCount} de ${totalSponsorsCount} patrocinadores e pode revogar qualquer acesso em 1 toque.`;

  return { statusAdvice, engineSource: 'local' };
}

/**
 * AGENTE 6: Copiloto do Expositor (Áudio de 10s + Respostas Rápidas + Disparo de Cascata)
 */
export async function runExhibitorCopilotAgent(params: {
  voiceTranscript: string;
  deal: ExhibitorDeal;
  blueprint: EventBlueprint;
  isOffline: boolean;
}): Promise<{
  suggestedStage: ExhibitorDeal['stage'];
  summaryNote: string;
  quickReplyForChat: string;
  triggerSponsorCascade: boolean;
  engineSource: AiEngineSource;
}> {
  const { voiceTranscript, deal, blueprint, isOffline } = params;

  const remote = await callServerAgent<{
    suggestedStage: ExhibitorDeal['stage'];
    summaryNote: string;
    quickReplyForChat: string;
    triggerSponsorCascade: boolean;
  }>(
    'exhibitor_copilot',
    `Você é o Agente Copiloto do Expositor no evento "${blueprint.eventName}". Analise o áudio de 10 segundos do vendedor sobre a negociação com ${deal.visitorName} (${deal.itemTitle}) e retorne JSON em pt-BR: suggestedStage ("em_negociacao" | "proposta_fechamento" | "negocio_fechado"), summaryNote (resumo curto de 1 frase), quickReplyForChat (mensagem educada para enviar no Chat Mascarado ao visitante), triggerSponsorCascade (boolean true quando houver avanço para fechamento/financiamento/vistoria/seguro).`,
    `Transcrição do expositor: "${voiceTranscript}"`,
    isOffline
  );

  if (remote?.data?.suggestedStage && remote.data.summaryNote) {
    return {
      ...remote.data,
      engineSource: 'gemini',
    };
  }

  const norm = normalizePt(voiceTranscript);
  let suggestedStage: ExhibitorDeal['stage'] = 'em_negociacao';
  if (/(fechad|assinou|vendeu|conclui|sinal pago|reserva paga)/.test(norm)) {
    suggestedStage = 'negocio_fechado';
  } else if (/(proposta|fechamento|aprov|financi|credito|escrow|vistoria|seguro|quer fechar)/.test(norm)) {
    suggestedStage = 'proposta_fechamento';
  }

  const triggerSponsorCascade =
    suggestedStage === 'proposta_fechamento' || suggestedStage === 'negocio_fechado';

  const masterName = blueprint.sponsors[0].name;
  const quickReplyForChat =
    suggestedStage === 'negocio_fechado'
      ? `Excelente, ${deal.visitorName}! Registrei o fechamento de ${deal.itemTitle} com seu vínculo protegido e já acionei os benefícios dos patrocinadores oficiais no seu Perfil.`
      : suggestedStage === 'proposta_fechamento'
        ? `Olá, ${deal.visitorName}! Separei a proposta final de ${deal.itemTitle}. Já acionei a condição especial do ${masterName} com nosso vínculo protegido para você travar hoje.`
        : `Olá, ${deal.visitorName}! Registrei seus pontos sobre ${deal.itemTitle}. Estou à disposição aqui no chat protegido para simular entrada ou agendar demonstração.`;

  const summaryNote =
    suggestedStage === 'negocio_fechado'
      ? `Negócio fechado via áudio · Cascata acionada (${masterName} + Seguro/Garantia).`
      : suggestedStage === 'proposta_fechamento'
        ? `Proposta em fechamento registrada · Cascata de crédito e vistoria ativada.`
        : `Negociação atualizada via áudio · Acompanhamento ativo com vínculo protegido.`;

  return {
    suggestedStage,
    summaryNote,
    quickReplyForChat,
    triggerSponsorCascade,
    engineSource: 'local',
  };
}
