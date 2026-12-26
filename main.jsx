import React from 'react'
import { createRoot } from 'react-dom/client'
import RizzLab from './RizzLab'
createRoot(document.getElementById('app')).render(
  <RizzLab server={document.documentElement.hasAttribute('data-server')} />,
)
