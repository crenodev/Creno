import "dotenv/config";

import { prisma } from "../lib/prisma.js";
import { geocodePendingStudios } from "../services/geocoding/studio-geocoding.service.js";

async function main() {
  console.log(
    "🌍 Géocodage des studios en attente...",
  );

  const summary = await geocodePendingStudios();

  console.table(summary);

  if (summary.failed > 0) {
    console.warn(
      `⚠️ ${summary.failed} studio(s) n'ont pas pu être géocodé(s). Corrigez l'adresse ou renseignez les coordonnées manuellement.`,
    );

    process.exitCode = 1;
  } else {
    console.log("✅ Géocodage des studios terminé.");
  }
}

try {
  await main();
} catch (error) {
  console.error(
    "❌ Erreur pendant le géocodage des studios :",
    error,
  );

  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
