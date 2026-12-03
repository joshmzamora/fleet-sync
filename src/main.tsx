import React from 'react'
import ReactDOM from 'react-dom/client'
import FleetOperations from './fleet/App'

document.title = 'FleetSync | University Fleet Operations'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FleetOperations />
  </React.StrictMode>,
)
