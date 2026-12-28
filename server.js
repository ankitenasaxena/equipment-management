import { createApp } from './app.js';
import { openDatabase } from './database.js';

const port = Number(process.env.PORT || 3001);
const host = process.env.HOST || '127.0.0.1';
const db = openDatabase(process.env.DB_PATH);
const server = createApp(db).listen(port, host, error => {
  if (error) {
    console.error(`Could not start equipment management: ${error.message}`);
    db.close();
    process.exitCode = 1;
    return;
  }
  console.log(`Equipment management running at http://${host}:${server.address().port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.close()));
}
