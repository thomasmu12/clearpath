// Shared handle so view modules can ask for a re-render without importing the app shell.
import { edition } from './store.js';
export const app = { edition, render: () => {}, go: () => {}, tab: 'today' };
