// Interdit : une route du serveur qui appelle l'extérieur.
export const proxy = (url: string): Promise<Response> => fetch(url);
