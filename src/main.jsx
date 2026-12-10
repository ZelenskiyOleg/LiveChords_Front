import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { PublicData } from './api/publicData.js'
import './index.css'

const initialData = JSON.parse(document.getElementById('livechords-public-data')?.textContent ?? '{}')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <PublicData.Provider value={initialData}>
        <App />
      </PublicData.Provider>
    </BrowserRouter>
  </StrictMode>,
)
