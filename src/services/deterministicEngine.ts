import type {
  CatalogItem,
  EventBlueprint,
  MapCoordinate,
  ZonePoi,
} from '../types/participant';

export function formatBRL(value: number, showCents = true): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(value);
}

export function formatDateBR(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatTime24h(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function generateProtocol(prefix: string): string {
  const num = Math.floor(100000 + Math.random() * 899999);
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${num}`;
}

export interface FinancingSimulation {
  itemPriceBRL: number;
  downPaymentPct: number;
  downPaymentBRL: number;
  financedAmountBRL: number;
  termMonths: number;
  monthlyRatePct: number;
  monthlyInstallmentBRL: number;
  totalPayableBRL: number;
  marketSavingsBRL: number;
  marketSavingsPct: number;
}

/**
 * Cálculo financeiro determinístico (Tabela Price) — nunca delegado ao LLM.
 */
export function simulateFinancing(
  itemPriceBRL: number,
  benchmarkValueBRL: number,
  downPaymentPct: number,
  termMonths: number,
  monthlyRatePct: number
): FinancingSimulation {
  const clampedPct = Math.max(0, Math.min(80, downPaymentPct));
  const downPaymentBRL = Math.round(itemPriceBRL * (clampedPct / 100));
  const financedAmountBRL = Math.max(0, itemPriceBRL - downPaymentBRL);
  const r = monthlyRatePct / 100;

  let monthlyInstallmentBRL = 0;
  if (financedAmountBRL > 0 && termMonths > 0) {
    if (r === 0) {
      monthlyInstallmentBRL = financedAmountBRL / termMonths;
    } else {
      const factor = Math.pow(1 + r, termMonths);
      monthlyInstallmentBRL = (financedAmountBRL * (r * factor)) / (factor - 1);
    }
  }

  const totalPayableBRL = downPaymentBRL + monthlyInstallmentBRL * termMonths;
  const marketSavingsBRL = Math.max(0, benchmarkValueBRL - itemPriceBRL);
  const marketSavingsPct =
    benchmarkValueBRL > 0 ? Number(((marketSavingsBRL / benchmarkValueBRL) * 100).toFixed(1)) : 0;

  return {
    itemPriceBRL,
    downPaymentPct: clampedPct,
    downPaymentBRL,
    financedAmountBRL,
    termMonths,
    monthlyRatePct,
    monthlyInstallmentBRL: Number(monthlyInstallmentBRL.toFixed(2)),
    totalPayableBRL: Number(totalPayableBRL.toFixed(2)),
    marketSavingsBRL,
    marketSavingsPct,
  };
}

/**
 * Converte distância no plano SVG (1000x640) para metros reais no pavilhão (~0,36m por unidade).
 */
export function calculateDistanceMeters(a: MapCoordinate, b: MapCoordinate): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const svgDist = Math.sqrt(dx * dx + dy * dy);
  return Math.max(12, Math.round(svgDist * 0.36));
}

export function calculateWalkingMinutes(distanceMeters: number): number {
  // Velocidade média de caminhada em pavilhão/feira: ~65 metros por minuto
  return Math.max(1, Math.ceil(distanceMeters / 65));
}

export interface RouteStop {
  item: CatalogItem;
  distanceFromPrevMeters: number;
  cumulativeMeters: number;
  walkMinutesFromPrev: number;
}

export interface OptimizedRoutePlan {
  stops: RouteStop[];
  totalDistanceMeters: number;
  totalWalkMinutes: number;
  suggestedSponsorStop: {
    poi: ZonePoi;
    distanceFromRouteMeters: number;
    recommendationText: string;
  } | null;
}

/**
 * Algoritmo determinístico guloso (vizinho mais próximo) a partir da posição do usuário.
 */
export function computeOptimizedWalkingRoute(
  blueprint: EventBlueprint,
  favoriteIds: string[],
  startPos: MapCoordinate = blueprint.userStartPos
): OptimizedRoutePlan {
  const favItems = blueprint.catalog.filter((item) => favoriteIds.includes(item.id));
  const targets = favItems.length > 0 ? [...favItems] : blueprint.catalog.slice(0, 3);

  const remaining = [...targets];
  const stops: RouteStop[] = [];
  let current = startPos;
  let cumulative = 0;

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = calculateDistanceMeters(current, remaining[i].coord);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const nextItem = remaining.splice(bestIdx, 1)[0];
    cumulative += bestDist;
    stops.push({
      item: nextItem,
      distanceFromPrevMeters: bestDist,
      cumulativeMeters: cumulative,
      walkMinutesFromPrev: calculateWalkingMinutes(bestDist),
    });
    current = nextItem.coord;
  }

  // Encontrar patrocinador com menor fila próximo ao trajeto
  const sponsorPois = blueprint.centralPois.filter(
    (p) => p.kind === 'patrocinador' && typeof p.waitMinutes === 'number'
  );

  let suggestedSponsorStop: OptimizedRoutePlan['suggestedSponsorStop'] = null;
  if (sponsorPois.length > 0) {
    let bestPoi = sponsorPois[0];
    let bestScore = Infinity;
    let bestDist = 50;

    for (const poi of sponsorPois) {
      const refPoints = [startPos, ...stops.map((s) => s.item.coord)];
      const minD = Math.min(...refPoints.map((pt) => calculateDistanceMeters(pt, poi.coord)));
      const score = minD + (poi.waitMinutes ?? 5) * 18;
      if (score < bestScore) {
        bestScore = score;
        bestPoi = poi;
        bestDist = minD;
      }
    }

    suggestedSponsorStop = {
      poi: bestPoi,
      distanceFromRouteMeters: bestDist,
      recommendationText: `Passe em ${bestPoi.name} a ${bestDist} m do seu trajeto — fila de apenas ${bestPoi.waitMinutes} min.`,
    };
  }

  return {
    stops,
    totalDistanceMeters: cumulative,
    totalWalkMinutes: calculateWalkingMinutes(cumulative),
    suggestedSponsorStop,
  };
}

export interface LeadScoreInputs {
  isLiveOnVenue: boolean;
  hasPreApproval: boolean;
  hasEscrowOrReservation: boolean;
  favoritesCount: number;
  qrScansCount: number;
  chatInteractionsCount: number;
  explicitLgpdConsent: boolean;
}

/**
 * Pontuação determinística de lead (0–100) enviada à Tela Agora do Patrocinador.
 */
export function computeLeadScore(inputs: LeadScoreInputs): number {
  if (!inputs.explicitLgpdConsent) return 0;

  let score = 38; // Base de interesse qualificado com consentimento
  if (inputs.isLiveOnVenue) score += 16;
  if (inputs.hasPreApproval) score += 22;
  if (inputs.hasEscrowOrReservation) score += 14;
  score += Math.min(8, inputs.favoritesCount * 2);
  score += Math.min(6, inputs.qrScansCount * 3);
  score += Math.min(6, inputs.chatInteractionsCount * 2);

  return Math.max(10, Math.min(100, Math.round(score)));
}

export const ANTI_FATIGUE_COOLDOWN_MS = 2 * 60 * 60 * 1000; // 2 horas

export interface DeliveryGateResult {
  allowed: boolean;
  reason?: 'opt_out_global' | 'sem_consentimento_patrocinador' | 'cooldown_antifadiga';
  message: string;
  cooldownRemainingMin?: number;
}

/**
 * Guardrail determinístico de LGPD e Anti-Fadiga (máx. 1 push a cada 2h).
 */
export function canDeliverSponsorPush(params: {
  globalOptOut: boolean;
  sponsorId?: string;
  sponsorConsents: Record<string, boolean>;
  lastPushTimestampIso: string | null;
  nowMs?: number;
}): DeliveryGateResult {
  if (params.globalOptOut) {
    return {
      allowed: false,
      reason: 'opt_out_global',
      message: 'Bloqueado: participante ativou Opt-Out Global na Central LGPD.',
    };
  }

  if (params.sponsorId && params.sponsorConsents[params.sponsorId] === false) {
    return {
      allowed: false,
      reason: 'sem_consentimento_patrocinador',
      message: 'Bloqueado: permissão desativada para este patrocinador.',
    };
  }

  if (params.lastPushTimestampIso) {
    const now = params.nowMs ?? Date.now();
    const elapsed = now - new Date(params.lastPushTimestampIso).getTime();
    if (elapsed < ANTI_FATIGUE_COOLDOWN_MS) {
      const remainingMin = Math.max(1, Math.ceil((ANTI_FATIGUE_COOLDOWN_MS - elapsed) / 60000));
      return {
        allowed: false,
        reason: 'cooldown_antifadiga',
        cooldownRemainingMin: remainingMin,
        message: `Proteção anti-fadiga ativa (máx. 1 push a cada 2h · aguarde ${remainingMin} min).`,
      };
    }
  }

  return {
    allowed: true,
    message: 'Entrega autorizada dentro das regras LGPD e frequência.',
  };
}

export function canDeliverSoftHandoff(params: {
  globalOptOut: boolean;
  targetSponsorId?: string;
  sponsorConsents: Record<string, boolean>;
}): DeliveryGateResult {
  if (params.globalOptOut) {
    return {
      allowed: false,
      reason: 'opt_out_global',
      message: 'Soft Handoff bloqueado: Opt-Out Global ativo na Central LGPD.',
    };
  }

  if (params.targetSponsorId && params.sponsorConsents[params.targetSponsorId] === false) {
    return {
      allowed: false,
      reason: 'sem_consentimento_patrocinador',
      message: 'Soft Handoff bloqueado: patrocinador desautorizado pelo participante.',
    };
  }

  return {
    allowed: true,
    message: 'Cartão de Soft Handoff liberado para aceite explícito do participante.',
  };
}
