import { app } from './context.js';
import { selectCard } from './cards.js';
export function openCard(id) { selectCard(id); app.go('cards'); }
