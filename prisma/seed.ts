import { PrismaClient, UserRole, MatchStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export const TEAM_A_LINEUP = [
  'Rohit Sharma',
  'Yashasvi Jaiswal',
  'Virat Kohli',
  'Suryakumar Yadav',
  'Rishabh Pant',
  'Hardik Pandya',
  'Ravindra Jadeja',
  'Axar Patel',
  'Kuldeep Yadav',
  'Jasprit Bumrah',
  'Arshdeep Singh',
];

export const TEAM_B_LINEUP = [
  'Travis Head',
  'Mitchell Marsh',
  'Steve Smith',
  'Glenn Maxwell',
  'Marcus Stoinis',
  'Tim David',
  'Matthew Wade',
  'Pat Cummins',
  'Mitchell Starc',
  'Adam Zampa',
  'Josh Hazlewood',
];

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@krikbuzz.live';
  const adminPassword = process.env.ADMIN_PASSWORD || 'AdminPassword123!';
  const adminName = process.env.ADMIN_NAME || 'Krikbuzz Admin';

  const adminHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: adminName,
      role: UserRole.ADMIN,
      passwordHash: adminHash,
    },
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash: adminHash,
      role: UserRole.ADMIN,
    },
  });

  const demoFanHash = await bcrypt.hash('password123', 10);
  await prisma.user.upsert({
    where: { email: 'fan@example.com' },
    update: {},
    create: {
      email: 'fan@example.com',
      name: 'Cricket Fan',
      passwordHash: demoFanHash,
      role: UserRole.FAN,
    },
  });

  const match = await prisma.match.upsert({
    where: { id: 'demo' },
    update: {},
    create: {
      id: 'demo',
      title: 'India vs Australia — T20 Showdown',
      tournament: 'Krikbuzz Champions Trophy 2026',
      venue: 'Wankhede Stadium, Mumbai',
      teamA: 'India',
      teamAShort: 'IND',
      teamB: 'Australia',
      teamBShort: 'AUS',
      status: MatchStatus.LIVE,
      currentInnings: 1,
      maxOvers: 20,
      nextSeq: 1,
    },
  });

  const existingInnings = await prisma.innings.findUnique({
    where: { matchId_inningsNumber: { matchId: match.id, inningsNumber: 1 } },
  });

  if (!existingInnings) {
    const innings1 = await prisma.innings.create({
      data: {
        matchId: match.id,
        inningsNumber: 1,
        battingTeam: match.teamA,
        bowlingTeam: match.teamB,
        totalRuns: 0,
        wickets: 0,
        overs: 0,
        ballsInOver: 0,
      },
    });

    await prisma.battingStats.createMany({
      data: TEAM_A_LINEUP.map((playerName, idx) => ({
        inningsId: innings1.id,
        playerName,
        battingOrder: idx + 1,
        isOnStrike: idx === 0,
        isAtCrease: idx === 0 || idx === 1,
      })),
    });

    const bowlers = TEAM_B_LINEUP.slice(6); // 5 specialist bowlers
    await prisma.bowlingStats.createMany({
      data: bowlers.map((playerName, idx) => ({
        inningsId: innings1.id,
        playerName,
        isCurrentBowler: idx === 0,
      })),
    });
  }

  console.log('Seeded Krikbuzz Live database successfully.');
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
