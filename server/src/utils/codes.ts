import { Prisma } from '@prisma/client';

type TxClient = Prisma.TransactionClient;

export async function generateNextSourceCode(tx: TxClient): Promise<string> {
  const latest = await tx.waterSource.findMany({
    select: { sourceCode: true },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  let maxNum = 0;
  for (const row of latest) {
    const match = row.sourceCode.match(/^WW-(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }

  let candidateNum = maxNum + 1;
  while (true) {
    const code = `WW-${String(candidateNum).padStart(5, '0')}`;
    const exists = await tx.waterSource.findUnique({ where: { sourceCode: code }, select: { id: true } });
    if (!exists) return code;
    candidateNum++;
  }
}

export async function generateNextCode(
  tx: TxClient,
  model: 'issue' | 'repairAssignment' | 'inspection',
  prefix: string
): Promise<string> {
  const year = new Date().getFullYear();
  const basePrefix = `${prefix}-${year}-`;

  let existingCodes: string[] = [];
  if (model === 'issue') {
    const rows = await tx.issue.findMany({
      where: { issueCode: { startsWith: basePrefix } },
      select: { issueCode: true },
    });
    existingCodes = rows.map((r) => r.issueCode);
  } else if (model === 'repairAssignment') {
    const rows = await tx.repairAssignment.findMany({
      where: { repairCode: { startsWith: basePrefix } },
      select: { repairCode: true },
    });
    existingCodes = rows.map((r) => r.repairCode);
  } else {
    const rows = await tx.inspection.findMany({
      where: { inspectionCode: { startsWith: basePrefix } },
      select: { inspectionCode: true },
    });
    existingCodes = rows.map((r) => r.inspectionCode);
  }

  let maxSeq = 0;
  for (const code of existingCodes) {
    const tail = code.slice(basePrefix.length);
    const n = Number(tail);
    if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
  }

  return `${basePrefix}${String(maxSeq + 1).padStart(4, '0')}`;
}
