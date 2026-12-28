// Fills index.html with the words and name from content.js.
import { TEXT } from './content.js';
import { logoSVG, logoURL, wordmarkSVG } from './logo.js';

export function fillPage() {
  document.title = TEXT.pageTitle;
  document.querySelector('link[rel="icon"]').href = logoURL();
  for (const node of document.querySelectorAll('[data-logo]')) node.innerHTML = logoSVG();
  for (const node of document.querySelectorAll('[data-wordmark]')) {
    node.innerHTML = wordmarkSVG();
    node.setAttribute('aria-label', TEXT.shopName);
  }
  for (const node of document.querySelectorAll('[data-text]')) node.innerHTML = TEXT[node.dataset.text];
  for (const node of document.querySelectorAll('[data-placeholder]')) node.placeholder = TEXT[node.dataset.placeholder];
}

fillPage();
