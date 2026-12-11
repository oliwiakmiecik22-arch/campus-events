// `npm run seed`: wipes the database and fills it with demo data again.
import { seedDemoData, sequelize } from './app.mjs';
import { env } from './config/env.mjs';

if (env.secureDemo) {
  throw new Error('Database reset is disabled in secure demo mode');
}

await sequelize.sync({ force: true });
await seedDemoData();

console.log('Database reset with demo data.');
await sequelize.close();
