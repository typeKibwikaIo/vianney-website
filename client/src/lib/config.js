/**
 * The admin is only available while developing (`npm run dev`). It is left out of the public build,
 * including its login and default account. To include it anyway, build with VITE_ENABLE_ADMIN=true.
 */
export const ADMIN_ENABLED = import.meta.env.DEV || import.meta.env.VITE_ENABLE_ADMIN === 'true';
