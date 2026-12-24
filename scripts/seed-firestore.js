import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'firebase-applet-config.json'), 'utf8')
);
const seedData = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'data', 'seedRestaurants.json'), 'utf8')
);

if (!getApps().length) {
  initializeApp({
    credential: applicationDefault(),
    projectId: firebaseConfig.projectId,
  });
}

const db = getFirestore(firebaseConfig.firestoreDatabaseId);

async function seed() {
  const collectionRef = db.collection('curated_restaurants');
  const now = new Date().toISOString();
  let batch = db.batch();
  let count = 0;

  for (const item of seedData) {
    const docRef = collectionRef.doc(item.id);
    batch.set(
      docRef,
      {
        name: item.name,
        city: item.city,
        district: item.district,
        cuisine: item.cuisine,
        priceTier: item.priceTier,
        estimatedPriceRange: item.estimatedPriceRange,
        signatureDish: item.signatureDish || '',
        googlePlaceId: item.googlePlaceId || '',
        sources: item.sources,
        sourceTypes: item.sourceTypes,
        isSeeded: true,
        ownerId: 'editorial_curator',
        contributorName: '尋味台灣編輯部',
        createdAt: now,
      },
      { merge: true }
    );
    count++;
    if (count % 400 === 0) {
      await batch.commit();
      batch = db.batch();
    }
  }
  await batch.commit();
  console.log(
    `Seeded ${count} authoritative Taiwan restaurants into Firestore database "${firebaseConfig.firestoreDatabaseId}".`
  );
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
