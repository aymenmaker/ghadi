import { z } from 'zod';
import { routesDocumentees, type RouteDocumentee } from './route.ts';

/**
 * Fabrique la documentation OpenAPI à partir des routes déclarées.
 * On n'écrit donc jamais la documentation à la main : elle ne peut pas être en retard sur le code.
 */
export function creerDocumentation() {
  const chemins: Record<string, Record<string, unknown>> = {};
  for (const route of routesDocumentees) {
    // Express écrit « /trajets/:id », OpenAPI écrit « /trajets/{id} ».
    const chemin = route.chemin.replace(/:(\w+)/g, '{$1}');
    chemins[chemin] ??= {};
    chemins[chemin][route.methode] = decrire(route);
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'Ghadi, API du covoiturage étudiant',
      version: '1.0.0',
      description:
        'Pour tester une route protégée : appelle **POST /auth/connexion**, copie `jetonAcces`, ' +
        'puis colle-le avec le bouton **Authorize**.',
    },
    servers: [{ url: '/api' }],
    tags: [...new Set(routesDocumentees.map((r) => r.groupe))].map((name) => ({ name })),
    components: { securitySchemes: { jeton: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
    paths: chemins,
  };
}

function decrire(route: RouteDocumentee) {
  return {
    tags: [route.groupe],
    summary: route.resume + (route.acces === 'admin' ? ' (administrateur)' : ''),
    security: route.acces === 'public' ? [] : [{ jeton: [] }],
    parameters: [...parametres(route.params, 'path'), ...parametres(route.filtres, 'query')],
    ...(route.corps && {
      requestBody: { required: true, content: { 'application/json': { schema: versJsonSchema(route.corps) } } },
    }),
    responses: {
      [route.statut]: { description: 'Succès' },
      ...(route.corps || route.params || route.filtres ? { 400: { description: 'Données invalides' } } : {}),
      ...(route.acces === 'public' ? {} : { 401: { description: 'Non connecté ou jeton expiré' } }),
    },
  };
}

function parametres(schema: z.ZodType | undefined, emplacement: 'path' | 'query') {
  if (!schema) return [];
  const json = versJsonSchema(schema) as { properties?: Record<string, unknown>; required?: string[] };
  return Object.entries(json.properties ?? {}).map(([name, schemaChamp]) => ({
    name,
    in: emplacement,
    required: emplacement === 'path' || (json.required ?? []).includes(name),
    schema: schemaChamp,
  }));
}

const versJsonSchema = (schema: z.ZodType) => z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
