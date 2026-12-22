import { ExtraType } from '@krikbuzz/shared';

export interface SimulatedOutcome {
  runs: number;        // runs off the bat
  extras: number;      // extra runs (e.g. 1 for wide/no-ball)
  extraType: ExtraType;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  isFour: boolean;
  isSix: boolean;
}

const WICKET_TYPES = ['Caught', 'Bowled', 'LBW', 'Caught Behind', 'Run Out'];

export function generateRealisticOutcome(rand = Math.random): SimulatedOutcome {
  const r = rand();

  // ~6% extras (Wide or No-Ball)
  if (r < 0.04) {
    return {
      runs: 0,
      extras: 1,
      extraType: 'WIDE',
      isLegal: false,
      isWicket: false,
      wicketType: null,
      isFour: false,
      isSix: false,
    };
  }
  if (r < 0.06) {
    const batRuns = rand() < 0.25 ? 4 : rand() < 0.5 ? 1 : 0;
    return {
      runs: batRuns,
      extras: 1,
      extraType: 'NO_BALL',
      isLegal: false,
      isWicket: false,
      wicketType: null,
      isFour: batRuns === 4,
      isSix: false,
    };
  }

  // ~5% wicket on legal delivery
  if (r < 0.11) {
    const wicketType = WICKET_TYPES[Math.floor(rand() * WICKET_TYPES.length)];
    return {
      runs: 0,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      isWicket: true,
      wicketType,
      isFour: false,
      isSix: false,
    };
  }

  // ~33% dot ball
  if (r < 0.44) {
    return {
      runs: 0,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      isFour: false,
      isSix: false,
    };
  }

  // ~31% single
  if (r < 0.75) {
    return {
      runs: 1,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      isFour: false,
      isSix: false,
    };
  }

  // ~10% double
  if (r < 0.85) {
    return {
      runs: 2,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      isFour: false,
      isSix: false,
    };
  }

  // ~2% triple
  if (r < 0.87) {
    return {
      runs: 3,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      isFour: false,
      isSix: false,
    };
  }

  // ~9% four
  if (r < 0.96) {
    return {
      runs: 4,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      isWicket: false,
      wicketType: null,
      isFour: true,
      isSix: false,
    };
  }

  // ~4% six
  return {
    runs: 6,
    extras: 0,
    extraType: 'NONE',
    isLegal: true,
    isWicket: false,
    wicketType: null,
    isFour: false,
    isSix: true,
  };
}

export interface OverAdvanceResult {
  newOvers: number;
  newBallsInOver: number;
  overCompleted: boolean;
  deliveryOverNumber: number; // 1-indexed over number for this delivery
  deliveryBallNumber: number; // 1-6 for legal balls, or current ballInOver+1 for extras
}

export function advanceOverCount(
  currentOvers: number,
  currentBallsInOver: number,
  isLegal: boolean
): OverAdvanceResult {
  const deliveryOverNumber = currentOvers + 1;
  const deliveryBallNumber = currentBallsInOver + 1;

  if (!isLegal) {
    return {
      newOvers: currentOvers,
      newBallsInOver: currentBallsInOver,
      overCompleted: false,
      deliveryOverNumber,
      deliveryBallNumber,
    };
  }

  if (currentBallsInOver + 1 >= 6) {
    return {
      newOvers: currentOvers + 1,
      newBallsInOver: 0,
      overCompleted: true,
      deliveryOverNumber,
      deliveryBallNumber: 6,
    };
  }

  return {
    newOvers: currentOvers,
    newBallsInOver: currentBallsInOver + 1,
    overCompleted: false,
    deliveryOverNumber,
    deliveryBallNumber,
  };
}
