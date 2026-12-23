import type { ConnectionOptions } from 'mysql2';

export interface Acces {
  host: string;
  port: number;
  user: string;
  password: string;
}

const CET_ORDINATEUR = ['127.0.0.1', 'localhost', '::1'];

/**
 * Les réglages communs à toutes les connexions MySQL : le serveur, l'installation et les tests.
 *
 * MySQL 8 protège le mot de passe avec une clé publique qu'il envoie lui-même (caching_sha2_password).
 * Sur un réseau, quelqu'un pourrait remplacer cette clé en route : le pilote la refuse donc par défaut.
 * Quand MySQL est sur cet ordinateur, rien ne passe par le réseau et on peut l'accepter.
 */
export function optionsMysql(acces: Acces): ConnectionOptions {
  return { ...acces, charset: 'utf8mb4', allowPublicKeyRetrieval: CET_ORDINATEUR.includes(acces.host) };
}
