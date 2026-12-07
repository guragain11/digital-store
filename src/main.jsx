import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { StoreProvider } from './store.jsx'
import './styles.css'
import { cachedProducts, loadProducts } from './api.js'

// If a smaller copy of an image is missing, fall back to the original once.
document.addEventListener('error', (e) => {
  const img = e.target
  if (img?.tagName === 'IMG' && /\/uploads\/w\d+\//.test(img.src) && !img.dataset.orig) {
    img.dataset.orig = '1'
    img.src = img.src.replace(/\/uploads\/w\d+\//, '/uploads/')
  }
}, true)

const root = ReactDOM.createRoot(document.getElementById('root'))
// `version` remounts the pages (not the cart/store) when a newer catalogue arrives
const render = (version) => root.render(
  <BrowserRouter>
    <StoreProvider>
      <App key={version} />
    </StoreProvider>
  </BrowserRouter>
)

if (cachedProducts()) {
  // returning visitor: show the saved catalogue at once, refresh it in the background
  render(0)
  loadProducts().then((changed) => changed && render(1))
} else {
  // first visit: the catalogue request already started from index.html (preload)
  loadProducts().then(() => render(0))
}
