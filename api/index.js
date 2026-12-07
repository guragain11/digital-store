// Vercel serverless function: the whole Express API (server/index.js) runs here.
// vercel.json sends /api/* and /uploads/* to this function; everything else is the built React app.
export { default } from '../server/index.js'
