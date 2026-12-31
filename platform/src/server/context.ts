import type { AppConfig } from './config.js';
import type { Db } from './db/client.js';

export interface AppContext {
  config: AppConfig;
  db: Db;
}
