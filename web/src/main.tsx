import React from "react";
import ReactDOM from "react-dom/client";
import './index.css'
import './components/common.css'
import './palettes.css' // candidate palettes, temporary (src/palette.ts); after index.css so they win
import App from './App.tsx'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
