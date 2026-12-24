// Page furniture shared by every page: the year, the support button and anonymous counting.
import './support.js';
import { startMetrics } from './metrics.js';

const year = document.querySelector('[data-footer-year]');
if (year) year.textContent = String(Math.max(2027, new Date().getFullYear()));
startMetrics();
