// Vercel entry point: vercel.json sends every /api/... request here.
import { handle } from '../server/api.js';

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
